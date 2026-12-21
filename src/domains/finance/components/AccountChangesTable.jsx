import { useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import { useNetWorthHistory } from "../hooks";
import { yearAccountChanges } from "../utils/accountChanges";
import { AccountYearModal } from "./AccountYearModal";
import { currencyFormatter } from "../utils/currency";

const COLUMNS = "grid grid-cols-[minmax(0,1.2fr)_1fr_1fr] items-center";
const HEAD =
  "px-2 py-2 sm:px-4 text-[10px] sm:text-xs font-semibold text-slate-600 uppercase tracking-wider";

const SECTIONS = [
  { key: "assets", title: "Assets", tone: "text-emerald-600", sign: 1 },
  // A falling liability is good news.
  { key: "liabilities", title: "Liabilities", tone: "text-rose-600", sign: -1 },
];

const STATUS = { new: "New", closed: "Closed" };

/** A change in dollars over its percentage (or "New" / "Closed"). `sign` -1: down is good. */
function Change({ change, changePercent, status, sign = 1 }) {
  if (change === null) return <div className="text-slate-300">—</div>;
  const tone =
    change === 0
      ? "text-slate-400"
      : change * sign > 0
        ? "text-emerald-600"
        : "text-rose-600";
  const note =
    STATUS[status] ??
    (changePercent === null
      ? null
      : `${changePercent >= 0 ? "+" : "-"}${Math.abs(changePercent).toFixed(1)}%`);
  return (
    <div className={`font-semibold text-xs sm:text-sm ${tone}`}>
      <div>
        {change > 0 ? "+" : ""}
        {currencyFormatter.format(change)}
      </div>
      {note && (
        <div className="text-[10px] sm:text-xs font-medium opacity-75">
          {note}
        </div>
      )}
    </div>
  );
}

function Row({
  label,
  detail,
  item,
  sign,
  onOpen,
  className = "",
  labelClass = "",
}) {
  return (
    <div
      role="row"
      onClick={onOpen}
      className={`${COLUMNS} border-b border-slate-100 ${onOpen ? "hover:bg-blue-50 cursor-pointer" : ""} ${className}`}
    >
      <div role="cell" className="px-2 py-2 sm:px-4 min-w-0">
        <div
          className={`flex items-center gap-1 text-xs sm:text-sm font-semibold ${labelClass || "text-slate-700"}`}
          title={label}
        >
          <span className="truncate">{label}</span>
          {onOpen && (
            <ChevronRight
              size={14}
              className="text-slate-300 flex-shrink-0 hidden sm:block"
            />
          )}
        </div>
        {detail && (
          <div className="text-[10px] sm:text-xs text-slate-500 truncate">
            {detail}
          </div>
        )}
      </div>
      <div
        role="cell"
        className="px-2 py-2 sm:px-4 text-right text-xs sm:text-sm font-bold text-slate-800"
      >
        {currencyFormatter.format(item.balance)}
      </div>
      <div role="cell" className="px-2 py-2 sm:px-4 text-right">
        <Change {...item} sign={sign} />
      </div>
    </div>
  );
}

/** Each account's change over the year: the monthly table's Accounts view. */
export function AccountChangesTable({ selectedYear }) {
  const { data: history } = useNetWorthHistory();
  const [openId, setOpenId] = useState(null);
  const year = useMemo(
    () => yearAccountChanges(history, selectedYear),
    [history, selectedYear],
  );

  if (!year) {
    return (
      <p className="px-4 py-12 text-center text-sm text-slate-500">
        No account balances in {selectedYear}.
      </p>
    );
  }

  return (
    <div className="flex flex-col flex-1 min-h-0" role="table">
      <div
        className={`${COLUMNS} bg-slate-50 border-b border-slate-200 flex-shrink-0`}
        role="row"
      >
        <div className={`${HEAD} text-left`} role="columnheader">
          Account
        </div>
        <div className={`${HEAD} text-right`} role="columnheader">
          Balance
        </div>
        <div className={`${HEAD} text-right`} role="columnheader">
          Change
        </div>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto" role="rowgroup">
        <p className="px-2 sm:px-4 py-2 text-[10px] sm:text-xs text-slate-500 border-b border-slate-100">
          {year.from === year.to ? year.to : `${year.from} to ${year.to}`}
          {year.soFar && " so far"}
          {year.partial &&
            `. Account balances start in ${year.from}, so this won't match the yearly change in net worth.`}
        </p>
        {SECTIONS.map(({ key, title, tone, sign }) => {
          const { accounts, total } = year[key];
          if (accounts.length === 0) return null;
          return (
            <div key={key}>
              <Row
                label={title}
                labelClass={`uppercase tracking-wider ${tone}`}
                item={total}
                sign={sign}
                className="bg-slate-50"
              />
              {accounts.map((account) => (
                <Row
                  key={account.accountId}
                  label={account.accountName}
                  detail={account.accountType}
                  item={account}
                  sign={sign}
                  onOpen={() => setOpenId(account.accountId)}
                />
              ))}
            </div>
          );
        })}
      </div>
      <Row
        label="Net worth"
        item={year.netWorth}
        className="bg-slate-50 border-t border-slate-200 flex-shrink-0"
      />
      {openId !== null && (
        <AccountYearModal
          accountId={openId}
          year={selectedYear}
          onClose={() => setOpenId(null)}
        />
      )}
    </div>
  );
}
