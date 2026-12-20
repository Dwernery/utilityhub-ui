import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as api from "./api";
import {
  ACCOUNTS_KEY,
  INCOME_SOURCES_KEY,
  NET_WORTH_HISTORY_KEY,
  TARGETS_KEY,
  TRANSACTIONS_KEY,
} from "./queryKeys";

// Finance queries and mutations. Mirrors utility-hub-mobile's lib/finance/hooks.ts.

// ── Queries ────────────────────────────────────────────────────────────────

export function useNetWorthHistory() {
  return useQuery({
    queryKey: NET_WORTH_HISTORY_KEY,
    queryFn: api.getNetWorthHistory,
  });
}

export function useTransactions() {
  return useQuery({ queryKey: TRANSACTIONS_KEY, queryFn: api.getTransactions });
}

export function useIncomeSources() {
  return useQuery({
    queryKey: INCOME_SOURCES_KEY,
    queryFn: api.getIncomeSources,
  });
}

export function useAccounts() {
  return useQuery({ queryKey: ACCOUNTS_KEY, queryFn: api.getAccounts });
}

export function useTargets() {
  return useQuery({ queryKey: TARGETS_KEY, queryFn: api.getTargets });
}

// ── Mutations ──────────────────────────────────────────────────────────────

// Each mutation refetches exactly the queries it changes, so pages never have to
// invalidate by hand (and can't forget to).

function useInvalidating(mutationFn, keys) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () =>
      Promise.all(
        keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      ),
  });
}

export const useSetAccountBalance = () =>
  useInvalidating(
    ({ accountId, date, balance }) =>
      api.updateAccountBalance(accountId, date, balance),
    [NET_WORTH_HISTORY_KEY],
  );

export const useRemoveAccountBalance = () =>
  useInvalidating(
    ({ accountId, date }) => api.deleteAccountBalance(accountId, date),
    [NET_WORTH_HISTORY_KEY],
  );

export const useCopyPreviousMonthBalances = () =>
  useInvalidating(
    (date) => api.copyPreviousMonthBalances(date),
    [NET_WORTH_HISTORY_KEY],
  );

// Names and types show in every month of the history, so it's refetched too.
export const useUpdateAccount = () =>
  useInvalidating(
    ({ id, ...fields }) => api.updateAccount(id, fields),
    [ACCOUNTS_KEY, NET_WORTH_HISTORY_KEY],
  );

// Morgan Stanley import (web only; utility-hub-mobile has no mirror).
export const useImportBalances = () =>
  useInvalidating(
    ({ date, entries }) => api.importBalances(date, entries),
    [NET_WORTH_HISTORY_KEY],
  );

export const useUpdateImportMatch = () =>
  useInvalidating(
    ({ id, importMatch }) => api.updateImportMatch(id, importMatch),
    [ACCOUNTS_KEY],
  );

// An initial balance changes the net-worth history too, so both are refetched.
export const useCreateAccount = () =>
  useInvalidating(api.createAccount, [ACCOUNTS_KEY, NET_WORTH_HISTORY_KEY]);

export const useUpdateTransaction = () =>
  useInvalidating(
    ({ id, name, amount, paid, cash }) =>
      api.updateTransaction(id, name, amount, paid, cash),
    [TRANSACTIONS_KEY],
  );

export const useCreateTransaction = () =>
  useInvalidating(api.createTransaction, [TRANSACTIONS_KEY]);

export const useDeleteTransaction = () =>
  useInvalidating((id) => api.deleteTransaction(id), [TRANSACTIONS_KEY]);

export const useClearAllPaid = () =>
  useInvalidating(() => api.clearAllPaid(), [TRANSACTIONS_KEY]);

export const useSaveIncomeSource = () =>
  useInvalidating(
    async ({ id, year, name, amount }) => {
      if (id) await api.updateIncomeSource(id, name, amount);
      else await api.createIncomeSource(year, name, amount);
    },
    [INCOME_SOURCES_KEY],
  );

export const useDeleteIncomeSource = () =>
  useInvalidating((id) => api.deleteIncomeSource(id), [INCOME_SOURCES_KEY]);

// Targets never touch net worth, balances or expenses: only their own list is refetched.
export const useSaveTarget = () =>
  useInvalidating(
    ({ id, fields }) =>
      id ? api.updateTarget(id, fields) : api.createTarget(fields),
    [TARGETS_KEY],
  );

export const useDeleteTarget = () =>
  useInvalidating((id) => api.deleteTarget(id), [TARGETS_KEY]);

export const useSaveTargetPayment = () =>
  useInvalidating(
    ({ targetId, paymentId, payment }) =>
      paymentId
        ? api.updateTargetPayment(targetId, paymentId, payment)
        : api.addTargetPayment(targetId, payment),
    [TARGETS_KEY],
  );

export const useDeleteTargetPayment = () =>
  useInvalidating(
    ({ targetId, paymentId }) => api.deleteTargetPayment(targetId, paymentId),
    [TARGETS_KEY],
  );
