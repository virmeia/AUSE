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

const Payments = () => {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('ledger'); // 'ledger' | 'billing'
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [editingPayment, setEditingPayment] = useState(null);

  const fetchPayments = async () => {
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
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Total Collected Revenue
                  </p>
                  <p className="mt-1.5 text-xl font-extrabold text-slate-950">
                    {loading ? '—' : formatPHP(totalCollected)}
                  </p>
                  <p className="mt-1 text-[11px] font-semibold text-emerald-600">
                    Verified settled transactions
                  </p>
                </div>
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-500 text-white shadow-sm shadow-emerald-500/25">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Outstanding Balances
                  </p>
                  <p className="mt-1.5 text-xl font-extrabold text-slate-950">
                    {loading ? '—' : formatPHP(totalBalance)}
                  </p>
                  <p className="mt-1 text-[11px] font-semibold text-amber-600">
                    Remaining receivables
                  </p>
                </div>
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-400 text-white shadow-sm shadow-amber-400/30">
                  <Clock className="h-5 w-5" />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Recorded Transactions
                  </p>
                  <p className="mt-1.5 text-xl font-extrabold text-slate-950">
                    {loading ? '—' : payments.length}
                  </p>
                  <p className="mt-1 text-[11px] font-semibold text-blue-600">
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
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2 pl-9 pr-3.5 text-xs text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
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
                  No payment records found. Record a payment from a ticket in Service Request Queue.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50/70 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                        <th className="px-4 py-3.5">Ticket & Date</th>
                        <th className="px-4 py-3.5">Customer & Appliance</th>
                        <th className="px-4 py-3.5">Total Bill</th>
                        <th className="px-4 py-3.5">Amount Paid</th>
                        <th className="px-4 py-3.5">Balance</th>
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
                            <p className="mt-0.5 text-[11px] text-slate-400">
                              {formatDate(pay.payment_date)}
                            </p>
                          </td>
                          <td className="px-4 py-3.5">
                            <p className="font-bold text-slate-900">{pay.customer_name}</p>
                            <p className="mt-0.5 text-[11px] text-slate-500">{pay.appliance_type}</p>
                          </td>
                          <td className="px-4 py-3.5 font-semibold text-slate-700">
                            {formatPHP(pay.total_amount)}
                          </td>
                          <td className="px-4 py-3.5 font-bold text-emerald-600">
                            {formatPHP(pay.amount_paid)}
                          </td>
                          <td className="px-4 py-3.5 font-semibold text-slate-700">
                            {formatPHP(pay.balance)}
                          </td>
                          <td className="px-4 py-3.5">
                            <span className="font-semibold text-slate-800">{pay.payment_method}</span>
                            {pay.notes && (
                              <span className="mt-0.5 block text-[11px] text-slate-400">
                                {pay.notes}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className={`inline-flex rounded-lg border px-2.5 py-0.5 text-[11px] font-bold ${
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
                                className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1.5 text-[11px] font-bold text-blue-600 transition hover:bg-blue-100"
                              >
                                <FileDown className="h-3.5 w-3.5" />
                                {pay.payment_status === 'Paid' ? 'Receipt PDF' : 'PDF'}
                              </button>

                              {pay.payment_status !== 'Paid' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingPayment({
                                      ...pay,
                                      payment_notes: pay.notes,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white shadow-2xs transition hover:bg-emerald-700"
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