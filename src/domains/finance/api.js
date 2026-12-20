import { requestJson, requestMaybeJson } from "../../lib/http";

const BASE = "/api/finance";

export function getNetWorthHistory() {
  return requestJson(`${BASE}/net-worth-history`, {
    errorMessage: "Failed to fetch net worth history",
  });
}

export function updateAccountBalance(accountId, balanceDate, balance) {
  return requestMaybeJson(
    `${BASE}/accounts/${accountId}/balances/${balanceDate}`,
    {
      method: "PUT",
      body: { balance },
      errorMessage: "Failed to update account balance",
      includeErrorDetail: true,
    },
  );
}

export function deleteAccountBalance(accountId, balanceDate) {
  return requestMaybeJson(
    `${BASE}/accounts/${accountId}/balances/${balanceDate}`,
    {
      method: "DELETE",
      errorMessage: "Failed to delete account balance",
      includeErrorDetail: true,
    },
  );
}

/**
 * Fill a month (balanceDate, "YYYY-MM-01") from the month before it. Accounts
 * that already have a balance that month are left alone. Resolves to
 * { fromDate, toDate, copied }.
 */
export function copyPreviousMonthBalances(balanceDate) {
  return requestJson(`${BASE}/balances/${balanceDate}/copy-previous-month`, {
    method: "POST",
    errorMessage: "Failed to copy last month's balances",
    includeErrorDetail: true,
  });
}

/**
 * Save several balances for one month (balanceDate, "YYYY-MM-01") at once:
 * entries is [{ accountId, balance }]. All or nothing on the server.
 * Used by the Morgan Stanley import (web only).
 */
export function importBalances(balanceDate, entries) {
  return requestMaybeJson(`${BASE}/balances/${balanceDate}`, {
    method: "PUT",
    body: { balances: entries },
    errorMessage: "Failed to save imported balances",
    includeErrorDetail: true,
  });
}

/**
 * Set the text that finds an account on the pasted Morgan Stanley page
 * (e.g. last four digits, "Empower"); empty clears it. Web only.
 */
export function updateImportMatch(id, importMatch) {
  return requestJson(`${BASE}/accounts/${id}/import-match`, {
    method: "PUT",
    body: { importMatch: importMatch || null },
    errorMessage: "Failed to update import match",
    includeErrorDetail: true,
  });
}

export function getAccounts() {
  return requestJson(`${BASE}/accounts`, {
    errorMessage: "Failed to fetch accounts",
  });
}

/**
 * Rename, retype or (un)archive an account. The type must stay in the
 * account's category; the API rejects one from the other category.
 */
export function updateAccount(id, { accountName, accountType, archived }) {
  return requestJson(`${BASE}/accounts/${id}`, {
    method: "PUT",
    body: { accountName, accountType, archived },
    errorMessage: "Failed to update account",
    includeErrorDetail: true,
  });
}

/**
 * Create an account, optionally with its first monthly balance. Passing
 * initialBalance ({ balance, date }) makes this one atomic request: the API
 * creates both or neither, so a failed balance can't leave an empty account.
 */
export function createAccount({
  accountName,
  accountType,
  category,
  initialBalance,
}) {
  return requestJson(`${BASE}/accounts`, {
    method: "POST",
    body: {
      accountName,
      accountType,
      category,
      ...(initialBalance && {
        balance: initialBalance.balance,
        balanceDate: initialBalance.date,
      }),
    },
    errorMessage: "Failed to create account",
    includeErrorDetail: true,
  });
}

export function getTransactions() {
  return requestJson(`${BASE}/transactions`, {
    errorMessage: "Failed to fetch transactions",
  });
}

export function createTransaction({ name, transactionType, amount, cash }) {
  return requestJson(`${BASE}/transactions`, {
    method: "POST",
    body: { name, transactionType, amount, cash },
    errorMessage: "Failed to create transaction",
    includeErrorDetail: true,
  });
}

export function deleteTransaction(id) {
  return requestMaybeJson(`${BASE}/transactions/${id}`, {
    method: "DELETE",
    errorMessage: "Failed to delete transaction",
    includeErrorDetail: true,
  });
}

export function updateTransaction(id, name, amount, paid, cash) {
  return requestMaybeJson(`${BASE}/transactions/${id}`, {
    method: "PUT",
    // Left out (undefined), cash keeps its current value on the server.
    body: { name, amount, paid, cash },
    errorMessage: "Failed to update transaction",
    includeErrorDetail: true,
  });
}

export function clearAllPaid() {
  return requestMaybeJson(`${BASE}/transactions/clear-paid`, {
    method: "PUT",
    errorMessage: "Failed to clear paid status",
    includeErrorDetail: true,
  });
}

export function getIncomeSources() {
  return requestJson(`${BASE}/income-sources`, {
    errorMessage: "Failed to fetch income sources",
  });
}

export function createIncomeSource(year, name, amount) {
  return requestJson(`${BASE}/income-sources`, {
    method: "POST",
    body: { year, name, amount },
    errorMessage: "Failed to create income source",
    includeErrorDetail: true,
  });
}

export function updateIncomeSource(id, name, amount) {
  return requestMaybeJson(`${BASE}/income-sources/${id}`, {
    method: "PUT",
    body: { name, amount },
    errorMessage: "Failed to update income source",
    includeErrorDetail: true,
  });
}

export function deleteIncomeSource(id) {
  return requestMaybeJson(`${BASE}/income-sources/${id}`, {
    method: "DELETE",
    errorMessage: "Failed to delete income source",
    includeErrorDetail: true,
  });
}

// ── Targets (debts, contribution limits, bills) ───────────────────────────

/** Every target with its payments, newest payment first. */
export function getTargets() {
  return requestJson(`${BASE}/targets`, {
    errorMessage: "Failed to fetch targets",
  });
}

/** fields: { name, kind, targetAmount, startDate, dueDate, notes } (see targetFormToRequest). */
export function createTarget(fields) {
  return requestJson(`${BASE}/targets`, {
    method: "POST",
    body: fields,
    errorMessage: "Failed to create target",
    includeErrorDetail: true,
  });
}

/** Replaces the target's fields; its payments are kept. */
export function updateTarget(id, fields) {
  return requestJson(`${BASE}/targets/${id}`, {
    method: "PUT",
    body: fields,
    errorMessage: "Failed to update target",
    includeErrorDetail: true,
  });
}

/** Deletes the target and every payment logged against it. */
export function deleteTarget(id) {
  return requestMaybeJson(`${BASE}/targets/${id}`, {
    method: "DELETE",
    errorMessage: "Failed to delete target",
    includeErrorDetail: true,
  });
}

/** payment: { paidOn, amount, note } (see paymentFormToRequest). */
export function addTargetPayment(targetId, payment) {
  return requestJson(`${BASE}/targets/${targetId}/payments`, {
    method: "POST",
    body: payment,
    errorMessage: "Failed to log payment",
    includeErrorDetail: true,
  });
}

export function updateTargetPayment(targetId, paymentId, payment) {
  return requestJson(`${BASE}/targets/${targetId}/payments/${paymentId}`, {
    method: "PUT",
    body: payment,
    errorMessage: "Failed to update payment",
    includeErrorDetail: true,
  });
}

export function deleteTargetPayment(targetId, paymentId) {
  return requestMaybeJson(`${BASE}/targets/${targetId}/payments/${paymentId}`, {
    method: "DELETE",
    errorMessage: "Failed to delete payment",
    includeErrorDetail: true,
  });
}
