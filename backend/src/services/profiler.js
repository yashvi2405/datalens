// CSV profiling rules. Pure functions: no database, no HTTP.

const MISSING_TOKENS = new Set(['', 'na', 'n/a', 'null', 'nan']);
const NUMBER_REGEX = /^-?\d+(\.\d+)?$/;
const TYPE_THRESHOLD = 0.9;
const BIN_COUNT = 10;
const TOP_VALUES = 10;
const MAX_SAMPLE_ROWS = 20;
// JavaScript turns numbers above about 1.8e308 into Infinity. Stopping lower leaves room to add them up.
const MAX_NUMBER = 1e300;

function round(value, decimals) {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

// Missing: after trimming, the empty string or NA, N/A, null, NaN in any letter case.
function isMissing(value) {
  return MISSING_TOKENS.has(value.trim().toLowerCase());
}

// Number: digits with an optional minus sign and decimals. So "1e5", "+5" and "1,000" are not numbers.
function isNumber(value) {
  return NUMBER_REGEX.test(value.trim());
}

// Date: contains a digit and a "-" or "/", and Date.parse accepts it.
// Date.parse is lenient: it also accepts some non-dates such as "Item-1".
function isDate(value) {
  return /\d/.test(value) && /[-/]/.test(value) && !Number.isNaN(Date.parse(value));
}

// Each value has exactly one type. Numbers are checked first, so "-5" is never counted as a date.
function classify(value) {
  if (isNumber(value)) return 'number';
  if (isDate(value)) return 'date';
  return 'text';
}

// Column type, from its non-missing values:
// 1. at least 90% numbers -> number; 2. otherwise at least 90% dates -> date;
// 3. otherwise text; 4. no values at all -> text.
function detectType(values) {
  if (values.length === 0) return 'text';

  const counts = { number: 0, date: 0, text: 0 };
  for (const value of values) counts[classify(value)] += 1;

  if (counts.number / values.length >= TYPE_THRESHOLD) return 'number';
  if (counts.date / values.length >= TYPE_THRESHOLD) return 'date';
  return 'text';
}

// min, max, mean, median rounded to 4 decimals. All null if there are no numbers.
function numericStats(numbers) {
  if (numbers.length === 0) return { min: null, max: null, mean: null, median: null };

  const sorted = [...numbers].sort((a, b) => a - b);
  const sum = sorted.reduce((total, n) => total + n, 0);
  const middle = Math.floor(sorted.length / 2);
  // Even count: average the two middle values.
  const median =
    sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle];

  return {
    min: round(sorted[0], 4),
    max: round(sorted[sorted.length - 1], 4),
    mean: round(sum / sorted.length, 4),
    median: round(median, 4),
  };
}

// 10 equal-width bins from min to max. A value goes into bin floor((value - min) / width),
// and the maximum goes into the last bin. If min equals max, one bin holds everything.
function numberDistribution(numbers) {
  if (numbers.length === 0) return [];

  let min = numbers[0];
  let max = numbers[0];
  for (const n of numbers) {
    if (n < min) min = n;
    if (n > max) max = n;
  }
  if (min === max) return [{ binStart: min, binEnd: max, count: numbers.length }];

  const width = (max - min) / BIN_COUNT;
  const bins = Array.from({ length: BIN_COUNT }, (_, i) => ({
    binStart: min + i * width,
    binEnd: i === BIN_COUNT - 1 ? max : min + (i + 1) * width,
    count: 0,
  }));
  for (const n of numbers) {
    const index = Math.min(Math.floor((n - min) / width), BIN_COUNT - 1);
    bins[index].count += 1;
  }
  return bins;
}

// The 10 most common values: count descending, then value ascending for ties.
function topValues(values) {
  const counts = new Map();
  for (const value of values) counts.set(value, (counts.get(value) || 0) + 1);

  return [...counts]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count || (a.value < b.value ? -1 : 1))
    .slice(0, TOP_VALUES);
}

// Counts rows that exactly match an earlier row.
// The Set holds one key per unique row, so memory grows with the number of unique rows.
function countDuplicates(rows) {
  const seen = new Set();
  let duplicates = 0;
  for (const row of rows) {
    const key = JSON.stringify(row);
    if (seen.has(key)) duplicates += 1;
    else seen.add(key);
  }
  return duplicates;
}

// missingPct   = totalCells > 0 ? missingCellCount / totalCells * 100 : 0   (totalCells = rowCount * columnCount)
// duplicatePct = rowCount > 0 ? duplicateRowCount / rowCount * 100 : 0
// qualityScore = clamp(100 - 0.5 * missingPct - 0.5 * duplicatePct, 0, 100), rounded to 1 decimal
function qualityScore({ rowCount, columnCount, missingCellCount, duplicateRowCount }) {
  const totalCells = rowCount * columnCount;
  const missingPct = totalCells > 0 ? (missingCellCount / totalCells) * 100 : 0;
  const duplicatePct = rowCount > 0 ? (duplicateRowCount / rowCount) * 100 : 0;
  const score = 100 - 0.5 * missingPct - 0.5 * duplicatePct;
  return round(Math.min(100, Math.max(0, score)), 1);
}

// Profiles one column. Cells must already be trimmed.
function profileColumn(name, cells) {
  // Missing cells are excluded from type detection, statistics and uniqueness.
  const values = cells.filter((cell) => !isMissing(cell));
  const missingCount = cells.length - values.length;
  const type = detectType(values);
  // Numbers too large to calculate with are left out of the statistics and bins.
  const numbers =
    type === 'number'
      ? values.filter(isNumber).map(Number).filter((n) => Math.abs(n) <= MAX_NUMBER)
      : [];

  return {
    name,
    type,
    missingCount,
    missingPct: cells.length > 0 ? round((missingCount / cells.length) * 100, 2) : 0,
    uniqueCount: new Set(values).size,
    // Values that don't match the column's type. Always 0 for text columns.
    inconsistentCount:
      type === 'text' ? 0 : values.filter((value) => classify(value) !== type).length,
    ...numericStats(numbers),
    distribution: type === 'number' ? numberDistribution(numbers) : topValues(values),
  };
}

// Trims header names and makes repeats unique: id, id -> id, id_2.
function uniqueHeaders(headers) {
  const used = new Set();
  return headers.map((header) => {
    const base = header.trim();
    let name = base;
    for (let n = 2; used.has(name); n += 1) name = `${base}_${n}`;
    used.add(name);
    return name;
  });
}

// Builds the report from arrays. rows must contain only valid (non-malformed) rows.
function profileRows(headers, rows, malformedRowCount = 0) {
  const names = uniqueHeaders(headers);
  const trimmed = rows.map((row) => row.map((cell) => cell.trim()));
  const columns = names.map((name, i) => profileColumn(name, trimmed.map((row) => row[i])));

  const totals = {
    rowCount: trimmed.length,
    columnCount: names.length,
    duplicateRowCount: countDuplicates(trimmed),
    missingCellCount: columns.reduce((total, column) => total + column.missingCount, 0),
  };

  return {
    ...totals,
    malformedRowCount,
    qualityScore: qualityScore(totals),
    columns,
    // First 20 valid rows as { header: value } objects.
    sampleRows: trimmed
      .slice(0, MAX_SAMPLE_ROWS)
      .map((row) => Object.fromEntries(names.map((name, i) => [name, row[i]]))),
  };
}

module.exports = {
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
};
