// Bar chart of one column: counts per range for numbers, or the most common values for dates and text.
import { Bar, BarChart, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatNumber } from '../utils/format.js';

const MAX_LABEL_LENGTH = 18;

function shorten(text) {
  return text.length > MAX_LABEL_LENGTH ? `${text.slice(0, MAX_LABEL_LENGTH - 1)}…` : text;
}

// Turns the report's bins or values into bars: { label, shortLabel, count }.
// The short label is for the axis; the full one appears on hover.
function toBars({ type, distribution }) {
  if (type !== 'number') {
    return distribution.map(({ value, count }) => ({
      label: value,
      shortLabel: shorten(value),
      count,
    }));
  }

  return distribution.map(({ binStart, binEnd, count }) => {
    // Narrow ranges need more decimals, or neighbouring labels would look the same.
    const width = binEnd - binStart;
    const decimals = width > 0 ? Math.min(4, Math.max(0, 1 - Math.floor(Math.log10(width)))) : 4;
    const range = (digits) =>
      width > 0
        ? `${formatNumber(binStart, digits)} to ${formatNumber(binEnd, digits)}`
        : formatNumber(binStart, digits);
    return { label: range(10), shortLabel: range(decimals), count };
  });
}

function BarTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const { label, count } = payload[0].payload;
  return (
    <div className="chart-tooltip">
      <div>{label}</div>
      <strong>Count: {formatNumber(count)}</strong>
    </div>
  );
}

export function DistributionChart({ column }) {
  if (column.distribution.length === 0) return <p>This column has no values to show.</p>;

  const bars = toBars(column);
  const isNumber = column.type === 'number';
  // Position is used as the category, because two short labels can be the same.
  const labelAxis = {
    type: 'category',
    tickFormatter: (index) => bars[index]?.shortLabel,
    tickLine: false,
    tick: { fill: 'var(--muted)', fontSize: 13 },
    axisLine: { stroke: 'var(--border)' },
  };
  const data = bars.map((bar, index) => ({ ...bar, index }));
  // The counts are printed on the bars, so the count axis itself is hidden.
  // Its range ends at the largest count, so the longest bar fills the chart.
  const countAxis = { type: 'number', dataKey: 'count', domain: [0, 'dataMax'], hide: true };

  return (
    <ResponsiveContainer width="100%" height={isNumber ? 320 : bars.length * 36 + 20}>
      {/* Recharts calls sideways bars "vertical", after the direction the bars are stacked in. */}
      <BarChart
        data={data}
        layout={isNumber ? 'horizontal' : 'vertical'}
        margin={isNumber ? { top: 24 } : { right: 56 }}
        barCategoryGap={1}
      >
        {isNumber ? (
          <>
            <XAxis dataKey="index" height={50} {...labelAxis} />
            <YAxis {...countAxis} />
          </>
        ) : (
          <>
            <XAxis {...countAxis} />
            <YAxis dataKey="index" width={150} interval={0} {...labelAxis} />
          </>
        )}
        <Tooltip content={<BarTooltip />} cursor={{ fill: 'var(--page)' }} isAnimationActive={false} />
        <Bar
          dataKey="count"
          fill="var(--accent)"
          radius={isNumber ? [4, 4, 0, 0] : [0, 4, 4, 0]}
          maxBarSize={isNumber ? 90 : 22}
          isAnimationActive={false}
        >
          <LabelList
            dataKey="count"
            position={isNumber ? 'top' : 'right'}
            fill="var(--text)"
            fontSize={13}
            formatter={(count) => formatNumber(count)}
          />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
