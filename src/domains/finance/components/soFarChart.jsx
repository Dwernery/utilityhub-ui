// Shared by the dashboard and account charts: the current month is drawn as a
// dashed last segment (its figures are "so far") and labelled in the tooltip.

/** Tooltip showing one value per month, whichever series has it. */
export function SoFarTooltip({ active, payload, name, format }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  const value = row.done ?? row.soFar;
  return (
    <div className="bg-white border border-slate-200 rounded-lg px-3 py-2 shadow-md text-sm text-slate-800">
      <div className="text-slate-500 text-xs mb-0.5">{row.tooltipLabel}</div>
      <div>
        {name}: <span className="font-semibold">{format(value)}</span>
      </div>
    </div>
  );
}

/**
 * `dot` for the `soFar` line: a hollow point on the current month only.
 * Recharts clones it with each point's props.
 */
export function SoFarDot({ cx, cy, value, payload, r, color }) {
  if (payload?.done !== null || value == null) return <g />;
  return (
    <circle cx={cx} cy={cy} r={r} fill="#fff" stroke={color} strokeWidth={2} />
  );
}
