import { useState, useEffect } from 'react';
import {
  CreditCard,
  Search,
  CheckCircle2,
  Clock,
  Edit3,
  Loader2,
  FileDown,
  Receipt,
  ListOrdered,
  AlertTriangle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Layout from '../../components/Layout';
import BillingPreferences from '../../components/BillingPreferences';
import PaymentModal from '../../components/PaymentModal';
import api, { downloadReceiptPdf } from '../../api/axios';

const PAYMENT_BADGE = {
  Paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Partial: 'bg-amber-50 text-amber-700 border-amber-200',
  Unpaid: 'bg-rose-50 text-rose-700 border-rose-200',
};

const formatPHP = (val) =>
  `₱${Number(val || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`;

const GUARD_TONES = {
  warn: { box: 'bg-amber-100 text-amber-600', btn: 'bg-amber-600 hover:bg-amber-700' },
  info: { box: 'bg-blue-100 text-blue-600', btn: 'bg-blue-600 hover:bg-blue-700' },
};

// What the admin is told before recording a payment, based on the ticket's repair status.
const getPaymentGuard = (status, pay) => {
  if (!status || status === 'Completed') return null;
  const id = pay.request_id;
  const summary = [
    ['Ticket status', status],
    ['Balance due', formatPHP(pay.balance)],
  ];
  if (status === 'In Progress') {
    return {
      tone: 'info',
      title: 'Repair is still in progress',
      body: `The technician is still working on Ticket #${id} and may revise the quote or collect payment on-site. Record this payment only if you have already received it from the customer.`,
      summary,
      confirmLabel: 'Record payment',
    };
  }
  if (status === 'Cancelled') {
    return {
      tone: 'warn',
      title: 'This ticket was cancelled',
      body: `Ticket #${id} is Cancelled. Only record a payment here for a fee or a refund adjustment. Make sure that is what you intend.`,
      summary,
      confirmLabel: 'Record payment anyway',
    };
  }
  return {
    tone: 'warn',
    title: "This visit hasn't started yet",
    body: `Ticket #${id} is still ${status}. Payment is normally collected once the repair is completed, and the quote can still change before then. Only record a payment now if the customer is paying in advance.`,
    summary,
    confirmLabel: 'Record advance payment',
  };
};

const Payments = () => {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('ledger'); // 'ledger' | 'billing'
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [editingPayment, setEditingPayment] = useState(null);
  const [statusById, setStatusById] = useState({});
  const [guard, setGuard] = useState(null);

  const fetchPayments = async () => {
    // Ticket statuses, so we can warn before settling a ticket that isn't finished yet
    api
      .get('/requests')
      .then(({ data }) => {
        const list = Array.isArray(data) ? data : data?.requests || [];
        setStatusById(Object.fromEntries(list.map((r) => [r.request_id, r.status])));
      })
      .catch(() => {});

    try {
      const { data } = await api.get('/admin/payments');
      setPayments(Array.isArray(data) ? data : data?.payments || []);
    } catch {
      toast.error('Failed to load payment records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPayments();
  }, []);

  useEffect(() => {
    if (!guard) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setGuard(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [guard]);

  const requestSettle = (pay) => {
    const record = { ...pay, payment_notes: pay.notes };
    if (getPaymentGuard(statusById[pay.request_id], pay)) setGuard(record);
    else setEditingPayment(record);
  };

  const confirmGuard = () => {
    const record = guard;
    setGuard(null);
    setEditingPayment(record);
  };

  const totalCollected = payments.reduce((sum, p) => sum + Number(p.amount_paid || 0), 0);
  const totalBalance = payments.reduce((sum, p) => sum + Number(p.balance || 0), 0);

  const filteredPayments = payments.filter((p) => {
    const matchesStatus = statusFilter === 'ALL' || p.payment_status === statusFilter;
    const term = searchQuery.toLowerCase();
    const matchesSearch =
      !term ||
      String(p.request_id).includes(term) ||
      p.customer_name?.toLowerCase().includes(term) ||
      p.appliance_type?.toLowerCase().includes(term) ||
      p.payment_method?.toLowerCase().includes(term);

    return matchesStatus && matchesSearch;
  });

  const formatDate = (dateStr) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  return (
    <Layout>
      <div className="mx-auto max-w-7xl space-y-6">
        {/* ── Header + Tab Switcher ─────────────────────────────── */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-950">
              Payments & Billing
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {activeTab === 'ledger'
                ? 'Track collected repair payments, manage partial balances, and issue Official Receipts.'
                : 'Manage authorized settlement channels and BIR Official Receipt registration details.'}
            </p>
          </div>

          <div className="inline-flex self-start rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-2xs sm:self-auto">
            <button
              type="button"
              onClick={() => setActiveTab('ledger')}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                activeTab === 'ledger'
                  ? 'bg-linear-to-r from-blue-700 to-blue-500 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <ListOrdered className="h-3.5 w-3.5" />
              Transaction Ledger
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('billing')}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                activeTab === 'billing'
                  ? 'bg-linear-to-r from-blue-700 to-blue-500 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <Receipt className="h-3.5 w-3.5" />
              Billing Information
            </button>
          </div>
        </div>

        {/* ── TAB 1: TRANSACTION LEDGER ─────────────────────────── */}
        {activeTab === 'ledger' ? (
          <div className="space-y-6">
            {/* Summary KPI Cards */}
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
              <div className="flex items-center justify-between rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
                <div>
                  <p className="text-xs font-semibold text-slate-500">
                    Total Collected Revenue
                  </p>
                  <p className="mt-1.5 text-xl font-extrabold text-slate-950">
                    {loading ? '—' : formatPHP(totalCollected)}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-emerald-600">
                    Verified settled transactions
                  </p>
                </div>
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-500 text-white shadow-sm shadow-emerald-500/25">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
                <div>
                  <p className="text-xs font-semibold text-slate-500">
                    Outstanding Balances
                  </p>
                  <p className="mt-1.5 text-xl font-extrabold text-slate-950">
                    {loading ? '—' : formatPHP(totalBalance)}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-amber-600">
                    Remaining receivables
                  </p>
                </div>
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-400 text-white shadow-sm shadow-amber-400/30">
                  <Clock className="h-5 w-5" />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
                <div>
                  <p className="text-xs font-semibold text-slate-500">
                    Recorded Transactions
                  </p>
                  <p className="mt-1.5 text-xl font-extrabold text-slate-950">
                    {loading ? '—' : payments.length}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-blue-600">
                    All logged billing entries
                  </p>
                </div>
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-sm shadow-blue-600/25">
                  <CreditCard className="h-5 w-5" />
                </div>
              </div>
            </div>

            {/* Sticky Search & Status Filter */}
            <div className="sticky top-17 z-10 -mx-4 bg-slate-50/95 px-4 py-2 backdrop-blur-xs sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
              <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by ticket #, customer name, appliance, or method..."
                    aria-label="Search payments"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2 pl-9 pr-3.5 text-xs text-slate-900 outline-none focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/15"
                  />
                </div>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-blue-600"
                >
                  <option value="ALL">All Payment Statuses</option>
                  <option value="Paid">Paid</option>
                  <option value="Partial">Partial</option>
                  <option value="Unpaid">Unpaid</option>
                </select>
              </div>
            </div>

            {/* Payments Table */}
            <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
              {loading ? (
                <div className="flex h-52 items-center justify-center">
                  <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
                </div>
              ) : filteredPayments.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-500">
                  {payments.length > 0
                    ? 'No payments match your search or filter.'
                    : 'No payment records found. Record a payment from a ticket in Service Request Queue.'}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-bold text-slate-500">
                        <th className="px-4 py-3.5">Ticket & Date</th>
                        <th className="px-4 py-3.5">Customer & Appliance</th>
                        <th className="px-4 py-3.5 text-right">Total Bill</th>
                        <th className="px-4 py-3.5 text-right">Amount Paid</th>
                        <th className="px-4 py-3.5 text-right">Balance</th>
                        <th className="px-4 py-3.5">Method</th>
                        <th className="px-4 py-3.5">Status</th>
                        <th className="px-4 py-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {filteredPayments.map((pay) => (
                        <tr key={pay.payment_id} className="transition-colors hover:bg-slate-50/80">
                          <td className="px-4 py-3.5">
                            <span className="font-extrabold text-slate-950">#{pay.request_id}</span>
                            <p className="mt-0.5 text-xs text-slate-500">
                              {formatDate(pay.payment_date)}
                            </p>
                            {statusById[pay.request_id] && (
                              <span className="mt-1 inline-block rounded-md bg-slate-100 px-1.5 py-0.5 text-xs font-semibold text-slate-600">
                                {statusById[pay.request_id]}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            <p className="font-bold text-slate-900">{pay.customer_name}</p>
                            <p className="mt-0.5 text-xs text-slate-500">{pay.appliance_type}</p>
                          </td>
                          <td className="px-4 py-3.5 text-right font-semibold text-slate-700">
                            {formatPHP(pay.total_amount)}
                          </td>
                          <td className="px-4 py-3.5 text-right font-bold text-emerald-600">
                            {formatPHP(pay.amount_paid)}
                          </td>
                          <td className="px-4 py-3.5 text-right font-semibold text-slate-700">
                            {formatPHP(pay.balance)}
                          </td>
                          <td className="px-4 py-3.5">
                            <span className="font-semibold text-slate-800">{pay.payment_method}</span>
                            {pay.notes && (
                              <span className="mt-0.5 block text-xs text-slate-500">
                                {pay.notes}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className={`inline-flex rounded-lg border px-2.5 py-0.5 text-xs font-bold ${
                                PAYMENT_BADGE[pay.payment_status] || 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {pay.payment_status}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-right">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  downloadReceiptPdf(pay.request_id).catch(() =>
                                    toast.error('Failed to download PDF receipt.')
                                  )
                                }
                                title="Download PDF Official Receipt"
                                className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-bold text-blue-600 transition hover:bg-blue-100"
                              >
                                <FileDown className="h-3.5 w-3.5" />
                                {pay.payment_status === 'Paid' ? 'Receipt PDF' : 'PDF'}
                              </button>

                              {pay.payment_status !== 'Paid' && (
                                <button
                                  type="button"
                                  onClick={() => requestSettle(pay)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white shadow-2xs transition hover:bg-emerald-700"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                  Settle Balance
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        ) : (
          <BillingPreferences mode="admin" />
        )}
      </div>

      {guard &&
        (() => {
          const info = getPaymentGuard(statusById[guard.request_id], guard);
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
                  <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${tone.box}`}>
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

                <dl className="mt-4 divide-y divide-slate-100 rounded-xl bg-slate-50 px-3.5 text-sm">
                  {info.summary.map(([label, value]) => (
                    <div key={label} className="flex items-center justify-between py-2.5">
                      <dt className="font-semibold text-slate-600">{label}</dt>
                      <dd className="font-extrabold text-slate-950">{value}</dd>
                    </div>
                  ))}
                </dl>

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

      {editingPayment && (
        <PaymentModal
          request={editingPayment}
          onClose={() => setEditingPayment(null)}
          onSuccess={fetchPayments}
        />
      )}
    </Layout>
  );
};

export default Payments;