// Small helpers for showing report values as text.

// Formats a number in the user's own style, such as 1,234.5. Missing statistics show a dash.
export function formatNumber(value, maximumFractionDigits = 4) {
  if (value === null || value === undefined) return '–';
  return value.toLocaleString(undefined, { maximumFractionDigits });
}

// A CSV can have a blank header, so fall back to the column's position.
export function columnLabel(column, index) {
  return column.name || `Column ${index + 1} (no name)`;
}
