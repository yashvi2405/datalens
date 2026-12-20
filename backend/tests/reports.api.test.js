const fs = require('fs');
const os = require('os');
const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { app } = require('../src/app');
const { UPLOAD_DIR } = require('../src/middleware/upload');
const { Report } = require('../src/models/Report');

const PEOPLE_CSV = 'name,age\nAna,30\nBen,\nAna,30\nbad\n';

let mongo;

// An in-memory database, so tests never touch the real MONGO_URI.
// The first run downloads MongoDB, hence the long timeout.
beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  // The driver normally loads "os" with import(), which Jest blocks, so pass it in.
  await mongoose.connect(mongo.getUri(), { runtimeAdapters: { os } });
}, 600000);

afterEach(async () => {
  jest.restoreAllMocks();
  await Report.deleteMany({});
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

function upload(content, filename = 'people.csv', contentType = 'text/csv', field = 'file') {
  return request(app)
    .post('/api/reports')
    .attach(field, Buffer.from(content), { filename, contentType });
}

function tempFiles() {
  return fs.readdirSync(UPLOAD_DIR).filter((name) => name !== '.gitkeep');
}

test('GET /api/health', async () => {
  const res = await request(app).get('/api/health');
  expect(res.status).toBe(200);
  expect(res.body).toEqual({ status: 'ok' });
});

test('an unknown route returns the standard error JSON with 404', async () => {
  const res = await request(app).get('/api/nope');
  expect(res.status).toBe(404);
  expect(res.body).toEqual({ message: 'Route not found: GET /api/nope' });
});

describe('POST /api/reports', () => {
  // Every upload, good or bad, must clean up after itself.
  afterEach(() => {
    expect(tempFiles()).toEqual([]);
  });

  test('valid CSV returns 201 with correct counts and is saved', async () => {
    const res = await upload(PEOPLE_CSV);
    expect(res.status).toBe(201);
    // 1 of 6 cells missing = 16.67%, 1 of 3 rows duplicated = 33.33%: 100 - 8.33 - 16.67 = 75
    expect(res.body).toMatchObject({
      filename: 'people.csv',
      rowCount: 3,
      columnCount: 2,
      malformedRowCount: 1,
      duplicateRowCount: 1,
      missingCellCount: 1,
      qualityScore: 75,
    });
    expect(res.body.columns[1]).toMatchObject({ name: 'age', type: 'number', mean: 30 });

    const saved = await Report.findById(res.body._id).lean();
    expect(saved).toMatchObject({ filename: 'people.csv', rowCount: 3 });
    expect(saved.uploadedAt).toBeInstanceOf(Date);
    expect(saved.sampleRows[0]).toEqual({ name: 'Ana', age: '30' });
  });

  test('column names with dots and dollar signs are saved intact', async () => {
    const res = await upload('a.b,$price\nx,5\n');
    expect(res.status).toBe(201);
    const saved = await Report.findById(res.body._id).lean();
    expect(saved.sampleRows).toEqual([{ 'a.b': 'x', $price: '5' }]);
  });

  test('accepts an upper-case extension, an Excel MIME type and an accented name', async () => {
    const res = await upload(PEOPLE_CSV, 'Résumé.CSV', 'application/vnd.ms-excel');
    expect(res.status).toBe(201);
    expect(res.body.filename).toBe('Résumé.CSV');
  });

  test.each([
    ['a .txt file', 'notes.txt', 'text/csv'],
    ['a .csv name with another MIME type', 'photo.csv', 'image/png'],
  ])('%s returns 415', async (_name, filename, contentType) => {
    const res = await upload(PEOPLE_CSV, filename, contentType);
    expect(res.status).toBe(415);
    expect(res.body).toEqual({ message: 'Only .csv files are accepted' });
  });

  test('a file over the limit returns 413', async () => {
    const res = await upload(Buffer.alloc(5 * 1024 * 1024 + 1, 'a'));
    expect(res.status).toBe(413);
    expect(res.body).toEqual({ message: 'File is larger than 5 MB' });
  });

  test.each([
    ['an empty file', '', 'The file is empty'],
    ['a header with no rows', 'a,b\n', 'The file has no valid data rows'],
    ['only malformed rows', 'a,b\n1\n', 'The file has no valid data rows'],
    ['only blank lines', '\n\n', 'The file has no readable header row'],
    ['a binary file renamed to .csv', 'PNG\0\0\n1\n', 'The file has no readable header row'],
  ])('%s returns 400', async (_name, content, message) => {
    const res = await upload(content);
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ message });
    expect(await Report.countDocuments()).toBe(0);
  });

  test('a file name over 255 characters returns 400', async () => {
    const res = await upload(PEOPLE_CSV, `${'a'.repeat(252)}.csv`);
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ message: 'File name is longer than 255 characters' });
    // Rejected before saving, so nothing was written to uploads/tmp.
    expect(tempFiles()).toEqual([]);
    expect(await Report.countDocuments()).toBe(0);
  });

  test('no file returns 400', async () => {
    const res = await request(app).post('/api/reports');
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ message: 'No file uploaded' });
  });

  test('the wrong field name returns 400', async () => {
    const res = await upload(PEOPLE_CSV, 'people.csv', 'text/csv', 'document');
    expect(res.status).toBe(400);
  });

  test('two files return 400', async () => {
    const res = await upload(PEOPLE_CSV).attach('file', Buffer.from(PEOPLE_CSV), 'more.csv');
    expect(res.status).toBe(400);
  });

  test.each([
    ['a form that is cut off', 'multipart/form-data; boundary=x'],
    ['a form without a boundary', 'multipart/form-data'],
  ])('%s returns 400', async (_name, contentType) => {
    const res = await request(app)
      .post('/api/reports')
      .set('Content-Type', contentType)
      .send('--x\r\nContent-Disposition: form-data; name="file"; filename="a.csv"\r\nContent-Type: text/csv\r\n\r\na,b');
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ message: 'The upload form is damaged or incomplete' });
  });

  test('a database failure returns a generic 500', async () => {
    jest.spyOn(Report, 'create').mockRejectedValue(new Error('secret db detail'));
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    const res = await upload(PEOPLE_CSV);
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ message: 'Internal server error' });
    expect(log).toHaveBeenCalledTimes(1);
  });
});

// Saves a report directly, without an upload.
function saveReport(fields) {
  return Report.create({ filename: 'a.csv', rowCount: 1, columnCount: 1, qualityScore: 100, ...fields });
}

const UNKNOWN_ID = '0123456789abcdef01234567';

describe('GET /api/reports', () => {
  test('no reports gives an empty list', async () => {
    const res = await request(app).get('/api/reports');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ items: [], total: 0 });
  });

  test('lists newest first, with only the summary fields', async () => {
    await saveReport({ filename: 'old.csv', uploadedAt: new Date('2024-01-01') });
    await saveReport({ filename: 'new.csv', uploadedAt: new Date('2024-03-01') });
    await saveReport({ filename: 'middle.csv', uploadedAt: new Date('2024-02-01') });

    const res = await request(app).get('/api/reports');
    expect(res.body.total).toBe(3);
    expect(res.body.items.map((item) => item.filename)).toEqual(['new.csv', 'middle.csv', 'old.csv']);
    expect(Object.keys(res.body.items[0]).sort()).toEqual([
      '_id',
      'columnCount',
      'filename',
      'qualityScore',
      'rowCount',
      'uploadedAt',
    ]);
  });
});

describe('GET /api/reports/stats', () => {
  test('no reports gives zero and nulls', async () => {
    const res = await request(app).get('/api/reports/stats');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      totalReports: 0,
      averageQualityScore: null,
      lowestQualityScore: null,
      highestQualityScore: null,
    });
  });

  test('matches a hand calculation', async () => {
    for (const qualityScore of [100, 75, 62]) await saveReport({ qualityScore });
    const res = await request(app).get('/api/reports/stats');
    // (100 + 75 + 62) / 3 = 79
    expect(res.body).toEqual({
      totalReports: 3,
      averageQualityScore: 79,
      lowestQualityScore: 62,
      highestQualityScore: 100,
    });
  });

  test('rounds the average to 1 decimal', async () => {
    for (const qualityScore of [100, 100, 50]) await saveReport({ qualityScore });
    const res = await request(app).get('/api/reports/stats');
    // 250 / 3 = 83.333...
    expect(res.body.averageQualityScore).toBe(83.3);
  });
});

describe('GET and DELETE /api/reports/:id', () => {
  test('returns the same report the upload returned', async () => {
    const created = await upload(PEOPLE_CSV);
    const res = await request(app).get(`/api/reports/${created.body._id}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual(created.body);
  });

  test('deletes only the chosen report, then returns 404 for it', async () => {
    const kept = await saveReport({ filename: 'keep.csv' });
    const url = `/api/reports/${(await saveReport())._id}`;

    const res = await request(app).delete(url);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ message: 'Report deleted' });

    expect((await request(app).get(url)).status).toBe(404);
    expect((await request(app).delete(url)).status).toBe(404);
    expect(await Report.exists({ _id: kept._id })).toBeTruthy();
  });

  test.each([
    ['get', 'nope', 400, 'Invalid report id'],
    ['get', 'twelve-chars', 400, 'Invalid report id'],
    ['get', UNKNOWN_ID, 404, 'Report not found'],
    ['delete', 'nope', 400, 'Invalid report id'],
    ['delete', UNKNOWN_ID, 404, 'Report not found'],
  ])('%s %s returns %i', async (method, id, status, message) => {
    const res = await request(app)[method](`/api/reports/${id}`);
    expect(res.status).toBe(status);
    expect(res.body).toEqual({ message });
  });

  test('a database failure returns a generic 500', async () => {
    jest.spyOn(Report, 'findById').mockImplementation(() => {
      throw new Error('secret db detail');
    });
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const res = await request(app).get(`/api/reports/${UNKNOWN_ID}`);
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ message: 'Internal server error' });
  });
});

describe('GET /api/reports/:id/export', () => {
  test('JSON download has the full report without Mongo fields', async () => {
    const { _id, __v, ...report } = (await upload(PEOPLE_CSV)).body;
    const res = await request(app).get(`/api/reports/${_id}/export?format=json`);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/^application\/json/);
    expect(res.headers['content-disposition']).toBe('attachment; filename=people.json');
    expect(res.body).toEqual(report);
  });

  test('CSV download has one row per column', async () => {
    const { _id } = (await upload(PEOPLE_CSV)).body;
    const res = await request(app).get(`/api/reports/${_id}/export?format=csv`);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/^text\/csv/);
    expect(res.headers['content-disposition']).toBe('attachment; filename=people.csv');
    expect(res.text).toBe(
      'column,type,missingCount,missingPct,uniqueCount,inconsistentCount,min,max,mean,median\n' +
        'name,text,0,0,2,0,,,,\n' +
        'age,number,1,33.33,1,0,30,30,30,30\n'
    );
  });

  test('a file name with a space is quoted', async () => {
    const { _id } = await saveReport({ filename: 'my sales.csv' });
    const res = await request(app).get(`/api/reports/${_id}/export?format=csv`);
    expect(res.headers['content-disposition']).toBe('attachment; filename="my sales.csv"');
  });

  test('an awkward file name cannot break the header', async () => {
    const { _id } = await saveReport({ filename: 'Résumé "1"\r\nX-Bad: yes.csv' });
    const res = await request(app).get(`/api/reports/${_id}/export?format=json`);
    expect(res.status).toBe(200);
    expect(res.headers['x-bad']).toBeUndefined();
    expect(res.headers['content-disposition']).toMatch(/^attachment; filename=/);
    // The encoded copy of the name that browsers use keeps the accents.
    expect(res.headers['content-disposition']).toContain("filename*=UTF-8''R%C3%A9sum%C3%A9");
  });

  test.each(['', '?format=xml', '?format=JSON', '?format=csv&format=json'])(
    'query "%s" returns 400',
    async (query) => {
      const { _id } = await saveReport();
      const res = await request(app).get(`/api/reports/${_id}/export${query}`);
      expect(res.status).toBe(400);
      expect(res.body).toEqual({ message: 'Format must be "json" or "csv"' });
    }
  );

  test.each([
    ['nope', 400],
    [UNKNOWN_ID, 404],
  ])('id %s returns %i', async (id, status) => {
    const res = await request(app).get(`/api/reports/${id}/export?format=csv`);
    expect(res.status).toBe(status);
  });
});
