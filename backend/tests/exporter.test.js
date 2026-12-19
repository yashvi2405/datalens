const { parse } = require('csv-parse/sync');
const { escapeCsvValue, reportToCsv, reportToJson } = require('../src/services/exporter');
const { profileRows } = require('../src/services/profiler');

const HEADER =
  'column,type,missingCount,missingPct,uniqueCount,inconsistentCount,min,max,mean,median';

describe('escapeCsvValue', () => {
  test.each([
    ['plain text', 'plain', 'plain'],
    ['a comma', 'a,b', '"a,b"'],
    ['quotes', 'say "hi"', '"say ""hi"""'],
    ['a line break', 'a\nb', '"a\nb"'],
    ['a Windows line break', 'a\r\nb', '"a\r\nb"'],
    ['null', null, ''],
    ['undefined', undefined, ''],
    ['zero', 0, '0'],
    ['a negative decimal', -1.5, '-1.5'],
    ['text starting with =', '=1+1', "'=1+1"],
    ['text starting with +', '+1', "'+1"],
    ['text starting with -', '-1+1', "'-1+1"],
    ['text starting with @', '@SUM(A1)', "'@SUM(A1)"],
    ['a formula with a comma', '=A1,B1', '"\'=A1,B1"'],
    ['= later in the text', 'a=b', 'a=b'],
  ])('%s', (_name, value, expected) => {
    expect(escapeCsvValue(value)).toBe(expected);
  });
});

describe('reportToCsv', () => {
  test('writes the header, then one row per column, with null as an empty cell', () => {
    const report = profileRows(['age', 'city'], [['30', 'Pune'], ['40', '']]);
    expect(reportToCsv(report)).toBe(
      `${HEADER}\nage,number,0,0,2,0,30,40,35,35\ncity,text,1,50,1,0,,,,\n`
    );
  });

  test('awkward column names survive being read back by a CSV parser', () => {
    const names = ['a,b', 'say "hi"', 'line 1\nline 2'];
    const csv = reportToCsv(profileRows(names, [['1', '2', '3']]));
    const records = parse(csv, { columns: true });
    expect(records.map((record) => record.column)).toEqual(names);
  });
});

describe('reportToJson', () => {
  test('keeps the full report but drops _id and __v', () => {
    const report = { filename: 'people.csv', ...profileRows(['age'], [['30']]) };
    const json = reportToJson({ _id: 'abc123', __v: 0, ...report });
    expect(JSON.parse(json)).toEqual(report);
  });

  test('keeps a CSV column that happens to be named __v', () => {
    const json = reportToJson(profileRows(['__v'], [['1']]));
    expect(JSON.parse(json).sampleRows).toEqual([{ __v: '1' }]);
  });
});
