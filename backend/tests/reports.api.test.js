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
  ])('%s returns 400', async (_name, content, message) => {
    const res = await upload(content);
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ message });
    expect(await Report.countDocuments()).toBe(0);
  });

  test('a file name over 255 characters returns 400', async () => {
    const res = await upload(PEOPLE_CSV, `${'a'.repeat(252)}.csv`);
    expect(res.status).toBe(400);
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
