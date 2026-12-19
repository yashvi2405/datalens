// Streams a CSV file from disk and hands its rows to the profiler. No calculations here.
const fs = require('fs');
const { pipeline } = require('stream/promises');
const { parse } = require('csv-parse');
const { profileRows } = require('./profiler');

// Returns the report data for a CSV file (everything except filename and uploadedAt).
// With no usable header, columnCount is 0. With no data rows, rowCount is 0. The caller decides what to do.
async function profileCsv(filePath) {
  let headers = null;
  let headerRejected = false;
  const rows = [];
  let wrongLengthCount = 0;
  // Line numbers, not a counter: the parser can report the same broken line more than once.
  const rejectedLines = new Set();

  const parser = parse({
    bom: true, // Excel adds an invisible marker that would end up in the first header name.
    skip_empty_lines: true, // Empty lines are not rows.
    relax_column_count: true, // Let rows of the wrong length through so we can count them.
    skip_records_with_error: true, // Skip rows with broken quotes instead of stopping.
  });
  parser.on('skip', (err) => {
    // No records read yet means the header itself is broken.
    if (err.records === 0) headerRejected = true;
    rejectedLines.add(err.lines);
  });

  // pipeline passes on errors from any stage, such as a file that can't be read.
  await pipeline(fs.createReadStream(filePath), parser, async (records) => {
    for await (const record of records) {
      if (headers === null) headers = record;
      // Malformed: a different number of fields from the header. Excluded from everything else.
      else if (record.length !== headers.length) wrongLengthCount += 1;
      else rows.push(record);
    }
  });

  const malformedRowCount = wrongLengthCount + rejectedLines.size;
  // A null character means the file is not text, such as an image renamed to .csv.
  const isBinary = headers?.some((name) => name.includes('\0'));
  // Without its header, the first data row would be mistaken for one, so report no columns.
  if (headers === null || headerRejected || isBinary) return profileRows([], [], malformedRowCount);
  return profileRows(headers, rows, malformedRowCount);
}

module.exports = { profileCsv };
