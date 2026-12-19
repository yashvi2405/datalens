// Request and response handling for reports. Errors are thrown; errorHandler.js sends them.
const fs = require('fs/promises');
const { Report } = require('../models/Report');
const { profileCsv } = require('../services/csvReader');
const { AppError } = require('../utils/AppError');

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

module.exports = { createReport };
