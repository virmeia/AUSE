import { useState, useEffect } from 'react';
import { X, CreditCard, Loader2, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axios';

const PAYMENT_METHODS = ['Cash', 'GCash', 'Bank Transfer', 'Maya'];

// Admin Record / Update Payment Modal
export const PaymentModal = ({ request, onClose, onSuccess }) => {
  const [totalAmount, setTotalAmount] = useState('');
  const [amountPaid, setAmountPaid] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (request) {
      const total =
        Number(request.total_amount) > 0
          ? request.total_amount
          : Number(request.estimated_cost) || '';
      setTotalAmount(total);
      setAmountPaid(
        request.amount_paid !== undefined && request.amount_paid !== null
          ? request.amount_paid
          : total
      );
      setPaymentMethod(request.payment_method || 'Cash');
      setNotes(request.payment_notes || '');
    }
  }, [request]);

  useEffect(() => {
    if (!request) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [request, submitting, onClose]);

  if (!request) return null;

  const total = Number(totalAmount || 0);
  const paid = Number(amountPaid || 0);
  const computedBalance = Math.max(0, total - paid);
  const overpaid = paid > total;
  const invalid = total <= 0 || overpaid;
  const resultStatus = total > 0 && paid >= total ? 'Paid' : paid > 0 ? 'Partial' : 'Unpaid';
  const needsRef = paymentMethod !== 'Cash' && !notes.trim();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (invalid) return;
    setSubmitting(true);
    try {
      const { data } = await api.post('/admin/payments', {
        request_id: request.request_id,
        total_amount: Number(totalAmount),
        amount_paid: Number(amountPaid),
        payment_method: paymentMethod,
        notes: notes || null,
      });
      toast.success(data?.message || `Payment recorded for Ticket #${request.request_id}!`);
      onSuccess?.();
      onClose();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to record payment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="payment-modal-title"
        className="w-full max-w-md rounded-3xl border border-slate-100 bg-white p-6 shadow-2xl sm:p-8"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CreditCard className="h-4 w-4" />
            </div>
            <div>
              <h3 id="payment-modal-title" className="text-base font-extrabold text-slate-950">
                Record Service Payment
              </h3>
              <p className="text-xs text-slate-500">
                Ticket #{request.request_id} • {request.customer_name}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="pay-total" className="mb-1.5 block text-xs font-semibold text-slate-600">
                Total Bill (₱) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                required
                id="pay-total"
                value={totalAmount}
                onChange={(e) => setTotalAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-slate-900 outline-none focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/15"
              />
            </div>

            <div>
              <label htmlFor="pay-paid" className="mb-1.5 block text-xs font-semibold text-slate-600">
                Amount Paid (₱) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                required
                id="pay-paid"
                value={amountPaid}
                onChange={(e) => setAmountPaid(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-slate-900 outline-none focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/15"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setAmountPaid(totalAmount)}
            className="text-xs font-bold text-blue-600 hover:underline"
          >
            Set amount paid to the full total
          </button>

          <div className="flex items-center justify-between rounded-2xl border border-slate-100 bg-slate-50 px-4 py-3 text-xs">
            <span className="font-semibold text-slate-600">Calculated Remaining Balance:</span>
            <span className="text-sm font-extrabold text-slate-950">
              ₱{computedBalance.toLocaleString('en-PH', { minimumFractionDigits: 2 })}
            </span>
          </div>

          {overpaid && (
            <p role="alert" className="flex items-start gap-1.5 text-xs font-semibold text-rose-600">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Amount paid is ₱
              {(paid - total).toLocaleString('en-PH', { minimumFractionDigits: 2 })} more than the
              total bill. Please correct it.
            </p>
          )}
          {!invalid && (
            <p className="text-xs text-slate-500">
              This will be saved as <strong className="text-slate-800">{resultStatus}</strong>.
            </p>
          )}

          <div>
            <label htmlFor="pay-method" className="mb-1.5 block text-xs font-semibold text-slate-600">
              Payment Method
            </label>
            <select
              id="pay-method"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-900 outline-none focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/15"
            >
              {PAYMENT_METHODS.map((method) => (
                <option key={method} value={method}>
                  {method}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="pay-notes" className="mb-1.5 block text-xs font-semibold text-slate-600">
              Receipt / Reference Notes (Optional)
            </label>
            <input
              type="text"
              id="pay-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., GCash Ref #1049283 or Cash collected on-site"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-900 outline-none focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/15"
            />
            {needsRef && (
              <p className="mt-1 text-xs text-amber-700">
                Tip: add the {paymentMethod} reference number for the audit trail.
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || invalid}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Save Payment
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default PaymentModal;