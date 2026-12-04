import { useState, useEffect, useMemo } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Wrench,
  MapPin,
  Calendar,
  CalendarClock,
  FileText,
  CheckCircle2,
  XCircle,
  CreditCard,
  Info,
  Loader2,
  FileDown,
  ShieldCheck,
  Star,
  UserCheck,
  AlertTriangle,
  Lock,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Layout from '../../components/Layout';
import StatusBadge from '../../components/StatusBadge';
import api, { downloadReceiptPdf } from '../../api/axios';

const BACKEND_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(
  /\/api\/?$/,
  ''
);

const PROGRESS_STEPS = [
  { key: 1, label: 'Request Submitted' },
  { key: 2, label: 'Quote Review' },
  { key: 3, label: 'Visit Scheduled' },
  { key: 4, label: 'Repaired' },
];

const CANCELLABLE_STATUSES = ['Pending', 'Approved', 'Quoted', 'Quote Rejected'];

const CANCEL_REASONS = [
  'Found another technician',
  'Repair cost is over budget',
  'Issue resolved on its own',
  'Schedule no longer works for me',
  'Booked by mistake / duplicate request',
  'Other',
];

const TIME_SLOTS = [
  { label: '8:00 AM - 10:00 AM', startHour: 8 },
  { label: '10:00 AM - 12:00 PM', startHour: 10 },
  { label: '1:00 PM - 3:00 PM', startHour: 13 },
  { label: '3:00 PM - 5:00 PM', startHour: 15 },
];

const getStepIndex = (status) => {
  if (status === 'Completed') return 4;
  if (['Scheduled', 'In Progress'].includes(status)) return 3;
  if (['Quoted', 'Quote Approved', 'Approved'].includes(status)) return 2;
  return 1;
};

const parseWindowStartHours = (slot = '') => {
  const firstPart = String(slot).split('-')[0]?.trim() || '';
  const match = firstPart.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return { hours: 8, mins: 0 };
  let hours = Number(match[1]);
  const mins = Number(match[2]);
  const period = match[3].toUpperCase();
  if (period === 'PM' && hours !== 12) hours += 12;
  if (period === 'AM' && hours === 12) hours = 0;
  return { hours, mins };
};

const RequestDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [request, setRequest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [responding, setResponding] = useState(false);

  // Review state
  const [rating, setRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  // In-app Modal states
  const [quoteModalDecision, setQuoteModalDecision] = useState(null);

  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [selectedCancelReason, setSelectedCancelReason] = useState('');
  const [otherCancelReason, setOtherCancelReason] = useState('');

  const [rescheduleModalOpen, setRescheduleModalOpen] = useState(false);
  const [reschedDate, setReschedDate] = useState('');
  const [reschedTime, setReschedTime] = useState(TIME_SLOTS[0].label);
  const [reschedReason, setReschedReason] = useState('');
  const [submittingReschedule, setSubmittingReschedule] = useState(false);

  const [warrantyModalOpen, setWarrantyModalOpen] = useState(false);
  const [warrantyReason, setWarrantyReason] = useState('');
  const [claimingWarranty, setClaimingWarranty] = useState(false);

  const anyModalOpen = Boolean(
    quoteModalDecision || cancelModalOpen || rescheduleModalOpen || warrantyModalOpen
  );

  const fetchDetails = async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const { data } = await api.get(`/requests/${id}`);
      setRequest(data);
    } catch (error) {
      if (!silent) {
        toast.error(error.response?.data?.message || 'Could not load repair request details.');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchDetails();
    const onFocus = () => fetchDetails({ silent: true });
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [id]);

  useEffect(() => {
    if (anyModalOpen) return undefined;
    const timer = setInterval(() => fetchDetails({ silent: true }), 20000);
    return () => clearInterval(timer);
  }, [id, anyModalOpen]);

  const rescheduleStatus = useMemo(() => {
    if (!request || request.status !== 'Scheduled' || !request.scheduled_date) {
      return { visible: false, locked: false, cutoffHours: 12 };
    }
    const cutoffHours = Number(request.reschedule_cutoff_hours || 12);
    const dateStr = String(request.scheduled_date).slice(0, 10);
    const [y, m, d] = dateStr.split('-').map(Number);
    if (!y || !m || !d) return { visible: true, locked: false, cutoffHours };

    const { hours, mins } = parseWindowStartHours(request.scheduled_time);
    const visitStart = new Date(y, m - 1, d, hours, mins, 0, 0);
    const hoursLeft = (visitStart.getTime() - Date.now()) / (1000 * 60 * 60);

    return {
      visible: true,
      locked: hoursLeft < cutoffHours,
      cutoffHours,
    };
  }, [request]);

  const openRescheduleModal = () => {
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toLocaleDateString('en-CA');
    setReschedDate(tomorrow);
    setReschedTime(request?.scheduled_time || TIME_SLOTS[0].label);
    setReschedReason('');
    setRescheduleModalOpen(true);
  };

  const handleConfirmReschedule = async (e) => {
    e.preventDefault();
    if (!reschedDate || !reschedTime || !reschedReason.trim()) {
      return toast.error('Please fill out the new date, time window, and reason.');
    }
    setSubmittingReschedule(true);
    try {
      const { data } = await api.put(`/requests/${id}/reschedule`, {
        preferred_date: reschedDate,
        preferred_time: reschedTime,
        reason: reschedReason.trim(),
      });
      toast.success(data?.message || 'Reschedule request submitted!');
      setRescheduleModalOpen(false);
      fetchDetails();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to submit reschedule request.');
    } finally {
      setSubmittingReschedule(false);
    }
  };

  const handleConfirmQuoteDecision = async () => {
    if (!quoteModalDecision) return;
    setResponding(true);
    try {
      await api.put(`/requests/${id}/quote-response`, { decision: quoteModalDecision });
      toast.success(
        quoteModalDecision === 'Quote Approved'
          ? 'Quotation approved! Our team will schedule your home-service visit soon.'
          : 'Quotation declined.'
      );
      setQuoteModalDecision(null);
      fetchDetails();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to submit your response.');
    } finally {
      setResponding(false);
    }
  };

  const handleConfirmCancel = async (e) => {
    e.preventDefault();
    const finalReason =
      selectedCancelReason === 'Other'
        ? otherCancelReason.trim()
        : selectedCancelReason.trim();

    if (!finalReason) {
      return toast.error('Please select or enter a reason for cancellation.');
    }

    setResponding(true);
    try {
      await api.put(`/requests/${id}/cancel`, {
        reason: finalReason,
      });
      toast.success('Repair request cancelled.');
      setCancelModalOpen(false);
      setSelectedCancelReason('');
      setOtherCancelReason('');
      fetchDetails();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not cancel request.');
    } finally {
      setResponding(false);
    }
  };

  const handleConfirmWarranty = async (e) => {
    e.preventDefault();
    if (!warrantyReason.trim()) {
      return toast.error('Please describe the recurring issue.');
    }
    setClaimingWarranty(true);
    try {
      const { data } = await api.post(`/requests/${id}/claim-warranty`, {
        reason: warrantyReason.trim(),
      });
      toast.success(data.message || 'Warranty claim submitted!');
      setWarrantyModalOpen(false);
      setWarrantyReason('');
      if (data.request_id) {
        navigate(`/customer/requests/${data.request_id}`);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not submit warranty claim.');
    } finally {
      setClaimingWarranty(false);
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    setSubmittingReview(true);
    try {
      await api.post('/reviews', {
        request_id: Number(id),
        rating,
        comment: reviewComment,
      });
      toast.success('Thank you for your verified review!');
      fetchDetails();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit review.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  };

  if (loading) {
    return (
      <Layout>
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
        </div>
      </Layout>
    );
  }

  if (!request) {
    return (
      <Layout>
        <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm font-medium text-slate-600">Repair request not found.</p>
          <Link
            to="/customer/dashboard"
            className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to My Repairs
          </Link>
        </div>
      </Layout>
    );
  }

  const displayCost = Number(
    request.total_amount > 0 ? request.total_amount : request.estimated_cost || 0
  );
  const diagFee = Number(request.diagnostic_fee || 0);
  const isCompleted = request.status === 'Completed';
  const isTerminated = ['Cancelled', 'Rejected', 'Quote Rejected'].includes(request.status);
  const currentStep = getStepIndex(request.status);
  const canCancel = CANCELLABLE_STATUSES.includes(request.status);

  const today = new Date().toLocaleDateString('en-CA');
  const isSlotPastToday = (startHour) => {
    if (reschedDate !== today) return false;
    return new Date().getHours() >= startHour;
  };

  return (
    <Layout>
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Back link & Title */}
        <div>
          <Link
            to="/customer/dashboard"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-blue-600"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to My Repairs
          </Link>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
                {request.appliance_type} Service Request
              </h1>
              <p className="text-xs text-slate-500">
                Submitted on {formatDate(request.created_at)}
                {request.brand_model ? ` • Model: ${request.brand_model}` : ''}
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <StatusBadge status={request.status} />
              {canCancel && (
                <button
                  type="button"
                  disabled={responding}
                  onClick={() => {
                    setSelectedCancelReason('');
                    setOtherCancelReason('');
                    setCancelModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-white px-3.5 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  Cancel Request
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Visual Progress Stepper */}
        {!isTerminated && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {PROGRESS_STEPS.map((step) => {
                const isDone = currentStep >= step.key;
                const isCurrent = !isCompleted && currentStep === step.key;
                const showCheck = isCompleted ? isDone : isDone && !isCurrent;
                return (
                  <div
                    key={step.key}
                    className={`flex items-center gap-2.5 rounded-xl border p-3 transition ${
                      isCurrent
                        ? 'border-blue-200 bg-blue-50/70'
                        : isDone
                          ? 'border-emerald-200 bg-emerald-50/60'
                          : 'border-slate-100 bg-slate-50/50'
                    }`}
                  >
                    <div
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
                        isCurrent
                          ? 'bg-blue-600 text-white'
                          : isDone
                            ? 'bg-emerald-500 text-white'
                            : 'bg-slate-200 text-slate-500'
                      }`}
                    >
                      {showCheck ? '✓' : step.key}
                    </div>
                    <span
                      className={`text-xs font-bold ${
                        isCurrent
                          ? 'text-blue-900'
                          : isDone
                            ? 'text-emerald-800'
                            : 'text-slate-400'
                      }`}
                    >
                      {step.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Action Banner when Quotation awaits Customer Approval */}
        {request.status === 'Quoted' && (
          <div className="rounded-2xl border-2 border-cyan-300 bg-cyan-50/70 p-5 shadow-sm">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  Repair Quotation Ready for Your Approval
                </h2>
                <p className="mt-0.5 text-xs text-slate-600">
                  Please review the diagnosis and itemized cost below before we book your
                  home-service visit.
                </p>
              </div>
              <div className="flex shrink-0 gap-2.5">
                <button
                  type="button"
                  disabled={responding}
                  onClick={() => setQuoteModalDecision('Quote Approved')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Approve Quote
                </button>
                <button
                  type="button"
                  disabled={responding}
                  onClick={() => setQuoteModalDecision('Quote Rejected')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-white px-4 py-2.5 text-xs font-bold text-rose-600 hover:bg-rose-50 disabled:opacity-60"
                >
                  <XCircle className="h-4 w-4" />
                  Decline
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Balanced 2-Column Layout */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* LEFT COLUMN (7 cols): Issue, Diagnosis/Quote, Post-Repair Warranty & Review */}
          <div className="space-y-6 lg:col-span-7">
            {/* Reported Issue Card */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
                <Wrench className="h-4 w-4 text-blue-600" />
                Appliance &amp; Problem Details
              </div>

              <p className="text-sm leading-relaxed text-slate-700">
                {request.problem_description}
              </p>

              {request.appliance_image && (
                <div className="mt-4">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                    Uploaded Photo
                  </p>
                  <img
                    src={`${BACKEND_ORIGIN}${request.appliance_image}`}
                    alt={request.appliance_type}
                    className="max-h-64 rounded-xl border border-slate-200 object-cover"
                  />
                </div>
              )}
            </div>

            {/* Diagnosis & Quotation Card */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-4 flex items-center gap-2 text-sm font-bold text-slate-900">
                <FileText className="h-4 w-4 text-cyan-600" />
                Technician Diagnosis &amp; Quotation
              </div>

              {!request.diagnosis_notes && displayCost === 0 ? (
                <p className="text-sm text-slate-500">
                  Our technician team has not posted a diagnosis and cost estimate yet. You will
                  receive a notification as soon as it is ready.
                </p>
              ) : (
                <div className="space-y-4">
                  {request.diagnosis_notes && (
                    <div>
                      <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                        Diagnosis Notes
                      </span>
                      <p className="mt-1 text-sm text-slate-800">{request.diagnosis_notes}</p>
                    </div>
                  )}

                  {request.recommended_service && (
                    <div>
                      <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                        Recommended Repair / Action
                      </span>
                      <p className="mt-1 text-sm text-slate-800">{request.recommended_service}</p>
                    </div>
                  )}

                  {Array.isArray(request.quotation_items) && request.quotation_items.length > 0 && (
                    <div>
                      <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                        Itemized Quotation Breakdown
                      </span>
                      <div className="mt-2 overflow-x-auto rounded-xl border border-slate-200">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500">
                            <tr>
                              <th className="px-3 py-2.5">Type</th>
                              <th className="px-3 py-2.5">Description</th>
                              <th className="px-3 py-2.5 text-right">Qty</th>
                              <th className="px-3 py-2.5 text-right">Unit Price</th>
                              <th className="px-3 py-2.5 text-right">Subtotal</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 bg-white">
                            {request.quotation_items.map((item) => (
                              <tr key={item.item_id}>
                                <td className="px-3 py-2.5">
                                  <span
                                    className={`inline-flex rounded-full px-2 py-0.5 text-xs font-bold ${
                                      item.item_type === 'Diagnostic Fee'
                                        ? 'bg-amber-50 text-amber-700'
                                        : item.item_type === 'Labor'
                                          ? 'bg-cyan-50 text-cyan-700'
                                          : 'bg-blue-50 text-blue-700'
                                    }`}
                                  >
                                    {item.item_type}
                                  </span>
                                </td>
                                <td className="px-3 py-2.5 font-medium text-slate-800">
                                  {item.description}
                                </td>
                                <td className="px-3 py-2.5 text-right text-slate-600">
                                  {item.quantity}
                                </td>
                                <td className="px-3 py-2.5 text-right text-slate-600">
                                  ₱{Number(item.unit_price).toLocaleString()}
                                </td>
                                <td className="px-3 py-2.5 text-right font-semibold text-slate-900">
                                  ₱
                                  {Number(
                                    item.subtotal || item.quantity * item.unit_price
                                  ).toLocaleString()}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between rounded-xl bg-slate-50 p-4">
                    <div>
                      <span className="text-sm font-semibold text-slate-700">
                        {request.status === 'Quote Rejected' && diagFee > 0
                          ? 'Diagnostic Fee Due'
                          : 'Estimated Repair Cost'}
                      </span>
                      {diagFee > 0 && request.status !== 'Quote Rejected' && (
                        <p className="text-xs text-slate-500">
                          Includes ₱{diagFee.toLocaleString()} diagnostic/check-up fee
                        </p>
                      )}
                    </div>
                    <span className="text-xl font-extrabold text-blue-700">
                      ₱{displayCost.toLocaleString()}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Post-Repair: 30-Day Service Warranty & Completion Proof */}
            {request.status === 'Completed' && (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <ShieldCheck className="h-4 w-4 text-blue-600" />
                    30-Day Service Warranty &amp; Completion Proof
                  </div>

                  {(() => {
                    const expiresAt = request.warranty_expires_at
                      ? new Date(request.warranty_expires_at)
                      : null;
                    const isActive = !expiresAt || expiresAt >= new Date();
                    return isActive ? (
                      <button
                        type="button"
                        onClick={() => {
                          setWarrantyReason('');
                          setWarrantyModalOpen(true);
                        }}
                        className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 transition hover:bg-blue-100"
                      >
                        Claim Warranty
                      </button>
                    ) : null;
                  })()}
                </div>

                {(() => {
                  const expiresAt = request.warranty_expires_at
                    ? new Date(request.warranty_expires_at)
                    : null;
                  const isActive = !expiresAt || expiresAt >= new Date();
                  return (
                    <div className="space-y-4">
                      <div
                        className={`rounded-xl p-3.5 text-xs font-medium ${
                          isActive
                            ? 'bg-emerald-50 text-emerald-800'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {isActive ? (
                          <>
                            <p className="font-bold">✓ Warranty Active</p>
                            {expiresAt && (
                              <p className="mt-0.5 text-xs">
                                Covered until {formatDate(request.warranty_expires_at)} for the
                                same repaired issue.
                              </p>
                            )}
                          </>
                        ) : (
                          <p className="font-bold">30-Day Warranty Expired</p>
                        )}
                      </div>

                      {(request.after_photo || request.customer_signature) && (
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          {request.after_photo && (
                            <div>
                              <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
                                After-Repair Photo
                              </p>
                              <img
                                src={`${BACKEND_ORIGIN}${request.after_photo}`}
                                alt="After repair"
                                className="max-h-40 w-full rounded-xl border border-slate-200 object-cover"
                              />
                            </div>
                          )}

                          {request.customer_signature && (
                            <div>
                              <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
                                Customer Sign-Off
                              </p>
                              <img
                                src={request.customer_signature}
                                alt="Customer signature"
                                className="max-h-24 rounded-xl border border-slate-200 bg-slate-50 p-2"
                              />
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            )}
          </div>

          {/* RIGHT COLUMN (5 cols): Sticky Visit, Payment Summary & Verified Review */}
          <div className="space-y-6 lg:sticky lg:top-22 lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-4 flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">Home-Service Visit</h3>

                {rescheduleStatus.visible && !rescheduleStatus.locked && (
                  <button
                    type="button"
                    onClick={openRescheduleModal}
                    className="inline-flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800 transition hover:bg-amber-100"
                  >
                    <CalendarClock className="h-3.5 w-3.5" />
                    Request Reschedule
                  </button>
                )}
              </div>

              <div className="space-y-4 text-sm">
                <div>
                  <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
                    <Calendar className="h-3.5 w-3.5" />
                    Appointment Schedule
                  </span>
                  {request.scheduled_date ? (
                    <div className="mt-1 space-y-2">
                      <div className="rounded-xl bg-blue-50 p-3 text-blue-900">
                        <p className="font-bold">{formatDate(request.scheduled_date)}</p>
                        {request.scheduled_time && (
                          <p className="text-xs text-cyan-700">{request.scheduled_time}</p>
                        )}
                      </div>

                      {rescheduleStatus.visible && rescheduleStatus.locked && (
                        <p className="flex items-start gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] font-medium text-slate-600">
                          <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                          <span>
                            Within {rescheduleStatus.cutoffHours}-hour cutoff — online
                            rescheduling is locked. Contact support for urgent schedule changes.
                          </span>
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="mt-1 text-xs text-slate-500">
                      Not scheduled yet
                      {request.preferred_date || request.preferred_time
                        ? ` (Preferred: ${[
                            request.preferred_date ? formatDate(request.preferred_date) : null,
                            request.preferred_time,
                          ]
                            .filter(Boolean)
                            .join(' • ')})`
                        : ''}
                    </p>
                  )}
                </div>

                {request.technician_name && (
                  <div>
                    <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
                      <UserCheck className="h-3.5 w-3.5" />
                      Assigned Technician
                    </span>
                    <p className="mt-1 text-xs font-bold text-slate-800">
                      {request.technician_name}
                    </p>
                  </div>
                )}

                <div>
                  <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
                    <MapPin className="h-3.5 w-3.5" />
                    Service Address
                  </span>
                  <p className="mt-1 text-xs leading-relaxed text-slate-700">
                    {request.service_address}
                  </p>
                </div>

                {request.admin_remarks && (
                  <div>
                    <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
                      <Info className="h-3.5 w-3.5" />
                      Service Notes
                    </span>
                    <p className="mt-1 text-xs text-slate-600">{request.admin_remarks}</p>
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
                <CreditCard className="h-4 w-4 text-emerald-600" />
                Payment Summary
              </div>

              {request.payment_id ? (
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Total Amount:</span>
                    <span className="font-semibold text-slate-900">
                      ₱{Number(request.total_amount).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Amount Paid:</span>
                    <span className="font-semibold text-emerald-600">
                      ₱{Number(request.amount_paid).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Remaining Balance:</span>
                    <span className="font-semibold text-slate-900">
                      ₱{Number(request.balance).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-slate-100 pt-2">
                    <span className="text-slate-500">Method / Status:</span>
                    <span className="font-bold text-slate-800">
                      {request.payment_method} ({request.payment_status})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      downloadReceiptPdf(request.request_id).catch(() =>
                        toast.error('Failed to download PDF receipt.')
                      )
                    }
                    className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2.5 text-sm font-bold text-white transition hover:bg-blue-700"
                  >
                    <FileDown className="h-3.5 w-3.5" />
                    Download Official Receipt (PDF)
                  </button>
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  No payment recorded yet. Payment is settled upon completion of the home-service
                  repair.
                </p>
              )}
            </div>

            {/* Verified Post-Repair Review */}
            {request.status === 'Completed' && (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Star className="h-4 w-4 text-amber-400" />
                  Rate Your Repair Experience
                </div>

                {request.review ? (
                  <div className="space-y-2 text-xs">
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          className={`h-4 w-4 ${
                            n <= request.review.rating
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-slate-200'
                          }`}
                        />
                      ))}
                      <span className="ml-1 font-bold text-slate-800">
                        {request.review.rating}/5
                      </span>
                    </div>
                    {request.review.comment && (
                      <p className="rounded-xl bg-slate-50 p-3 text-slate-700">
                        &ldquo;{request.review.comment}&rdquo;
                      </p>
                    )}
                    <p className="text-xs font-semibold text-emerald-600">
                      ✓ Verified review published
                    </p>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitReview} className="space-y-3">
                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setRating(n)}
                          className="p-0.5 transition hover:scale-110"
                          aria-label={`Rate ${n} stars`}
                        >
                          <Star
                            className={`h-5 w-5 ${
                              n <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                    <textarea
                      rows="2"
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="How was the technician and repair quality?"
                      className="w-full resize-none rounded-xl border border-slate-200 p-2.5 text-xs focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                    />
                    <button
                      type="submit"
                      disabled={submittingReview}
                      className="w-full rounded-xl bg-blue-600 px-3 py-2 text-sm font-bold text-white transition hover:bg-blue-700 disabled:opacity-60"
                    >
                      {submittingReview ? 'Submitting...' : 'Submit Verified Review'}
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 1. In-App Quote Decision Confirmation Modal */}
      {quoteModalDecision && (
        <div
          onClick={() => setQuoteModalDecision(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-slate-100 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start gap-3">
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
                  quoteModalDecision === 'Quote Approved'
                    ? 'bg-emerald-100 text-emerald-600'
                    : 'bg-rose-100 text-rose-600'
                }`}
              >
                {quoteModalDecision === 'Quote Approved' ? (
                  <CheckCircle2 className="h-5 w-5" />
                ) : (
                  <XCircle className="h-5 w-5" />
                )}
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-950">
                  {quoteModalDecision === 'Quote Approved'
                    ? 'Approve Repair Quotation?'
                    : 'Decline Repair Quotation?'}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {quoteModalDecision === 'Quote Approved' ? (
                    <>
                      Confirm approval of the quotation totaling{' '}
                      <strong>₱{displayCost.toLocaleString()}</strong> so our team can schedule
                      your home-service visit.
                    </>
                  ) : diagFee > 0 ? (
                    <>
                      Declining the main repair will close the repair quote, though a{' '}
                      <strong>diagnostic/check-up fee of ₱{diagFee.toLocaleString()}</strong>{' '}
                      will still apply.
                    </>
                  ) : (
                    'Are you sure you want to decline this repair quotation?'
                  )}
                </p>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setQuoteModalDecision(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={responding}
                onClick={handleConfirmQuoteDecision}
                className={`rounded-xl px-4 py-2 text-sm font-bold text-white shadow-sm disabled:opacity-60 ${
                  quoteModalDecision === 'Quote Approved'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {responding
                  ? 'Submitting...'
                  : quoteModalDecision === 'Quote Approved'
                    ? 'Yes, Approve Quote'
                    : 'Yes, Decline Quote'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. In-App Cancel Request Confirmation Modal (Required Reason Dropdown) */}
      {cancelModalOpen && (
        <div
          onClick={() => !responding && setCancelModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-xs"
        >
          <form
            onSubmit={handleConfirmCancel}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-slate-100 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-950">
                  Cancel Service Request?
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Please select a reason for cancelling your <strong>{request.appliance_type}</strong>{' '}
                  request. This action cannot be undone.
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Reason for Cancellation <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={selectedCancelReason}
                  onChange={(e) => setSelectedCancelReason(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-900 outline-none focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/15"
                >
                  <option value="" disabled>
                    -- Select a cancellation reason --
                  </option>
                  {CANCEL_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              {selectedCancelReason === 'Other' && (
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Please specify <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={otherCancelReason}
                    onChange={(e) => setOtherCancelReason(e.target.value)}
                    placeholder="Enter your reason for cancelling..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/15"
                  />
                </div>
              )}
            </div>

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                disabled={responding}
                onClick={() => setCancelModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-50"
              >
                Keep Request
              </button>
              <button
                type="submit"
                disabled={
                  responding ||
                  !selectedCancelReason ||
                  (selectedCancelReason === 'Other' && !otherCancelReason.trim())
                }
                className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-bold text-white shadow-sm hover:bg-rose-700 disabled:opacity-50"
              >
                {responding ? 'Cancelling...' : 'Yes, Cancel Request'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 3. Customer Self-Reschedule Modal */}
      {rescheduleModalOpen && (
        <div
          onClick={() => !submittingReschedule && setRescheduleModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-xs"
        >
          <form
            onSubmit={handleConfirmReschedule}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-slate-100 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
                <CalendarClock className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-950">
                  Request Visit Reschedule
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Choose your new preferred date and arrival window. Our dispatcher will confirm
                  your updated technician slot.
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-3.5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    New Preferred Date <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    min={today}
                    value={reschedDate}
                    onChange={(e) => setReschedDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Arrival Window <span className="text-rose-500">*</span>
                  </label>
                  <select
                    required
                    value={reschedTime}
                    onChange={(e) => setReschedTime(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
                  >
                    {TIME_SLOTS.map((slot) => {
                      const disabled = isSlotPastToday(slot.startHour);
                      return (
                        <option key={slot.label} value={slot.label} disabled={disabled}>
                          {slot.label}
                          {disabled ? ' (Passed)' : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Reason for Rescheduling <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows="2"
                  required
                  value={reschedReason}
                  onChange={(e) => setReschedReason(e.target.value)}
                  placeholder="e.g., No one will be home during the original morning slot..."
                  className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-900 outline-none focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/15"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                disabled={submittingReschedule}
                onClick={() => setRescheduleModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingReschedule || !reschedReason.trim()}
                className="rounded-xl bg-amber-600 px-4 py-2 text-sm font-bold text-white shadow-sm hover:bg-amber-700 disabled:opacity-50"
              >
                {submittingReschedule ? 'Submitting...' : 'Submit Reschedule'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 4. In-App Warranty Claim Modal */}
      {warrantyModalOpen && (
        <div
          onClick={() => setWarrantyModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-xs"
        >
          <form
            onSubmit={handleConfirmWarranty}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-slate-100 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-blue-100 text-blue-600">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-950">
                  Claim 30-Day Service Warranty
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Describe the recurring issue on your <strong>{request.appliance_type}</strong> so
                  our team can arrange a follow-up warranty check.
                </p>
              </div>
            </div>

            <div className="mt-4">
              <textarea
                rows="3"
                required
                value={warrantyReason}
                onChange={(e) => setWarrantyReason(e.target.value)}
                placeholder="Describe what happened after the repair..."
                className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-900 outline-none focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/15"
              />
            </div>

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setWarrantyModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={claimingWarranty}
                className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60"
              >
                {claimingWarranty ? 'Submitting...' : 'Submit Warranty Claim'}
              </button>
            </div>
          </form>
        </div>
      )}
    </Layout>
  );
};

export default RequestDetails;