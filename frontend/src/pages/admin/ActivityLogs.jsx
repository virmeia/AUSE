import { useState, useEffect } from 'react';
import { History, Search, ShieldCheck, Loader2, Users, RotateCcw, X } from 'lucide-react';
import toast from 'react-hot-toast';
import Layout from '../../components/Layout';
import api from '../../api/axios';

const MODULE_BADGE = {
  Authentication: 'bg-sky-50 text-sky-700 border-sky-200',
  'Repair Requests': 'bg-blue-50 text-blue-700 border-blue-200',
  'Billing & Payments': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Account: 'bg-amber-50 text-amber-700 border-amber-200',
  Technicians: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Dispatch: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  Security: 'bg-rose-50 text-rose-700 border-rose-200',
};

const ROLE_BADGE = {
  admin: 'bg-blue-100 text-blue-700',
  technician: 'bg-indigo-100 text-indigo-700',
  customer: 'bg-slate-100 text-slate-600',
};

const MODULES = [
  'ALL',
  'Authentication',
  'Repair Requests',
  'Billing & Payments',
  'Technicians',
  'Dispatch',
  'Account',
  'Security',
];

const PAGE_SIZE = 50;

const ActivityLogs = () => {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [moduleFilter, setModuleFilter] = useState('ALL');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  useEffect(() => {
    const fetchLogs = async () => {
      try {
        const { data } = await api.get('/admin/activity-logs');
        setLogs(Array.isArray(data) ? data : []);
      } catch {
        toast.error('Failed to load system activity logs.');
      } finally {
        setLoading(false);
      }
    };
    fetchLogs();
  }, []);

  // Back to the first page whenever the filters change
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [searchQuery, moduleFilter, roleFilter]);

  const filteredLogs = logs
    .filter((log) => {
    const matchesModule = moduleFilter === 'ALL' || log.system_module === moduleFilter;
    const matchesRole =
      roleFilter === 'ALL' ||
      (log.actor_role || '').toLowerCase() === roleFilter.toLowerCase();
    const term = searchQuery.toLowerCase();
    const matchesSearch =
      !term ||
      log.actor_name?.toLowerCase().includes(term) ||
      log.event_action?.toLowerCase().includes(term) ||
      log.event_description?.toLowerCase().includes(term);

    return matchesModule && matchesRole && matchesSearch;
  })
    .sort((a, b) => new Date(b.logged_at) - new Date(a.logged_at)); // newest first

  const visibleLogs = filteredLogs.slice(0, visibleCount);

  const hasFilters = searchQuery || moduleFilter !== 'ALL' || roleFilter !== 'ALL';

  const resetFilters = () => {
    setSearchQuery('');
    setModuleFilter('ALL');
    setRoleFilter('ALL');
  };

  const formatTimestamp = (ts) => {
    if (!ts) return '—';
    return new Date(ts).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  return (
    <Layout>
      <div className="mx-auto max-w-7xl space-y-6">
        {/* ── Header ────────────────────────────────────────────── */}
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-950">
              System Activity & Audit Logs
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Chronological audit trail of logins, service requests, quotations, schedules, and payments.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 shadow-xs sm:self-auto">
            <ShieldCheck className="h-4 w-4 text-blue-600" />
            {logs.length} Recorded Event{logs.length === 1 ? '' : 's'}
          </div>
        </div>

        {/* ── Module Filter Pills + Search & Role Filter ────────── */}
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          {/* Quick Module Filter Pills */}
          <div className="flex flex-wrap items-center gap-2">
            {MODULES.map((mod) => {
              const count =
                mod === 'ALL'
                  ? logs.length
                  : logs.filter((l) => l.system_module === mod).length;
              const isActive = moduleFilter === mod;
              return (
                <button
                  key={mod}
                  type="button"
                  onClick={() => setModuleFilter(mod)}
                  aria-pressed={isActive}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                  }`}
                >
                  {mod === 'ALL' ? 'All Modules' : mod === 'Billing & Payments' ? 'Payments' : mod}
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-xs ${
                      isActive ? 'bg-white/20 text-white' : 'bg-white text-slate-700'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search & Role Dropdown */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by user, action, or description..."
                aria-label="Search activity logs"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-8 text-xs text-slate-900 outline-none focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/15"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
              <Users className="h-3.5 w-3.5 shrink-0 text-blue-600" />
              <select
                aria-label="Filter by role"
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="bg-transparent text-xs font-semibold text-slate-700 focus:outline-none"
              >
                <option value="ALL">All Roles</option>
                <option value="admin">Admin Only</option>
                <option value="technician">Technician Only</option>
                <option value="customer">Customer Only</option>
              </select>
            </div>

            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
          </div>
        </div>

        {/* ── Logs Table ────────────────────────────────────────── */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {loading ? (
            <div className="flex h-52 items-center justify-center">
              <Loader2 className="h-7 w-7 animate-spin text-blue-600" />
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              No activity logs match your current filter.
            </div>
          ) : (
            <>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-bold text-slate-500">
                  <tr>
                    <th className="px-4 py-3.5">Timestamp</th>
                    <th className="px-4 py-3.5">User / Role</th>
                    <th className="px-4 py-3.5">Module</th>
                    <th className="px-4 py-3.5">Action</th>
                    <th className="px-4 py-3.5">Event Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleLogs.map((log) => {
                    const roleKey = (log.actor_role || 'system').toLowerCase();
                    return (
                      <tr
                        key={log.audit_id}
                        className={`transition hover:bg-blue-50/30 ${
                          log.system_module === 'Security' ? 'bg-rose-50/40' : ''
                        }`}
                      >
                        <td className="whitespace-nowrap px-4 py-3.5 text-slate-500">
                          <span className="inline-flex items-center gap-1.5">
                            <History className="h-3.5 w-3.5 text-slate-300" />
                            {formatTimestamp(log.logged_at)}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="font-bold text-slate-950">{log.actor_name}</span>
                          <span
                            className={`ml-1.5 rounded-md px-1.5 py-0.5 text-xs font-bold uppercase ${
                              ROLE_BADGE[roleKey] || 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {log.actor_role}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-flex whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                              MODULE_BADGE[log.system_module] ||
                              'border-slate-200 bg-slate-100 text-slate-700'
                            }`}
                          >
                            {log.system_module === 'Billing & Payments' ? 'Payments' : log.system_module}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 font-bold text-slate-800">
                          {log.event_action}
                        </td>
                        <td className="px-4 py-3.5 text-slate-600">
                          {log.event_description}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-3 text-xs text-slate-500">
              <span>
                Showing {visibleLogs.length} of {filteredLogs.length} events
              </span>
              {visibleCount < filteredLogs.length && (
                <button
                  type="button"
                  onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-bold text-slate-700 hover:bg-slate-50"
                >
                  Show {Math.min(PAGE_SIZE, filteredLogs.length - visibleCount)} more
                </button>
              )}
            </div>
            </>
          )}
        </div>
      </div>
    </Layout>
  );
};

export default ActivityLogs;