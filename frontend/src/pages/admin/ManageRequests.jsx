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
} from 'lucide-react';
import toast from 'react-hot-toast';
import Layout from '../../components/Layout';
import StatusBadge from '../../components/StatusBadge';
import ItemizedQuoteModal from '../../components/ItemizedQuoteModal';
import TechnicianDispatchModal from '../../components/TechnicianDispatchModal';
import PaymentModal from '../../components/PaymentModal';
import api from '../../api/axios';

const API_BASE_ORIGIN = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
).replace(/\/api\/?$/, '');

const formatPHP = (amount) =>
  new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
  }).format(Number(amount || 0));

const ManageRequests = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [requests, setRequests] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [applianceFilter, setApplianceFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const [quoteTarget, setQuoteTarget] = useState(null);
  const [dispatchState, setDispatchState] = useState(null);
  const [paymentTarget, setPaymentTarget] = useState(null);
  const [detailTarget, setDetailTarget] = useState(null);

  const fetchRequests = async () => {
    setLoading(true);
    try {
      const res = await api.get('/requests');
      const list = Array.isArray(res.data) ? res.data : res.data?.requests || [];
      setRequests(list);

      const ticketParam = searchParams.get('ticket');
      if (ticketParam) {
        const matched = list.find((r) => String(r.request_id) === String(ticketParam));
        if (matched) setDetailTarget(matched);
        searchParams.delete('ticket');
        setSearchParams(searchParams, { replace: true });
      }
    } catch (err) {
      console.error('Failed to fetch requests:', err);
      toast.error('Failed to load repair requests.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, []);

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

  const applianceOptions = useMemo(() => {
    const set = new Set(requests.map((r) => r.appliance_type).filter(Boolean));
    return Array.from(set).sort();
  }, [requests]);

  const filtered = useMemo(() => {
    return requests.filter((r) => {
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
  }, [requests, statusFilter, applianceFilter, search]);

  return (
    <Layout>
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Header & Search Filter Bar */}
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-950">
              Service Request Queue
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Issue repair quotations, dispatch or reschedule technicians, and close settled jobs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-full sm:w-auto">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ticket, customer, tech..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-3.5 pl-9 text-xs font-medium text-slate-900 outline-none focus:border-blue-600 sm:w-56"
              />
            </div>

            <select
              value={applianceFilter}
              onChange={(e) => setApplianceFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-blue-600"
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
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-blue-600"
            >
              <option value="">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Quoted">Quoted</option>
              <option value="Quote Approved">Quote Approved</option>
              <option value="Quote Rejected">Quote Rejected</option>
              <option value="Scheduled">Scheduled</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>
        </div>

        {/* Requests Table Card */}
        <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-100 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  <th className="py-3 pr-3">Ticket</th>
                  <th className="px-3 py-3">Customer &amp; Location</th>
                  <th className="px-3 py-3">Appliance</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Technician &amp; Visit</th>
                  <th className="px-3 py-3">Quoted Fee</th>
                  <th className="pl-3 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-400">
                      Loading service tickets...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-400">
                      No repair requests match your filter.
                    </td>
                  </tr>
                ) : (
                  filtered.map((req) => {
                    const billing = getBillingInfo(req);
                    const isClosed = ['Completed', 'Cancelled'].includes(req.status);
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
                          <p className="max-w-48 truncate text-[11px] text-slate-400">
                            {req.service_address}
                          </p>
                        </td>

                        <td className="px-3 py-3.5">
                          <p className="font-semibold text-slate-800">
                            {req.appliance_type}
                          </p>
                          {req.brand_model && (
                            <p className="text-[11px] text-slate-400">{req.brand_model}</p>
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
                                <p className="text-[10px] text-slate-400">
                                  {new Date(req.scheduled_date).toLocaleDateString('en-US', {
                                    month: 'short',
                                    day: 'numeric',
                                  })}
                                  {req.scheduled_time ? ` • ${req.scheduled_time}` : ''}
                                </p>
                              )}
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400">Unassigned</span>
                          )}
                        </td>

                        <td className="px-3 py-3.5">
                          {billing.quoted > 0 ? (
                            <div>
                              <p className="font-extrabold text-slate-950">
                                {formatPHP(billing.quoted)}
                              </p>
                              <span
                                className={`mt-0.5 inline-block rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${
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
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>

                            {!isClosed && (
                              <>
                                {/* Step 1: Pending -> Send Quote */}
                                {isPending && (
                                  <button
                                    type="button"
                                    onClick={() => setQuoteTarget(req)}
                                    className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-[11px] font-bold text-white shadow-2xs hover:bg-blue-700"
                                  >
                                    <FileSpreadsheet className="h-3.5 w-3.5" />
                                    Send Quote
                                  </button>
                                )}

                                {/* Step 2: Quoted -> Edit Quote + Waiting indicator */}
                                {isQuoted && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => setQuoteTarget(req)}
                                      className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1.5 text-[11px] font-bold text-blue-600 hover:bg-blue-100"
                                    >
                                      <FileSpreadsheet className="h-3.5 w-3.5" />
                                      Edit Quote
                                    </button>
                                    <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-500">
                                      <Clock className="h-3 w-3 text-amber-500" />
                                      Awaiting Customer
                                    </span>
                                  </>
                                )}

                                {/* Step 3: Quote Approved -> Dispatch Technician */}
                                {isReadyToDispatch && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => setQuoteTarget(req)}
                                      title="Revise Quotation"
                                      className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1.5 text-[11px] font-bold text-blue-600 hover:bg-blue-100"
                                    >
                                      <FileSpreadsheet className="h-3.5 w-3.5" />
                                      Quote
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setDispatchState({ request: req, isReschedule: false })
                                      }
                                      className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1.5 text-[11px] font-bold text-white shadow-2xs hover:bg-sky-700"
                                    >
                                      <UserCheck className="h-3.5 w-3.5" />
                                      Dispatch Tech
                                    </button>
                                  </>
                                )}

                                {/* Step 4: Scheduled / In Progress -> Reschedule + Settle/Complete */}
                                {isAlreadyScheduled && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setDispatchState({ request: req, isReschedule: true })
                                      }
                                      title="Reschedule Visit or Reassign Technician"
                                      className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-700 hover:bg-amber-100"
                                    >
                                      <CalendarClock className="h-3.5 w-3.5" />
                                      Reschedule
                                    </button>

                                    {!billing.isSettled ? (
                                      <button
                                        type="button"
                                        onClick={() => setPaymentTarget(req)}
                                        title="Settle balance before marking Completed"
                                        className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50/80 px-2.5 py-1.5 text-[11px] font-bold text-amber-800 hover:bg-amber-100"
                                      >
                                        <Lock className="h-3 w-3 text-amber-600" />
                                        Settle {formatPHP(billing.balance)}
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleStatusChange(req.request_id, 'Completed')
                                        }
                                        title="Payment settled — Mark Completed"
                                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white shadow-2xs hover:bg-emerald-700"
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

      {detailTarget && (
        <div
          onClick={() => setDetailTarget(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl border border-slate-100 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-extrabold text-slate-950">
                Ticket #{detailTarget.request_id} — {detailTarget.appliance_type}
              </h3>
              <button
                type="button"
                onClick={() => setDetailTarget(null)}
                className="text-slate-400 hover:text-slate-900"
              >
                <XCircle className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5 text-xs text-slate-600">
              <p>
                <strong className="text-slate-950">Customer:</strong>{' '}
                {detailTarget.customer_name} ({detailTarget.customer_phone || 'No phone'})
              </p>
              <p>
                <strong className="text-slate-950">Address:</strong>{' '}
                {detailTarget.service_address}
              </p>
              <p>
                <strong className="text-slate-950">Problem Description:</strong>{' '}
                {detailTarget.problem_description}
              </p>
              {detailTarget.admin_remarks && (
                <p className="rounded-xl bg-blue-50 p-3 text-blue-900">
                  <strong>Admin Remarks:</strong> {detailTarget.admin_remarks}
                </p>
              )}
              {detailTarget.technician_notes && (
                <p className="rounded-xl bg-emerald-50 p-3 text-emerald-800">
                  <strong>Technician Field Notes:</strong>{' '}
                  {detailTarget.technician_notes}
                </p>
              )}
              {detailTarget.diagnostic_photo && (
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Technician On-Site Proof Photo
                  </span>
                  <img
                    src={`${API_BASE_ORIGIN}${detailTarget.diagnostic_photo}`}
                    alt="Diagnostic proof"
                    className="mt-1 max-h-48 w-full rounded-2xl border border-slate-100 object-cover"
                  />
                </div>
              )}
              {detailTarget.appliance_image && (
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Customer Uploaded Photo
                  </span>
                  <img
                    src={`${API_BASE_ORIGIN}${detailTarget.appliance_image}`}
                    alt="Uploaded appliance"
                    className="mt-1 max-h-48 w-full rounded-2xl border border-slate-100 object-cover"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
};

export default ManageRequests;