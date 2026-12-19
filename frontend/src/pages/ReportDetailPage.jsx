// One report: summary, columns, distribution chart, sample rows and downloads.
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { exportUrl, fetchReport, getApiError } from '../api/reports.js';
import { ColumnTable } from '../components/ColumnTable.jsx';
import { DistributionChart } from '../components/DistributionChart.jsx';
import { ErrorBox } from '../components/ErrorBox.jsx';
import { ReportSummary } from '../components/ReportSummary.jsx';
import { SampleRows } from '../components/SampleRows.jsx';
import { columnLabel } from '../utils/format.js';

export function ReportDetailPage() {
  const { id } = useParams(); // The :id part of the address.
  const [report, setReport] = useState(null);
  const [error, setError] = useState(null);
  // The position of the chosen column. Names can be blank, so they are not used here.
  const [columnIndex, setColumnIndex] = useState(0);

  useEffect(() => {
    // If the user leaves before the data arrives, ignore the result.
    let isCurrent = true;

    async function loadReport() {
      try {
        const loaded = await fetchReport(id);
        if (isCurrent) setReport(loaded);
      } catch (err) {
        if (isCurrent) setError(getApiError(err));
      }
    }

    loadReport();
    return () => {
      isCurrent = false;
    };
  }, [id]);

  // Covers a missing report, a bad address and a server that can't be reached.
  if (error) {
    return (
      <>
        <h1>Report</h1>
        <ErrorBox error={error} />
        <Link to="/reports">Back to reports</Link>
      </>
    );
  }
  if (!report) return <p role="status">Loading report...</p>;

  return (
    <>
      <h1 className="file-name">{report.filename}</h1>
      <p className="muted">Uploaded {new Date(report.uploadedAt).toLocaleString()}</p>
      <p className="downloads">
        <a href={exportUrl(id, 'json')} download>
          Download JSON
        </a>
        <a href={exportUrl(id, 'csv')} download>
          Download CSV
        </a>
      </p>
      <ReportSummary report={report} />

      <h2>Columns</h2>
      <ColumnTable columns={report.columns} />

      <h2>Distribution</h2>
      <div className="panel">
        <label>
          Column{' '}
          <select
            value={columnIndex}
            onChange={(event) => setColumnIndex(Number(event.target.value))}
          >
            {report.columns.map((column, index) => (
              <option key={index} value={index}>
                {columnLabel(column, index)}
              </option>
            ))}
          </select>
        </label>
        <p className="muted">
          {report.columns[columnIndex].type === 'number'
            ? 'How many values fall in each range.'
            : 'The most common values, up to 10.'}
        </p>
        <DistributionChart column={report.columns[columnIndex]} />
      </div>

      <h2>Sample rows</h2>
      <p className="muted">The first {report.sampleRows.length} valid rows of the file.</p>
      <SampleRows columns={report.columns} rows={report.sampleRows} />
    </>
  );
}
