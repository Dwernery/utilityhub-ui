// The dashboard and account charts draw the current month as a dashed last
// segment; see components/soFarChart.jsx.

/**
 * Splits `rows` ({ label, value, soFar }) into chart data with two series:
 * `done` for complete months and `soFar` for the dashed segment, which starts
 * at the last complete month so the line stays joined.
 */
export function soFarSeries(rows) {
  const last = rows.at(-1);
  const dashed = last?.soFar && rows.length > 1;
  return rows.map((row, i) => ({
    label: row.label,
    tooltipLabel: row.soFar ? `${row.label} (so far)` : row.label,
    done: row.soFar ? null : row.value,
    soFar: row.soFar || (dashed && i === rows.length - 2) ? row.value : null,
  }));
}
