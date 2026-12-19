// Request and response handling for reports. Errors are thrown; errorHandler.js sends them.
const fs = require('fs/promises');
const path = require('path');
const mongoose = require('mongoose');
const { Report } = require('../models/Report');
const { profileCsv } = require('../services/csvReader');
const { reportToCsv, reportToJson } = require('../services/exporter');
const { AppError } = require('../utils/AppError');

const SUMMARY_FIELDS = 'filename uploadedAt rowCount columnCount qualityScore';

// Without this check, a badly formed id would make Mongoose throw, which would become a 500.
// isValidObjectId is not used because it also accepts any 12-character string.
function requireValidId(id) {
  if (!mongoose.isObjectIdOrHexString(id)) throw new AppError(400, 'Invalid report id');
}

// Loads one report as a plain object, or throws a 400 or 404.
async function findReport(id) {
  requireValidId(id);
  const report = await Report.findById(id).lean();
  if (!report) throw new AppError(404, 'Report not found');
  return report;
}

// A failed cleanup is logged but must not replace the response the user should get.
async function deleteTempFile(filePath) {
  try {
    await fs.rm(filePath, { force: true });
  } catch (err) {
    console.error('Could not delete temporary upload:', err);
  }
}

// POST /api/reports. uploadCsv has already saved the file and set req.file.
async function createReport(req, res) {
  if (!req.file) throw new AppError(400, 'No file uploaded');

  let report;
  try {
    const { path: filePath, originalname: filename, size } = req.file;
    if (filename.length > 255) throw new AppError(400, 'File name is longer than 255 characters');
    if (size === 0) throw new AppError(400, 'The file is empty');

    const profile = await profileCsv(filePath);
    if (profile.columnCount === 0) throw new AppError(400, 'The file has no readable header row');
    if (profile.rowCount === 0) throw new AppError(400, 'The file has no valid data rows');

    report = await Report.create({ filename, ...profile });
  } finally {
    // Runs on success and on every error above.
    await deleteTempFile(req.file.path);
  }
  // Respond after the cleanup, so the temporary file is gone by the time the user hears back.
  res.status(201).json(report);
}

// GET /api/reports. Newest first, with only the summary fields (and _id) read from the database.
async function listReports(req, res) {
  const items = await Report.find().select(SUMMARY_FIELDS).sort({ uploadedAt: -1 }).lean();
  res.json({ items, total: items.length });
}

// GET /api/reports/stats. MongoDB does the calculation, so no reports are loaded here.
async function getStats(req, res) {
  const [stats] = await Report.aggregate([
    {
      $group: {
        _id: null, // One group containing every report.
        totalReports: { $sum: 1 },
        averageQualityScore: { $avg: '$qualityScore' },
        lowestQualityScore: { $min: '$qualityScore' },
        highestQualityScore: { $max: '$qualityScore' },
      },
    },
    // Drop _id and round the average to 1 decimal, like the scores themselves.
    { $set: { averageQualityScore: { $round: ['$averageQualityScore', 1] } } },
    { $unset: '_id' },
  ]);

  // With no reports there is no group, so the result is empty.
  res.json(
    stats || {
      totalReports: 0,
      averageQualityScore: null,
      lowestQualityScore: null,
      highestQualityScore: null,
    }
  );
}

// GET /api/reports/:id
async function getReport(req, res) {
  res.json(await findReport(req.params.id));
}

// GET /api/reports/:id/export?format=json|csv
async function exportReport(req, res) {
  const { format } = req.query;
  if (format !== 'json' && format !== 'csv') {
    throw new AppError(400, 'Format must be "json" or "csv"');
  }

  const report = await findReport(req.params.id);
  const content = format === 'json' ? reportToJson(report) : reportToCsv(report);

  // people.csv -> people.json or people.csv
  const baseName = path.parse(report.filename).name;
  // attachment() makes the browser download the file, sets the content type from the extension,
  // and encodes unsafe characters in the name.
  res.attachment(`${baseName}.${format}`).send(content);
}

// DELETE /api/reports/:id
async function deleteReport(req, res) {
  requireValidId(req.params.id);
  const report = await Report.findByIdAndDelete(req.params.id);
  if (!report) throw new AppError(404, 'Report not found');
  res.json({ message: 'Report deleted' });
}

module.exports = { createReport, listReports, getStats, getReport, exportReport, deleteReport };
