// Cards with the main numbers of one report.
import { formatNumber } from '../utils/format.js';
import { QualityScore } from './QualityScore.jsx';

export function ReportSummary({ report }) {
  return (
    <dl className="cards">
      <div className="card">
        <dt>Quality score</dt>
        <dd>
          <QualityScore score={report.qualityScore} />
        </dd>
      </div>
      <div className="card">
        <dt>Rows</dt>
        <dd>{formatNumber(report.rowCount)}</dd>
      </div>
      <div className="card">
        <dt>Columns</dt>
        <dd>{formatNumber(report.columnCount)}</dd>
      </div>
      <div className="card">
        <dt>Duplicate rows</dt>
        <dd>{formatNumber(report.duplicateRowCount)}</dd>
      </div>
      <div className="card">
        <dt>Malformed rows</dt>
        <dd>{formatNumber(report.malformedRowCount)}</dd>
      </div>
    </dl>
  );
}
