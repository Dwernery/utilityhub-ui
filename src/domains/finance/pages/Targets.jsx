import { useMemo, useState } from "react";
import { ChevronDown, Plus } from "lucide-react";
import { LoadingState } from "../../../components/LoadingState";
import { LoadError } from "../../../components/LoadError";
import { useToast } from "../../../context/ToastContext";
import { formatDate, todayIso } from "../../../lib/dates";
import {
  useDeleteTarget,
  useDeleteTargetPayment,
  useSaveTarget,
  useSaveTargetPayment,
  useTargets,
} from "../hooks";
import {
  ColorTile,
  KindIcon,
  PaymentFormModal,
  TargetCard,
  TargetDetailModal,
  TargetFormModal,
} from "../components/TargetParts";
import {
  emptyTargetForm,
  formatMoney,
  groupTargets,
  KIND_INFO,
  newPaymentForm,
  paymentFormToRequest,
  paymentToForm,
  TARGET_KINDS,
  targetFormToRequest,
  targetProgress,
  targetsSummary,
  targetToForm,
} from "../utils/targets";

/**
 * Payments (financing, tax bills) and contribution limits: an amount each, with payments
 * logged against it, optionally on a schedule. Separate from net worth, balances and
 * expenses. Mirrors utility-hub-mobile's Targets section.
 */
export function Targets() {
  const {
    data: targets,
    isPending,
    isLoadingError,
    error,
    refetch,
    isFetching,
  } = useTargets();
  const saveTarget = useSaveTarget();
  const deleteTarget = useDeleteTarget();
  const savePayment = useSaveTargetPayment();
  const deletePayment = useDeleteTargetPayment();
  const addToast = useToast();

  // Which window is open. The detail is hidden (not closed) while a form is on top,
  // and comes back when the form closes.
  const [detailId, setDetailId] = useState(null);
  const [targetForm, setTargetForm] = useState(null); // { title, id?, initial }
  const [paymentForm, setPaymentForm] = useState(null); // { title, targetId, paymentId?, initial }
  const [showFinished, setShowFinished] = useState(false);

  const today = todayIso();
  const { sections, finished } = useMemo(
    () => groupTargets(targets, today),
    [targets, today],
  );
  const summary = useMemo(
    () => targetsSummary(targets, today),
    [targets, today],
  );
  const detail = targets?.find((t) => t.id === detailId) ?? null;

  const openPaymentForm = (target) =>
    setPaymentForm({
      title: `Log ${KIND_INFO[target.kind].payment.toLowerCase()} · ${target.name}`,
      targetId: target.id,
      initial: newPaymentForm(target, today),
    });

  const handleSaveTarget = async (form) => {
    const parsed = targetFormToRequest(form);
    if (!parsed.ok) {
      addToast(parsed.error, "error");
      return;
    }
    try {
      const saved = await saveTarget.mutateAsync({
        id: targetForm.id,
        fields: parsed.value,
      });
      addToast(
        targetForm.id ? "Target updated" : `${saved.name} added`,
        "success",
      );
      setTargetForm(null);
      if (!targetForm.id) setDetailId(saved.id);
    } catch (err) {
      addToast(err.message || "Failed to save target", "error");
    }
  };

  const handleSavePayment = async (form) => {
    const parsed = paymentFormToRequest(form);
    if (!parsed.ok) {
      addToast(parsed.error, "error");
      return;
    }
    try {
      await savePayment.mutateAsync({
        targetId: paymentForm.targetId,
        paymentId: paymentForm.paymentId,
        payment: parsed.value,
      });
      addToast(
        paymentForm.paymentId ? "Payment updated" : "Payment logged",
        "success",
      );
      setPaymentForm(null);
    } catch (err) {
      addToast(err.message || "Failed to save payment", "error");
    }
  };

  const handleDeleteTarget = async (target) => {
    const count = target.payments?.length ?? 0;
    const also = count
      ? ` and its ${count} ${count === 1 ? "payment" : "payments"}`
      : "";
    if (!confirm(`Delete ${target.name}${also}?`)) return;
    try {
      await deleteTarget.mutateAsync(target.id);
      setDetailId(null);
      addToast(`${target.name} deleted`, "success");
    } catch (err) {
      addToast(err.message || "Failed to delete target", "error");
    }
  };

  const handleDeletePayment = async (target, payment) => {
    if (
      !confirm(
        `Delete the ${formatMoney(payment.amount)} payment from ${formatDate(payment.paidOn)}?`,
      )
    )
      return;
    try {
      await deletePayment.mutateAsync({
        targetId: target.id,
        paymentId: payment.id,
      });
      addToast("Payment deleted", "success");
    } catch (err) {
      addToast(err.message || "Failed to delete payment", "error");
    }
  };

  if (isPending) return <LoadingState what="targets" />;
  if (isLoadingError) {
    return (
      <LoadError
        what="targets"
        error={error}
        onRetry={() => refetch()}
        retrying={isFetching}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4 pb-16 md:pb-8">
      {targets.length === 0 ? (
        <div className="flex flex-col items-center gap-4 bg-white rounded-2xl p-8 sm:p-10 border border-slate-200 shadow-xl text-center">
          <div>
            <h2 className="text-xl font-bold text-slate-800">
              Track the big stuff
            </h2>
            <p className="text-slate-500 text-sm mt-1 max-w-md">
              Anything with an amount to reach: a purchase you financed, a
              yearly contribution limit, a tax bill. Log payments as you make
              them and see what's left.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full max-w-xl">
            {TARGET_KINDS.map((kind) => (
              <button
                key={kind}
                onClick={() =>
                  setTargetForm({
                    title: `New ${KIND_INFO[kind].label.toLowerCase()}`,
                    initial: emptyTargetForm(kind, today),
                  })
                }
                className="flex flex-col items-center gap-2 p-4 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50 hover:cursor-pointer"
              >
                <KindIcon kind={kind} size={20} />
                <span className="font-semibold text-slate-800">
                  Add a {KIND_INFO[kind].label.toLowerCase()}
                </span>
                <span className="text-xs text-slate-500">
                  {KIND_INFO[kind].hint}
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 md:gap-4">
            <ColorTile
              label="Left to pay"
              value={summary.leftToPay}
              tone="rose"
            />
            <ColorTile
              label="Left to contribute"
              value={summary.leftToContribute}
              tone="emerald"
            />
            <ColorTile
              label={`Paid in ${today.slice(0, 4)}`}
              value={summary.paidThisYear}
              tone="blue"
            />
            <ColorTile
              label={`Contributed in ${today.slice(0, 4)}`}
              value={summary.contributedThisYear}
              tone="blue"
            />
          </div>

          <div className="flex items-center justify-end">
            <button
              onClick={() =>
                setTargetForm({
                  title: "New target",
                  initial: emptyTargetForm("PAYMENT", today),
                })
              }
              className="flex items-center gap-2 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold text-sm hover:cursor-pointer"
            >
              <Plus size={16} />
              <span>Add target</span>
            </button>
          </div>

          {sections.length === 0 && (
            <div className="bg-white rounded-2xl p-8 border border-slate-200 shadow-md text-center text-slate-500 text-sm">
              Everything's finished. Nice.
            </div>
          )}

          {sections.map(({ kind, items }) => (
            <section key={kind}>
              <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-2 px-1">
                {KIND_INFO[kind].plural}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 md:gap-4">
                {items.map(({ target, progress }) => (
                  <TargetCard
                    key={target.id}
                    target={target}
                    progress={progress}
                    onOpen={() => setDetailId(target.id)}
                    onLogPayment={() => openPaymentForm(target)}
                  />
                ))}
              </div>
            </section>
          ))}

          {finished.length > 0 && (
            <section>
              <button
                onClick={() => setShowFinished((v) => !v)}
                className="flex items-center gap-1.5 text-sm font-semibold text-slate-500 uppercase tracking-wider mb-2 px-1 hover:text-slate-700 hover:cursor-pointer"
                aria-expanded={showFinished}
              >
                <ChevronDown
                  size={16}
                  className={`transition-transform ${showFinished ? "" : "-rotate-90"}`}
                />
                Finished ({finished.length})
              </button>
              {showFinished && (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 md:gap-4 opacity-80">
                  {finished.map(({ target, progress }) => (
                    <TargetCard
                      key={target.id}
                      target={target}
                      progress={progress}
                      onOpen={() => setDetailId(target.id)}
                    />
                  ))}
                </div>
              )}
            </section>
          )}
        </>
      )}

      {detail && !targetForm && !paymentForm && (
        <TargetDetailModal
          target={detail}
          progress={targetProgress(detail, today)}
          onClose={() => setDetailId(null)}
          onLogPayment={() => openPaymentForm(detail)}
          onEditPayment={(payment) =>
            setPaymentForm({
              title: `Edit ${KIND_INFO[detail.kind].payment.toLowerCase()}`,
              targetId: detail.id,
              paymentId: payment.id,
              initial: paymentToForm(payment),
            })
          }
          onDeletePayment={(payment) => handleDeletePayment(detail, payment)}
          onEdit={() =>
            setTargetForm({
              title: "Edit target",
              id: detail.id,
              initial: targetToForm(detail),
            })
          }
          onDelete={() => handleDeleteTarget(detail)}
        />
      )}

      {targetForm && (
        <TargetFormModal
          title={targetForm.title}
          initial={targetForm.initial}
          isNew={!targetForm.id}
          saving={saveTarget.isPending}
          onSave={handleSaveTarget}
          onClose={() => setTargetForm(null)}
        />
      )}

      {paymentForm && (
        <PaymentFormModal
          title={paymentForm.title}
          initial={paymentForm.initial}
          saving={savePayment.isPending}
          onSave={handleSavePayment}
          onClose={() => setPaymentForm(null)}
        />
      )}
    </div>
  );
}
