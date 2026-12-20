// Accepts one CSV file per request and saves it to uploads/tmp.
// Whoever handles the request next must delete the file.
const path = require('path');
const multer = require('multer');
const { AppError } = require('../utils/AppError');

const UPLOAD_DIR = path.join(__dirname, '../../uploads/tmp');
const MAX_UPLOAD_MB = Number(process.env.MAX_UPLOAD_MB) || 5;
// Browsers disagree on the type of a .csv file, so accept the ones they really send.
const CSV_MIME_TYPES = ['text/csv', 'application/vnd.ms-excel', 'application/octet-stream'];
// Matches the Report schema's filename limit.
const MAX_FILENAME_LENGTH = 255;

// Multer calls this before writing anything to disk, so a rejected file is never saved.
function checkFile(req, file, cb) {
  const isCsv =
    path.extname(file.originalname).toLowerCase() === '.csv' &&
    CSV_MIME_TYPES.includes(file.mimetype);
  if (!isCsv) return cb(new AppError(415, 'Only .csv files are accepted'));
  if (file.originalname.length > MAX_FILENAME_LENGTH) {
    return cb(new AppError(400, `File name is longer than ${MAX_FILENAME_LENGTH} characters`));
  }
  cb(null, true);
}

// "dest" saves to disk under a random name, so the user's file name is never used as a path.
const receiveFile = multer({
  dest: UPLOAD_DIR,
  limits: { fileSize: MAX_UPLOAD_MB * 1024 * 1024 },
  fileFilter: checkFile,
  defParamCharset: 'utf8', // Keeps names such as résumé.csv readable.
}).single('file');

// Turns upload errors into AppErrors. Anything unrecognised, such as a full disk, stays a 500.
function toAppError(err) {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return new AppError(413, `File is larger than ${MAX_UPLOAD_MB} MB`);
    }
    if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      return new AppError(400, 'Send exactly one file, in a form field named "file"');
    }
    return new AppError(400, err.message);
  }
  // Multer passes on plain Errors from its form parser when the request body is damaged.
  if (/malformed|boundary not found|unexpected end of/i.test(err.message)) {
    return new AppError(400, 'The upload form is damaged or incomplete');
  }
  return err;
}

function uploadCsv(req, res, next) {
  receiveFile(req, res, (err) => next(err ? toAppError(err) : undefined));
}

module.exports = { uploadCsv, UPLOAD_DIR };
