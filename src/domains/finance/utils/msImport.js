// Reads account balances out of a pasted Morgan Stanley Online Home page
// (Cmd+A, Cmd+C on the page, grouped by Institutions). Web only: copying a
// whole page isn't practical on a phone, so utility-hub-mobile has no mirror.
//
// The page lists each account as a label ("Checking", "-1234", sometimes an
// institution line) followed by its value columns. Assets: Total Assets,
// Available Cash, Today's Change. Liabilities: Current Max Available,
// Available to Borrow, Outstanding Balance. A missing value shows as "—".

const MONEY = /^(-?)\$?(\d{1,3}(?:,\d{3})+|\d+)\.(\d{2})$/;
const NO_VALUE = /^(—|–|-|N\/A)$/;

// Which value column holds the balance, per section.
const BALANCE_COLUMN = { ASSET: 0, LIABILITY: 2 };

/** The Assets and Liabilities tables as text, or null if the paste lacks them. */
function splitSections(text) {
  const lines = text.split(/\r?\n/);
  const isLine = (word) => (line) => line.trim() === word;
  const assetsAt = lines.findIndex(isLine("Assets"));
  if (assetsAt === -1) return null;
  const liabilitiesAt = lines.findIndex(
    (line, i) => i > assetsAt && isLine("Liabilities")(line),
  );
  if (liabilitiesAt === -1) return null;
  let end = lines.findIndex(
    (line, i) =>
      i > liabilitiesAt &&
      /^(Available Cash figures|Historical Value)/.test(line.trim()),
  );
  if (end === -1) end = lines.length;
  return {
    ASSET: lines.slice(assetsAt + 1, liabilitiesAt).join("\n"),
    LIABILITY: lines.slice(liabilitiesAt + 1, end).join("\n"),
  };
}

function matcher(match) {
  const escaped = match.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // Digits only (last four of an account number): don't match inside a longer number.
  const source = /^\d+$/.test(match) ? `(?<!\\d)${escaped}(?!\\d)` : escaped;
  return new RegExp(source, "gi");
}

/**
 * The balance in the given column after `match`, skipping label text
 * (like an institution name) until the first value.
 */
function findBalance(section, match, column) {
  const hits = [...section.matchAll(matcher(match))];
  if (hits.length === 0) return { status: "not-found" };
  if (hits.length > 1) return { status: "ambiguous" };

  const after = section.slice(hits[0].index + hits[0][0].length);
  const tokens = after
    .split(/[\n\t]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  const values = [];
  for (const token of tokens.slice(0, 10)) {
    const isValue = MONEY.test(token) || NO_VALUE.test(token);
    if (isValue) values.push(token);
    else if (values.length > 0) break; // the row's values have ended
    if (values.length > column) break;
  }
  const token = values[column];
  const money = token && MONEY.exec(token);
  if (!money) return { status: "unavailable" };
  const value = Number(`${money[1]}${money[2].replace(/,/g, "")}.${money[3]}`);
  return { status: "ok", value };
}

/** "As of 12/12/2026 2:36 PM ET" → "2026-12-12", or null. */
function findAsOf(text) {
  const m = /As of (\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(text);
  if (!m) return null;
  return `${m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`;
}

/**
 * Match the pasted page against every active account that has an import match.
 *
 * @param {string} text the pasted page
 * @param {Array<{ id: number, accountName: string, category: "ASSET" | "LIABILITY",
 *   archived: boolean, importMatch: string | null }>} accounts
 * @returns {{ ok: false, error: string } | { ok: true, asOf: string | null,
 *   rows: Array<{ account: object, status: "ok" | "not-found" | "ambiguous" | "unavailable",
 *   value?: number }> }}
 */
export function parseMorganStanleyPage(text, accounts = []) {
  const sections = splitSections(text ?? "");
  if (!sections) {
    return {
      ok: false,
      error:
        "Couldn't find the Assets and Liabilities tables. Copy the whole Morgan Stanley Home page (Cmd+A, Cmd+C) and paste it here.",
    };
  }
  const rows = accounts
    .filter((a) => !a.archived && a.importMatch?.trim())
    .map((account) => ({
      account,
      ...findBalance(
        sections[account.category] ?? "",
        account.importMatch.trim(),
        BALANCE_COLUMN[account.category] ?? 0,
      ),
    }));
  return { ok: true, asOf: findAsOf(text), rows };
}

/** The month a balance dated `isoDate` ("YYYY-MM-DD") is stored under: "YYYY-MM-01". */
export function monthOf(isoDate) {
  return `${isoDate.slice(0, 7)}-01`;
}
