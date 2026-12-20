import {
  daysBetween,
  isoMonth,
  isoYear,
  parseLocalDate,
  todayIso,
  toIsoDate,
} from "../../../lib/dates";
import { parseMoney } from "./currency";

// Targets: payments (financing, tax bills) and contribution limits, each an amount to
// reach with payments logged against it, optionally on a schedule (monthly, twice a
// year…). Everything here is worked out from the API's list, so nothing is stored.
// Mirrors utility-hub-mobile's lib/finance/utils/targets.ts; the shared cases in
// shared-cases.json run against both.

export const TARGET_KINDS = ["PAYMENT", "CONTRIBUTION"];

/** The words each kind uses. The maths is the same for every kind. */
export const KIND_INFO = {
  PAYMENT: {
    label: "Payment",
    plural: "Payments",
    left: "left to pay",
    payment: "Payment",
    due: "Pay by",
    hint: "Something you owe, like a financed purchase or property tax. Set how often you pay it.",
  },
  CONTRIBUTION: {
    label: "Contribution",
    plural: "Contributions",
    left: "left to contribute",
    payment: "Contribution",
    due: "Deadline",
    hint: "A yearly limit to fill, like a Roth IRA, by its deadline.",
  },
};

/** How often a target can be paid, in form order. No frequency (null) means no schedule. */
export const FREQUENCIES = [
  { value: "MONTHLY", label: "Monthly", months: 1 },
  { value: "QUARTERLY", label: "Quarterly", months: 3 },
  { value: "SEMIANNUAL", label: "Twice a year", months: 6 },
  { value: "ANNUAL", label: "Yearly", months: 12 },
];

/** "Monthly", "Twice a year"…, or "Flexible" for no schedule. */
export const frequencyLabel = (frequency) =>
  FREQUENCIES.find((f) => f.value === frequency)?.label ?? "Flexible";

/** "MONTHLY" for a payment, no schedule ("") for a contribution: how a new target starts. */
export const defaultFrequency = (kind) => (kind === "PAYMENT" ? "MONTHLY" : "");

const cents = (n) => Math.round(n * 100) / 100;
const sum = (payments) => payments.reduce((t, p) => t + Number(p.amount), 0);

/** Months since year 0, so two dates' months can be subtracted. */
const monthIndex = (iso) => isoYear(iso) * 12 + isoMonth(iso) - 1;

/** The date in month `index` on `day` (the 31st becomes the month's last day). */
const dateInMonth = (index, day) => {
  const year = Math.floor(index / 12);
  const month = (index % 12) + 1;
  const last = new Date(year, month, 0).getDate();
  return `${year}-${String(month).padStart(2, "0")}-${String(Math.min(day, last)).padStart(2, "0")}`;
};

/**
 * A target's installment dates, latest first: the due date, then every `step` months
 * before it on the same day, back to the start date (or the day the target was added).
 */
function installments(target, step) {
  const due = target.dueDate;
  const start = target.startDate ?? target.createdAt.slice(0, 10);
  const day = Number(due.slice(8, 10));
  const dates = [due];
  for (let k = 1; ; k += 1) {
    const date = dateInMonth(monthIndex(due) - k * step, day);
    if (date < start) return dates;
    dates.push(date);
  }
}

/**
 * Where a target stands on `today`.
 *
 * - paid / remaining: money; remaining never below 0.
 * - fraction: paid / target, capped at 1 (for progress bars).
 * - perPayment: what each installment from today to the due date needs, to start a new
 *   payment's amount. Installments fall on the due date and every period before it, back to
 *   the start (see installments); without a schedule, months stand in for them. Payments
 *   since the last installment go toward the next one; once they cover it, it's done. Null
 *   without a due date, or when nothing is left or the date has passed.
 * - status: "done" (paid off or maxed out), "closed" (a contribution whose deadline passed
 *   with some of the limit unused), or "open". Done and closed targets are finished.
 */
export function targetProgress(target, today = todayIso()) {
  const amount = Number(target.targetAmount);
  const payments = target.payments ?? [];
  const paid = cents(sum(payments));
  const remaining = cents(Math.max(0, amount - paid));
  const fraction = amount > 0 ? Math.min(1, paid / amount) : 0;
  const due = target.dueDate;

  let perPayment = null;
  if (due && remaining > 0 && due >= today) {
    const step =
      FREQUENCIES.find((f) => f.value === target.frequency)?.months ?? 1;
    const dates = installments(target, step);
    const upcoming = dates.filter((d) => d >= today);
    const lastPassed = dates.find((d) => d < today) ?? "";
    const paidSince = sum(
      payments.filter((p) => p.paidOn > lastPassed && p.paidOn <= today),
    );
    const covered =
      upcoming.length > 1 &&
      paidSince >= (remaining + paidSince) / upcoming.length;
    perPayment = cents(
      remaining / (covered ? upcoming.length - 1 : upcoming.length),
    );
  }

  let status = "open";
  if (remaining === 0) status = "done";
  else if (target.kind === "CONTRIBUTION" && due && due < today)
    status = "closed";

  return { paid, remaining, fraction, perPayment, status };
}

/** By due date (soonest first, or latest first with `latestFirst`; none last), then name. */
const byDueThenName =
  (latestFirst = false) =>
  (a, b) => {
    const ad = a.target.dueDate;
    const bd = b.target.dueDate;
    if (ad !== bd) {
      if (!ad) return 1;
      if (!bd) return -1;
      return ad < bd !== latestFirst ? -1 : 1;
    }
    return a.target.name.localeCompare(b.target.name);
  };

/**
 * The page's layout: a section per kind (only kinds with an unfinished target), each
 * soonest due first, then the finished targets, most recently due first.
 * Each item is { target, progress }.
 */
export function groupTargets(targets, today = todayIso()) {
  const items = (targets ?? []).map((target) => ({
    target,
    progress: targetProgress(target, today),
  }));
  const active = items.filter((i) => i.progress.status === "open");
  const sections = TARGET_KINDS.map((kind) => ({
    kind,
    items: active.filter((i) => i.target.kind === kind).sort(byDueThenName()),
  })).filter((s) => s.items.length > 0);
  const finished = items
    .filter((i) => i.progress.status !== "open")
    .sort(byDueThenName(true));
  return { sections, finished };
}

/**
 * The summary tiles, across unfinished targets and this calendar year:
 * - leftToPay: what's still owed on payments.
 * - leftToContribute: contribution room whose deadline hasn't passed.
 * - paidThisYear / contributedThisYear: what was logged this year against each kind.
 */
export function targetsSummary(targets, today = todayIso()) {
  const year = isoYear(today);
  const totals = {
    leftToPay: 0,
    leftToContribute: 0,
    paidThisYear: 0,
    contributedThisYear: 0,
  };
  for (const target of targets ?? []) {
    const { remaining, status } = targetProgress(target, today);
    const thisYear = sum(
      (target.payments ?? []).filter((p) => isoYear(p.paidOn) === year),
    );
    if (target.kind === "CONTRIBUTION") {
      totals.contributedThisYear += thisYear;
      if (status === "open") totals.leftToContribute += remaining;
    } else {
      totals.paidThisYear += thisYear;
      totals.leftToPay += remaining;
    }
  }
  return Object.fromEntries(
    Object.entries(totals).map(([key, value]) => [key, cents(value)]),
  );
}

/**
 * The detail chart: paid so far over time, and the even pace from the start date to the
 * due date when both are set. Days are counted from `origin` (the start date, or else
 * the first payment, or else today), so either app can plot them on a plain number axis.
 *
 * - paid: one point at the origin (0), one per day with payments (running total), and
 *   one for today, when today comes after the last payment.
 * - pace: [{ date, day, value }] from (start, 0) to (due, target), or null.
 */
export function targetChartSeries(target, today = todayIso()) {
  const payments = [...(target.payments ?? [])].sort((a, b) =>
    a.paidOn < b.paidOn ? -1 : a.paidOn > b.paidOn ? 1 : 0,
  );
  const origin = target.startDate ?? payments[0]?.paidOn ?? today;
  const point = (date, value) => ({
    date,
    day: daysBetween(origin, date),
    value: cents(value),
  });

  const paid = [point(origin, 0)];
  let total = 0;
  for (const payment of payments) {
    total += Number(payment.amount);
    const last = paid[paid.length - 1];
    if (last.date === payment.paidOn) last.value = cents(total);
    else paid.push(point(payment.paidOn, total));
  }
  if (today > paid[paid.length - 1].date) paid.push(point(today, total));

  const pace =
    target.startDate && target.dueDate
      ? [
          point(target.startDate, 0),
          point(target.dueDate, Number(target.targetAmount)),
        ]
      : null;

  return { origin, paid, pace };
}

/** `days` after `iso`, as an ISO date. */
export const addDays = (iso, days) => {
  const d = parseLocalDate(iso);
  d.setDate(d.getDate() + days);
  return toIsoDate(d);
};

/**
 * The chart's x-axis: up to `max` evenly spaced { day, label }. Labels are months
 * ("Jan '27") over more than 3 months, days ("Jan 5") otherwise, and never repeat.
 */
export function chartTicks(origin, lastDay, max) {
  const long = lastDay > 90;
  const count = Math.max(
    2,
    Math.min(max, lastDay + 1, long ? Math.floor(lastDay / 31) + 1 : max),
  );
  const ticks = [];
  for (let i = 0; i < count; i += 1) {
    const day = Math.round((i * lastDay) / (count - 1));
    const date = parseLocalDate(addDays(origin, day));
    const label = long
      ? `${date.toLocaleDateString("en-US", { month: "short" })} '${String(date.getFullYear()).slice(2)}`
      : date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    if (!ticks.some((t) => t.label === label)) ticks.push({ day, label });
  }
  return ticks;
}

/** A blank form for a new target of `kind`; a payment starts today, on a monthly schedule. */
export const emptyTargetForm = (kind, today = todayIso()) => ({
  name: "",
  kind,
  frequency: defaultFrequency(kind),
  targetAmount: "",
  startDate: kind === "PAYMENT" ? today : "",
  dueDate: "",
  notes: "",
});

/** A target's fields as form strings, for editing. */
export const targetToForm = (target) => ({
  name: target.name,
  kind: target.kind,
  frequency: target.frequency ?? "",
  targetAmount: String(target.targetAmount),
  startDate: target.startDate ?? "",
  dueDate: target.dueDate ?? "",
  notes: target.notes ?? "",
});

/**
 * A new payment's form: dated today, for the last payment's amount (a monthly payment is
 * usually the same each time), or else what the next installment needs.
 */
export function newPaymentForm(target, today = todayIso()) {
  const amount =
    target.payments?.[0]?.amount ?? targetProgress(target, today).perPayment;
  return {
    paidOn: today,
    amount: amount != null ? String(amount) : "",
    note: "",
  };
}

/** A payment's fields as form strings, for editing. */
export const paymentToForm = (payment) => ({
  paidOn: payment.paidOn,
  amount: String(payment.amount),
  note: payment.note ?? "",
});

/**
 * Checks the target form (strings as typed) and builds the API request.
 * @returns {{ ok: true, value: object } | { ok: false, error: string }}
 */
export function targetFormToRequest(form) {
  const name = (form.name ?? "").trim();
  if (!name) return { ok: false, error: "Enter a name" };
  if (name.length > 100)
    return { ok: false, error: "Use at most 100 characters for the name" };
  if (!TARGET_KINDS.includes(form.kind))
    return { ok: false, error: "Pick a kind" };
  const frequency = form.frequency || null;
  if (frequency && !FREQUENCIES.some((f) => f.value === frequency))
    return { ok: false, error: "Pick how often it's paid" };
  const amount = parseMoney(form.targetAmount);
  if (!amount.ok) return amount;
  if (amount.value <= 0)
    return { ok: false, error: "The target must be more than $0" };
  const startDate = form.startDate || null;
  const dueDate = form.dueDate || null;
  if (startDate && dueDate && startDate > dueDate) {
    return {
      ok: false,
      error: "The start date must be on or before the due date",
    };
  }
  const notes = (form.notes ?? "").trim();
  return {
    ok: true,
    value: {
      name,
      kind: form.kind,
      frequency,
      targetAmount: amount.value,
      startDate,
      dueDate,
      notes: notes || null,
    },
  };
}

/**
 * Checks the payment form (strings as typed) and builds the API request.
 * @returns {{ ok: true, value: object } | { ok: false, error: string }}
 */
export function paymentFormToRequest(form) {
  if (!form.paidOn) return { ok: false, error: "Pick a date" };
  const amount = parseMoney(form.amount);
  if (!amount.ok) return amount;
  if (amount.value <= 0)
    return { ok: false, error: "The amount must be more than $0" };
  const note = (form.note ?? "").trim();
  return {
    ok: true,
    value: { paidOn: form.paidOn, amount: amount.value, note: note || null },
  };
}

const moneyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

/** "$1,250" for whole dollars, "$1,250.50" otherwise. */
export const formatMoney = (n) =>
  moneyFormatter.format(Number(n)).replace(/\.(\d)$/, ".$10");
