import { useState } from "react";
import { CreditCard, Pencil, PiggyBank, Plus, Trash2 } from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Modal } from "../../../components/Modal";
import { formatDate } from "../../../lib/dates";
import {
  addDays,
  chartTicks,
  defaultFrequency,
  FREQUENCIES,
  formatMoney,
  frequencyLabel,
  KIND_INFO,
  TARGET_KINDS,
  targetChartSeries,
} from "../utils/targets";

// The Targets tab's pieces. The page (pages/Targets.jsx) owns the data and
// which window is open. Mirrors utility-hub-mobile's components/finance/targets/*.

const KIND_STYLE = {
  PAYMENT: {
    icon: CreditCard,
    chip: "bg-rose-100 text-rose-600",
    bar: "bg-rose-500",
    stroke: "#f43f5e",
  },
  CONTRIBUTION: {
    icon: PiggyBank,
    chip: "bg-emerald-100 text-emerald-600",
    bar: "bg-emerald-500",
    stroke: "#10b981",
  },
};

const LABEL =
  "block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1";
const INPUT =
  "w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500";
const PANEL =
  "bg-white w-full rounded-xl border border-slate-200 shadow-2xl mx-4 sm:mx-0 p-5";
const BUTTON_PRIMARY =
  "px-4 py-2 rounded-lg font-semibold text-sm bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white hover:cursor-pointer disabled:cursor-not-allowed";
const BUTTON_PLAIN =
  "px-4 py-2 rounded-lg font-semibold text-sm text-slate-600 hover:bg-slate-100 hover:cursor-pointer";

export function KindIcon({ kind, size = 18, className = "p-2" }) {
  const { icon: Icon, chip } = KIND_STYLE[kind];
  return (
    <span className={`rounded-lg shrink-0 ${chip} ${className}`}>
      <Icon size={size} />
    </span>
  );
}

function ProgressBar({ kind, fraction, className = "h-2" }) {
  // A sliver once anything is paid, so a small start doesn't look like nothing.
  const width = fraction > 0 ? Math.max(fraction * 100, 1.5) : 0;
  return (
    <div
      className={`w-full bg-slate-100 rounded-full overflow-hidden ${className}`}
    >
      <div
        className={`h-full rounded-full transition-all ${KIND_STYLE[kind].bar}`}
        style={{ width: `${width}%` }}
      />
    </div>
  );
}

/** One target on the page: progress and what's left, with a quick "+ Payment". */
export function TargetCard({ target, progress, onOpen, onLogPayment }) {
  const info = KIND_INFO[target.kind];
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen();
        }
      }}
      className="text-left bg-white rounded-2xl p-4 border border-slate-200 shadow-md hover:shadow-lg hover:border-slate-300 transition-all hover:cursor-pointer flex flex-col gap-3"
    >
      <div className="flex items-start gap-3">
        <KindIcon kind={target.kind} />
        <div className="min-w-0 flex-1">
          <div className="font-bold text-slate-800 truncate">{target.name}</div>
          <div className="text-xs text-slate-400 truncate">
            {frequencyLabel(target.frequency)}
            {target.dueDate && ` · ${info.due} ${formatDate(target.dueDate)}`}
          </div>
        </div>
        {onLogPayment && progress.remaining > 0 && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onLogPayment();
            }}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 hover:cursor-pointer whitespace-nowrap"
          >
            <Plus size={14} />
            {info.payment}
          </button>
        )}
      </div>

      <div>
        <div className="flex items-baseline justify-between gap-2 mb-1.5">
          <span className="text-lg font-extrabold text-slate-800">
            {formatMoney(progress.paid)}
            <span className="text-sm font-medium text-slate-400">
              {" "}
              of {formatMoney(target.targetAmount)}
            </span>
          </span>
          <span className="text-sm font-semibold text-slate-500 whitespace-nowrap">
            {Math.floor(progress.fraction * 100)}%
          </span>
        </div>
        <ProgressBar kind={target.kind} fraction={progress.fraction} />
      </div>

      {progress.remaining > 0 && progress.status !== "closed" && (
        <div className="text-sm font-semibold text-slate-700">
          {formatMoney(progress.remaining)} {info.left}
        </div>
      )}
    </div>
  );
}

const COLOR_TILE = {
  rose: { bg: "from-rose-500 to-rose-600", label: "text-rose-100" },
  emerald: { bg: "from-emerald-500 to-emerald-600", label: "text-emerald-100" },
  blue: { bg: "from-blue-500 to-blue-600", label: "text-blue-100" },
};

/** The page's summary tiles, styled like the Income & Expenses tiles. */
export function ColorTile({ label, value, tone }) {
  const t = COLOR_TILE[tone];
  return (
    <div
      className={`bg-gradient-to-br ${t.bg} rounded-lg md:rounded-xl p-2 md:p-3 shadow-lg text-center`}
    >
      <div
        className={`${t.label} text-xs font-medium uppercase tracking-wide mb-0.5`}
      >
        {label}
      </div>
      <div className="text-base md:text-lg lg:text-2xl font-bold text-white">
        {formatMoney(value)}
      </div>
    </div>
  );
}

/** One figure in the detail window (paid, left, target). */
function Stat({ label, value, done = false }) {
  return (
    <div className="bg-white rounded-xl p-3 md:p-4 border border-slate-200 shadow-md min-w-0">
      <div className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1">
        {label}
      </div>
      <div
        className={`text-lg md:text-2xl font-extrabold truncate ${done ? "text-emerald-600" : "text-slate-800"}`}
      >
        {value}
      </div>
    </div>
  );
}

// ── Forms ───────────────────────────────────────────────────────────────────

/**
 * Add or edit a target. `initial` holds the form's strings; `title` says which.
 * onSave(form) resolves when saved (the page closes the window) or throws to keep it open.
 */
export function TargetFormModal({
  title,
  initial,
  isNew,
  saving,
  onSave,
  onClose,
}) {
  const [form, setForm] = useState(initial);
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });
  const info = KIND_INFO[form.kind];

  return (
    <Modal onClose={onClose} panelClassName={`${PANEL} max-w-md`}>
      <h3 className="text-lg font-bold text-slate-800 mb-4">{title}</h3>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          onSave(form);
        }}
      >
        <div>
          <span className={LABEL}>Kind</span>
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
            {TARGET_KINDS.map((kind) => {
              const Icon = KIND_STYLE[kind].icon;
              return (
                <button
                  key={kind}
                  type="button"
                  onClick={() =>
                    setForm({
                      ...form,
                      kind,
                      // A new target starts on its kind's usual schedule.
                      ...(isNew && {
                        frequency: defaultFrequency(kind),
                      }),
                    })
                  }
                  className={`flex items-center justify-center gap-1.5 py-1.5 rounded-md text-sm font-semibold hover:cursor-pointer transition-colors ${
                    form.kind === kind
                      ? "bg-white text-slate-800 shadow-sm"
                      : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  <Icon size={14} />
                  {KIND_INFO[kind].label}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-slate-500 mt-1.5">{info.hint}</p>
        </div>
        <div>
          <label className={LABEL} htmlFor="target-name">
            Name
          </label>
          <input
            id="target-name"
            autoFocus
            value={form.name}
            onChange={set("name")}
            maxLength={100}
            className={INPUT}
            placeholder={
              form.kind === "PAYMENT"
                ? "e.g. Couch, Property tax 2026"
                : "e.g. Roth IRA 2026"
            }
          />
        </div>
        <div>
          <label className={LABEL} htmlFor="target-amount">
            {form.kind === "CONTRIBUTION" ? "Limit" : "Total to pay"}
          </label>
          <input
            id="target-amount"
            inputMode="decimal"
            value={form.targetAmount}
            onChange={set("targetAmount")}
            className={INPUT}
            placeholder="0.00"
          />
        </div>
        <div>
          <label className={LABEL} htmlFor="target-frequency">
            How often
          </label>
          <select
            id="target-frequency"
            value={form.frequency}
            onChange={set("frequency")}
            className={INPUT}
          >
            {FREQUENCIES.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
            <option value="">Flexible (no schedule)</option>
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={LABEL} htmlFor="target-start">
              Start <span className="normal-case font-normal">(optional)</span>
            </label>
            <input
              id="target-start"
              type="date"
              value={form.startDate}
              onChange={set("startDate")}
              className={INPUT}
            />
          </div>
          <div>
            <label className={LABEL} htmlFor="target-due">
              {info.due}{" "}
              <span className="normal-case font-normal">(optional)</span>
            </label>
            <input
              id="target-due"
              type="date"
              value={form.dueDate}
              onChange={set("dueDate")}
              className={INPUT}
            />
          </div>
        </div>
        <p className="text-xs text-slate-500 -mt-1">
          {form.frequency
            ? "Installments fall on the due date's day. A new payment starts at the next one's amount."
            : "Log payments whenever you make them, by the due date if there is one."}
        </p>
        <div>
          <label className={LABEL} htmlFor="target-notes">
            Notes <span className="normal-case font-normal">(optional)</span>
          </label>
          <textarea
            id="target-notes"
            rows={2}
            value={form.notes}
            onChange={set("notes")}
            maxLength={1000}
            className={INPUT}
            placeholder="Anything worth remembering"
          />
        </div>
        <div className="flex justify-end gap-2 mt-2">
          <button type="button" onClick={onClose} className={BUTTON_PLAIN}>
            Cancel
          </button>
          <button type="submit" disabled={saving} className={BUTTON_PRIMARY}>
            Save
          </button>
        </div>
      </form>
    </Modal>
  );
}

/** Log or edit a payment toward a target. */
export function PaymentFormModal({ title, initial, saving, onSave, onClose }) {
  const [form, setForm] = useState(initial);
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  return (
    <Modal onClose={onClose} panelClassName={`${PANEL} max-w-sm`}>
      <h3 className="text-lg font-bold text-slate-800 mb-4">{title}</h3>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          onSave(form);
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={LABEL} htmlFor="payment-amount">
              Amount
            </label>
            <input
              id="payment-amount"
              autoFocus
              inputMode="decimal"
              value={form.amount}
              onChange={set("amount")}
              className={INPUT}
              placeholder="0.00"
            />
          </div>
          <div>
            <label className={LABEL} htmlFor="payment-date">
              Date
            </label>
            <input
              id="payment-date"
              type="date"
              value={form.paidOn}
              onChange={set("paidOn")}
              className={INPUT}
            />
          </div>
        </div>
        <div>
          <label className={LABEL} htmlFor="payment-note">
            Note <span className="normal-case font-normal">(optional)</span>
          </label>
          <input
            id="payment-note"
            value={form.note}
            onChange={set("note")}
            maxLength={255}
            className={INPUT}
          />
        </div>
        <div className="flex justify-end gap-2 mt-2">
          <button type="button" onClick={onClose} className={BUTTON_PLAIN}>
            Cancel
          </button>
          <button type="submit" disabled={saving} className={BUTTON_PRIMARY}>
            Save
          </button>
        </div>
      </form>
    </Modal>
  );
}

// ── Detail ──────────────────────────────────────────────────────────────────

/** Paid so far (steps) against the even pace to the due date (dashed), and the target line. */
function TargetChart({ target }) {
  const { origin, paid, pace } = targetChartSeries(target);
  const lastDay = Math.max(paid.at(-1).day, pace?.at(-1).day ?? 0, 1);
  const ticks = chartTicks(origin, lastDay, 6);
  const stroke = KIND_STYLE[target.kind].stroke;

  return (
    <div className="h-56">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="#e2e8f0"
            vertical={false}
          />
          <XAxis
            type="number"
            dataKey="day"
            domain={[0, lastDay]}
            ticks={ticks.map((t) => t.day)}
            tickFormatter={(day) => ticks.find((t) => t.day === day)?.label}
            stroke="#64748b"
            tick={{ fontSize: 11 }}
          />
          <YAxis
            stroke="#64748b"
            tick={{ fontSize: 11 }}
            width={56}
            domain={[0, (max) => Math.max(max, Number(target.targetAmount))]}
            tickFormatter={(v) =>
              v >= 1000 ? `$${Math.round(v / 100) / 10}k` : `$${v}`
            }
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "#fff",
              border: "1px solid #e2e8f0",
              borderRadius: "8px",
              color: "#1e293b",
            }}
            labelFormatter={(day) => formatDate(addDays(origin, day))}
            formatter={(v, name) => [formatMoney(v), name]}
          />
          <ReferenceLine
            y={Number(target.targetAmount)}
            stroke="#94a3b8"
            strokeDasharray="2 4"
          />
          {pace && (
            <Line
              data={pace}
              dataKey="value"
              name="Even pace"
              stroke="#94a3b8"
              strokeDasharray="6 4"
              dot={false}
              isAnimationActive={false}
            />
          )}
          <Line
            data={paid}
            dataKey="value"
            name="Paid"
            type="stepAfter"
            stroke={stroke}
            strokeWidth={2.5}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Everything about one target: stats, chart, payments, and its actions. */
export function TargetDetailModal({
  target,
  progress,
  onClose,
  onLogPayment,
  onEditPayment,
  onDeletePayment,
  onEdit,
  onDelete,
}) {
  const info = KIND_INFO[target.kind];
  const payments = target.payments ?? [];

  return (
    <Modal
      onClose={onClose}
      panelClassName={`${PANEL} max-w-2xl max-h-[90dvh] flex flex-col overflow-hidden`}
    >
      {/* Only the payments list scrolls: it takes whatever height is left, so the
          buttons stay on screen. On a screen too short for even three rows of it,
          everything above the buttons scrolls instead. */}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="shrink-0">
          <div className="flex items-start gap-3 mb-4">
            <KindIcon kind={target.kind} size={22} className="p-2.5" />
            <div className="min-w-0 flex-1">
              <h3 className="text-xl font-bold text-slate-800 truncate">
                {target.name}
              </h3>
              <div className="text-sm text-slate-500">
                {info.label} · {frequencyLabel(target.frequency).toLowerCase()}
                {target.dueDate &&
                  ` · ${info.due.toLowerCase()} ${formatDate(target.dueDate)}`}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 mb-3">
            <Stat
              label={target.kind === "CONTRIBUTION" ? "Contributed" : "Paid"}
              value={formatMoney(progress.paid)}
            />
            <Stat
              label="Left"
              value={formatMoney(progress.remaining)}
              done={progress.remaining === 0}
            />
            <Stat
              label={target.kind === "CONTRIBUTION" ? "Limit" : "Target"}
              value={formatMoney(target.targetAmount)}
            />
          </div>
          <ProgressBar
            kind={target.kind}
            fraction={progress.fraction}
            className="h-2.5"
          />
          {target.notes && (
            <p className="text-sm text-slate-500 mt-2 whitespace-pre-line">
              {target.notes}
            </p>
          )}

          {payments.length > 0 && (
            <div className="mt-4">
              <TargetChart target={target} />
            </div>
          )}

          <div className="flex items-center justify-between mt-4 mb-2">
            <h4 className="text-sm font-semibold text-slate-700 uppercase tracking-wider">
              {info.plural}
            </h4>
            <button
              onClick={onLogPayment}
              className="flex items-center gap-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold text-xs hover:cursor-pointer"
            >
              <Plus size={14} />
              Log {info.payment.toLowerCase()}
            </button>
          </div>
        </div>
        {payments.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-400">
            Nothing logged yet.
          </p>
        ) : (
          <ul className="min-h-32 flex-1 overflow-y-auto divide-y divide-slate-100 border-y border-slate-100">
            {payments.map((p) => (
              <li key={p.id} className="flex items-center gap-3 py-2">
                <span className="text-sm text-slate-500 w-28 shrink-0">
                  {formatDate(p.paidOn)}
                </span>
                <span className="text-sm text-slate-500 flex-1 truncate">
                  {p.note}
                </span>
                <span className="font-semibold text-slate-800 whitespace-nowrap">
                  {formatMoney(p.amount)}
                </span>
                <span className="flex items-center gap-0.5">
                  <button
                    onClick={() => onEditPayment(p)}
                    className="p-1 text-blue-600 hover:text-blue-700 hover:cursor-pointer"
                    aria-label={`Edit ${formatDate(p.paidOn)} payment`}
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    onClick={() => onDeletePayment(p)}
                    className="p-1 text-rose-600 hover:text-rose-700 hover:cursor-pointer"
                    aria-label={`Delete ${formatDate(p.paidOn)} payment`}
                  >
                    <Trash2 size={14} />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-4 mt-1 border-t border-slate-100 shrink-0">
        <button
          onClick={onDelete}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg font-semibold text-sm text-rose-600 hover:bg-rose-50 hover:cursor-pointer"
        >
          <Trash2 size={15} />
          Delete
        </button>
        <div className="flex-1" />
        <button
          onClick={onEdit}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg font-semibold text-sm text-slate-700 border border-slate-200 hover:bg-slate-50 hover:cursor-pointer"
        >
          <Pencil size={15} />
          Edit
        </button>
        <button onClick={onClose} className={BUTTON_PRIMARY}>
          Done
        </button>
      </div>
    </Modal>
  );
}
