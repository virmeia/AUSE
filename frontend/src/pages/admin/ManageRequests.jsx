import { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search,
  FileSpreadsheet,
  UserCheck,
  CheckCircle2,
  XCircle,
  Eye,
  CalendarClock,
  Lock,
  Clock,
  SlidersHorizontal,
  Plus,
  Trash2,
  GripVertical,
  AlertTriangle,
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
import api from '../../api/axios';

const TERMINAL_STATUSES = ['Completed', 'Cancelled'];

const formatPHP = (amount) =>
  new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
  }).format(Number(amount || 0));

const GUARD_TONES = {
  warn: { box: 'bg-amber-100 text-amber-600', btn: 'bg-amber-600 hover:bg-amber-700' },
  info: { box: 'bg-blue-100 text-blue-600', btn: 'bg-blue-600 hover:bg-blue-700' },
};

const getGuard = (req, action, balance = 0) => {
  if (!req) return null;
  const visit = req.scheduled_date
    ? new Date(req.scheduled_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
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
  const [categories, setCategories] = useState([]);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [deleteCategoryTarget, setDeleteCategoryTarget] = useState(null);
  const [deletingCategory, setDeletingCategory] = useState(false);
  const [savingCategories, setSavingCategories] = useState(false);
  const [hasCategoryChanges, setHasCategoryChanges] = useState(false);
  const [confirmDiscardCategories, setConfirmDiscardCategories] = useState(false);
  const [draggedIndex, setDraggedIndex] = useState(null);

  const anyModalOpen = Boolean(
    guard ||
      detailTarget ||
      categoriesOpen ||
      quoteTarget ||
      dispatchState ||
      paymentTarget
  );

  // Esc key handler across ManageRequests modals
  useEffect(() => {
    if (!guard && !detailTarget && !categoriesOpen) return undefined;
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      if (guard) {
        setGuard(null);
        return;
      }
      if (detailTarget) {
        closeDetailModal();
        return;
      }
      if (categoriesOpen && !savingCategories && !deletingCategory) {
        requestCloseCategoriesModal();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [guard, detailTarget, categoriesOpen, hasCategoryChanges, savingCategories, deletingCategory]);

  const fetchRequests = async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const res = await api.get('/requests');
      const rawList = Array.isArray(res.data) ? res.data : res.data?.requests || [];
      const list = Array.from(
        new Map(rawList.map((item) => [item.request_id, item])).values()
      );
      setRequests(list);

      const ticketParam = searchParams.get('ticket');
      if (ticketParam) {
        const matched = list.find((r) => String(r.request_id) === String(ticketParam));
        if (matched) {
          setQueueTab(TERMINAL_STATUSES.includes(matched.status) ? 'HISTORY' : 'ACTIVE');
          setDetailTarget(matched);
        }
        const nextParams = new URLSearchParams(searchParams);
        nextParams.delete('ticket');
        setSearchParams(nextParams, { replace: true });
      }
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

  // Auto-refresh queue every 30s when no modal is actively open
  useEffect(() => {
    if (anyModalOpen) return undefined;
    const timer = setInterval(() => fetchRequests({ silent: true }), 30000);
    return () => clearInterval(timer);
  }, [anyModalOpen]);

  const closeDetailModal = () => {
    setDetailTarget(null);
    if (searchParams.has('ticket')) {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('ticket');
      setSearchParams(nextParams, { replace: true });
    }
  };

  const fetchCategories = async () => {
    setLoadingCategories(true);
    try {
      const { data } = await api.get('/services?all=1');
      setCategories(Array.isArray(data) ? data : []);
      setHasCategoryChanges(false);
    } catch {
      toast.error('Failed to load appliance categories.');
    } finally {
      setLoadingCategories(false);
    }
  };

  const openCategoriesModal = () => {
    setCategoriesOpen(true);
    setConfirmDiscardCategories(false);
    fetchCategories();
  };

  const forceCloseCategoriesModal = () => {
    setCategoriesOpen(false);
    setDeleteCategoryTarget(null);
    setConfirmDiscardCategories(false);
    setHasCategoryChanges(false);
    setNewCategoryName('');
    setDraggedIndex(null);
  };

  const requestCloseCategoriesModal = () => {
    if (hasCategoryChanges) {
      setConfirmDiscardCategories(true);
      return;
    }
    forceCloseCategoriesModal();
  };

  const handleAddCategory = (e) => {
    e.preventDefault();
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;

    const alreadyExists = categories.some(
      (c) => c.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (alreadyExists) {
      return toast.error('That appliance category already exists.');
    }

    setCategories((prev) => [
      ...prev,
      {
        category_id: `temp-${Date.now()}`,
        name: trimmed,
        is_available: 1,
        isNew: true,
      },
    ]);
    setNewCategoryName('');
    setHasCategoryChanges(true);
  };

  const handleToggleCategory = (cat) => {
    setCategories((prev) =>
      prev.map((c) =>
        c.category_id === cat.category_id
          ? { ...c, is_available: c.is_available ? 0 : 1 }
          : c
      )
    );
    setHasCategoryChanges(true);
  };

  const handleDropCategory = (targetIndex) => {
    if (draggedIndex === null || draggedIndex === targetIndex) {
      setDraggedIndex(null);
      return;
    }
    const nextList = [...categories];
    const [moved] = nextList.splice(draggedIndex, 1);
    nextList.splice(targetIndex, 0, moved);
    setCategories(nextList);
    setDraggedIndex(null);
    setHasCategoryChanges(true);
  };

  const handleSaveCategories = async () => {
    if (!hasCategoryChanges) return;
    setSavingCategories(true);
    try {
      const { data } = await api.put('/services/sync', { categories });
      toast.success(data?.message || 'Appliance types saved!');
      setConfirmDiscardCategories(false);
      await fetchCategories();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save appliance types.');
    } finally {
      setSavingCategories(false);
    }
  };

  const confirmDeleteCategory = async () => {
    if (!deleteCategoryTarget) return;

    if (deleteCategoryTarget.isNew) {
      setCategories((prev) =>
        prev.filter((c) => c.category_id !== deleteCategoryTarget.category_id)
      );
      setDeleteCategoryTarget(null);
      return;
    }

    setDeletingCategory(true);
    try {
      const { data } = await api.delete(`/services/${deleteCategoryTarget.category_id}`);
      toast.success(data?.message || `${deleteCategoryTarget.name} removed.`);
      setCategories((prev) =>
        prev.filter((c) => c.category_id !== deleteCategoryTarget.category_id)
      );
      setDeleteCategoryTarget(null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to remove appliance type.');
    } finally {
      setDeletingCategory(false);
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
              onClick={openCategoriesModal}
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

      {/* Supported Appliance Types Modal */}
      {categoriesOpen && (
        <div
          onClick={requestCloseCategoriesModal}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="appliance-types-title"
            className="w-full max-w-md rounded-3xl border border-slate-100 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
              <div>
                <h3
                  id="appliance-types-title"
                  className="text-base font-extrabold text-slate-950"
                >
                  Supported Appliance Types
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Add, drag to reorder, toggle visibility, or remove booking options.
                </p>
              </div>
              <button
                type="button"
                onClick={requestCloseCategoriesModal}
                aria-label="Close"
                className="text-slate-400 hover:text-slate-900"
              >
                <XCircle className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAddCategory} className="mt-4 flex gap-2">
              <input
                type="text"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder="e.g., Induction Cooker / Range Hood"
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
              />
              <button
                type="submit"
                disabled={!newCategoryName.trim()}
                className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white shadow-2xs transition hover:bg-blue-700 disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </form>

            {confirmDiscardCategories && (
              <div className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs">
                <p className="font-bold text-amber-900">Discard unsaved appliance changes?</p>
                <p className="mt-0.5 text-xs text-amber-800">
                  You have unsaved edits to the booking dropdown list.
                </p>
                <div className="mt-2.5 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDiscardCategories(false)}
                    className="rounded-lg border border-amber-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    Keep Editing
                  </button>
                  <button
                    type="button"
                    onClick={forceCloseCategoriesModal}
                    className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white shadow-2xs hover:bg-amber-700"
                  >
                    Discard
                  </button>
                </div>
              </div>
            )}

            {deleteCategoryTarget && (
              <div className="mt-3 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs">
                <p className="font-bold text-rose-900">
                  Remove &ldquo;{deleteCategoryTarget.name}&rdquo;?
                </p>
                <p className="mt-0.5 text-xs text-rose-700">
                  This will permanently remove this option from the booking dropdown.
                </p>
                <div className="mt-2.5 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setDeleteCategoryTarget(null)}
                    className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={deletingCategory}
                    onClick={confirmDeleteCategory}
                    className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white shadow-2xs hover:bg-rose-700 disabled:opacity-60"
                  >
                    {deletingCategory ? 'Removing...' : 'Yes, Remove'}
                  </button>
                </div>
              </div>
            )}

            <div className="mt-4 max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-2xl border border-slate-100">
              {loadingCategories ? (
                <p className="py-6 text-center text-xs text-slate-400">
                  Loading appliance list...
                </p>
              ) : categories.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">
                  No appliance categories found.
                </p>
              ) : (
                categories.map((cat, idx) => {
                  const isActive = Boolean(cat.is_available);
                  const isDragging = draggedIndex === idx;
                  return (
                    <div
                      key={cat.category_id}
                      draggable={!savingCategories}
                      onDragStart={() => setDraggedIndex(idx)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => handleDropCategory(idx)}
                      onDragEnd={() => setDraggedIndex(null)}
                      title="Drag to reorder"
                      className={`flex cursor-grab items-center justify-between gap-2 px-3.5 py-2.5 text-xs transition active:cursor-grabbing ${
                        isDragging ? 'bg-blue-50/80 opacity-60' : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <GripVertical className="h-4 w-4 shrink-0 text-slate-300" />
                        <span className="w-4 shrink-0 text-xs font-bold text-slate-400">
                          {idx + 1}.
                        </span>
                        <span
                          className={`truncate font-semibold ${
                            isActive ? 'text-slate-900' : 'text-slate-400 line-through'
                          }`}
                        >
                          {cat.name}
                        </span>
                        {cat.isNew && (
                          <span className="shrink-0 rounded bg-blue-50 px-1.5 py-0.5 text-xs font-bold text-blue-600">
                            New
                          </span>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleCategory(cat)}
                          className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                            isActive
                              ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                              : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                          }`}
                        >
                          {isActive ? 'Active' : 'Hidden'}
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeleteCategoryTarget(cat)}
                          title={`Remove ${cat.name}`}
                          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer Actions */}
            <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
              <span className="text-xs font-medium text-slate-400">
                {hasCategoryChanges ? 'Unsaved changes' : 'All changes saved'}
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={requestCloseCategoriesModal}
                  className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!hasCategoryChanges || savingCategories}
                  onClick={handleSaveCategories}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-2xs transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {savingCategories ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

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

      {guard &&
        (() => {
          const info = getGuard(
            guard.request,
            guard.action,
            getBillingInfo(guard.request).balance
          );
          if (!info) return null;
          const tone = GUARD_TONES[info.tone];
          return (
            <div
              onClick={() => setGuard(null)}
              className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-xs"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="guard-title"
                aria-describedby="guard-desc"
                className="w-full max-w-md rounded-3xl border border-slate-100 bg-white p-6 shadow-2xl"
              >
                <div className="flex items-start gap-3.5">
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${tone.box}`}
                  >
                    <AlertTriangle className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 id="guard-title" className="text-base font-extrabold text-slate-950">
                      {info.title}
                    </h3>
                    <p id="guard-desc" className="mt-1.5 text-sm leading-relaxed text-slate-600">
                      {info.body}
                    </p>
                  </div>
                </div>

                {info.summary && (
                  <dl className="mt-4 divide-y divide-slate-100 rounded-xl bg-slate-50 px-3.5 text-sm">
                    {info.summary.map(([label, value]) => (
                      <div key={label} className="flex items-center justify-between py-2.5">
                        <dt className="font-semibold text-slate-600">{label}</dt>
                        <dd className="font-extrabold text-slate-950">{value}</dd>
                      </div>
                    ))}
                  </dl>
                )}

                <div className="mt-5 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    autoFocus
                    onClick={() => setGuard(null)}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
                  >
                    Go back
                  </button>
                  <button
                    type="button"
                    onClick={confirmGuard}
                    className={`rounded-xl px-4 py-2.5 text-sm font-bold text-white transition ${tone.btn}`}
                  >
                    {info.confirmLabel}
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

      <RequestDetailsModal request={detailTarget} onClose={closeDetailModal} />
    </Layout>
  );
};

export default ManageRequests;