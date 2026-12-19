// Routes for /api/reports. No logic here.
const express = require('express');
const { uploadCsv } = require('../middleware/upload');
const {
  createReport,
  listReports,
  getStats,
  getReport,
  exportReport,
  deleteReport,
} = require('../controllers/reports.controller');

const reportsRouter = express.Router();

reportsRouter.post('/', uploadCsv, createReport);
reportsRouter.get('/', listReports);
// Must come before /:id, or Express would treat "stats" as a report id.
reportsRouter.get('/stats', getStats);
reportsRouter.get('/:id', getReport);
reportsRouter.get('/:id/export', exportReport);
reportsRouter.delete('/:id', deleteReport);

module.exports = { reportsRouter };
