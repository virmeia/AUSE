import { useState, useEffect } from 'react';
import {
  CheckCircle2,
  Star,
  Wallet,
  Banknote,
  Smartphone,
  ShieldCheck,
  Search,
  Calendar,
  MapPin,
  Loader2,
  Wrench,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Layout from '../../components/Layout';
import api from '../../api/axios';

const TechnicianHistory = () => {
  const [jobs, setJobs] = useState([]);
  const [stats, setStats] = useState({
    completed_count: 0,
    avg_rating: null,
    review_count: 0,
    total_collected: 0,
    cash_collected: 0,
    digital_collected: 0,
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [payFilter, setPayFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/technician/history')
      .then((res) => {
        setJobs(res.data?.jobs || []);
        if (res.data?.stats) setStats(res.data.stats);
      })
      .catch(() => toast.error('Failed to load completed service history.'))
      .finally(() => setLoading(false));
  }, []);

  const isCash = (job) => (job.payment_method || '').toLowerCase() === 'cash';
  const cashCount = jobs.filter(isCash).length;
  const digitalCount = jobs.length - cashCount;

  const filteredJobs = jobs.filter((job) => {
    if (payFilter === 'CASH' && !isCash(job)) return false;
    if (payFilter === 'DIGITAL' && isCash(job)) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      job.appliance_type?.toLowerCase().includes(q) ||
      job.brand_model?.toLowerCase().includes(q) ||
      job.customer_name?.toLowerCase().includes(q) ||
      String(job.request_id).includes(q)
    );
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
      <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-950">
            Remittance &amp; Service History
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Track your cash vs. digital field collections, active 30-day warranties, and verified customer ratings.
          </p>
        </div>

        {/* KPI & Remittance Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-500">
                Completed Jobs
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-2xl font-extrabold text-slate-950">
              {stats.completed_count}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">Finished home visits</p>
          </div>

          <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-4 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-500">
                Cash to Remit
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <Banknote className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-2xl font-extrabold text-slate-950">
              ₱{Number(stats.cash_collected || 0).toLocaleString()}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">Cash collected on-site</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-500">
                GCash / Digital
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <Smartphone className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-2xl font-extrabold text-slate-950">
              ₱{Number(stats.digital_collected || 0).toLocaleString()}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Total collected: ₱{Number(stats.total_collected || 0).toLocaleString()}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-500">
                Customer Rating
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-500">
                <Star className="h-4 w-4 fill-amber-400" />
              </div>
            </div>
            <p className="mt-2 text-2xl font-extrabold text-slate-950">
              {stats.avg_rating ? `${stats.avg_rating} / 5` : 'N/A'}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {stats.review_count} verified review{stats.review_count === 1 ? '' : 's'}
            </p>
          </div>
        </div>

        {/* Payment filter + Search */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div
            role="tablist"
            aria-label="Filter by payment method"
            className="flex w-full gap-1 overflow-x-auto rounded-2xl bg-slate-100 p-1 lg:w-auto"
          >
            {[
              { key: 'ALL', label: 'All', count: jobs.length },
              { key: 'CASH', label: 'Cash', count: cashCount },
              { key: 'DIGITAL', label: 'Digital', count: digitalCount },
            ].map((tab) => {
              const active = payFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setPayFilter(tab.key)}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition ${
                    active
                      ? 'bg-white text-blue-700 shadow-sm'
                      : tab.count === 0
                        ? 'text-slate-400 hover:text-slate-600'
                        : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                  <span
                    className={`min-w-5 rounded-full px-1.5 py-0.5 text-center text-xs font-extrabold ${
                      active ? 'bg-blue-600 text-white' : 'bg-white text-slate-500'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-80">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Ticket #, customer, or appliance..."
              aria-label="Search service history"
              className="w-full rounded-2xl border border-slate-200 bg-white py-2.5 pr-9 pl-10 text-sm text-slate-800 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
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

        {/* History List */}
        {loading ? (
          <div className="flex h-48 items-center justify-center rounded-2xl border border-slate-200 bg-white">
            <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
          </div>
        ) : filteredJobs.length === 0 && jobs.length > 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
              <Search className="h-6 w-6" />
            </div>
            <h3 className="mt-3 text-base font-extrabold text-slate-900">Nothing in this view</h3>
            <p className="mt-1 text-sm text-slate-500">No repairs match the current filter or search.</p>
            <button
              type="button"
              onClick={() => {
                setPayFilter('ALL');
                setSearchQuery('');
              }}
              className="mt-4 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
            >
              Show all repairs
            </button>
          </div>
        ) : filteredJobs.length === 0 ? (
          <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
              <Wrench className="h-6 w-6" />
            </div>
            <h3 className="mt-3 text-base font-extrabold text-slate-900">
              No completed repairs found
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Completed dispatches, collections, and customer ratings will appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredJobs.map((job) => {
              const warrantyActive =
                job.warranty_expires_at && new Date(job.warranty_expires_at) >= new Date();
              const amount = Number(job.amount_paid || job.total_amount || job.estimated_cost || 0);

              return (
                <div
                  key={job.request_id}
                  className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-2xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-extrabold text-blue-600">
                          Ticket #{job.request_id}
                        </span>
                        {warrantyActive ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                            <ShieldCheck className="h-3 w-3" />
                            Warranty until {formatDate(job.warranty_expires_at)}
                          </span>
                        ) : (
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-500">
                            Warranty Expired
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1 text-base font-extrabold text-slate-950">
                        {job.appliance_type}
                        {job.brand_model ? ` (${job.brand_model})` : ''}
                      </h3>
                      <p className="text-sm text-slate-500">
                        Customer: <strong className="text-slate-700">{job.customer_name}</strong>
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="text-base font-extrabold text-slate-950">
                        ₱{amount.toLocaleString()}
                      </p>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold ${
                          (job.payment_method || '').toLowerCase() === 'cash'
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-blue-50 text-blue-700'
                        }`}
                      >
                        <Wallet className="h-2.5 w-2.5" />
                        {job.payment_method || 'Paid'}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-4 text-sm text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-blue-600" />
                      Completed {formatDate(job.completed_at || job.scheduled_date)}
                    </span>
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <MapPin className="h-3.5 w-3.5 text-cyan-600" />
                      {job.service_address}
                    </span>
                  </div>

                  {job.technician_notes && (
                    <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
                      <strong className="font-bold text-slate-900">Work Notes:</strong>{' '}
                      {job.technician_notes}
                    </p>
                  )}

                  {Number(job.rating) > 0 && (
                    <div className="mt-3 rounded-xl border border-amber-100 bg-amber-50/50 p-3 text-sm">
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star
                            key={n}
                            className={`h-3.5 w-3.5 ${
                              n <= Number(job.rating)
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-slate-200'
                            }`}
                          />
                        ))}
                        <span className="ml-1 font-extrabold text-slate-800">
                          {job.rating}/5
                        </span>
                      </div>
                      {job.review_comment && (
                        <p className="mt-1 text-slate-700">&ldquo;{job.review_comment}&rdquo;</p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Layout>
  );
};

export default TechnicianHistory;