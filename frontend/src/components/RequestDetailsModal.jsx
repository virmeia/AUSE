import { useEffect } from 'react';
import {
  XCircle,
  Wrench,
  User,
  Phone,
  MapPin,
  Calendar,
  Clock,
  FileText,
  CreditCard,
  UserCheck,
  ShieldCheck,
  Image as ImageIcon,
} from 'lucide-react';
import StatusBadge from './StatusBadge';

const API_BASE_ORIGIN = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
).replace(/\/api\/?$/, '');

const formatPHP = (amount) =>
  new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
  }).format(Number(amount || 0));

const RequestDetailsModal = ({ request, onClose }) => {
  useEffect(() => {
    if (!request) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [request, onClose]);

  if (!request) return null;

  const formatDate = (dateVal) =>
    dateVal
      ? new Date(dateVal).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        })
      : null;

  const quoted = Number(
    request.total_amount > 0 ? request.total_amount : request.estimated_cost || 0
  );
  const paid = Number(request.amount_paid || 0);
  const balance =
    request.balance !== undefined && request.balance !== null
      ? Number(request.balance)
      : Math.max(0, quoted - paid);

  const isSettled = quoted > 0 && balance <= 0 && paid >= quoted;
  const isPartial = paid > 0 && balance > 0;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ticket-detail-title"
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h3
                id="ticket-detail-title"
                className="text-base font-extrabold text-slate-950"
              >
                Ticket #{request.request_id} — {request.appliance_type}
              </h3>
              <StatusBadge status={request.status} />
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Logged on {formatDate(request.created_at) || 'N/A'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-xl p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <XCircle className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-4 overflow-y-auto p-6 text-xs text-slate-600">
          {/* Appliance & Unit Details */}
          <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
            <h4 className="mb-2.5 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
              <Wrench className="h-3.5 w-3.5 text-blue-600" />
              Appliance Information
            </h4>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <p className="text-[11px] text-slate-400">Appliance Category</p>
                <p className="font-bold text-slate-950">{request.appliance_type || 'N/A'}</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-400">Brand &amp; Model</p>
                <p className="font-bold text-slate-950">
                  {request.brand_model || 'Not specified'}
                </p>
              </div>
              {request.warranty_expires_at && (
                <div className="sm:col-span-2">
                  <p className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    30-Day Service Warranty valid until {formatDate(request.warranty_expires_at)}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Customer & Location */}
          <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-2xs">
            <h4 className="mb-2.5 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
              <User className="h-3.5 w-3.5 text-blue-600" />
              Customer &amp; Service Address
            </h4>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <p className="text-[11px] text-slate-400">Customer Name</p>
                <p className="font-bold text-slate-950">{request.customer_name || 'N/A'}</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-400">Contact Number</p>
                <p className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                  <Phone className="h-3 w-3 text-slate-400" />
                  {request.customer_phone || 'No phone provided'}
                </p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-[11px] text-slate-400">Service Address</p>
                <p className="mt-0.5 flex items-start gap-1.5 font-semibold text-slate-800">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" />
                  <span>{request.service_address || 'No address provided'}</span>
                </p>
              </div>
            </div>
          </div>

          {/* Schedule, Dispatch & Billing */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
              <h4 className="mb-2.5 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                <Calendar className="h-3.5 w-3.5 text-blue-600" />
                Visit Schedule &amp; Technician
              </h4>
              <div className="space-y-2">
                <div>
                  <p className="text-[11px] text-slate-400">Customer Preferred Schedule</p>
                  <p className="font-bold text-slate-900">
                    {[formatDate(request.preferred_date), request.preferred_time]
                      .filter(Boolean)
                      .join(' • ') || 'Flexible / Not specified'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400">Confirmed Visit Slot</p>
                  <p className="inline-flex items-center gap-1 font-bold text-blue-700">
                    <Clock className="h-3 w-3" />
                    {request.scheduled_date
                      ? `${formatDate(request.scheduled_date)}${
                          request.scheduled_time ? ` (${request.scheduled_time})` : ''
                        }`
                      : 'Not yet scheduled'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400">Assigned Technician</p>
                  <p className="inline-flex items-center gap-1 font-bold text-slate-900">
                    <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                    {request.technician_name || 'Unassigned'}
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
              <h4 className="mb-2.5 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                <CreditCard className="h-3.5 w-3.5 text-blue-600" />
                Quotation &amp; Billing
              </h4>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Quoted Amount:</span>
                  <span className="font-extrabold text-slate-950">
                    {quoted > 0 ? formatPHP(quoted) : 'Not quoted yet'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Amount Paid:</span>
                  <span className="font-bold text-emerald-600">{formatPHP(paid)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Remaining Balance:</span>
                  <span className="font-bold text-slate-800">{formatPHP(balance)}</span>
                </div>
                <div className="flex items-center justify-between pt-0.5">
                  <span className="text-slate-500">Payment Status:</span>
                  <span
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                      quoted <= 0
                        ? 'border-slate-200 bg-white text-slate-500'
                        : isSettled
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : isPartial
                            ? 'border-amber-200 bg-amber-50 text-amber-700'
                            : 'border-rose-200 bg-rose-50 text-rose-600'
                    }`}
                  >
                    {quoted <= 0
                      ? 'Unbilled'
                      : isSettled
                        ? `Paid${request.payment_method ? ` (${request.payment_method})` : ''}`
                        : isPartial
                          ? 'Partial'
                          : 'Unpaid'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Problem Description */}
          <div className="rounded-2xl border border-slate-100 bg-white p-4">
            <h4 className="mb-1.5 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
              <FileText className="h-3.5 w-3.5 text-blue-600" />
              Reported Problem Description
            </h4>
            <p className="leading-relaxed text-slate-700">
              {request.problem_description || 'No description provided.'}
            </p>
          </div>

          {/* Admin & Technician Notes */}
          {request.admin_remarks && (
            <div className="rounded-2xl border border-blue-100 bg-blue-50/80 p-4 text-blue-900">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-blue-700">
                Admin Remarks
              </p>
              <p className="mt-1 leading-relaxed">{request.admin_remarks}</p>
            </div>
          )}

          {request.technician_notes && (
            <div className="rounded-2xl border border-emerald-100 bg-emerald-50/80 p-4 text-emerald-900">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
                Technician Field Notes
              </p>
              <p className="mt-1 leading-relaxed">{request.technician_notes}</p>
            </div>
          )}

          {/* Uploaded Photos (Customer Unit Photo, Diagnostic Proof, After-Repair Photo) */}
          {(request.appliance_image || request.diagnostic_photo || request.after_photo) && (
            <div className="space-y-3 rounded-2xl border border-slate-100 bg-white p-4">
              <h4 className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                <ImageIcon className="h-3.5 w-3.5 text-blue-600" />
                Attached Service Photos
              </h4>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {request.appliance_image && (
                  <div>
                    <span className="text-[11px] font-bold text-slate-500">
                      Customer Uploaded Unit Photo
                    </span>
                    <a
                      href={`${API_BASE_ORIGIN}${request.appliance_image}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <img
                        src={`${API_BASE_ORIGIN}${request.appliance_image}`}
                        alt="Uploaded appliance"
                        className="mt-1 max-h-48 w-full rounded-2xl border border-slate-100 object-cover transition hover:opacity-95"
                      />
                    </a>
                  </div>
                )}

                {request.diagnostic_photo && (
                  <div>
                    <span className="text-[11px] font-bold text-slate-500">
                      Technician On-Site Proof Photo
                    </span>
                    <a
                      href={`${API_BASE_ORIGIN}${request.diagnostic_photo}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <img
                        src={`${API_BASE_ORIGIN}${request.diagnostic_photo}`}
                        alt="Diagnostic proof"
                        className="mt-1 max-h-48 w-full rounded-2xl border border-slate-100 object-cover transition hover:opacity-95"
                      />
                    </a>
                  </div>
                )}

                {request.after_photo && (
                  <div>
                    <span className="text-[11px] font-bold text-slate-500">
                      Post-Repair Completion Photo
                    </span>
                    <a
                      href={`${API_BASE_ORIGIN}${request.after_photo}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <img
                        src={`${API_BASE_ORIGIN}${request.after_photo}`}
                        alt="After repair"
                        className="mt-1 max-h-48 w-full rounded-2xl border border-slate-100 object-cover transition hover:opacity-95"
                      />
                    </a>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-slate-100 bg-slate-50/70 px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-bold text-white transition hover:bg-slate-800"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default RequestDetailsModal;