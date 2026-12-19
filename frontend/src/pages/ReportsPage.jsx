// All saved reports, with a stats summary and a delete button for each.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { deleteReport, fetchReports, fetchStats, getApiError } from '../api/reports.js';
import { ErrorBox } from '../components/ErrorBox.jsx';
import { ReportsTable } from '../components/ReportsTable.jsx';
import { StatsSummary } from '../components/StatsSummary.jsx';

// The two calls don't depend on each other, so they run at the same time.
async function loadData() {
  const [list, stats] = await Promise.all([fetchReports(), fetchStats()]);
  return { reports: list.items, stats };
}

export function ReportsPage() {
  const [data, setData] = useState(null); // null until the first load succeeds.
  const [error, setError] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    // If the user leaves before the data arrives, ignore the result.
    let isCurrent = true;

    async function loadPage() {
      try {
        const loaded = await loadData();
        if (isCurrent) setData(loaded);
      } catch (err) {
        if (isCurrent) setError(getApiError(err));
      }
    }

    loadPage();
    return () => {
      isCurrent = false;
    };
  }, []);

  async function handleDelete(report) {
    if (!window.confirm(`Delete the report for ${report.filename}? This cannot be undone.`)) return;

    setError(null);
    setIsDeleting(true);
    try {
      await deleteReport(report._id);
      // Load everything again, so the stats match the list.
      setData(await loadData());
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <>
      <h1>Reports</h1>
      {!data && !error && <p role="status">Loading reports...</p>}
      {data?.reports.length > 0 && <StatsSummary stats={data.stats} />}
      <ErrorBox error={error} />
      {isDeleting && <p role="status">Deleting report...</p>}
      {data?.reports.length > 0 && (
        <ReportsTable reports={data.reports} isDeleting={isDeleting} onDelete={handleDelete} />
      )}
      {data?.reports.length === 0 && (
        <p>
          No reports yet. <Link to="/">Upload a CSV file</Link> to create one.
        </p>
      )}
    </>
  );
}
