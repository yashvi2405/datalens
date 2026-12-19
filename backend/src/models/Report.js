// One saved data quality report. The CSV's rows are not stored, apart from a small sample.
const mongoose = require('mongoose');

const { Schema } = mongoose;

const columnSchema = new Schema(
  {
    name: String,
    // "type" is a special word in Mongoose, so a field called type has to be written this way.
    type: { type: String, enum: ['number', 'date', 'text'] },
    missingCount: Number,
    missingPct: Number,
    uniqueCount: Number,
    inconsistentCount: Number,
    // null when the column has no numeric values.
    min: Number,
    max: Number,
    mean: Number,
    median: Number,
    // Number columns: [{ binStart, binEnd, count }]. Date and text columns: [{ value, count }].
    distribution: Schema.Types.Mixed,
  },
  { _id: false }
);

const reportSchema = new Schema({
  filename: { type: String, required: true, maxlength: 255 },
  uploadedAt: { type: Date, default: Date.now },
  rowCount: { type: Number, required: true, min: 0 },
  columnCount: { type: Number, required: true, min: 1 },
  malformedRowCount: { type: Number, default: 0 },
  duplicateRowCount: { type: Number, default: 0 },
  missingCellCount: { type: Number, default: 0 },
  qualityScore: { type: Number, min: 0, max: 100 },
  columns: [columnSchema],
  // Up to 20 rows. The keys are the CSV's own headers, so the shape can't be fixed here.
  sampleRows: [Schema.Types.Mixed],
});

// The report list is sorted newest first.
reportSchema.index({ uploadedAt: -1 });

const Report = mongoose.model('Report', reportSchema);

module.exports = { Report };
