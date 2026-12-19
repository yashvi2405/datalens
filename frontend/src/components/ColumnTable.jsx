// One row for each column of the CSV, with its type and statistics.
import { columnLabel, formatNumber } from '../utils/format.js';

export function ColumnTable({ columns }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Type</th>
            <th className="number">Missing</th>
            <th className="number">Inconsistent</th>
            <th className="number">Unique</th>
            <th className="number">Min</th>
            <th className="number">Max</th>
            <th className="number">Mean</th>
            <th className="number">Median</th>
          </tr>
        </thead>
        <tbody>
          {/* Columns never change order, so their position is a safe key. */}
          {columns.map((column, index) => (
            <tr key={index}>
              <td>{columnLabel(column, index)}</td>
              <td>{column.type}</td>
              <td className="number">{formatNumber(column.missingPct)}%</td>
              <td className="number">{formatNumber(column.inconsistentCount)}</td>
              <td className="number">{formatNumber(column.uniqueCount)}</td>
              <td className="number">{formatNumber(column.min)}</td>
              <td className="number">{formatNumber(column.max)}</td>
              <td className="number">{formatNumber(column.mean)}</td>
              <td className="number">{formatNumber(column.median)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
