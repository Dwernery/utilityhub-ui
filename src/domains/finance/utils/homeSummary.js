import { byDate, isoYear, previousMonthIso } from "../../../lib/dates";

/**
 * Numbers for the home page's Finances card. Mirrors utility-hub-mobile's
 * lib/finance/utils/homeSummary.ts (which was ported from this card).
 *
 * - netWorth: the latest month this year, the current one so far included
 *   (before this year has one, last year's latest)
 * - dollarChange / percentChange: vs. the previous year's December snapshot
 * - projectedNetWorth: netWorth + unpaid income − unpaid expenses
 * - projectedDollarChange / projectedPercentChange: projectedNetWorth vs. the
 *   last complete month, so the whole month's change and not just what's unpaid
 * - accountChanges: non-liability accounts in the latest snapshot vs. the
 *   calendar month before it (change/percentChange null when it had none)
 */
export function financeHomeSummary(history, transactions, now = new Date()) {
  const all = history ?? [];
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  const thisMonth = `${currentYear}-${String(currentMonth).padStart(2, "0")}`;
  const upToNow = all
    .filter((e) => e.date.slice(0, 7) <= thisMonth)
    .sort(byDate);
  const latestEntry =
    upToNow.filter((e) => isoYear(e.date) === currentYear).at(-1) ?? null;

  // Account changes vs. the calendar month directly before the latest snapshot
  let accountChanges = [];
  if (latestEntry?.accounts?.length) {
    const prevDate = previousMonthIso(latestEntry.date);
    const prevEntry = all.find((e) => e.date === prevDate);

    accountChanges = latestEntry.accounts
      .filter((a) => a.category !== "LIABILITY")
      .map((account) => {
        const prevAccount = prevEntry?.accounts?.find(
          (a) => a.accountId === account.accountId,
        );
        if (!prevAccount)
          return { ...account, change: null, percentChange: null };
        const prevBalance = prevAccount.balance || 0;
        const change = (account.balance || 0) - prevBalance;
        return {
          ...account,
          change,
          percentChange: prevBalance !== 0 ? (change / prevBalance) * 100 : 0,
        };
      });
  }

  const headline = latestEntry ?? upToNow.at(-1) ?? null;
  if (!headline) {
    return {
      netWorth: 0,
      dollarChange: 0,
      percentChange: 0,
      projectedNetWorth: 0,
      projectedDollarChange: 0,
      projectedPercentChange: 0,
      accountChanges,
    };
  }

  const netWorth = headline.netWorth;
  const prevYearEnd = all.find((e) => e.date === `${currentYear - 1}-12-01`);
  const prevYearEndNetWorth = prevYearEnd?.netWorth || netWorth;
  const dollarChange = netWorth - prevYearEndNetWorth;
  const percentChange =
    prevYearEndNetWorth !== 0 ? (dollarChange / prevYearEndNetWorth) * 100 : 0;

  let unpaidIncome = 0;
  let unpaidExpenses = 0;
  for (const t of transactions ?? []) {
    if (t.paid) continue;
    if (t.transactionType === "INCOME") unpaidIncome += t.amount;
    else if (t.transactionType === "EXPENSE") unpaidExpenses += t.amount;
  }
  const projectedNetWorth = netWorth + unpaidIncome - unpaidExpenses;
  const lastComplete = upToNow
    .filter((e) => e.date.slice(0, 7) < thisMonth)
    .at(-1);
  const projectedFrom = (lastComplete ?? headline).netWorth;
  const projectedDollarChange = projectedNetWorth - projectedFrom;
  const projectedPercentChange =
    projectedFrom !== 0 ? (projectedDollarChange / projectedFrom) * 100 : 0;

  return {
    netWorth,
    dollarChange,
    percentChange,
    projectedNetWorth,
    projectedDollarChange,
    projectedPercentChange,
    accountChanges,
  };
}
