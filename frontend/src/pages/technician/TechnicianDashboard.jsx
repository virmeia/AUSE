import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Wrench,
  MapPin,
  Phone,
  Calendar,
  CalendarX2,
  CheckCircle2,
  Play,
  Navigation,
  FileText,
  CreditCard,
  Loader2,
  ChevronDown,
  ChevronUp,
  Snowflake,
  Wind,
  Waves,
  Tv,
  Flame,
  ReceiptText,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Layout from '../../components/Layout';
import StatusBadge from '../../components/StatusBadge';
import { FieldReQuoteModal, CompleteVisitModal } from '../../components/TechnicianModals';
import api, { resolveMediaUrl } from '../../api/axios';

const getApplianceVisual = (type = '') => {
  const t = String(type).toLowerCase();
  if (t.includes('air') || t.includes('fan')) return { Icon: Wind, bg: 'bg-cyan-50 text-cyan-600 ring-cyan-100' };
  if (t.includes('refrigerator') || t.includes('fridge')) return { Icon: Snowflake, bg: 'bg-sky-50 text-sky-600 ring-sky-100' };
  if (t.includes('washing')) return { Icon: Waves, bg: 'bg-blue-50 text-blue-600 ring-blue-100' };
  if (t.includes('tv') || t.includes('television')) return { Icon: Tv, bg: 'bg-indigo-50 text-indigo-600 ring-indigo-100' };
  if (t.includes('microwave') || t.includes('oven') || t.includes('heater')) return { Icon: Flame, bg: 'bg-amber-50 text-amber-600 ring-amber-100' };
  return { Icon: Wrench, bg: 'bg-blue-50 text-blue-600 ring-blue-100' };
};

const TechnicianDashboard = () => {
  const [jobs, setJobs] = useState([]);
  const [isOnDuty, setIsOnDuty] = useState(true);
  const [specialty, setSpecialty] = useState('General Appliances');
  const [togglingDuty, setTogglingDuty] = useState(false);

  const [expandedMap, setExpandedMap] = useState({});
  const [startingId, setStartingId] = useState(null);
  const [loading, setLoading] = useState(true);

  const [quoteTarget, setQuoteTarget] = useState(null);
  const [completeTarget, setCompleteTarget] = useState(null);

  const [missedTarget, setMissedTarget] = useState(null);
  const [missedReason, setMissedReason] = useState('Customer unavailable on-site');
  const [submittingMissed, setSubmittingMissed] = useState(false);

  const fetchJobs = async () => {
    setLoading(true);
    try {
      const res = await api.get('/technician/my-jobs');
      if (Array.isArray(res.data)) {
        setJobs(res.data);
      } else {
        setJobs(res.data?.jobs || []);
        setIsOnDuty((res.data?.duty_status || 'On Duty') === 'On Duty');
        setSpecialty(res.data?.specialty || 'General Appliances');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load assigned jobs.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJobs();
  }, []);

  const handleToggleDuty = async () => {
    setTogglingDuty(true);
    const nextDuty = isOnDuty ? 'Off Duty' : 'On Duty';
    try {
      const { data } = await api.put('/technician/duty-status', { duty_status: nextDuty });
      setIsOnDuty(nextDuty === 'On Duty');
      toast.success(data.message);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not update duty status.');
    } finally {
      setTogglingDuty(false);
    }
  };

  const handleStartVisit = async (jobId) => {
    setStartingId(jobId);
    try {
      const { data } = await api.put(`/technician/jobs/${jobId}/start`);
      toast.success(data.message || 'Repair started!');
      fetchJobs();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not start visit.');
    } finally {
      setStartingId(null);
    }
  };

  const handleMarkMissed = async (e) => {
    e.preventDefault();
    if (!missedTarget || !missedReason.trim()) return;
    setSubmittingMissed(true);
    try {
      const { data } = await api.put(`/requests/${missedTarget.request_id}/status`, {
        status: 'Missed',
        remarks: missedReason.trim(),
      });
      toast.success(data?.message || 'Visit marked as Missed.');
      setMissedTarget(null);
      fetchJobs();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not mark visit as Missed.');
    } finally {
      setSubmittingMissed(false);
    }
  };

  const getBalanceDue = (job) => {
    if (!job) return 0;
    const total = Number(job.payment_id ? job.total_amount : job.estimated_cost || 0);
    return Math.max(0, total - Number(job.amount_paid || 0));
  };

  const todayStr = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD in local time

  const toLocalDateStr = (dateStr) =>
    dateStr ? new Date(dateStr).toLocaleDateString('en-CA') : null;

  const isToday = (dateStr) => toLocalDateStr(dateStr) === todayStr;

  const isFutureDate = (dateStr) => {
    const d = toLocalDateStr(dateStr);
    return d ? d > todayStr : false;
  };

  const getWindowStartHour = (timeStr = '') => {
    const match = String(timeStr).match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
    if (!match) return 0; // Default to start of day if no specific window
    let hour = Number(match[1]);
    const period = match[3].toUpperCase();
    if (period === 'PM' && hour !== 12) hour += 12;
    if (period === 'AM' && hour === 12) hour = 0;
    return hour;
  };

  const isBeforeScheduledTime = (dateStr, timeStr) => {
    const d = toLocalDateStr(dateStr);
    if (!d) return false;
    if (d > todayStr) return true; // Future date
    if (d < todayStr) return false; // Past date
    // Same date (Today): compare current hour against the arrival window's start hour
    const startHour = getWindowStartHour(timeStr);
    return new Date().getHours() < startHour;
  };

  const formatDate = (dateStr) =>
    dateStr
      ? new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
      : 'TBD';

  // In-progress visits first, then today's, then upcoming (earliest date first)
  const priority = (j) => (j.status === 'In Progress' ? 0 : isToday(j.scheduled_date) ? 1 : 2);
  const activeJobs = jobs
    .filter((j) => ['Scheduled', 'In Progress', 'Quote Approved'].includes(j.status))
    .sort(
      (a, b) =>
        priority(a) - priority(b) ||
        String(a.scheduled_date || '').localeCompare(String(b.scheduled_date || ''))
    );

  const todayCount = activeJobs.filter((j) => isToday(j.scheduled_date)).length;
  const inProgressCount = activeJobs.filter((j) => j.status === 'In Progress').length;
  const toCollect = activeJobs.reduce((sum, j) => sum + getBalanceDue(j), 0);

  return (
    <Layout>
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Field Header + Duty Toggle */}
        <div className="flex flex-col justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs sm:flex-row sm:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
              <Wrench className="h-3 w-3" />
              {specialty}
            </span>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-950">
              Field Dispatch &amp; Visits
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Start on-site repairs, submit inspection quotes with proof, collect payment, and capture customer sign-off.
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={isOnDuty}
            disabled={togglingDuty}
            onClick={handleToggleDuty}
            className={`inline-flex shrink-0 items-center justify-center gap-3 rounded-2xl border px-4 py-2.5 text-sm font-extrabold transition disabled:opacity-60 ${
              isOnDuty
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                : 'border-slate-200 bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <span
              className={`relative h-6 w-11 rounded-full transition-colors ${
                isOnDuty ? 'bg-emerald-500' : 'bg-slate-300'
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                  isOnDuty ? 'translate-x-5' : ''
                }`}
              />
            </span>
            {isOnDuty ? 'On Duty' : 'Off Duty'}
          </button>
        </div>

        {/* Quick stats */}
        {!loading && activeJobs.length > 0 && (
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: 'Today', value: todayCount },
              { label: 'In progress', value: inProgressCount },
              { label: 'To collect', value: `₱${toCollect.toLocaleString()}` },
            ].map((stat) => (
              <div
                key={stat.label}
                className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
              >
                <p className="text-sm font-semibold text-slate-500">{stat.label}</p>
                <p className="mt-1 truncate text-xl font-extrabold text-slate-950 sm:text-2xl">
                  {stat.value}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* Active Dispatch Queue */}
        {loading ? (
          <div className="flex h-48 items-center justify-center rounded-2xl border border-slate-200 bg-white">
            <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
          </div>
        ) : activeJobs.length === 0 ? (
          <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
              <Wrench className="h-6 w-6" />
            </div>
            <h3 className="mt-3 text-base font-extrabold text-slate-900">No active dispatches right now</h3>
            <p className="mt-1 text-sm text-slate-500">Assigned home-service visits will appear here automatically.</p>
            <Link
              to="/technician/schedule"
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
            >
              <Calendar className="h-4 w-4 text-blue-600" />
              View schedule
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {activeJobs.map((job) => {
              const { Icon, bg } = getApplianceVisual(job.appliance_type);
              const balanceDue = getBalanceDue(job);
              const totalCost = Number(job.payment_id ? job.total_amount : job.estimated_cost || 0);
              const isExpanded = !!expandedMap[job.request_id];
              const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(job.service_address || '')}`;
              const futureVisit = isFutureDate(job.scheduled_date);
              const notYetTimeForVisit = isBeforeScheduledTime(
                job.scheduled_date,
                job.scheduled_time
              );

              return (
                <div
                  key={job.request_id}
                  className={`rounded-3xl border bg-white p-5 shadow-2xs sm:p-6 ${
                    job.status === 'In Progress'
                      ? 'border-cyan-300 ring-1 ring-cyan-100'
                      : 'border-slate-200/90'
                  }`}
                >
                  <div className="border-b border-slate-100 pb-4">
                    <div className="flex items-start gap-3.5">
                      <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ring-1 ${bg}`}>
                        <Icon className="h-6 w-6" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-extrabold text-blue-600">Ticket #{job.request_id}</span>
                            {isToday(job.scheduled_date) && (
                              <span className="rounded-full bg-cyan-50 px-2 py-0.5 text-xs font-extrabold text-cyan-700">TODAY</span>
                            )}
                          </div>
                          <StatusBadge status={job.status} />
                        </div>
                        <h3 className="mt-0.5 text-base font-extrabold text-slate-950">
                          {job.appliance_type}{job.brand_model ? ` (${job.brand_model})` : ''}
                        </h3>
                        <p className="text-xs font-medium text-slate-500">
                          Customer: <strong className="text-slate-700">{job.customer_name}</strong>
                        </p>
                      </div>
                    </div>

                    {totalCost > 0 && (
                      <div
                        className={`mt-3 flex items-center justify-between rounded-xl px-3.5 py-2 text-sm font-bold ${
                          balanceDue === 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <CreditCard className="h-4 w-4" />
                          {balanceDue === 0 ? 'Paid in full' : 'Collect payment'}
                        </span>
                        <span className="text-base font-extrabold">
                          ₱{(balanceDue === 0 ? totalCost : balanceDue).toLocaleString()}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Schedule, Phone & Maps */}
                  <div className="mt-4 grid grid-cols-1 gap-2.5 text-sm sm:grid-cols-3">
                    <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-slate-700">
                      <Calendar className="h-4 w-4 shrink-0 text-blue-600" />
                      <span className="font-semibold">{formatDate(job.scheduled_date)} • {job.scheduled_time || 'Standard Window'}</span>
                    </div>

                    <a
                      href={job.customer_phone ? `tel:${job.customer_phone}` : undefined}
                      className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 font-semibold text-slate-700 transition hover:bg-blue-50 hover:text-blue-700"
                    >
                      <span className="flex items-center gap-2 truncate">
                        <Phone className="h-4 w-4 shrink-0 text-blue-600" />
                        {job.customer_phone || 'No phone'}
                      </span>
                      {job.customer_phone && <span className="text-xs font-extrabold text-blue-600">CALL</span>}
                    </a>

                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 font-semibold text-slate-700 transition hover:bg-cyan-50 hover:text-blue-700"
                    >
                      <span className="flex items-center gap-2 truncate">
                        <MapPin className="h-4 w-4 shrink-0 text-cyan-600" />
                        <span className="truncate">{job.service_address}</span>
                      </span>
                      <Navigation className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                    </a>
                  </div>

                  <div className="mt-3 rounded-2xl bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-700">
                    <strong className="font-bold text-slate-900">Reported Issue:</strong> {job.problem_description}
                  </div>

                  {/* Collapsible Scope, Diagnosis & Photos */}
                  {(job.diagnosis_notes || job.recommended_service || job.appliance_image || job.diagnostic_photo || (job.quotation_items?.length > 0)) && (
                    <div className="mt-3">
                      <button
                        type="button"
                        onClick={() => setExpandedMap((prev) => ({ ...prev, [job.request_id]: !prev[job.request_id] }))}
                        className="inline-flex items-center gap-1.5 text-sm font-bold text-blue-600 hover:underline"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        {isExpanded ? 'Hide Diagnosis, Parts & Photos' : 'View Diagnosis, Parts & Photos'}
                        {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                      </button>

                      {isExpanded && (
                        <div className="mt-3 space-y-3 rounded-2xl border border-slate-200/80 bg-white p-4 text-sm">
                          {job.diagnosis_notes && (
                            <div>
                              <span className="text-xs font-semibold text-slate-500">Initial Diagnosis Notes</span>
                              <p className="mt-0.5 text-slate-800">{job.diagnosis_notes}</p>
                            </div>
                          )}
                          {job.recommended_service && (
                            <div>
                              <span className="text-xs font-semibold text-slate-500">Approved Scope of Work</span>
                              <p className="mt-0.5 text-slate-800">{job.recommended_service}</p>
                            </div>
                          )}
                          {job.quotation_items?.length > 0 && (
                            <div>
                              <span className="text-xs font-semibold text-slate-500">Parts &amp; Service Breakdown</span>
                              <div className="mt-1.5 divide-y divide-slate-100 rounded-xl border border-slate-200">
                                {job.quotation_items.map((item) => (
                                  <div key={item.item_id} className="flex items-center justify-between px-3 py-2">
                                    <div>
                                      <span className="mr-2 rounded-full bg-blue-50 px-2 py-0.5 text-xs font-bold text-blue-700">{item.item_type}</span>
                                      <span className="font-semibold text-slate-800">{item.description}</span>
                                      <span className="ml-1 text-slate-400">×{item.quantity}</span>
                                    </div>
                                    <span className="font-bold text-slate-900">
                                      ₱{Number(item.subtotal || item.quantity * item.unit_price).toLocaleString()}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                          {(job.appliance_image || job.diagnostic_photo) && (
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                              {job.appliance_image && (
                                <div>
                                  <span className="text-xs font-semibold text-slate-500">Customer Uploaded Photo</span>
                                  <img src={resolveMediaUrl(job.appliance_image)} alt={job.appliance_type} className="mt-1.5 max-h-48 w-full rounded-xl border border-slate-200 object-cover" />
                                </div>
                              )}
                              {job.diagnostic_photo && (
                                <div>
                                  <span className="text-xs font-semibold text-slate-500">On-Site Diagnostic Proof</span>
                                  <img src={resolveMediaUrl(job.diagnostic_photo)} alt="Diagnostic Proof" className="mt-1.5 max-h-48 w-full rounded-xl border border-slate-200 object-cover" />
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Bottom Action Bar — Contextual per status & schedule time */}
                  <div className="mt-4 flex flex-col gap-2.5 border-t border-slate-100 pt-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
                    {['Scheduled', 'In Progress'].includes(job.status) && !notYetTimeForVisit && (
                      <button
                        type="button"
                        onClick={() => {
                          setMissedReason('Customer unavailable on-site');
                          setMissedTarget(job);
                        }}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-bold text-rose-700 transition hover:bg-rose-100"
                      >
                        <CalendarX2 className="h-4 w-4" />
                        Mark as Missed
                      </button>
                    )}

                    {(job.status === 'Scheduled' || job.status === 'Quote Approved') && (
                      <button
                        type="button"
                        disabled={startingId === job.request_id || futureVisit}
                        onClick={() => handleStartVisit(job.request_id)}
                        title={
                          futureVisit
                            ? `Cannot start before scheduled date (${formatDate(job.scheduled_date)})`
                            : 'Begin on-site repair'
                        }
                        className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
                          futureVisit
                            ? 'cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-400'
                            : 'bg-linear-to-br from-blue-600 to-cyan-500 text-white shadow-xs hover:opacity-95 disabled:opacity-60'
                        }`}
                      >
                        {startingId === job.request_id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Play className="h-3.5 w-3.5" />
                        )}
                        {futureVisit
                          ? `Scheduled for ${formatDate(job.scheduled_date)}`
                          : 'Start Visit (In Progress)'}
                      </button>
                    )}

                    {job.status === 'In Progress' && (
                      <>
                        <button
                          type="button"
                          onClick={() => setQuoteTarget(job)}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm font-bold text-amber-800 transition hover:bg-amber-100"
                        >
                          <ReceiptText className="h-3.5 w-3.5" />
                          Revise Quote / Add Parts
                        </button>

                        <button
                          type="button"
                          onClick={() => setCompleteTarget(job)}
                          title="Collect payment and capture customer sign-off"
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          Complete Visit &amp; Sign-Off
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <FieldReQuoteModal
        job={quoteTarget}
        onClose={() => setQuoteTarget(null)}
        onSuccess={fetchJobs}
      />

      <CompleteVisitModal
        job={completeTarget}
        balanceDue={getBalanceDue(completeTarget)}
        onClose={() => setCompleteTarget(null)}
        onSuccess={fetchJobs}
      />

      {missedTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-2xs">
          <form
            onSubmit={handleMarkMissed}
            className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <h3 className="text-lg font-extrabold text-slate-950">
              Mark Ticket #{missedTarget.request_id} as Missed
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Select or enter why this home-service visit could not push through. Admin will be notified to reschedule.
            </p>

            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {[
                  'Customer unavailable on-site',
                  'Heavy traffic / Severe weather',
                  'Technician emergency',
                  'Needed replacement part unavailable',
                ].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setMissedReason(preset)}
                    className={`rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                      missedReason === preset
                        ? 'border-rose-300 bg-rose-50 text-rose-700'
                        : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>

              <textarea
                rows={3}
                required
                value={missedReason}
                onChange={(e) => setMissedReason(e.target.value)}
                placeholder="Enter reason for missed visit..."
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/15"
              />
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={submittingMissed}
                onClick={() => setMissedTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingMissed}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {submittingMissed ? 'Saving...' : 'Confirm Missed Visit'}
              </button>
            </div>
          </form>
        </div>
      )}
    </Layout>
  );
};

export default TechnicianDashboard;