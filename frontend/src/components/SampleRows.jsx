// The first rows of the CSV, as stored in the report.
import { columnLabel } from '../utils/format.js';

export function SampleRows({ columns, rows }) {
  return (
    <div className="table-wrap sample-rows">
      <table>
        <thead>
          <tr>
            {columns.map((column, index) => (
              <th key={index}>{columnLabel(column, index)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {/* Follow the column list, because object keys don't always keep the file's order. */}
              {columns.map((column, index) => (
                <td key={index}>{row[column.name]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
