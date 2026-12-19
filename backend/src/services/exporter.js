// Turns a report into a downloadable string. Pure functions: no database, no HTTP.

// The CSV header, and the order of the fields in each row.
const CSV_FIELDS = [
  'column',
  'type',
  'missingCount',
  'missingPct',
  'uniqueCount',
  'inconsistentCount',
  'min',
  'max',
  'mean',
  'median',
];

// null and undefined become an empty cell. Values containing a comma, quote or line break
// are wrapped in double quotes, with inner quotes doubled: say "hi" -> "say ""hi""".
// Text starting with =, +, - or @ gets a leading apostrophe, so Excel shows it instead of running it
// as a formula. Numbers are left alone, so -1.5 stays -1.5.
function escapeCsvValue(value) {
  if (value === null || value === undefined) return '';
  const isFormula = typeof value === 'string' && /^[=+\-@]/.test(value);
  const text = isFormula ? `'${value}` : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

// One header row, then one row per column of the report.
function reportToCsv(report) {
  const rows = report.columns.map((column) => {
    // The export calls the column's name "column".
    const record = { ...column, column: column.name };
    return CSV_FIELDS.map((field) => escapeCsvValue(record[field])).join(',');
  });
  return `${[CSV_FIELDS.join(','), ...rows].join('\n')}\n`;
}

// The full report without Mongo's internal fields. Expects a plain object, not a Mongoose document.
function reportToJson(report) {
  const { _id, __v, ...data } = report;
  return JSON.stringify(data, null, 2);
}

module.exports = { escapeCsvValue, reportToCsv, reportToJson };
