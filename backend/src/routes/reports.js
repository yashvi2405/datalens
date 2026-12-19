// Routes for /api/reports. No logic here.
const express = require('express');
const { uploadCsv } = require('../middleware/upload');
const { createReport } = require('../controllers/reports.controller');

const reportsRouter = express.Router();

reportsRouter.post('/', uploadCsv, createReport);

module.exports = { reportsRouter };
