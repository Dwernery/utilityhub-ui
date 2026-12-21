import { useMemo } from "react";
import { X } from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Modal } from "../../../components/Modal";
import { useNetWorthHistory } from "../hooks";
import {
  accountYearHistory,
  chartStep,
  compactMoney,
} from "../utils/accountChanges";
import { currencyFormatter } from "../utils/currency";
import { soFarSeries } from "../utils/soFarSeries";
import { SoFarDot, SoFarTooltip } from "./soFarChart";

const COLUMNS = "grid grid-cols-3 items-center";
const HEAD =
  "px-3 sm:px-5 py-2 text-[10px] sm:text-xs font-semibold text-slate-600 uppercase tracking-wider";

/** One account's balance month by month over a year. Mirrors utility-hub-mobile's account-year sheet. */
export function AccountYearModal({ accountId, year, onClose }) {
  const { data: history } = useNetWorthHistory();
  const account = useMemo(
    () => accountYearHistory(history, accountId, year),
    [history, accountId, year],
  );
  // A falling liability is good news.
  const sign = account?.category === "LIABILITY" ? -1 : 1;
  // Round gridlines: recharts would otherwise split the range into uneven steps.
  const ticks = useMemo(() => {
    if (!account) return [];
    const balances = account.months.map((m) => m.balance);
    const step = chartStep(balances);
    let low = Math.floor(Math.min(...balances) / step) * step;
    let high = Math.ceil(Math.max(...balances) / step) * step;
    if (low === high) [low, high] = [low - step, high + step];
    const count = Math.round((high - low) / step);
    return Array.from({ length: count + 1 }, (_, i) => low + i * step);
  }, [account]);

  return (
    <Modal
      onClose={onClose}
      panelClassName="bg-white w-full max-w-2xl max-h-[90vh] rounded-xl border border-slate-200 shadow-2xl mx-4 sm:mx-0 flex flex-col"
    >
      <div className="flex justify-between items-start border-b border-slate-100 px-3 sm:px-5 py-3">
        <div className="min-w-0">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-800 truncate">
            {account?.accountName ?? "Account"}
          </h2>
          <div className="text-sm text-slate-500">
            {account ? `${account.accountType} · ${year}` : year}
          </div>
        </div>
        <button
          onClick={onClose}
          aria-label="Close"
          className="text-slate-400 hover:text-slate-700 cursor-pointer flex-shrink-0"
        >
          <X size={24} />
        </button>
      </div>

      {!account ? (
        <p className="px-5 py-12 text-center text-sm text-slate-500">
          No balances for this account in {year}.
        </p>
      ) : (
        <div className="flex-1 overflow-y-auto">
          <div className="h-56 px-2 pt-4">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={soFarSeries(
                  account.months.map((m) => ({
                    label: m.month.slice(0, 3),
                    value: m.balance,
                    soFar: m.soFar,
                  })),
                )}
                margin={{ top: 5, right: 20, left: 0, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="label"
                  stroke="#64748b"
                  tick={{ fontSize: 12 }}
                  padding={{ left: 16, right: 16 }}
                />
                <YAxis
                  stroke="#64748b"
                  tick={{ fontSize: 12 }}
                  tickFormatter={compactMoney}
                  ticks={ticks}
                  domain={[ticks[0], ticks.at(-1)]}
                  interval={0}
                />
                <Tooltip
                  content={
                    <SoFarTooltip
                      name="Balance"
                      format={(v) => currencyFormatter.format(v)}
                    />
                  }
                />
                <Line
                  type="monotone"
                  dataKey="done"
                  stroke="#3b82f6"
                  strokeWidth={3}
                  dot={{ fill: "#3b82f6", r: 4 }}
                  activeDot={{ r: 6 }}
                />
                {/* The current month, so far: dashed, with a hollow point. */}
                <Line
                  type="monotone"
                  dataKey="soFar"
                  stroke="#3b82f6"
                  strokeWidth={3}
                  strokeDasharray="6 5"
                  dot={<SoFarDot r={4} color="#3b82f6" />}
                  activeDot={{ r: 6 }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div role="table" className="mt-2 border-t border-slate-200">
            <div
              role="row"
              className={`${COLUMNS} bg-slate-50 border-b border-slate-200`}
            >
              <div role="columnheader" className={`${HEAD} text-left`}>
                Month
              </div>
              <div role="columnheader" className={`${HEAD} text-right`}>
                Balance
              </div>
              <div role="columnheader" className={`${HEAD} text-right`}>
                Change
              </div>
            </div>
            {account.months.map((m) => {
              const tone = !m.change
                ? "text-slate-400"
                : m.change * sign > 0
                  ? "text-emerald-600"
                  : "text-rose-600";
              return (
                <div
                  key={m.key}
                  role="row"
                  className={`${COLUMNS} border-b border-slate-100`}
                >
                  <div
                    role="cell"
                    className="px-3 sm:px-5 py-2 text-sm font-semibold text-slate-700"
                  >
                    {m.month}
                    {m.soFar && " "}
                    {m.soFar && (
                      <span className="text-xs font-medium text-slate-400">
                        so far
                      </span>
                    )}
                  </div>
                  <div
                    role="cell"
                    className="px-3 sm:px-5 py-2 text-right text-sm font-bold text-slate-800"
                  >
                    {currencyFormatter.format(m.balance)}
                  </div>
                  <div
                    role="cell"
                    className={`px-3 sm:px-5 py-2 text-right text-sm font-semibold ${tone}`}
                  >
                    {m.change === null ? (
                      <span className="text-slate-300">—</span>
                    ) : (
                      <>
                        <div>
                          {m.change > 0 ? "+" : ""}
                          {currencyFormatter.format(m.change)}
                        </div>
                        {m.changePercent !== null && (
                          <div className="text-xs font-medium opacity-75">
                            {m.changePercent >= 0 ? "+" : "-"}
                            {Math.abs(m.changePercent).toFixed(1)}%
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </Modal>
  );
}
