import { useState, useEffect, useRef } from 'react';
import {
  Camera,
  PenTool,
  RotateCcw,
  CheckCircle2,
  Plus,
  Trash2,
  ReceiptText,
  Loader2,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axios';

const ITEM_INPUT =
  'w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-base text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 sm:text-sm';

const SignaturePad = ({ onChange }) => {
  const canvasRef = useRef(null);
  const drawing = useRef(false);
  const [signed, setSigned] = useState(false);

  const getCoords = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: ((clientX - rect.left) * canvas.width) / rect.width,
      y: ((clientY - rect.top) * canvas.height) / rect.height,
    };
  };

  const startDraw = (e) => {
    drawing.current = true;
    const ctx = canvasRef.current.getContext('2d');
    const { x, y } = getCoords(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const draw = (e) => {
    if (!drawing.current) return;
    if (e.touches) e.preventDefault();
    const ctx = canvasRef.current.getContext('2d');
    const { x, y } = getCoords(e);
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#0f172a';
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const endDraw = () => {
    if (!drawing.current) return;
    drawing.current = false;
    setSigned(true);
    onChange(canvasRef.current.toDataURL('image/png'));
  };

  const clearPad = () => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setSigned(false);
    onChange('');
  };

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-700">
          <PenTool className="h-3.5 w-3.5 text-blue-600" />
          Customer E-Signature
        </span>
        <button
          type="button"
          onClick={clearPad}
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-bold text-slate-500 hover:bg-slate-100 hover:text-blue-600"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Clear
        </button>
      </div>
      <div className="relative">
      <canvas
        ref={canvasRef}
        width={600}
        height={200}
        onMouseDown={startDraw}
        onMouseMove={draw}
        onMouseUp={endDraw}
        onMouseLeave={endDraw}
        onTouchStart={startDraw}
        onTouchMove={draw}
        onTouchEnd={endDraw}
        className="w-full touch-none rounded-xl border border-slate-300 bg-slate-50"
      />
        {!signed && (
          <div className="pointer-events-none absolute inset-x-6 bottom-8 border-b border-dashed border-slate-300 pb-1 text-sm text-slate-400">
            Sign here
          </div>
        )}
      </div>
      <p className="mt-1 text-xs text-slate-500">
        Ask the customer to sign inside the box to confirm repair completion.
      </p>
    </div>
  );
};

export const FieldReQuoteModal = ({ job, onClose, onSuccess }) => {
  const [quoteItems, setQuoteItems] = useState([
    { item_type: 'Labor', description: '', quantity: 1, unit_price: '' },
  ]);
  const [diagnosticNotes, setDiagnosticNotes] = useState('');
  const [diagnosticPhoto, setDiagnosticPhoto] = useState(null);
  const [diagnosticPreview, setDiagnosticPreview] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!job) return;
    if (Array.isArray(job.quotation_items) && job.quotation_items.length > 0) {
      setQuoteItems(
        job.quotation_items.map((it) => ({
          item_type: it.item_type || 'Labor',
          description: it.description || '',
          quantity: Number(it.quantity) || 1,
          unit_price: Number(it.unit_price) || 0,
        }))
      );
    } else {
      setQuoteItems([
        {
          item_type: 'Labor',
          description: '',
          quantity: 1,
          unit_price: Number(job.estimated_cost) || '',
        },
      ]);
    }
    setDiagnosticNotes(job.technician_notes || '');
    setDiagnosticPhoto(null);
    setDiagnosticPreview('');
  }, [job]);

  useEffect(() => {
    return () => {
      if (diagnosticPreview) URL.revokeObjectURL(diagnosticPreview);
    };
  }, [diagnosticPreview]);

  useEffect(() => {
    if (!job) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [job, submitting, onClose]);

  if (!job) return null;

  const handleClose = () => {
    if (submitting) return;
    onClose();
  };

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0] || null;
    if (diagnosticPreview) URL.revokeObjectURL(diagnosticPreview);
    setDiagnosticPhoto(file);
    setDiagnosticPreview(file ? URL.createObjectURL(file) : '');
  };

  const updateItem = (idx, field, value) => {
    setQuoteItems((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item))
    );
  };

  const addRow = () => {
    setQuoteItems((prev) => [
      ...prev,
      { item_type: 'Part', description: '', quantity: 1, unit_price: '' },
    ]);
  };

  const removeRow = (idx) => {
    if (quoteItems.length <= 1) return;
    setQuoteItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const quoteTotal = quoteItems.reduce(
    (sum, it) => sum + (Number(it.quantity) || 1) * (Number(it.unit_price) || 0),
    0
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!diagnosticPhoto) {
      return toast.error('Please upload a diagnostic proof photo of the unit defect.');
    }

    const validItems = quoteItems.filter((it) => it.description.trim());
    if (validItems.length === 0) {
      return toast.error('Add at least one labor or part item with a description.');
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('items', JSON.stringify(validItems));
      formData.append('diagnostic_notes', diagnosticNotes.trim());
      formData.append('diagnostic_photo', diagnosticPhoto);

      const { data } = await api.put(
        `/technician/jobs/${job.request_id}/quote`,
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );

      toast.success(data.message || 'Updated quote sent to customer!');
      onSuccess();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit revised quote.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={handleClose}
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/40 p-4 backdrop-blur-xs sm:items-center"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        className="my-auto w-full max-w-xl rounded-3xl border border-slate-100 bg-white p-5 shadow-2xl sm:p-6"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
          <div>
            <span className="text-xs font-extrabold text-amber-600">
              On-Site Inspection • Ticket #{job.request_id}
            </span>
            <h3 className="text-base font-extrabold text-slate-950">
              Update Repair Quote &amp; Upload Proof
            </h3>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="rounded-2xl border border-blue-100 bg-blue-50/50 p-4">
            <label className="mb-1.5 flex items-center gap-1.5 text-sm font-extrabold text-slate-800">
              <Camera className="h-4 w-4 text-blue-600" />
              Diagnostic Proof Photo of Defect <span className="text-rose-500">*</span>
            </label>
            <p className="mb-2.5 text-xs text-slate-500">
              Take a clear photo of the faulty component or internal issue so the customer can verify and approve the updated quote.
            </p>
            <input
              type="file"
              required
              accept="image/jpeg,image/png,image/webp"
              onChange={handlePhotoChange}
              className="block w-full rounded-xl border border-slate-300 bg-white p-2 text-sm text-slate-600 file:mr-2 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-1.5 file:text-sm file:font-bold file:text-blue-700"
            />
            {diagnosticPreview && (
              <img
                src={diagnosticPreview}
                alt="Diagnostic preview"
                className="mt-3 max-h-40 rounded-xl border border-slate-200 object-cover"
              />
            )}
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-extrabold text-slate-800">
                Itemized Labor &amp; Replacement Parts
              </span>
              <button
                type="button"
                onClick={addRow}
                className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-3 py-1.5 text-sm font-bold text-blue-700 hover:bg-blue-100"
              >
                <Plus className="h-3 w-3" />
                Add Item
              </button>
            </div>

            <div className="hidden grid-cols-12 gap-2 px-2.5 text-xs font-semibold text-slate-500 sm:grid">
              <span className="col-span-3">Type</span>
              <span className="col-span-4">Description</span>
              <span className="col-span-2 text-center">Qty</span>
              <span className="col-span-2">Price (₱)</span>
              <span className="col-span-1" />
            </div>

            {quoteItems.map((item, idx) => (
              <div
                key={idx}
                className="grid grid-cols-6 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-2.5 sm:grid-cols-12"
              >
                <select
                  aria-label="Item type"
                  value={item.item_type}
                  onChange={(e) => updateItem(idx, 'item_type', e.target.value)}
                  className={`order-1 col-span-4 font-semibold sm:order-0 sm:col-span-3 ${ITEM_INPUT}`}
                >
                  <option value="Labor">Labor</option>
                  <option value="Part">Part</option>
                </select>

                <input
                  type="text"
                  required
                  aria-label="Description"
                  placeholder="Description..."
                  value={item.description}
                  onChange={(e) => updateItem(idx, 'description', e.target.value)}
                  className={`order-3 col-span-6 sm:order-0 sm:col-span-4 ${ITEM_INPUT}`}
                />

                <input
                  type="number"
                  min="1"
                  required
                  aria-label="Quantity"
                  placeholder="Qty"
                  value={item.quantity}
                  onChange={(e) => updateItem(idx, 'quantity', e.target.value)}
                  className={`order-4 col-span-3 text-center sm:order-0 sm:col-span-2 ${ITEM_INPUT}`}
                />

                <input
                  type="number"
                  min="0"
                  step="any"
                  required
                  aria-label="Unit price"
                  placeholder="₱ Price"
                  value={item.unit_price}
                  onChange={(e) => updateItem(idx, 'unit_price', e.target.value)}
                  className={`order-5 col-span-3 sm:order-0 sm:col-span-2 ${ITEM_INPUT}`}
                />

                <button
                  type="button"
                  aria-label="Remove item"
                  disabled={quoteItems.length <= 1}
                  onClick={() => removeRow(idx)}
                  className="order-2 col-span-2 flex justify-center text-slate-400 hover:text-rose-600 disabled:opacity-30 sm:order-0 sm:col-span-1"
                >
                  <Trash2 className="h-5 w-5" />
                </button>
              </div>
            ))}

            <div className="flex items-center justify-between rounded-xl bg-slate-100 px-3.5 py-2.5 text-sm">
              <span className="font-bold text-slate-600">Updated Quotation Total</span>
              <span className="text-base font-extrabold text-slate-950">
                ₱{quoteTotal.toLocaleString()}
              </span>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-bold text-slate-700">
              On-Site Diagnostic Findings <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows="2"
              required
              value={diagnosticNotes}
              onChange={(e) => setDiagnosticNotes(e.target.value)}
              placeholder="Explain what you found during on-site inspection and why additional parts/labor are needed..."
              className="w-full resize-none rounded-xl border border-slate-300 p-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 sm:text-sm"
            />
          </div>

          <div className="flex flex-col-reverse gap-2.5 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-end">
            <button
              type="button"
              onClick={handleClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-linear-to-br from-blue-600 to-cyan-500 px-4 py-2.5 text-sm font-bold text-white shadow-xs transition hover:opacity-95 disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ReceiptText className="h-4 w-4" />
              )}
              {submitting ? 'Sending Quote...' : 'Send Quote to Customer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export const CompleteVisitModal = ({ job, balanceDue, onClose, onSuccess }) => {
  const [workNotes, setWorkNotes] = useState('');
  const [afterPhoto, setAfterPhoto] = useState(null);
  const [signatureData, setSignatureData] = useState('');
  const [paymentCollected, setPaymentCollected] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [paymentReference, setPaymentReference] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!job) return;
    setWorkNotes(job.technician_notes || '');
    setAfterPhoto(null);
    setSignatureData('');
    setPaymentCollected(true);
    setPaymentMethod('Cash');
    setPaymentReference('');
  }, [job]);

  useEffect(() => {
    if (!job) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [job, submitting, onClose]);

  if (!job) return null;

  const handleClose = () => {
    if (submitting) return;
    onClose();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (balanceDue > 0 && !paymentCollected) {
      return toast.error(
        `Please collect ₱${balanceDue.toLocaleString()} from the customer before completing.`
      );
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append(
        'technician_notes',
        workNotes.trim() || 'Completed on-site repair and tested unit.'
      );
      if (signatureData) formData.append('customer_signature', signatureData);
      if (afterPhoto) formData.append('after_photo', afterPhoto);
      if (balanceDue > 0) {
        formData.append('payment_collected', 'true');
        formData.append('payment_method', paymentMethod);
        if (paymentReference.trim()) {
          formData.append('payment_reference', paymentReference.trim());
        }
      }

      await api.put(`/technician/jobs/${job.request_id}/complete`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      toast.success('Job marked Completed with 30-day warranty!');
      onSuccess();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not complete job.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={handleClose}
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/40 p-4 backdrop-blur-xs sm:items-center"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        className="my-auto w-full max-w-lg rounded-3xl border border-slate-100 bg-white p-5 shadow-2xl sm:p-6"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
          <div>
            <span className="text-xs font-extrabold text-blue-600">
              Ticket #{job.request_id}
            </span>
            <h3 className="text-base font-extrabold text-slate-950">
              Complete {job.appliance_type} Repair
            </h3>
            <p className="text-sm text-slate-500">Customer: {job.customer_name}</p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {balanceDue > 0 && (
            <div className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-extrabold text-amber-900">
                  On-Site Payment Due
                </span>
                <span className="text-base font-extrabold text-amber-900">
                  ₱{balanceDue.toLocaleString()}
                </span>
              </div>

              <label className="flex cursor-pointer items-start gap-2.5 text-sm font-bold text-slate-800">
                <input
                  type="checkbox"
                  checked={paymentCollected}
                  onChange={(e) => setPaymentCollected(e.target.checked)}
                  className="mt-0.5 h-5 w-5 shrink-0 rounded border-slate-300 text-blue-600"
                />
                I have collected the full amount from {job.customer_name}
              </label>

              {paymentCollected && (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-sm font-semibold text-slate-700">
                      Payment Method
                    </label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base font-semibold text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 sm:text-sm"
                    >
                      <option value="Cash">Cash</option>
                      <option value="GCash">GCash</option>
                      <option value="Maya">Maya</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-sm font-semibold text-slate-700">
                      Reference # (Optional)
                    </label>
                    <input
                      type="text"
                      value={paymentReference}
                      onChange={(e) => setPaymentReference(e.target.value)}
                      placeholder="e.g., GCash Ref #1234"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 sm:text-sm"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-sm font-bold text-slate-700">
              Work Performed / Parts Replaced <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows="3"
              required
              value={workNotes}
              onChange={(e) => setWorkNotes(e.target.value)}
              placeholder="Describe the repair completed, parts installed, and post-repair test results..."
              className="w-full resize-none rounded-xl border border-slate-300 p-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 sm:text-sm"
            />
          </div>

          <div>
            <label className="mb-1.5 inline-flex items-center gap-1.5 text-sm font-bold text-slate-700">
              <Camera className="h-3.5 w-3.5 text-blue-600" />
              After-Repair Photo (Optional)
            </label>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => setAfterPhoto(e.target.files?.[0] || null)}
              className="block w-full rounded-xl border border-slate-300 bg-slate-50 p-2 text-sm text-slate-600 file:mr-2 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-1.5 file:text-sm file:font-bold file:text-blue-700"
            />
          </div>

          <SignaturePad onChange={setSignatureData} />

          <div className="flex flex-col-reverse gap-2.5 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-end">
            <button
              type="button"
              onClick={handleClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              {submitting ? 'Completing...' : 'Confirm & Complete Job'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};