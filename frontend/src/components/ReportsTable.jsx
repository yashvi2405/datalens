// One row per saved report, with a link to open it and a button to delete it.
import { Link } from 'react-router-dom';
import { QualityScore } from './QualityScore.jsx';

export function ReportsTable({ reports, isDeleting, onDelete }) {
  return (
    // The wrapper lets a wide table scroll sideways on a small screen.
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>File</th>
            <th>Uploaded</th>
            <th className="number">Rows</th>
            <th className="number">Columns</th>
            <th className="number">Score</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {reports.map((report) => (
            <tr key={report._id}>
              <td className="file-name">
                <Link to={`/reports/${report._id}`}>{report.filename}</Link>
              </td>
              <td>{new Date(report.uploadedAt).toLocaleString()}</td>
              <td className="number">{report.rowCount}</td>
              <td className="number">{report.columnCount}</td>
              <td className="number">
                <QualityScore score={report.qualityScore} />
              </td>
              <td>
                <button
                  type="button"
                  className="secondary"
                  disabled={isDeleting}
                  aria-label={`Delete ${report.filename}`}
                  onClick={() => onDelete(report)}
                >
                  Delete
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
