import { useState } from "react";
import { AccountChangesTable } from "./AccountChangesTable";
import { MonthlyTable } from "./MonthlyTable";

const VIEWS = ["Months", "Accounts"];

/** The dashboard's side card: the year by month, or by account. */
export function YearBreakdown({ selectedYear }) {
  const [view, setView] = useState("Months");
  return (
    <div className="w-full h-full bg-white rounded-2xl shadow-xl border border-slate-200 flex flex-col overflow-hidden">
      <div className="flex flex-shrink-0 gap-1 p-1.5 border-b border-slate-200">
        {VIEWS.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={view === name}
            onClick={() => setView(name)}
            className={`flex-1 py-1 rounded-lg text-xs md:text-sm font-semibold transition-colors hover:cursor-pointer ${
              view === name
                ? "bg-blue-600 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            {name}
          </button>
        ))}
      </div>
      {view === "Months" ? (
        <MonthlyTable selectedYear={selectedYear} />
      ) : (
        <AccountChangesTable selectedYear={selectedYear} />
      )}
    </div>
  );
}
