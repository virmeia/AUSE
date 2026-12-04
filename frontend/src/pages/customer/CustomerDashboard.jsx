import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Plus,
  Wrench,
  Calendar,
  ArrowUpRight,
  FileText,
  XCircle,
  Loader2,
  AlertTriangle,
  Search,
  ShieldCheck,
  Snowflake,
  Wind,
  Waves,
  Tv,
  Flame,
  FileDown,
  RotateCcw,
  Bookmark,
  Check,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Layout from '../../components/Layout';
import StatusBadge from '../../components/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import api, { downloadReceiptPdf, resolveMediaUrl } from '../../api/axios';

const CANCELLABLE_STATUSES = ['Pending', 'Approved', 'Quoted', 'Quote Rejected'];

const CANCEL_REASONS = [
  'Found another technician',
  'Repair cost is over budget',
  'Issue resolved on its own',
  'Schedule no longer works for me',
  'Booked by mistake / duplicate request',
  'Other',
];

const getApplianceVisual = (type = '') => {
  const t = type.toLowerCase();
  if (t.includes('air') || t.includes('fan')) {
    return { Icon: Wind, bg: 'bg-cyan-50 text-cyan-600 ring-cyan-100' };
  }
  if (t.includes('refrigerator') || t.includes('fridge')) {
    return { Icon: Snowflake, bg: 'bg-sky-50 text-sky-600 ring-sky-100' };
  }
  if (t.includes('washing')) {
    return { Icon: Waves, bg: 'bg-blue-50 text-blue-600 ring-blue-100' };
  }
  if (t.includes('tv') || t.includes('television')) {
    return { Icon: Tv, bg: 'bg-indigo-50 text-indigo-600 ring-indigo-100' };
  }
  if (t.includes('microwave') || t.includes('oven') || t.includes('heater')) {
    return { Icon: Flame, bg: 'bg-amber-50 text-amber-600 ring-amber-100' };
  }
  return { Icon: Wrench, bg: 'bg-blue-50 text-blue-600 ring-blue-100' };
};

const getProgressStage = (status) => {
  if (status === 'Completed') return 4;
  if (['Scheduled', 'In Progress'].includes(status)) return 3;
  if (['Quoted', 'Quote Approved', 'Approved'].includes(status)) return 2;
  return 1;
};

const buildUnitKey = (type = '', model = '') =>
  `${String(type).trim().toLowerCase()}::${String(model).trim().toLowerCase()}`;

const CustomerDashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [requests, setRequests] = useState([]);
  const [savedAppliances, setSavedAppliances] = useState([]);
  const [savingUnitId, setSavingUnitId] = useState(null);
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  const [cancelTarget, setCancelTarget] = useState(null);
  const [selectedCancelReason, setSelectedCancelReason] = useState('');
  const [otherCancelReason, setOtherCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const fetchMyRequests = async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const { data } = await api.get('/requests/my-requests');
      setRequests(Array.isArray(data) ? data : []);
    } catch {
      if (!silent) toast.error('Failed to load your repair requests.');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const fetchSavedAppliances = async () => {
    try {
      const { data } = await api.get('/appliances');
      setSavedAppliances(Array.isArray(data) ? data : []);
    } catch {
      // Non-blocking
    }
  };

  useEffect(() => {
    fetchMyRequests();
    fetchSavedAppliances();
    const onFocus = () => fetchMyRequests({ silent: true });
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, []);

  useEffect(() => {
    if (cancelTarget) return undefined;
    const timer = setInterval(() => fetchMyRequests({ silent: true }), 20000);
    return () => clearInterval(timer);
  }, [cancelTarget]);

  const savedUnitKeys = new Set(
    savedAppliances.map((a) => buildUnitKey(a.appliance_type, a.brand_model))
  );

  const handleSaveUnitFromHistory = async (e, req) => {
    e.stopPropagation();
    if (savingUnitId) return;
    setSavingUnitId(req.request_id);
    try {
      await api.post('/appliances', {
        appliance_type: req.appliance_type,
        brand_model: (req.brand_model || req.appliance_type).trim(),
        serial_number: '',
      });
      toast.success(`${req.appliance_type} saved to My Appliances!`);
      fetchSavedAppliances();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not save appliance.');
    } finally {
      setSavingUnitId(null);
    }
  };

  const openCancelModal = (e, req) => {
    e.stopPropagation();
    setCancelTarget(req);
    setSelectedCancelReason('');
    setOtherCancelReason('');
  };

  const handleConfirmCancel = async (e) => {
    e.preventDefault();
    if (!cancelTarget) return;

    const finalReason =
      selectedCancelReason === 'Other'
        ? otherCancelReason.trim()
        : selectedCancelReason.trim();

    if (!finalReason) {
      return toast.error('Please select or enter a reason for cancellation.');
    }

    setCancelling(true);
    try {
      await api.put(`/requests/${cancelTarget.request_id}/cancel`, {
        reason: finalReason,
      });
      toast.success('Repair request cancelled.');
      setCancelTarget(null);
      setSelectedCancelReason('');
      setOtherCancelReason('');
      fetchMyRequests();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not cancel request.');
    } finally {
      setCancelling(false);
    }
  };

  const totalRequests = requests.length;
  const actionNeededCount = requests.filter((r) => r.status === 'Quoted').length;
  const activeCount = requests.filter((r) =>
    ['Pending', 'Approved', 'Quoted', 'Quote Approved', 'Scheduled', 'In Progress'].includes(
      r.status
    )
  ).length;
  const completedCount = requests.filter((r) => r.status === 'Completed').length;
  const closedCount = requests.filter((r) =>
    ['Rejected', 'Quote Rejected', 'Cancelled'].includes(r.status)
  ).length;
  const historyCount = completedCount + closedCount;

  const filteredRequests = requests.filter((req) => {
    if (filterStatus === 'ACTION' && req.status !== 'Quoted') return false;
    if (
      filterStatus === 'ACTIVE' &&
      ['Completed', 'Rejected', 'Quote Rejected', 'Cancelled'].includes(req.status)
    )
      return false;
    if (filterStatus === 'COMPLETED' && req.status !== 'Completed') return false;
    if (
      filterStatus === 'HISTORY' &&
      !['Completed', 'Rejected', 'Quote Rejected', 'Cancelled'].includes(req.status)
    )
      return false;
    if (
      filterStatus === 'CLOSED' &&
      !['Rejected', 'Quote Rejected', 'Cancelled'].includes(req.status)
    )
      return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        req.appliance_type?.toLowerCase().includes(q) ||
        req.brand_model?.toLowerCase().includes(q) ||
        req.problem_description?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const activeRequests = filteredRequests.filter(
    (r) => !['Completed', 'Rejected', 'Quote Rejected', 'Cancelled'].includes(r.status)
  );
  const pastRequests = filteredRequests.filter((r) =>
    ['Completed', 'Rejected', 'Quote Rejected', 'Cancelled'].includes(r.status)
  );

  const formatDate = (dateString) => {
    if (!dateString) return '—';
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const firstName = user?.full_name?.split(' ')[0] ?? 'there';

  return (
    <Layout>
      <div className="mx-auto max-w-6xl space-y-7">
        {/* Visual Hero Header */}
        <div className="relative overflow-hidden rounded-3xl bg-linear-to-br from-blue-700 via-blue-600 to-cyan-500 p-6 shadow-lg shadow-blue-900/10 sm:p-8">
          <div
            className="absolute inset-0 opacity-10"
            style={{
              backgroundImage: 'radial-gradient(circle, #fff 1px, transparent 1px)',
              backgroundSize: '20px 20px',
            }}
          />
          <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-semibold text-cyan-100">
                Welcome, {firstName}!
              </p>
              <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                My Home Appliance Repairs
              </h1>
              <p className="mt-1 text-sm text-blue-100/90">
                Follow live technician visits, approve quotations, and access your service receipts.
              </p>
            </div>

            <Link
              to="/customer/new-request"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-white px-5 py-3 text-sm font-extrabold text-blue-700 shadow-sm transition hover:bg-cyan-50"
            >
              <Plus className="h-4 w-4" />
              Book a Repair
            </Link>
          </div>
        </div>

{/* Quote Approval Banner */}
        {actionNeededCount > 0 && (() => {
          const quotedItems = requests.filter((r) => r.status === 'Quoted');
          const handleReviewQuoteClick = () => {
            if (quotedItems.length === 1) {
              navigate(`/customer/requests/${quotedItems[0].request_id}`);
            } else {
              setFilterStatus('ACTION');
            }
          };

          return (
            <div
              onClick={handleReviewQuoteClick}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleReviewQuoteClick();
                }
              }}
              className="group flex cursor-pointer flex-col justify-between gap-3 rounded-2xl border border-cyan-200 bg-cyan-50/80 px-5 py-4 transition hover:border-blue-300 hover:bg-cyan-50 hover:shadow-xs sm:flex-row sm:items-center"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-linear-to-br from-blue-600 to-cyan-500 text-white">
                  <FileText className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-extrabold text-slate-900 group-hover:text-blue-700">
                    {actionNeededCount} quotation{actionNeededCount > 1 ? 's' : ''} ready for your
                    approval
                  </p>
                  <p className="text-xs text-slate-600">
                    Review the diagnosis and cost estimate so we can dispatch your technician.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleReviewQuoteClick();
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 self-start rounded-xl bg-linear-to-br from-blue-600 to-cyan-500 px-4 py-2 text-sm font-bold text-white shadow-xs transition hover:opacity-95 active:scale-95 sm:self-auto"
              >
                Review Quote
                <ArrowUpRight className="h-4 w-4" />
              </button>
            </div>
          );
        })()}

        {/* Filter tabs + Search */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div
            role="tablist"
            aria-label="Filter repair requests"
            className="flex w-full gap-1 rounded-2xl bg-slate-100 p-1 lg:w-auto"
          >
            {[
              { key: 'ALL', label: 'All', count: totalRequests },
              { key: 'ACTIVE', label: 'Active', count: activeCount },
              { key: 'HISTORY', label: 'History', count: historyCount },
            ].map((tab) => {
              // "Needs approval" is a view of Active, so Active stays highlighted for it
              const active = filterStatus === tab.key || (tab.key === 'ACTIVE' && filterStatus === 'ACTION');
              const needsAttention = tab.key === 'ACTIVE' && actionNeededCount > 0;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilterStatus(tab.key)}
                  className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition lg:flex-none lg:px-6 ${
                    active
                      ? 'bg-white text-blue-700 shadow-sm'
                      : tab.count === 0
                        ? 'text-slate-400 hover:text-slate-600'
                        : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                  <span
                    title={needsAttention ? `${actionNeededCount} quotation(s) waiting for your approval` : undefined}
                    className={`min-w-5 rounded-full px-1.5 py-0.5 text-center text-xs font-extrabold ${
                      needsAttention
                        ? 'bg-amber-100 text-amber-700'
                        : active
                          ? 'bg-blue-600 text-white'
                          : 'bg-white text-slate-500'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search appliance or issue..."
              aria-label="Search repair requests"
              className="w-full rounded-2xl border border-slate-200 bg-white py-2.5 pr-9 pl-10 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-600/15"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery('')}
                className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {filterStatus === 'ACTION' && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900">
            <span>Showing only quotations waiting for your approval.</span>
            <button
              type="button"
              onClick={() => setFilterStatus('ACTIVE')}
              className="shrink-0 font-bold underline"
            >
              Show all active
            </button>
          </div>
        )}

        {loading ? (
          <div className="flex h-48 items-center justify-center rounded-2xl border border-slate-200 bg-white">
            <Loader2 className="h-7 w-7 animate-spin text-blue-600" />
          </div>
        ) : filteredRequests.length === 0 && requests.length > 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
              <Search className="h-6 w-6" />
            </div>
            <h3 className="mt-3 text-base font-extrabold text-slate-900">Nothing in this view</h3>
            <p className="mt-1 text-sm text-slate-500">
              No requests match the current filter or search.
            </p>
            <button
              type="button"
              onClick={() => {
                setFilterStatus('ALL');
                setSearchQuery('');
              }}
              className="mt-4 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
            >
              Show all requests
            </button>
          </div>
        ) : filteredRequests.length === 0 ? (
          <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
              <Wrench className="h-7 w-7" />
            </div>
            <h3 className="mt-3 text-base font-extrabold text-slate-900">
              No repair requests found
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Need an appliance checked or repaired? Book a visit in under a minute.
            </p>
            <Link
              to="/customer/new-request"
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-linear-to-br from-blue-600 to-cyan-500 px-5 py-2.5 text-sm font-bold text-white shadow-xs"
            >
              <Plus className="h-4 w-4" />
              Book a Repair
            </Link>
          </div>
        ) : (
          <div className="space-y-8">
            {/* ── SECTION 1: ACTIVE / LIVE TRACKING CARDS ──────────── */}
            {activeRequests.length > 0 && (
              <section className="space-y-3.5">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-cyan-500" />
                  <h2 className="text-base font-extrabold text-slate-900">
                    Active repairs{' '}
                    <span className="ml-1 text-sm font-semibold text-slate-400">
                      {activeRequests.length}
                    </span>
                  </h2>
                </div>

                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                  {activeRequests.map((req) => {
                    const { Icon, bg } = getApplianceVisual(req.appliance_type);
                    const stage = getProgressStage(req.status);
                    const displayCost = Number(
                      req.total_amount > 0 ? req.total_amount : req.estimated_cost || 0
                    );
                    const techInitials = req.technician_name
                      ? req.technician_name
                          .split(' ')
                          .map((n) => n[0])
                          .join('')
                          .slice(0, 2)
                          .toUpperCase()
                      : null;

                    return (
                      <div
                        key={req.request_id}
                        onClick={() => navigate(`/customer/requests/${req.request_id}`)}
                        className="group cursor-pointer overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
                      >
                        {/* Top Visual Header */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3.5">
                            {req.appliance_image ? (
                              <img
                                src={resolveMediaUrl(req.appliance_image)}
                                alt={req.appliance_type}
                                className="h-12 w-12 shrink-0 rounded-2xl object-cover ring-1 ring-slate-200"
                              />
                            ) : (
                              <div
                                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ring-1 ${bg}`}
                              >
                                <Icon className="h-6 w-6" />
                              </div>
                            )}

                            <div>
                              <h3 className="text-base font-extrabold text-slate-950 group-hover:text-blue-600">
                                {req.appliance_type}
                              </h3>
                              <p className="text-xs font-medium text-slate-500">
                                {req.brand_model || `Requested ${formatDate(req.created_at)}`}
                              </p>
                            </div>
                          </div>

                          <StatusBadge status={req.status} />
                        </div>

                        {/* Problem Summary */}
                        <p className="mt-3.5 line-clamp-1 text-sm text-slate-600">
                          {req.problem_description}
                        </p>

                        {/* Visual 4-Step Progress Bar */}
                        <div className="mt-4 rounded-2xl bg-slate-50 p-3.5">
                          <div className="grid grid-cols-4 gap-1.5">
                            {['Submitted', 'Quote', 'Scheduled', 'Repaired'].map((label, idx) => {
                              const stepNum = idx + 1;
                              const done = stage >= stepNum;
                              return (
                                <div key={label} className="space-y-1.5">
                                  <div
                                    className={`h-1.5 rounded-full transition-all ${
                                      done
                                        ? 'bg-linear-to-r from-blue-600 to-cyan-500'
                                        : 'bg-slate-200'
                                    }`}
                                  />
                                  <p
                                    className={`text-xs font-bold ${
                                      done ? 'text-blue-700' : 'text-slate-400'
                                    }`}
                                  >
                                    {label}
                                  </p>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {/* Visual Chips: Schedule, Tech Avatar & Price */}
                        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 pt-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {req.scheduled_date && (
                              <span className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700">
                                <Calendar className="h-3.5 w-3.5" />
                                {formatDate(req.scheduled_date)}
                              </span>
                            )}

                            {req.technician_name && (
                              <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700">
                                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-linear-to-br from-blue-600 to-cyan-500 text-[9px] font-extrabold text-white">
                                  {techInitials}
                                </span>
                                {req.technician_name}
                              </span>
                            )}
                          </div>

                          <div className="ml-auto flex items-center gap-2">
                            {displayCost > 0 && (
                              <span className="text-sm font-extrabold text-slate-950">
                                ₱{displayCost.toLocaleString()}
                              </span>
                            )}

                            {CANCELLABLE_STATUSES.includes(req.status) && (
                              <button
                                type="button"
                                onClick={(e) => openCancelModal(e, req)}
                                className="inline-flex items-center gap-1 rounded-xl border border-rose-200 px-2.5 py-1 text-xs font-bold text-rose-600 hover:bg-rose-50"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                Cancel
                              </button>
                            )}

                            <span className="inline-flex items-center gap-1 rounded-xl bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 transition group-hover:bg-blue-600 group-hover:text-white">
                              Track
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* ── SECTION 2: COMPLETED & PAST SERVICE HISTORY (Clean Visual Cards) ── */}
            {pastRequests.length > 0 && (
              <section className="space-y-3.5">
                <h2 className="text-base font-extrabold text-slate-900">
                  Service history{' '}
                  <span className="ml-1 text-sm font-semibold text-slate-400">
                    {pastRequests.length}
                  </span>
                </h2>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {pastRequests.map((req) => {
                    const { Icon, bg } = getApplianceVisual(req.appliance_type);
                    const displayCost = Number(
                      req.total_amount > 0 ? req.total_amount : req.estimated_cost || 0
                    );
                    const warrantyActive =
                      req.status === 'Completed' &&
                      req.warranty_expires_at &&
                      new Date(req.warranty_expires_at) >= new Date();

                    const isSavedUnit =
                      savedUnitKeys.has(buildUnitKey(req.appliance_type, req.brand_model)) ||
                      savedUnitKeys.has(buildUnitKey(req.appliance_type, req.appliance_type));

                    return (
                      <div
                        key={req.request_id}
                        onClick={() => navigate(`/customer/requests/${req.request_id}`)}
                        className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 transition hover:border-blue-200 hover:shadow-sm"
                      >
                        <div>
                          {/* Icon + Saved Unit Badge + Status */}
                          <div className="flex items-start justify-between gap-2">
                            <div
                              className={`flex h-11 w-11 items-center justify-center rounded-2xl ring-1 ${bg}`}
                            >
                              <Icon className="h-5 w-5" />
                            </div>

                            <div className="flex flex-wrap items-center justify-end gap-1.5">
                              {isSavedUnit ? (
                                <span
                                  title="Saved in My Appliances"
                                  className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700"
                                >
                                  <Check className="h-3 w-3" />
                                  Saved
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  disabled={savingUnitId === req.request_id}
                                  onClick={(e) => handleSaveUnitFromHistory(e, req)}
                                  title="Save unit to My Appliances for 1-click booking"
                                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-bold text-slate-600 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-50"
                                >
                                  <Bookmark className="h-3 w-3" />
                                  {savingUnitId === req.request_id ? 'Saving...' : 'Save Unit'}
                                </button>
                              )}

                              <StatusBadge status={req.status} />
                            </div>
                          </div>

                          {/* Title & Issue */}
                          <h3 className="mt-3.5 text-base font-extrabold text-slate-950 group-hover:text-blue-600">
                            {req.appliance_type}
                          </h3>
                          <p className="text-xs font-medium text-slate-400">
                            {req.brand_model ? `${req.brand_model} • ` : ''}
                            {formatDate(req.scheduled_date || req.created_at)}
                          </p>
                          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600">
                            {req.problem_description}
                          </p>
                        </div>

                        {/* Bottom Visual Receipt Strip */}
                        <div className="mt-4 space-y-3 border-t border-slate-100 pt-3">
                          <div className="flex items-center justify-between">
                            {warrantyActive ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                                <ShieldCheck className="h-3.5 w-3.5" />
                                Warranty Active
                              </span>
                            ) : (
                              <span className="text-xs font-medium text-slate-400">
                                {req.technician_name ? `Tech: ${req.technician_name}` : 'Closed'}
                              </span>
                            )}

                            {displayCost > 0 && (
                              <span className="text-sm font-extrabold text-slate-900">
                                ₱{displayCost.toLocaleString()}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            {req.payment_id && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  downloadReceiptPdf(req.request_id).catch(() =>
                                    toast.error('Failed to download receipt.')
                                  );
                                }}
                                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 py-1.5 text-xs font-bold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                              >
                                <FileDown className="h-3.5 w-3.5" />
                                Receipt
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                navigate('/customer/new-request', {
                                  state: {
                                    prefillAppliance: {
                                      appliance_type: req.appliance_type,
                                      brand_model: req.brand_model,
                                    },
                                  },
                                });
                              }}
                              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-1.5 text-xs font-bold text-slate-700 transition hover:border-cyan-300 hover:bg-cyan-50 hover:text-blue-700"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              {req.status === 'Completed' ? 'Book Again' : 'Rebook'}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        )}
      </div>

      {/* Cancel Confirmation Modal (Required Reason Dropdown + Other Input) */}
      {cancelTarget && (
        <div
          onClick={() => !cancelling && setCancelTarget(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-xs"
        >
          <form
            onSubmit={handleConfirmCancel}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md rounded-2xl border border-slate-100 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-950">
                  Cancel {cancelTarget.appliance_type} Request?
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Please let us know why you are cancelling so our team can update your record.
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
                disabled={cancelling}
                onClick={() => setCancelTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-50"
              >
                Keep Request
              </button>
              <button
                type="submit"
                disabled={
                  cancelling ||
                  !selectedCancelReason ||
                  (selectedCancelReason === 'Other' && !otherCancelReason.trim())
                }
                className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-bold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {cancelling ? 'Cancelling...' : 'Yes, Cancel'}
              </button>
            </div>
          </form>
        </div>
      )}
    </Layout>
  );
};

export default CustomerDashboard;