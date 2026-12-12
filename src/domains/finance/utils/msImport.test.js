import { describe, it, expect } from "vitest";
import { monthOf, parseMorganStanleyPage } from "./msImport";

// Same layout as Morgan Stanley Online's Home page text (grouped by
// Institutions); account numbers and amounts are made up.
const PAGE = `Total Wealth
Includes external account data
$1,111.11
Total Assets
$2,222.22
Total Liabilities
$1,111.11
As of 3/4/2026 2:36 PM ET |
Overview
Assets
$0.00 balances
Group/Account
Total
Assets($)
Available
Cash($)
Today's
Change
Actions
Total
9,999.99
100.00
—
Morgan Stanley
1,200.00
100.00
—
—
Checking
-1111
100.00
100.00
—
—
Roth IRA
-2222
1,100.00
50.00
—
—
Signature Savings
-3333
Morgan Stanley Private Bank
2,500.50
2,500.00
—
—
Empower Retirement-Your Retirement Plan
4,000.00
—
—
—
Manual Accounts
300,000.00
—
—
—
Liabilities
Group/Account
Current Max
Available($)
Available to
Borrow($)
Outstanding
Balance($)
Total
—
—
250,000.25
Manual Accounts
—
—
250,000.25
Available Cash figures do not include Morgan Stanley & Co. and External accounts and assets.
Historical Value
Manual Accounts
My Top Holdings
APPLE INC
1,111.00`;

const acct = (id, accountName, category, importMatch, archived = false) => ({
  id,
  accountName,
  category,
  importMatch,
  archived,
});

const ACCOUNTS = [
  acct(1, "Checking", "ASSET", "1111"),
  acct(2, "Roth IRA", "ASSET", "2222"),
  acct(3, "Savings", "ASSET", "-3333"),
  acct(4, "401k", "ASSET", "empower"),
  acct(5, "Home", "ASSET", "Manual Accounts"),
  acct(6, "Home Mortgage", "LIABILITY", "Manual Accounts"),
];

const valuesOf = (result) =>
  Object.fromEntries(
    result.rows.map((r) => [r.account.accountName, r.value ?? r.status]),
  );

describe("parseMorganStanleyPage", () => {
  it("reads every account's balance, liabilities from Outstanding Balance", () => {
    const result = parseMorganStanleyPage(PAGE, ACCOUNTS);
    expect(result.ok).toBe(true);
    expect(valuesOf(result)).toEqual({
      Checking: 100,
      "Roth IRA": 1100,
      Savings: 2500.5,
      "401k": 4000,
      Home: 300000,
      "Home Mortgage": 250000.25,
    });
    expect(result.asOf).toBe("2026-03-04");
  });

  it("reads tab-separated rows (a copied HTML table) the same way", () => {
    const tabbed = PAGE.replace(
      "Checking\n-1111\n100.00\n100.00",
      "Checking -1111\t100.00\t100.00",
    );
    expect(valuesOf(parseMorganStanleyPage(tabbed, ACCOUNTS)).Checking).toBe(
      100,
    );
  });

  it("skips archived accounts and ones without a match", () => {
    const result = parseMorganStanleyPage(PAGE, [
      acct(1, "Checking", "ASSET", "1111", true),
      acct(2, "Cash", "ASSET", null),
      acct(3, "Blank", "ASSET", "  "),
    ]);
    expect(result.rows).toEqual([]);
  });

  it("flags a match that isn't on the page, or is there twice", () => {
    const result = parseMorganStanleyPage(PAGE, [
      acct(1, "Brokerage", "ASSET", "9999"),
      acct(2, "Anything MS", "ASSET", "Morgan Stanley"),
    ]);
    expect(valuesOf(result)).toEqual({
      Brokerage: "not-found",
      "Anything MS": "ambiguous",
    });
  });

  it("doesn't match the last four inside a longer number", () => {
    const result = parseMorganStanleyPage(PAGE, [acct(1, "X", "ASSET", "111")]);
    expect(result.rows[0].status).toBe("not-found");
  });

  it("reports a row with no value instead of taking the next row's", () => {
    const page = PAGE.replace(
      "Empower Retirement-Your Retirement Plan\n4,000.00",
      "Empower Retirement-Your Retirement Plan\n—",
    );
    const result = parseMorganStanleyPage(page, [
      acct(4, "401k", "ASSET", "Empower"),
    ]);
    expect(result.rows[0].status).toBe("unavailable");
  });

  it("reads negative balances", () => {
    const page = PAGE.replace("-1111\n100.00", "-1111\n-$12.34");
    const result = parseMorganStanleyPage(page, [
      acct(1, "Checking", "ASSET", "1111"),
    ]);
    expect(result.rows[0].value).toBe(-12.34);
  });

  it("fails clearly when the paste isn't the Home page", () => {
    const result = parseMorganStanleyPage("hello world", ACCOUNTS);
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/Assets and Liabilities/);
  });
});

describe("monthOf", () => {
  it("is the first of the date's month", () => {
    expect(monthOf("2026-12-12")).toBe("2026-12-01");
  });
});
