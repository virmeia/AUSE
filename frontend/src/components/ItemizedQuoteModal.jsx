import { useState, useEffect } from 'react';
import { Plus, Trash2, X, FileCheck2, Stethoscope, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axios';

const ItemizedQuoteModal = ({ request, onClose, onSaved }) => {
  const [items, setItems] = useState([
    {
      item_type: 'Labor',
      description: '',
      quantity: 1,
      unit_price: '',
    },
  ]);
  const [adminNotes, setAdminNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!request) return;
    setAdminNotes(request.admin_notes || '');
    setItems([
      {
        item_type: 'Labor',
        description: '',
        quantity: 1,
        unit_price: '',
      },
    ]);

    api
      .get(`/requests/${request.request_id}/quotation-items`)
      .then((res) => {
        if (res.data?.items?.length) {
          setItems(res.data.items);
        }
      })
      .catch(() => {});
  }, [request]);

  useEffect(() => {
    if (!request) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [request, saving, onClose]);

  if (!request) return null;

  // Adds the ₱350 checkup line without wiping what the admin already typed
  const applyInspectionPreset = () => {
    setItems((prev) => {
      const filled = prev.filter((r) => r.description?.trim() || Number(r.unit_price) > 0);
      if (filled.some((r) => r.item_type === 'Diagnostic Fee')) return prev;
      return [
        ...filled,
        {
          item_type: 'Diagnostic Fee',
          description: 'On-site physical checkup & diagnostics',
          quantity: 1,
          unit_price: 350,
        },
      ];
    });
    if (!adminNotes.trim()) {
      setAdminNotes(
        'Requires on-site physical inspection by our technician. Final repair scope and parts cost will be confirmed upon checkup.'
      );
    }
  };

  const addRow = () => {
    setItems((prev) => [
      ...prev,
      { item_type: 'Part', description: '', quantity: 1, unit_price: '' },
    ]);
  };

  const removeRow = (index) => {
    setItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const updateRow = (index, field, value) => {
    setItems((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row))
    );
  };

  const grandTotal = items.reduce(
    (sum, item) => sum + Number(item.quantity || 0) * Number(item.unit_price || 0),
    0
  );

  const handleSave = async (e) => {
    e.preventDefault();
    if (grandTotal <= 0) {
      return toast.error('Total quotation amount must be greater than ₱0.');
    }

    setSaving(true);
    try {
      await api.put(`/requests/${request.request_id}/quotation-items`, {
        items: items.map((it) => ({
          ...it,
          quantity: Math.max(1, Number(it.quantity) || 1),
          unit_price: Math.max(0, Number(it.unit_price) || 0),
        })),
        admin_notes: adminNotes,
        status: 'Quoted',
      });
      toast.success(`Quotation sent to ${request.customer_name}!`);
      onSaved?.();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save quotation.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/40 p-4 backdrop-blur-xs sm:items-center"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        className="my-auto w-full max-w-2xl rounded-3xl border border-slate-100 bg-white p-6 shadow-2xl sm:p-7"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white">
              <FileCheck2 className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-950">
                Repair Quotation — Ticket #{request.request_id}
              </h3>
              <p className="text-xs text-slate-500">
                {request.appliance_type} • {request.customer_name}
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

        <form onSubmit={handleSave} className="mt-4 space-y-4">
          {request.problem_description && (
            <div className="rounded-2xl border border-slate-100 bg-slate-50 p-3.5 text-xs text-slate-600">
              <span className="font-bold text-slate-900">Reported Issue: </span>
              {request.problem_description}
            </div>
          )}

          <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
            {items.map((item, idx) => (
              <div
                key={idx}
                className="grid grid-cols-12 items-center gap-2 rounded-2xl border border-slate-100 bg-slate-50 p-2"
              >
                <select
                  aria-label="Item type"
                  value={item.item_type}
                  onChange={(e) => updateRow(idx, 'item_type', e.target.value)}
                  className="col-span-3 rounded-xl border border-slate-200 bg-white px-2 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 sm:col-span-2"
                >
                  <option value="Labor">Labor</option>
                  <option value="Part">Part</option>
                  <option value="Diagnostic Fee">Checkup</option>
                  <option value="Other">Other</option>
                </select>

                <input
                  type="text"
                  required
                  aria-label="Description"
                  placeholder="Description (e.g. Dual Run Capacitor)"
                  value={item.description}
                  onChange={(e) => updateRow(idx, 'description', e.target.value)}
                  className="col-span-9 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 sm:col-span-6"
                />

                <input
                  type="number"
                  min="1"
                  required
                  aria-label="Quantity"
                  value={item.quantity}
                  onChange={(e) => updateRow(idx, 'quantity', e.target.value)}
                  className="col-span-4 rounded-xl border border-slate-200 bg-white px-2 py-2 text-center text-xs font-semibold text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 sm:col-span-1"
                />

                <input
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  aria-label="Unit price"
                  placeholder="₱ Price"
                  value={item.unit_price}
                  onChange={(e) => updateRow(idx, 'unit_price', e.target.value)}
                  className="col-span-6 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-right text-xs font-bold text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 sm:col-span-2"
                />

                <button
                  type="button"
                  onClick={() => removeRow(idx)}
                  aria-label="Remove line item"
                  disabled={items.length === 1}
                  className="col-span-2 flex justify-center text-slate-400 hover:text-rose-600 disabled:opacity-30 sm:col-span-1"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={addRow}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50 px-3 py-2 text-xs font-bold text-blue-600 transition hover:bg-blue-100"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Line Item
              </button>

              <button
                type="button"
                onClick={applyInspectionPreset}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
              >
                <Stethoscope className="h-3.5 w-3.5 text-blue-600" />
                ₱350 Inspection Fee Preset
              </button>
            </div>

            <div className="text-right">
              <span className="text-xs font-semibold text-slate-500">Total Estimate: </span>
              <span className="text-lg font-extrabold text-slate-950">
                ₱{grandTotal.toLocaleString('en-PH', { minimumFractionDigits: 2 })}
              </span>
            </div>
          </div>

          <div>
            <label htmlFor="quote-notes" className="mb-1.5 block text-xs font-semibold text-slate-600">
              Diagnosis Notes for Customer
            </label>
            <textarea
              id="quote-notes"
              rows={2}
              value={adminNotes}
              onChange={(e) => setAdminNotes(e.target.value)}
              placeholder="Explain root cause, parts needed, and warranty coverage..."
              className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 focus:bg-white"
            />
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
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-linear-to-r from-blue-700 to-blue-500 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:from-blue-800 hover:to-blue-600 disabled:opacity-60"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {saving ? 'Sending Quote...' : 'Send Quote'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ItemizedQuoteModal;