import { useMemo, useState } from "react";
import { AlertCircle, X } from "lucide-react";
import { Modal } from "../../../components/Modal";
import { LoadError } from "../../../components/LoadError";
import { LoadingState } from "../../../components/LoadingState";
import { useAccounts, useImportBalances, useNetWorthHistory } from "../hooks";
import { currencyFormatter } from "../utils/currency";
import { monthOf, parseMorganStanleyPage } from "../utils/msImport";
import { useToast } from "../../../context/ToastContext";

const STATUS_TEXT = {
  "not-found": "Not on the page",
  ambiguous: "Matches more than one row",
  unavailable: "No value shown",
};

function todayIso(now = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

const monthName = (iso) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

/**
 * Paste the Morgan Stanley Home page, review what changed, save it as this
 * month's balances. Accounts are found by their "Morgan Stanley match" (set in
 * Accounts). Web only: utility-hub-mobile has no equivalent.
 */
export function ImportBalancesModal({ onClose }) {
  const addToast = useToast();
  const accountsQuery = useAccounts();
  const { data: history } = useNetWorthHistory();
  const importBalances = useImportBalances();
  const [text, setText] = useState("");

  const accounts = accountsQuery.data;
  const hasMatches = (accounts ?? []).some(
    (a) => !a.archived && a.importMatch?.trim(),
  );
  const result = useMemo(
    () => (text.trim() ? parseMorganStanleyPage(text, accounts) : null),
    [text, accounts],
  );

  const date = monthOf(result?.asOf ?? todayIso());
  const currentMonth = monthOf(todayIso());
  const current = new Map(
    ((history ?? []).find((e) => e.date === date)?.accounts ?? []).map((a) => [
      a.accountId,
      a.balance,
    ]),
  );
  const found = result?.ok ? result.rows.filter((r) => r.status === "ok") : [];
  const busy = importBalances.isPending;

  const handleSave = async () => {
    try {
      await importBalances.mutateAsync({
        date,
        entries: found.map((r) => ({
          accountId: r.account.id,
          balance: r.value,
        })),
      });
      addToast(
        `Imported ${found.length} balance${found.length === 1 ? "" : "s"} for ${monthName(date)}`,
        "success",
      );
      onClose();
    } catch (err) {
      addToast(err.message || "Failed to save imported balances", "error");
    }
  };

  return (
    <Modal
      onClose={onClose}
      panelClassName="bg-white w-full max-w-2xl max-h-[90vh] rounded-xl border border-slate-200 shadow-2xl mx-4 sm:mx-0 flex flex-col"
    >
      <div className="flex justify-between items-center border-b border-slate-100 px-3 sm:px-5 py-3">
        <h2 className="text-xl sm:text-2xl font-bold text-slate-800">
          Import from Morgan Stanley
        </h2>
        <button
          onClick={onClose}
          aria-label="Close"
          className="text-slate-400 hover:text-slate-700 cursor-pointer"
        >
          <X size={24} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 sm:px-5 py-4 space-y-4">
        {accountsQuery.isPending ? (
          <LoadingState what="accounts" card={false} />
        ) : accountsQuery.isLoadingError ? (
          <LoadError
            what="accounts"
            error={accountsQuery.error}
            onRetry={() => accountsQuery.refetch()}
            retrying={accountsQuery.isFetching}
            card={false}
          />
        ) : !hasMatches ? (
          <p className="text-sm text-slate-600">
            No account has a Morgan Stanley match yet. Open Accounts, edit each
            account, and enter the last four digits of its Morgan Stanley
            account (or a row label like “Empower”).
          </p>
        ) : (
          <>
            <p className="text-sm text-slate-600">
              On the Morgan Stanley Home page (grouped by Institutions, with
              each group expanded), press Cmd+A then Cmd+C, and paste here.
            </p>
            <label className="block">
              <span className="sr-only">Pasted page</span>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Paste the whole page here"
                rows={result ? 3 : 8}
                disabled={busy}
                autoFocus
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </label>

            {result && !result.ok && (
              <p className="flex gap-2 text-sm text-rose-700">
                <AlertCircle size={16} className="flex-shrink-0 mt-0.5" />
                {result.error}
              </p>
            )}

            {result?.ok && (
              <>
                <p className="text-sm text-slate-600">
                  Saving to <strong>{monthName(date)}</strong>
                  {result.asOf && ` (page as of ${result.asOf})`}.
                  {date !== currentMonth && (
                    <span className="text-amber-700">
                      {" "}
                      That isn’t the current month: is this an old page?
                    </span>
                  )}
                </p>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs uppercase tracking-wide text-slate-500">
                      <th className="py-1 font-semibold">Account</th>
                      <th className="py-1 font-semibold text-right">Now</th>
                      <th className="py-1 font-semibold text-right">New</th>
                      <th className="py-1 font-semibold text-right">Change</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.rows.map(({ account, status, value }) => {
                      const before = current.get(account.id);
                      const change =
                        status === "ok" && before !== undefined
                          ? value - before
                          : null;
                      return (
                        <tr
                          key={account.id}
                          className="border-t border-slate-100"
                        >
                          <td className="py-1.5 text-slate-800">
                            {account.accountName}
                            {account.category === "LIABILITY" && (
                              <span className="text-xs text-slate-500">
                                {" "}
                                (liability)
                              </span>
                            )}
                          </td>
                          <td className="py-1.5 text-right text-slate-500">
                            {before !== undefined
                              ? currencyFormatter.format(before)
                              : "—"}
                          </td>
                          {status === "ok" ? (
                            <>
                              <td className="py-1.5 text-right font-medium text-slate-800">
                                {currencyFormatter.format(value)}
                              </td>
                              <td
                                className={`py-1.5 text-right ${
                                  change > 0
                                    ? "text-emerald-600"
                                    : change < 0
                                      ? "text-rose-600"
                                      : "text-slate-500"
                                }`}
                              >
                                {change === null
                                  ? "new"
                                  : `${change > 0 ? "+" : ""}${currencyFormatter.format(change)}`}
                              </td>
                            </>
                          ) : (
                            <td
                              colSpan={2}
                              className="py-1.5 text-right text-amber-700"
                            >
                              {STATUS_TEXT[status]}: not saved
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </>
            )}
          </>
        )}
      </div>

      {hasMatches && (
        <div className="flex gap-2 border-t border-slate-100 px-3 sm:px-5 py-3">
          <button
            onClick={handleSave}
            disabled={busy || found.length === 0}
            className="flex-1 px-3 py-2 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 disabled:opacity-50 text-sm"
          >
            {busy
              ? "Saving..."
              : `Save ${found.length || ""} balance${found.length === 1 ? "" : "s"}`}
          </button>
          <button
            onClick={onClose}
            disabled={busy}
            className="flex-1 px-3 py-2 text-slate-700 border border-slate-300 rounded-lg font-semibold hover:bg-slate-50 disabled:opacity-50 text-sm"
          >
            Cancel
          </button>
        </div>
      )}
    </Modal>
  );
}
