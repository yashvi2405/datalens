// Cards with the totals for all saved reports. Expects at least one report.
import { QualityScore } from './QualityScore.jsx';

export function StatsSummary({ stats }) {
  return (
    <dl className="cards">
      <div className="card">
        <dt>Reports</dt>
        <dd>{stats.totalReports}</dd>
      </div>
      <div className="card">
        <dt>Average score</dt>
        <dd>
          <QualityScore score={stats.averageQualityScore} />
        </dd>
      </div>
      <div className="card">
        <dt>Lowest score</dt>
        <dd>
          <QualityScore score={stats.lowestQualityScore} />
        </dd>
      </div>
      <div className="card">
        <dt>Highest score</dt>
        <dd>
          <QualityScore score={stats.highestQualityScore} />
        </dd>
      </div>
    </dl>
  );
}
