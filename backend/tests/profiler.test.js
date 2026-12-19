const fs = require('fs');
const os = require('os');
const path = require('path');
const { profileCsv } = require('../src/services/csvReader');
const {
  isMissing,
  isNumber,
  isDate,
  detectType,
  numericStats,
  numberDistribution,
  topValues,
  countDuplicates,
  qualityScore,
  profileColumn,
  uniqueHeaders,
  profileRows,
} = require('../src/services/profiler');

// Builds a column with `numberCount` numbers followed by `textCount` words.
function mixedColumn(numberCount, textCount) {
  return [
    ...Array.from({ length: numberCount }, (_, i) => String(i + 1)),
    ...Array.from({ length: textCount }, () => 'oops'),
  ];
}

describe('value rules', () => {
  test.each(['', '   ', 'NA', 'n/a', 'null', 'NULL', 'NaN', ' na '])('%j is missing', (value) => {
    expect(isMissing(value)).toBe(true);
  });

  test.each(['0', '-', 'none', 'nan1'])('%j is not missing', (value) => {
    expect(isMissing(value)).toBe(false);
  });

  test.each(['5', '-5', '3.14', '007', ' 42 '])('%j is a number', (value) => {
    expect(isNumber(value)).toBe(true);
  });

  test.each(['1.', '.5', '+5', '1e5', '1,000', '$5', '--5', '5 6'])('%j is not a number', (value) => {
    expect(isNumber(value)).toBe(false);
  });

  test.each(['2024-01-31', '01/31/2024', '2024-01-31T10:00:00Z'])('%j is a date', (value) => {
    expect(isDate(value)).toBe(true);
  });

  test.each(['2024', 'well-known', '2024-13-45', 'Jan 5 2024'])('%j is not a date', (value) => {
    expect(isDate(value)).toBe(false);
  });

  // Known limitation of the rule: Date.parse accepts some IDs.
  test('an ID such as "Item-1" passes the date rule', () => {
    expect(isDate('Item-1')).toBe(true);
  });
});

describe('detectType', () => {
  test('85% numbers is text', () => {
    expect(detectType(mixedColumn(17, 3))).toBe('text');
  });

  test('exactly 90% numbers is number', () => {
    expect(detectType(mixedColumn(9, 1))).toBe('number');
  });

  test('95% numbers is number', () => {
    expect(detectType(mixedColumn(19, 1))).toBe('number');
  });

  test('exactly 90% dates is date', () => {
    expect(detectType([...Array(9).fill('2024-01-31'), 'oops'])).toBe('date');
  });

  test('negative numbers do not count as dates', () => {
    // 80% numbers and 20% dates: neither type reaches 90%.
    expect(detectType([...Array(8).fill('-5'), ...Array(2).fill('2024-01-31')])).toBe('text');
  });

  test('no values is text', () => {
    expect(detectType([])).toBe('text');
  });
});

describe('numericStats', () => {
  test('odd count uses the middle value and sorts numerically', () => {
    expect(numericStats([10, 9, 2])).toEqual({ min: 2, max: 10, mean: 7, median: 9 });
  });

  test('even count averages the two middle values', () => {
    expect(numericStats([4, 1, 3, 2])).toEqual({ min: 1, max: 4, mean: 2.5, median: 2.5 });
  });

  test('rounds to 4 decimals', () => {
    expect(numericStats([1, 1, 2]).mean).toBe(1.3333);
  });

  test('no numbers gives nulls', () => {
    expect(numericStats([])).toEqual({ min: null, max: null, mean: null, median: null });
  });
});

describe('distributions', () => {
  test('10 equal bins, with edge values in the higher bin and the maximum in the last', () => {
    const bins = numberDistribution([0, 5, 10, 95, 100]);
    expect(bins).toHaveLength(10);
    expect(bins[0]).toEqual({ binStart: 0, binEnd: 10, count: 2 });
    expect(bins[1]).toEqual({ binStart: 10, binEnd: 20, count: 1 });
    expect(bins[9]).toEqual({ binStart: 90, binEnd: 100, count: 2 });
  });

  test('min equals max gives one bin', () => {
    expect(numberDistribution([7, 7, 7])).toEqual([{ binStart: 7, binEnd: 7, count: 3 }]);
  });

  test('top values sort by count, then value', () => {
    expect(topValues(['b', 'c', 'a', 'c', 'b', 'd'])).toEqual([
      { value: 'b', count: 2 },
      { value: 'c', count: 2 },
      { value: 'a', count: 1 },
      { value: 'd', count: 1 },
    ]);
  });

  test('top values keeps at most 10', () => {
    expect(topValues(Array.from({ length: 15 }, (_, i) => `v${i}`))).toHaveLength(10);
  });
});

describe('countDuplicates', () => {
  test('counts every repeat after the first', () => {
    expect(countDuplicates([['a', '1'], ['a', '1'], ['b', '1'], ['a', '1']])).toBe(2);
  });

  test('does not confuse rows whose joined text matches', () => {
    expect(countDuplicates([['a,b', 'c'], ['a', 'b,c']])).toBe(0);
  });
});

describe('qualityScore', () => {
  test('matches a hand calculation', () => {
    // 4 of 40 cells missing = 10%, 2 of 10 rows duplicated = 20%: 100 - 5 - 10 = 85
    const totals = { rowCount: 10, columnCount: 4, missingCellCount: 4, duplicateRowCount: 2 };
    expect(qualityScore(totals)).toBe(85);
  });

  test('rounds to 1 decimal', () => {
    // 1 of 3 cells missing = 33.33%: 100 - 16.67 = 83.3
    const totals = { rowCount: 3, columnCount: 1, missingCellCount: 1, duplicateRowCount: 0 };
    expect(qualityScore(totals)).toBe(83.3);
  });

  test('no rows does not divide by zero', () => {
    const totals = { rowCount: 0, columnCount: 2, missingCellCount: 0, duplicateRowCount: 0 };
    expect(qualityScore(totals)).toBe(100);
  });
});

describe('profileColumn', () => {
  test('95% numbers counts the odd one out as inconsistent and leaves it out of the stats', () => {
    const column = profileColumn('n', mixedColumn(19, 1));
    expect(column).toMatchObject({ type: 'number', inconsistentCount: 1, min: 1, max: 19, mean: 10 });
  });

  test('85% numbers is text, with no inconsistent values or stats', () => {
    const column = profileColumn('n', mixedColumn(17, 3));
    expect(column).toMatchObject({ type: 'text', inconsistentCount: 0, min: null, mean: null });
    expect(column.distribution[0]).toEqual({ value: 'oops', count: 3 });
  });

  test('missing values are excluded from type, uniqueness and stats', () => {
    const column = profileColumn('n', ['1', '', 'NA', 'null', '2', '2']);
    expect(column).toMatchObject({
      type: 'number',
      missingCount: 3,
      missingPct: 50,
      uniqueCount: 2,
      inconsistentCount: 0,
      mean: 1.6667,
    });
  });

  test('numbers too large for JavaScript are left out of the stats and bins', () => {
    const column = profileColumn('n', ['1', '3', '9'.repeat(400)]);
    expect(column).toMatchObject({ type: 'number', min: 1, max: 3, mean: 2, median: 2 });
    expect(column.distribution.reduce((total, bin) => total + bin.count, 0)).toBe(2);
  });

  test('date column', () => {
    const column = profileColumn('d', [...Array(9).fill('2024-01-31'), 'soon']);
    expect(column).toMatchObject({ type: 'date', inconsistentCount: 1, min: null, median: null });
    expect(column.distribution[0]).toEqual({ value: '2024-01-31', count: 9 });
  });

  test('all values missing', () => {
    expect(profileColumn('x', ['', 'NA'])).toEqual({
      name: 'x',
      type: 'text',
      missingCount: 2,
      missingPct: 100,
      uniqueCount: 0,
      inconsistentCount: 0,
      min: null,
      max: null,
      mean: null,
      median: null,
      distribution: [],
    });
  });
});

describe('uniqueHeaders', () => {
  test('trims names and numbers repeats', () => {
    expect(uniqueHeaders([' id ', 'id', 'name', 'id'])).toEqual(['id', 'id_2', 'name', 'id_3']);
  });

  test('never produces a name that is already used', () => {
    const names = uniqueHeaders(['id', 'id', 'id_2']);
    expect(new Set(names).size).toBe(3);
  });
});

describe('profileRows', () => {
  test('trims cells before comparing rows', () => {
    const report = profileRows(['a', 'b'], [['x', '1'], [' x ', '1 ']]);
    expect(report).toMatchObject({ rowCount: 2, columnCount: 2, duplicateRowCount: 1, qualityScore: 75 });
    expect(report.sampleRows[1]).toEqual({ a: 'x', b: '1' });
  });

  test('keeps only the first 20 sample rows', () => {
    const report = profileRows(['n'], Array.from({ length: 25 }, (_, i) => [String(i)]));
    expect(report.rowCount).toBe(25);
    expect(report.sampleRows).toHaveLength(20);
    expect(report.sampleRows[19]).toEqual({ n: '19' });
  });
});

describe('profileCsv', () => {
  let dir;

  beforeAll(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'datalens-'));
  });

  afterAll(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  function profileText(text) {
    const file = path.join(dir, 'input.csv');
    fs.writeFileSync(file, text);
    return profileCsv(file);
  }

  test('clean file', async () => {
    const report = await profileText('name,age,joined\nAna,30,2024-01-01\nBen,40,2024-02-01\n');
    expect(report).toMatchObject({
      rowCount: 2,
      columnCount: 3,
      malformedRowCount: 0,
      duplicateRowCount: 0,
      missingCellCount: 0,
      qualityScore: 100,
    });
    expect(report.columns.map((column) => column.type)).toEqual(['text', 'number', 'date']);
    expect(report.sampleRows[0]).toEqual({ name: 'Ana', age: '30', joined: '2024-01-01' });
  });

  test('missing values and duplicate rows', async () => {
    const report = await profileText('a,b\n1,\n2,NA\n3,null\n3,null\n');
    // 4 of 8 cells missing = 50%, 1 of 4 rows duplicated = 25%: 100 - 25 - 12.5 = 62.5
    expect(report).toMatchObject({ missingCellCount: 4, duplicateRowCount: 1, qualityScore: 62.5 });
  });

  test('single-row file', async () => {
    const report = await profileText('n\n5');
    expect(report).toMatchObject({ rowCount: 1, qualityScore: 100 });
    expect(report.columns[0]).toMatchObject({ min: 5, max: 5, mean: 5, median: 5 });
    expect(report.columns[0].distribution).toEqual([{ binStart: 5, binEnd: 5, count: 1 }]);
  });

  test('rows with too few or too many fields are malformed and excluded', async () => {
    const report = await profileText('a,b\n1,2\n99\n99,99,99\n3,4\n');
    expect(report).toMatchObject({ rowCount: 2, malformedRowCount: 2 });
    expect(report.columns[0]).toMatchObject({ max: 3, uniqueCount: 2 });
  });

  test('a row with broken quotes counts once and does not stop the report', async () => {
    // Two bad quotes on one line make the parser report that line twice.
    const report = await profileText('a,b\n1,2\nx"y"z,3\n5,6\n');
    expect(report).toMatchObject({ rowCount: 2, malformedRowCount: 1 });
  });

  test('a quote that is never closed is malformed', async () => {
    const report = await profileText('a,b\n1,2\n"x,3\n');
    expect(report).toMatchObject({ rowCount: 1, malformedRowCount: 1 });
  });

  test('empty lines are skipped and not malformed', async () => {
    const report = await profileText('a,b\r\n\r\n1,2\r\n\r\n3,4\r\n\r\n');
    expect(report).toMatchObject({ rowCount: 2, malformedRowCount: 0 });
  });

  test('quoted commas and line breaks stay inside one cell', async () => {
    const report = await profileText('a,b\n"x, y","line 1\nline 2"\n');
    expect(report.sampleRows).toEqual([{ a: 'x, y', b: 'line 1\nline 2' }]);
  });

  test('a byte-order mark is not part of the first header', async () => {
    const report = await profileText('\uFEFFid,name\n1,Ana\n');
    expect(report.columns[0].name).toBe('id');
  });

  test('empty file has no columns', async () => {
    expect(await profileText('')).toMatchObject({ rowCount: 0, columnCount: 0, columns: [] });
  });

  test('header-only file has no rows', async () => {
    const report = await profileText('a,b\n');
    expect(report).toMatchObject({ rowCount: 0, columnCount: 2 });
    expect(report.columns[0]).toMatchObject({ type: 'text', missingPct: 0 });
  });

  test('a broken header is not replaced by the first data row', async () => {
    const report = await profileText('a"x,b\n1,2\n3,4\n');
    expect(report).toMatchObject({ rowCount: 0, columnCount: 0 });
  });

  test('a file that does not exist rejects', async () => {
    await expect(profileCsv(path.join(dir, 'nope.csv'))).rejects.toThrow('ENOENT');
  });
});
