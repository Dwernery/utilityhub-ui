import {
  TrendingUp,
  TrendingDown,
  Edit2,
  CheckCircle2,
  Circle,
  X,
  Plus,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import {
  useTransactions,
  useClearAllPaid,
  useCreateTransaction,
  useDeleteTransaction,
  useUpdateTransaction,
} from "../hooks";
import { currencyFormatter, parseMoney } from "../utils/currency";
import { transactionTotals } from "../utils/monthly";
import { useToast } from "../../../context/ToastContext";
import { LoadingState } from "../../../components/LoadingState";
import { LoadError } from "../../../components/LoadError";

export function IncomeExpenses() {
  const {
    data: transactions = [],
    isPending,
    isLoadingError,
    error,
    refetch,
    isFetching,
  } = useTransactions();
  const updateTransaction = useUpdateTransaction();
  const clearAllPaid = useClearAllPaid();
  const createTransaction = useCreateTransaction();
  const deleteTransaction = useDeleteTransaction();
  const addToast = useToast();
  const [paidFilter, setPaidFilter] = useState("ALL"); // "ALL", "PAID", "UNPAID"
  const [editingTransaction, setEditingTransaction] = useState(null);
  const [editFormData, setEditFormData] = useState({
    name: "",
    amount: "",
    paid: false,
    cash: false,
  });
  // Which column ("INCOME" | "EXPENSE") has its add form open, if any.
  const [addingType, setAddingType] = useState(null);
  const [addFormData, setAddFormData] = useState({
    name: "",
    amount: "",
    cash: false,
  });
  const isSaving =
    updateTransaction.isPending ||
    clearAllPaid.isPending ||
    createTransaction.isPending ||
    deleteTransaction.isPending;
  const C = {
    networth: "text-blue-700",
    asset: "text-emerald-700",
    liab: "text-rose-700",
    pos: "text-emerald-600",
    neg: "text-rose-600",
    posBadge: "bg-emerald-100 text-emerald-700",
    negBadge: "bg-rose-100 text-rose-700",
  };

  // Filter transactions based on paid status
  const filteredTransactions = transactions.filter((transaction) => {
    if (paidFilter === "PAID") return transaction.paid === true;
    if (paidFilter === "UNPAID") return transaction.paid === false;
    return true; // ALL
  });

  const handleEditClick = (transaction) => {
    setAddingType(null);
    setEditingTransaction(transaction);
    setEditFormData({
      name: transaction.name,
      amount: transaction.amount.toString(),
      paid: transaction.paid || false,
      cash: transaction.cash || false,
    });
  };

  const handleSaveEdit = async () => {
    if (!editingTransaction) return;

    const parsed = parseMoney(editFormData.amount);
    if (!parsed.ok) {
      addToast(parsed.error, "error");
      return;
    }
    const newAmount = parsed.value;

    if (!editFormData.name.trim()) {
      addToast("Please enter a transaction name", "error");
      return;
    }

    try {
      await updateTransaction.mutateAsync({
        id: editingTransaction.id,
        name: editFormData.name,
        amount: newAmount,
        paid: editFormData.paid,
        cash: editFormData.cash,
      });
      addToast("Transaction updated successfully", "success");
      setEditingTransaction(null);
    } catch (err) {
      addToast(err.message || "Failed to update transaction", "error");
    }
  };

  // One-tap paid toggle on each row. Mirrors utility-hub-mobile's togglePaid.
  const handleTogglePaid = (transaction) => {
    updateTransaction.mutate(
      {
        id: transaction.id,
        name: transaction.name,
        amount: transaction.amount,
        paid: !transaction.paid,
      },
      {
        onError: (err) =>
          addToast(err.message || "Failed to update transaction", "error"),
      },
    );
  };

  const handleAddClick = (type) => {
    setEditingTransaction(null);
    setAddingType(type);
    setAddFormData({ name: "", amount: "", cash: false });
  };

  const handleSaveAdd = async () => {
    if (!addingType) return;

    if (!addFormData.name.trim()) {
      addToast("Please enter a name", "error");
      return;
    }
    const parsed = parseMoney(addFormData.amount);
    if (!parsed.ok) {
      addToast(parsed.error, "error");
      return;
    }

    try {
      await createTransaction.mutateAsync({
        name: addFormData.name.trim(),
        transactionType: addingType,
        amount: parsed.value,
        cash: addFormData.cash,
      });
      addToast(
        `${addingType === "INCOME" ? "Income" : "Expense"} added`,
        "success",
      );
      setAddingType(null);
    } catch (err) {
      addToast(
        err.message ||
          `Failed to add ${addingType === "INCOME" ? "income" : "expense"}`,
        "error",
      );
    }
  };

  const handleDelete = async (transaction) => {
    if (!confirm(`Delete ${transaction.name}? This can't be undone.`)) {
      return;
    }

    try {
      await deleteTransaction.mutateAsync(transaction.id);
      addToast(`${transaction.name} deleted`, "success");
      if (editingTransaction?.id === transaction.id) {
        setEditingTransaction(null);
      }
    } catch (err) {
      addToast(err.message || "Failed to delete transaction", "error");
    }
  };

  const handleClearAllPaid = async () => {
    if (
      !confirm("Clear paid status from all income and expense transactions?")
    ) {
      return;
    }

    try {
      await clearAllPaid.mutateAsync();
      addToast("Cleared paid status from all transactions", "success");
    } catch (err) {
      addToast(err.message || "Failed to clear paid status", "error");
    }
  };

  const { income, expenses, netIncome, netCashFlow } =
    transactionTotals(filteredTransactions);

  if (isPending) return <LoadingState what="transactions" />;
  if (isLoadingError) {
    return (
      <LoadError
        what="transactions"
        error={error}
        onRetry={() => refetch()}
        retrying={isFetching}
      />
    );
  }

  return (
    <div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 md:gap-4 mb-4">
        <div className="bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-lg md:rounded-xl p-2 md:p-3 shadow-lg text-center">
          <div className="text-emerald-100 text-xs font-medium uppercase tracking-wide mb-0.5">
            Total Income
          </div>
          <div className="text-base md:text-lg lg:text-2xl font-bold text-white">
            {currencyFormatter.format(income)}
          </div>
        </div>
        <div className="bg-gradient-to-br from-rose-500 to-rose-600 rounded-lg md:rounded-xl p-2 md:p-3 shadow-lg text-center">
          <div className="text-rose-100 text-xs font-medium uppercase tracking-wide mb-0.5">
            Total Expenses
          </div>
          <div className="text-base md:text-lg lg:text-2xl font-bold text-white">
            {currencyFormatter.format(expenses)}
          </div>
        </div>
        <div
          className={`bg-gradient-to-br ${netCashFlow >= 0 ? "from-blue-500 to-blue-600" : "from-orange-500 to-orange-600"} rounded-lg md:rounded-xl p-2 md:p-3 shadow-lg text-center`}
          title="Cash items only. Non-cash items are left out."
        >
          <div className="text-blue-100 text-xs font-medium uppercase tracking-wide mb-0.5">
            Net Cash Flow
          </div>
          <div className="text-base md:text-lg lg:text-2xl font-bold text-white">
            {currencyFormatter.format(netCashFlow)}
          </div>
        </div>
        <div
          className={`bg-gradient-to-br ${netIncome >= 0 ? "from-blue-500 to-blue-600" : "from-orange-500 to-orange-600"} rounded-lg md:rounded-xl p-2 md:p-3 shadow-lg text-center`}
        >
          <div className="text-blue-100 text-xs font-medium uppercase tracking-wide mb-0.5">
            Net Income
          </div>
          <div className="text-base md:text-lg lg:text-2xl font-bold text-white">
            {currencyFormatter.format(netIncome)}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl px-4 py-2 shadow-xl border border-slate-200 mb-4">
        {/* Paid Status Filter */}
        <div className="flex items-center justify-between gap-2 py-2 border-b border-slate-200 mb-2">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-slate-700">
              Filter:
            </span>
            <div className="flex gap-2">
              {[
                ["ALL", "All"],
                ["PAID", "Paid"],
                ["UNPAID", "Unpaid"],
              ].map(([filter, label]) => (
                <button
                  key={filter}
                  onClick={() => setPaidFilter(filter)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    paidFilter === filter
                      ? "bg-blue-600 text-white"
                      : "bg-slate-200 text-slate-700 hover:bg-slate-300"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <button
            onClick={handleClearAllPaid}
            disabled={isSaving}
            className="flex items-center gap-2 px-3 py-1.5 border border-slate-300 text-slate-600 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50 rounded-lg font-semibold text-xs"
            title="Clear paid status from all transactions"
          >
            <X size={14} />
            <span>Clear All Paid</span>
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {["INCOME", "EXPENSE"].map((dir) => (
            <div key={dir} className="mb-3">
              <div className="flex justify-between items-center mb-2">
                <h3
                  className={`text-sm font-semibold uppercase tracking-wider flex items-center gap-2 ${dir === "INCOME" ? C.pos : C.neg}`}
                >
                  {dir === "INCOME" ? (
                    <TrendingUp size={16} />
                  ) : (
                    <TrendingDown size={16} />
                  )}
                  {dir === "INCOME" ? "Income" : "Expenses"}
                </h3>
                <button
                  onClick={() => handleAddClick(dir)}
                  disabled={isSaving || addingType === dir}
                  className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold text-white disabled:opacity-50 ${dir === "INCOME" ? "bg-emerald-600 hover:bg-emerald-700" : "bg-rose-600 hover:bg-rose-700"}`}
                  title={`Add ${dir === "INCOME" ? "income" : "expense"}`}
                >
                  <Plus size={14} />
                  <span>Add</span>
                </button>
              </div>
              {addingType === dir && (
                <div className="mb-2 p-3 bg-blue-50 rounded-lg border border-blue-200">
                  <div className="space-y-3">
                    <div className="flex gap-2 flex-col sm:flex-row">
                      <input
                        type="text"
                        value={addFormData.name}
                        onChange={(e) =>
                          setAddFormData({
                            ...addFormData,
                            name: e.target.value,
                          })
                        }
                        onKeyDown={(e) => e.key === "Enter" && handleSaveAdd()}
                        placeholder={
                          dir === "INCOME" ? "Income name" : "Expense name"
                        }
                        maxLength={100}
                        className="flex-1 px-3 py-2 border border-blue-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                        autoFocus
                      />
                      <input
                        type="text"
                        inputMode="decimal"
                        value={addFormData.amount}
                        onChange={(e) =>
                          setAddFormData({
                            ...addFormData,
                            amount: e.target.value,
                          })
                        }
                        onKeyDown={(e) => e.key === "Enter" && handleSaveAdd()}
                        placeholder="0.00"
                        className="flex-1 px-3 py-2 border border-blue-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                      />
                    </div>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={addFormData.cash}
                        onChange={(e) =>
                          setAddFormData({
                            ...addFormData,
                            cash: e.target.checked,
                          })
                        }
                        className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span className="text-sm font-medium text-slate-700">
                        Cash
                      </span>
                      <span className="text-xs text-slate-500">
                        Cash items count toward Net Cash Flow.
                      </span>
                    </label>
                    <div className="flex gap-2">
                      <button
                        onClick={handleSaveAdd}
                        disabled={isSaving}
                        className="flex-1 px-3 py-2 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 disabled:opacity-50 text-sm"
                      >
                        {createTransaction.isPending ? "Adding..." : "Add"}
                      </button>
                      <button
                        onClick={() => setAddingType(null)}
                        disabled={isSaving}
                        className="flex-1 px-3 py-2 text-slate-700 border border-slate-300 rounded-lg font-semibold hover:bg-slate-50 disabled:opacity-50 text-sm"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                </div>
              )}
              <div className="space-y-2">
                {filteredTransactions
                  .filter((transaction) => transaction.transactionType === dir)
                  .map((transaction) => {
                    const isEditing = editingTransaction?.id === transaction.id;
                    // Only this row waits on its own toggle; the others stay usable.
                    const isToggling =
                      updateTransaction.isPending &&
                      updateTransaction.variables?.id === transaction.id;
                    return (
                      <div key={transaction.id}>
                        <div
                          className={`rounded-lg p-3 border flex justify-between items-center hover:shadow-sm transition-all ${dir === "INCOME" ? "bg-emerald-50 border-emerald-200" : "bg-rose-50 border-rose-200"}`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <button
                              type="button"
                              role="checkbox"
                              aria-checked={transaction.paid}
                              aria-label={`${transaction.name} paid`}
                              title={
                                transaction.paid
                                  ? "Mark as unpaid"
                                  : "Mark as paid"
                              }
                              onClick={() => handleTogglePaid(transaction)}
                              // While its edit form is open, the form owns "paid".
                              disabled={isToggling || isEditing}
                              className="flex-shrink-0 rounded-full hover:cursor-pointer disabled:opacity-50 disabled:cursor-default"
                            >
                              {transaction.paid ? (
                                <CheckCircle2
                                  size={20}
                                  className={dir === "INCOME" ? C.pos : C.neg}
                                />
                              ) : (
                                <Circle size={20} className="text-slate-300" />
                              )}
                            </button>
                            <span
                              className={`font-medium text-sm ${transaction.paid ? "text-slate-500" : "text-slate-800"}`}
                            >
                              {transaction.name}
                            </span>
                            {!transaction.cash && (
                              <span
                                className="flex-shrink-0 px-1.5 py-0.5 rounded bg-white/70 border border-slate-200 text-[10px] font-semibold uppercase tracking-wide text-slate-500"
                                title="Not counted in Net Cash Flow"
                              >
                                Non-cash
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`font-bold ${dir === "INCOME" ? C.asset : C.liab}`}
                            >
                              {currencyFormatter.format(transaction.amount)}
                            </span>
                            <button
                              onClick={() => handleEditClick(transaction)}
                              aria-label={`Edit ${transaction.name}`}
                              title="Edit"
                              className="p-1 text-blue-600 hover:text-blue-700 ml-2"
                            >
                              <Edit2 size={14} />
                            </button>
                            <button
                              onClick={() => handleDelete(transaction)}
                              aria-label={`Delete ${transaction.name}`}
                              disabled={isSaving}
                              className="p-1 text-rose-600 hover:text-rose-700 disabled:opacity-50"
                              title="Delete"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>

                        {isEditing && (
                          <div className="mt-2 p-3 bg-blue-50 rounded-lg border border-blue-200">
                            <div className="space-y-3">
                              <div className="flex gap-2 flex-col sm:flex-row">
                                <input
                                  type="text"
                                  value={editFormData.name}
                                  onChange={(e) =>
                                    setEditFormData({
                                      ...editFormData,
                                      name: e.target.value,
                                    })
                                  }
                                  placeholder="Transaction name"
                                  className="flex-1 px-3 py-2 border border-blue-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                                  autoFocus
                                />
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  value={editFormData.amount}
                                  onChange={(e) =>
                                    setEditFormData({
                                      ...editFormData,
                                      amount: e.target.value,
                                    })
                                  }
                                  placeholder="0.00"
                                  className="flex-1 px-3 py-2 border border-blue-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                                />
                              </div>
                              <div className="flex items-center gap-x-4 gap-y-2 flex-wrap">
                                <label className="flex items-center gap-2 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={editFormData.paid}
                                    onChange={(e) =>
                                      setEditFormData({
                                        ...editFormData,
                                        paid: e.target.checked,
                                      })
                                    }
                                    className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                  />
                                  <span className="text-sm font-medium text-slate-700">
                                    Mark as Paid
                                  </span>
                                </label>
                                <label className="flex items-center gap-2 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={editFormData.cash}
                                    onChange={(e) =>
                                      setEditFormData({
                                        ...editFormData,
                                        cash: e.target.checked,
                                      })
                                    }
                                    className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                  />
                                  <span className="text-sm font-medium text-slate-700">
                                    Cash
                                  </span>
                                  <span className="text-xs text-slate-500">
                                    Counts toward Net Cash Flow.
                                  </span>
                                </label>
                              </div>
                              <div className="flex gap-2">
                                <button
                                  onClick={handleSaveEdit}
                                  disabled={isSaving}
                                  className="flex-1 px-3 py-2 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 disabled:opacity-50 text-sm"
                                >
                                  {isSaving ? "Saving..." : "Save"}
                                </button>
                                <button
                                  onClick={() => setEditingTransaction(null)}
                                  disabled={isSaving}
                                  className="flex-1 px-3 py-2 text-slate-700 border border-slate-300 rounded-lg font-semibold hover:bg-slate-50 disabled:opacity-50 text-sm"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                {filteredTransactions.filter(
                  (transaction) => transaction.transactionType === dir,
                ).length === 0 && (
                  <p className="text-slate-400 text-sm italic">
                    No {dir === "INCOME" ? "income" : "expenses"} yet. Click Add
                    to add one.
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
