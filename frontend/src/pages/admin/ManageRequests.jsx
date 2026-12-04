import { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search,
  FileSpreadsheet,
  UserCheck,
  CheckCircle2,
  Eye,
  CalendarClock,
  Lock,
  Clock,
  SlidersHorizontal,
  RotateCcw,
  Wrench,
  History,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Layout from '../../components/Layout';
import StatusBadge from '../../components/StatusBadge';
import ItemizedQuoteModal from '../../components/ItemizedQuoteModal';
import RequestDetailsModal from '../../components/RequestDetailsModal';
import TechnicianDispatchModal from '../../components/TechnicianDispatchModal';
import PaymentModal from '../../components/PaymentModal';
import { ApplianceCategoriesModal, ActionGuardModal, } from '../../components/RequestQueueModals';
import api from '../../api/axios';

const TERMINAL_STATUSES = ['Completed', 'Cancelled'];

const formatPHP = (amount) =>
  new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
  }).format(Number(amount || 0));

const getGuard = (req, action, balance = 0) => {
  if (!req) return null;
  const visit = req.scheduled_date
    ? new Date(req.scheduled_date).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      })
    : null;

  if (action === 'settle' && req.status === 'Scheduled') {
    return {
      tone: 'warn',
      title: "This visit hasn't started yet",
      body: `Ticket #${req.request_id} is still Scheduled${visit ? ` for ${visit}` : ''}. Payment is normally collected once the repair is completed, and the technician can still revise the quote on-site, which would change the amount due. Only record a payment now if the customer is paying in advance.`,
      summary: [
        ['Status', 'Scheduled'],
        ['Balance due', formatPHP(balance)],
      ],
      confirmLabel: 'Record advance payment',
    };
  }
  if (action === 'settle' && req.status === 'In Progress') {
    return {
      tone: 'info',
      title: 'Repair is still in progress',
      body: `The technician is still working on Ticket #${req.request_id} and may revise the quote or collect payment on-site. Record this payment only if you have already received it from the customer.`,
      summary: [
        ['Status', 'In Progress'],
        ['Balance due', formatPHP(balance)],
      ],
      confirmLabel: 'Record payment',
    };
  }
  if (action === 'complete' && req.status === 'Scheduled') {
    return {
      tone: 'warn',
      title: "The technician hasn't started this visit",
      body: `Marking Ticket #${req.request_id} as Completed now closes it without the technician's on-site visit, work notes, or customer sign-off. Do this only if the repair was already done outside the system.`,
      summary: null,
      confirmLabel: 'Mark as completed anyway',
    };
  }
  return null;
};

const ManageRequests = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [requests, setRequests] = useState([]);
  const initialStatusParam = searchParams.get('status') || '';
  const [queueTab, setQueueTab] = useState(
    TERMINAL_STATUSES.includes(initialStatusParam) ? 'HISTORY' : 'ACTIVE'
  );
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(initialStatusParam);
  const [applianceFilter, setApplianceFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const [quoteTarget, setQuoteTarget] = useState(null);
  const [dispatchState, setDispatchState] = useState(null);
  const [paymentTarget, setPaymentTarget] = useState(null);
  const [guard, setGuard] = useState(null);
  const [detailTarget, setDetailTarget] = useState(null);
  const [categoriesOpen, setCategoriesOpen] = useState(false);

  const anyModalOpen = Boolean(
    guard ||
      detailTarget ||
      categoriesOpen ||
      quoteTarget ||
      dispatchState ||
      paymentTarget
  );

  // Esc key handler for RequestDetailsModal
  useEffect(() => {
    if (!detailTarget) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') closeDetailModal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [detailTarget, searchParams]);

  const fetchRequests = async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const res = await api.get('/requests');
      const rawList = Array.isArray(res.data) ? res.data : res.data?.requests || [];
      const list = Array.from(
        new Map(rawList.map((item) => [item.request_id, item])).values()
      );
      setRequests(list);
    } catch (err) {
      if (!silent) {
        console.error('Failed to fetch requests:', err);
        toast.error('Failed to load repair requests.');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
    const onFocus = () => fetchRequests({ silent: true });
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, []);

  // Auto-refresh queue every 20s when no modal is actively open
  useEffect(() => {
    if (anyModalOpen) return undefined;
    const timer = setInterval(() => fetchRequests({ silent: true }), 20000);
    return () => clearInterval(timer);
  }, [anyModalOpen]);

  // Dedicated URL ?ticket= watcher so clicking ANY notification always opens the modal
  const ticketParam = searchParams.get('ticket');
  useEffect(() => {
    if (!ticketParam || requests.length === 0) return;
    const matched = requests.find(
      (r) => String(r.request_id) === String(ticketParam)
    );
    if (matched) {
      setQueueTab(TERMINAL_STATUSES.includes(matched.status) ? 'HISTORY' : 'ACTIVE');
      setDetailTarget(matched);
    }
  }, [ticketParam, requests]);

  const closeDetailModal = () => {
    setDetailTarget(null);
    if (searchParams.has('ticket')) {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('ticket');
      setSearchParams(nextParams, { replace: true });
    }
  };

  const handleStatusChange = async (id, status) => {
    try {
      const { data } = await api.put(`/requests/${id}/status`, { status });
      toast.success(data?.message || `Ticket #${id} marked as ${status}.`);
      fetchRequests();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update status.');
    }
  };

  const getBillingInfo = (req) => {
    const quoted = Number(
      req.total_amount > 0 ? req.total_amount : req.estimated_cost || 0
    );
    const paid = Number(req.amount_paid || 0);
    const balance =
      req.balance !== undefined && req.balance !== null
        ? Number(req.balance)
        : Math.max(0, quoted - paid);

    const isSettled = quoted > 0 && balance <= 0 && paid >= quoted;
    const isPartial = paid > 0 && balance > 0;

    return { quoted, paid, balance, isSettled, isPartial };
  };

  const requestSettle = (req) => {
    if (getGuard(req, 'settle', getBillingInfo(req).balance)) {
      setGuard({ action: 'settle', request: req });
    } else {
      setPaymentTarget(req);
    }
  };

  const requestComplete = (req) => {
    if (getGuard(req, 'complete')) {
      setGuard({ action: 'complete', request: req });
    } else {
      handleStatusChange(req.request_id, 'Completed');
    }
  };

  const confirmGuard = () => {
    if (!guard) return;
    const { action, request } = guard;
    setGuard(null);
    if (action === 'settle') setPaymentTarget(request);
    else handleStatusChange(request.request_id, 'Completed');
  };

  const activeCount = useMemo(
    () => requests.filter((r) => !TERMINAL_STATUSES.includes(r.status)).length,
    [requests]
  );

  const historyCount = useMemo(
    () => requests.filter((r) => TERMINAL_STATUSES.includes(r.status)).length,
    [requests]
  );

  const applianceOptions = useMemo(() => {
    const set = new Set(requests.map((r) => r.appliance_type).filter(Boolean));
    return Array.from(set).sort();
  }, [requests]);

  const hasActiveFilters = Boolean(search.trim() || statusFilter || applianceFilter);

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('');
    setApplianceFilter('');
  };

  const filtered = useMemo(() => {
    return requests.filter((r) => {
      const isHistory = TERMINAL_STATUSES.includes(r.status);
      if (queueTab === 'ACTIVE' && isHistory) return false;
      if (queueTab === 'HISTORY' && !isHistory) return false;

      const matchesStatus = !statusFilter || r.status === statusFilter;
      const matchesAppliance = !applianceFilter || r.appliance_type === applianceFilter;
      const q = search.toLowerCase();
      const matchesSearch =
        !q ||
        String(r.request_id).includes(q) ||
        (r.customer_name || '').toLowerCase().includes(q) ||
        (r.appliance_type || '').toLowerCase().includes(q) ||
        (r.service_address || '').toLowerCase().includes(q) ||
        (r.technician_name || '').toLowerCase().includes(q);
      return matchesStatus && matchesAppliance && matchesSearch;
    });
  }, [requests, queueTab, statusFilter, applianceFilter, search]);

  const formatShortDate = (dateVal) =>
    dateVal
      ? new Date(dateVal).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
        })
      : null;

  const guardInfo = guard
    ? getGuard(guard.request, guard.action, getBillingInfo(guard.request).balance)
    : null;

  return (
    <Layout>
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Header & Search Filter Bar */}
        <div className="space-y-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-950">
                Service Request Queue
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Issue repair quotations, dispatch or reschedule technicians, and close settled jobs.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setCategoriesOpen(true)}
              title="Manage supported appliance types shown in Customer booking"
              className="inline-flex shrink-0 items-center gap-2 self-start rounded-xl bg-linear-to-r from-blue-700 to-blue-500 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:from-blue-800 hover:to-blue-600 sm:self-auto"
            >
              <SlidersHorizontal className="h-4 w-4" />
              Appliance Types
            </button>
          </div>

          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            {/* Active vs. History Queue Tabs */}
            <div className="inline-flex self-start rounded-2xl border border-slate-200/80 bg-white p-1 shadow-2xs">
              <button
                type="button"
                onClick={() => {
                  setQueueTab('ACTIVE');
                  setStatusFilter('');
                }}
                aria-pressed={queueTab === 'ACTIVE'}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                  queueTab === 'ACTIVE'
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Wrench className="h-3.5 w-3.5" />
                Active Queue
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[11px] ${
                    queueTab === 'ACTIVE'
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {activeCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setQueueTab('HISTORY');
                  setStatusFilter('');
                }}
                aria-pressed={queueTab === 'HISTORY'}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                  queueTab === 'HISTORY'
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <History className="h-3.5 w-3.5" />
                History
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[11px] ${
                    queueTab === 'HISTORY'
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {historyCount}
                </span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative min-w-56 flex-1 sm:w-64 sm:flex-initial">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search ticket, customer, tech..."
                  className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-3.5 pl-9 text-xs font-medium text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                />
              </div>

              <select
                value={applianceFilter}
                onChange={(e) => setApplianceFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
              >
                <option value="">All Appliances</option>
                {applianceOptions.map((app) => (
                  <option key={app} value={app}>
                    {app}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
              >
                <option value="">All Statuses</option>
                {queueTab === 'ACTIVE' ? (
                  <>
                    <option value="Pending">Pending</option>
                    <option value="Quoted">Quoted</option>
                    <option value="Quote Approved">Quote Approved</option>
                    <option value="Quote Rejected">Quote Rejected</option>
                    <option value="Scheduled">Scheduled</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Missed">Missed</option>
                  </>
                ) : (
                  <>
                    <option value="Completed">Completed</option>
                    <option value="Cancelled">Cancelled</option>
                  </>
                )}
              </select>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Requests Table Card */}
        <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-100 text-xs font-bold text-slate-500">
                  <th className="py-3 pr-3">Ticket</th>
                  <th className="px-3 py-3">Customer &amp; Location</th>
                  <th className="px-3 py-3">Appliance &amp; Issue</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Visit &amp; Technician</th>
                  <th className="px-3 py-3">Quoted Fee</th>
                  <th className="pl-3 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-500">
                      Loading service tickets...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-500">
                      <p>
                        No {queueTab === 'ACTIVE' ? 'active' : 'historical'} repair requests match
                        your filter.
                      </p>
                      {hasActiveFilters && (
                        <button
                          type="button"
                          onClick={resetFilters}
                          className="mt-2.5 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-bold text-blue-600 hover:bg-blue-50"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Reset filters
                        </button>
                      )}
                    </td>
                  </tr>
                ) : (
                  filtered.map((req) => {
                    const billing = getBillingInfo(req);
                    const isClosed = TERMINAL_STATUSES.includes(req.status);
                    const isPending = req.status === 'Pending';
                    const isQuoted = req.status === 'Quoted';
                    const isReadyToDispatch = [
                      'Quote Approved',
                      'Approved',
                      'Quote Rejected',
                    ].includes(req.status);
                    const isAlreadyScheduled = ['Scheduled', 'In Progress'].includes(
                      req.status
                    );
                    const isMissed = req.status === 'Missed';
                    const noteSnippet =
                      req.technician_notes || req.admin_remarks || req.problem_description;

                    return (
                      <tr
                        key={req.request_id}
                        className="transition-colors hover:bg-slate-50/80"
                      >
                        <td className="py-3.5 pr-3 font-extrabold text-slate-950">
                          #{req.request_id}
                        </td>

                        <td className="px-3 py-3.5">
                          <p className="font-bold text-slate-900">{req.customer_name}</p>
                          <p className="max-w-48 truncate text-xs text-slate-400">
                            {req.service_address}
                          </p>
                        </td>

                        <td className="px-3 py-3.5">
                          <p className="font-semibold text-slate-800">
                            {req.appliance_type}
                            {req.brand_model ? (
                              <span className="font-normal text-slate-400">
                                {' '}
                                • {req.brand_model}
                              </span>
                            ) : null}
                          </p>
                          {noteSnippet && (
                            <p
                              title={noteSnippet}
                              className="max-w-52 truncate text-[11px] text-slate-400"
                            >
                              {noteSnippet}
                            </p>
                          )}
                        </td>

                        <td className="px-3 py-3.5">
                          <StatusBadge status={req.status} />
                        </td>

                        <td className="px-3 py-3.5 text-slate-600">
                          {req.technician_name ? (
                            <div>
                              <p className="font-semibold text-slate-900">
                                {req.technician_name}
                              </p>
                              {req.scheduled_date && (
                                <p className="text-xs text-slate-500">
                                  {formatShortDate(req.scheduled_date)}
                                  {req.scheduled_time ? ` • ${req.scheduled_time}` : ''}
                                </p>
                              )}
                            </div>
                          ) : (
                            <div>
                              <span className="text-xs font-medium text-slate-400">
                                Unassigned
                              </span>
                              {(req.preferred_date || req.preferred_time) && (
                                <p className="text-[11px] text-blue-600/90">
                                  Pref:{' '}
                                  {[
                                    formatShortDate(req.preferred_date),
                                    req.preferred_time,
                                  ]
                                    .filter(Boolean)
                                    .join(' • ')}
                                </p>
                              )}
                            </div>
                          )}
                        </td>

                        <td className="px-3 py-3.5">
                          {billing.quoted > 0 ? (
                            <div>
                              <p className="font-extrabold text-slate-950">
                                {formatPHP(billing.quoted)}
                              </p>
                              <span
                                className={`mt-0.5 inline-block rounded-md border px-1.5 py-0.5 text-xs font-bold ${
                                  billing.isSettled
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                    : billing.isPartial
                                      ? 'border-amber-200 bg-amber-50 text-amber-700'
                                      : 'border-rose-200 bg-rose-50 text-rose-600'
                                }`}
                              >
                                {billing.isSettled
                                  ? 'Paid'
                                  : billing.isPartial
                                    ? `Partial (${formatPHP(billing.balance)} due)`
                                    : 'Unpaid'}
                              </span>
                            </div>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>

                        <td className="pl-3 py-3.5">
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setDetailTarget(req)}
                              title="View Ticket Details"
                              aria-label="View ticket details"
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>

                            {!isClosed && (
                              <>
                                {isPending && (
                                  <button
                                    type="button"
                                    onClick={() => setQuoteTarget(req)}
                                    className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-bold text-white shadow-2xs hover:bg-blue-700"
                                  >
                                    <FileSpreadsheet className="h-3.5 w-3.5" />
                                    Send Quote
                                  </button>
                                )}

                                {isQuoted && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => setQuoteTarget(req)}
                                      className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-bold text-blue-600 hover:bg-blue-100"
                                    >
                                      <FileSpreadsheet className="h-3.5 w-3.5" />
                                      Edit Quote
                                    </button>
                                    <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-500">
                                      <Clock className="h-3 w-3 text-amber-500" />
                                      Awaiting Customer
                                    </span>
                                  </>
                                )}

                                {isReadyToDispatch && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => setQuoteTarget(req)}
                                      title="Revise Quotation"
                                      className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-bold text-blue-600 hover:bg-blue-100"
                                    >
                                      <FileSpreadsheet className="h-3.5 w-3.5" />
                                      Quote
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setDispatchState({ request: req, isReschedule: false })
                                      }
                                      className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1.5 text-xs font-bold text-white shadow-2xs hover:bg-sky-700"
                                    >
                                      <UserCheck className="h-3.5 w-3.5" />
                                      Dispatch Tech
                                    </button>
                                  </>
                                )}

                                {isAlreadyScheduled && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setDispatchState({ request: req, isReschedule: true })
                                      }
                                      title="Reschedule Visit or Reassign Technician"
                                      className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-bold text-amber-700 hover:bg-amber-100"
                                    >
                                      <CalendarClock className="h-3.5 w-3.5" />
                                      Reschedule
                                    </button>

                                    {!billing.isSettled ? (
                                      <button
                                        type="button"
                                        onClick={() => requestSettle(req)}
                                        title={
                                          req.status === 'Scheduled'
                                            ? "Visit hasn't started yet. You'll be asked to confirm."
                                            : 'Settle balance before marking Completed'
                                        }
                                        className={`inline-flex items-center gap-1 rounded-lg border bg-amber-50/80 px-2.5 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100 ${
                                          req.status === 'Scheduled'
                                            ? 'border-dashed border-amber-400'
                                            : 'border-amber-200'
                                        }`}
                                      >
                                        <Lock className="h-3 w-3 text-amber-600" />
                                        Settle {formatPHP(billing.balance)}
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => requestComplete(req)}
                                        title="Payment settled — Mark Completed"
                                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white shadow-2xs hover:bg-emerald-700"
                                      >
                                        <CheckCircle2 className="h-3.5 w-3.5" />
                                        Complete
                                      </button>
                                    )}
                                  </>
                                )}
                                {isMissed && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setDispatchState({ request: req, isReschedule: true })
                                    }
                                    title="Assign a new date, time slot, or technician"
                                    className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-bold text-white shadow-2xs hover:bg-rose-700"
                                  >
                                    <CalendarClock className="h-3.5 w-3.5" />
                                    Reschedule
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <ApplianceCategoriesModal
        isOpen={categoriesOpen}
        onClose={() => setCategoriesOpen(false)}
      />

      {quoteTarget && (
        <ItemizedQuoteModal
          request={quoteTarget}
          onClose={() => setQuoteTarget(null)}
          onSaved={fetchRequests}
        />
      )}

      {dispatchState && (
        <TechnicianDispatchModal
          request={dispatchState.request}
          isReschedule={dispatchState.isReschedule}
          onClose={() => setDispatchState(null)}
          onAssigned={fetchRequests}
        />
      )}

      {paymentTarget && (
        <PaymentModal
          request={paymentTarget}
          onClose={() => setPaymentTarget(null)}
          onSuccess={fetchRequests}
        />
      )}

      <ActionGuardModal
        info={guardInfo}
        onClose={() => setGuard(null)}
        onConfirm={confirmGuard}
      />

      <RequestDetailsModal request={detailTarget} onClose={closeDetailModal} />
    </Layout>
  );
};

export default ManageRequests;