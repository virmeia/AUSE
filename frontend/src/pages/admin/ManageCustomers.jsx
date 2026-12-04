import { useState, useEffect } from 'react';
import {
  Users,
  Search,
  Mail,
  Phone,
  MapPin,
  Loader2,
  Repeat,
  Wallet,
  Wrench,
  X,
  KeyRound,
  UserCheck,
  UserX,
  Eye,
  EyeOff,
  AlertTriangle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Layout from '../../components/Layout';
import api from '../../api/axios';

const ManageCustomers = () => {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [segmentFilter, setSegmentFilter] = useState('ALL'); // 'ALL' | 'REPEAT' | 'NEW' | 'NONE' | 'INACTIVE'
  const [sortBy, setSortBy] = useState('NEWEST'); // 'NEWEST' | 'SPEND' | 'REQUESTS'

  const [statusTarget, setStatusTarget] = useState(null);
  const [togglingId, setTogglingId] = useState(null);

  const [resetTarget, setResetTarget] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [resetting, setResetting] = useState(false);

  const fetchCustomers = async () => {
    try {
      const { data } = await api.get('/admin/customers');
      setCustomers(Array.isArray(data) ? data : []);
    } catch {
      toast.error('Failed to load customer directory.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, []);

  const confirmToggleStatus = async () => {
    if (!statusTarget) return;
    const isCurrentlyActive = Number(statusTarget.is_available ?? 1) === 1;
    const nextStatus = isCurrentlyActive ? 0 : 1;

    setTogglingId(statusTarget.user_id);
    try {
      const { data } = await api.put(`/admin/customers/${statusTarget.user_id}/status`, {
        is_available: nextStatus,
      });
      toast.success(data?.message || 'Customer account status updated.');
      setCustomers((prev) =>
        prev.map((item) =>
          item.user_id === statusTarget.user_id
            ? { ...item, is_available: nextStatus }
            : item
        )
      );
      setStatusTarget(null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update customer status.');
    } finally {
      setTogglingId(null);
    }
  };

  const openResetModal = (cust) => {
    setResetTarget(cust);
    setNewPassword('');
    setShowPassword(false);
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!resetTarget) return;
    if (newPassword.trim().length < 6) {
      toast.error('Temporary password must be at least 6 characters.');
      return;
    }

    setResetting(true);
    try {
      const { data } = await api.put(
        `/admin/customers/${resetTarget.user_id}/reset-password`,
        { new_password: newPassword.trim() }
      );
      toast.success(data?.message || 'Customer password reset successfully.');
      setResetTarget(null);
      setNewPassword('');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to reset password.');
    } finally {
      setResetting(false);
    }
  };

  // CRM KPI Metrics
  const totalCustomers = customers.length;
  const repeatCustomersCount = customers.filter(
    (c) => Number(c.total_requests || 0) >= 2
  ).length;
  const totalCustomerSpend = customers.reduce(
    (sum, c) => sum + Number(c.total_spent || 0),
    0
  );

  const filteredCustomers = customers
    .filter((c) => {
      const reqCount = Number(c.total_requests || 0);
      const isActive = Number(c.is_available ?? 1) === 1;

      if (segmentFilter === 'REPEAT' && reqCount < 2) return false;
      if (segmentFilter === 'NEW' && reqCount !== 1) return false;
      if (segmentFilter === 'NONE' && reqCount !== 0) return false;
      if (segmentFilter === 'INACTIVE' && isActive) return false;

      const term = searchQuery.toLowerCase();
      return (
        !term ||
        c.full_name?.toLowerCase().includes(term) ||
        c.email?.toLowerCase().includes(term) ||
        c.phone_number?.toLowerCase().includes(term) ||
        c.default_address?.toLowerCase().includes(term)
      );
    })
    .sort((a, b) => {
      if (sortBy === 'SPEND') {
        return Number(b.total_spent || 0) - Number(a.total_spent || 0);
      }
      if (sortBy === 'REQUESTS') {
        return Number(b.total_requests || 0) - Number(a.total_requests || 0);
      }
      return new Date(b.created_at) - new Date(a.created_at);
    });

  const formatDate = (dateStr) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const targetIsActive = statusTarget
    ? Number(statusTarget.is_available ?? 1) === 1
    : false;

  return (
    <Layout>
      <div className="mx-auto max-w-7xl space-y-6">
        {/* ── Header ────────────────────────────────────────────── */}
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-950">
              Customer Directory
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Manage registered homeowner accounts, account access, password resets, and lifetime repair value.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 shadow-xs sm:self-auto">
            <Users className="h-4 w-4 text-blue-600" />
            {totalCustomers} Registered Account{totalCustomers === 1 ? '' : 's'}
          </div>
        </div>

        {/* ── CRM KPI Summary Cards ─────────────────────────────── */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
          <div className="flex items-center justify-between rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
            <div>
              <p className="text-xs font-semibold text-slate-500">
                Total Customers
              </p>
              <p className="mt-1.5 text-xl font-extrabold text-slate-950">
                {loading ? '—' : totalCustomers}
              </p>
              <p className="mt-1 text-xs font-semibold text-blue-600">
                Verified homeowner accounts
              </p>
            </div>
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-sm shadow-blue-600/25">
              <Users className="h-5 w-5" />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
            <div>
              <p className="text-xs font-semibold text-slate-500">
                Repeat Clients (2+ Jobs)
              </p>
              <p className="mt-1.5 text-xl font-extrabold text-slate-950">
                {loading ? '—' : repeatCustomersCount}
              </p>
              <p className="mt-1 text-xs font-semibold text-indigo-600">
                {totalCustomers > 0
                  ? `${Math.round((repeatCustomersCount / totalCustomers) * 100)}% repeat rate`
                  : 'Returning households'}
              </p>
            </div>
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-sm shadow-indigo-600/25">
              <Repeat className="h-5 w-5" />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
            <div>
              <p className="text-xs font-semibold text-slate-500">
                Lifetime Customer Spend
              </p>
              <p className="mt-1.5 text-xl font-extrabold text-slate-950">
                {loading
                  ? '—'
                  : `₱${totalCustomerSpend.toLocaleString('en-PH', {
                      minimumFractionDigits: 2,
                    })}`}
              </p>
              <p className="mt-1 text-xs font-semibold text-emerald-600">
                Settled service payments
              </p>
            </div>
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-500 text-white shadow-sm shadow-emerald-500/25">
              <Wallet className="h-5 w-5" />
            </div>
          </div>
        </div>

        {/* ── Search, Segment & Sort Bar ────────────────────────── */}
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name, email, phone, or address..."
              aria-label="Search customers"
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

          <select
            aria-label="Filter customers"
            value={segmentFilter}
            onChange={(e) => setSegmentFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
          >
            <option value="ALL">All Customers</option>
            <option value="REPEAT">Repeat Clients (2+ Requests)</option>
            <option value="NEW">First-Time Clients (1 Request)</option>
            <option value="NONE">No Requests Yet</option>
            <option value="INACTIVE">Deactivated Accounts</option>
          </select>

          <select
            aria-label="Sort customers"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
          >
            <option value="NEWEST">Sort: Recently Joined</option>
            <option value="SPEND">Sort: Highest Total Paid</option>
            <option value="REQUESTS">Sort: Most Requests</option>
          </select>
        </div>

        {/* ── Customers Table ───────────────────────────────────── */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {loading ? (
            <div className="flex h-52 items-center justify-center">
              <Loader2 className="h-7 w-7 animate-spin text-blue-600" />
            </div>
          ) : filteredCustomers.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              No customers match your current filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-bold text-slate-500">
                  <tr>
                    <th className="px-3.5 py-3.5">Customer</th>
                    <th className="px-3.5 py-3.5">Contact Information</th>
                    <th className="px-3.5 py-3.5">Default Service Address</th>
                    <th className="px-3 py-3.5">Requests</th>
                    <th className="px-3.5 py-3.5 text-right">Total Paid</th>
                    <th className="px-3.5 py-3.5">Status</th>
                    <th className="px-3.5 py-3.5">Joined</th>
                    <th className="px-3.5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCustomers.map((cust) => {
                    const reqCount = Number(cust.total_requests || 0);
                    const isActive = Number(cust.is_available ?? 1) === 1;

                    return (
                      <tr
                        key={cust.user_id}
                        className={`transition hover:bg-slate-50/80 ${
                          !isActive ? 'bg-slate-50/60 opacity-80' : ''
                        }`}
                      >
                        <td className="px-3.5 py-3.5 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-slate-950">
                              {cust.full_name}
                            </span>
                            {reqCount >= 2 && (
                              <span className="rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
                                Repeat
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-3.5 py-3.5 whitespace-nowrap text-slate-600">
                          <p className="flex items-center gap-1.5">
                            <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                            <a
                              href={`mailto:${cust.email}`}
                              className="hover:text-blue-600 hover:underline"
                            >
                              {cust.email}
                            </a>
                          </p>
                          <p className="mt-1 flex items-center gap-1.5">
                            <Phone className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                            {cust.phone_number ? (
                              <a
                                href={`tel:${cust.phone_number.replace(/\s/g, '')}`}
                                className="hover:text-blue-600 hover:underline"
                              >
                                {cust.phone_number}
                              </a>
                            ) : (
                              '—'
                            )}
                          </p>
                        </td>

                        <td className="max-w-52.5 px-3.5 py-3.5 text-slate-600">
                          <p className="flex items-start gap-1.5">
                            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                            <span className="line-clamp-2">
                              {cust.default_address || 'No default address saved'}
                            </span>
                          </p>
                        </td>

                        <td className="px-3.5 py-3.5 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2 py-1 font-bold text-blue-700">
                            <Wrench className="h-3 w-3" />
                            {reqCount}
                          </span>
                        </td>

                        <td className="px-3.5 py-3.5 whitespace-nowrap text-right font-bold text-emerald-600">
                          ₱
                          {Number(cust.total_spent || 0).toLocaleString('en-PH', {
                            minimumFractionDigits: 2,
                          })}
                        </td>

                        <td className="px-3.5 py-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-bold ${
                              isActive
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                : 'border-rose-200 bg-rose-50 text-rose-700'
                            }`}
                          >
                            {isActive ? 'Active' : 'Inactive'}
                          </span>
                        </td>

                        <td className="px-3.5 py-3.5 whitespace-nowrap text-slate-500">
                          {formatDate(cust.created_at)}
                        </td>

                        <td className="px-3.5 py-3.5 whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openResetModal(cust)}
                              title="Reset customer password"
                              className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-slate-700 transition hover:bg-slate-100"
                            >
                              <KeyRound className="h-3 w-3 text-blue-600" />
                              Reset Password
                            </button>

                            <button
                              type="button"
                              onClick={() => setStatusTarget(cust)}
                              title={
                                isActive
                                  ? 'Deactivate customer account'
                                  : 'Reactivate customer account'
                              }
                              className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg border px-2 py-1 text-[11px] font-bold transition ${
                                isActive
                                  ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                                  : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                              }`}
                            >
                              {isActive ? (
                                <>
                                  <UserX className="h-3 w-3" />
                                  Deactivate
                                </>
                              ) : (
                                <>
                                  <UserCheck className="h-3 w-3" />
                                  Activate
                                </>
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* ── Deactivate / Reactivate Confirmation Modal ────────── */}
      {statusTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-2xs">
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
                  targetIsActive
                    ? 'bg-rose-50 text-rose-600'
                    : 'bg-emerald-50 text-emerald-600'
                }`}
              >
                {targetIsActive ? (
                  <AlertTriangle className="h-5 w-5" />
                ) : (
                  <UserCheck className="h-5 w-5" />
                )}
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-extrabold text-slate-950">
                  {targetIsActive
                    ? 'Deactivate Customer Account?'
                    : 'Reactivate Customer Account?'}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  {targetIsActive ? (
                    <>
                      Are you sure you want to deactivate{' '}
                      <strong className="text-slate-800">
                        {statusTarget.full_name}
                      </strong>{' '}
                      ({statusTarget.email})? They will no longer be able to sign
                      in or submit new repair requests, while all past receipts and
                      service history remain preserved.
                    </>
                  ) : (
                    <>
                      Restore portal access for{' '}
                      <strong className="text-slate-800">
                        {statusTarget.full_name}
                      </strong>{' '}
                      ({statusTarget.email})? They will immediately be able to log
                      in and book service visits again.
                    </>
                  )}
                </p>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                disabled={togglingId === statusTarget.user_id}
                onClick={() => setStatusTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={togglingId === statusTarget.user_id}
                onClick={confirmToggleStatus}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white shadow-xs disabled:opacity-60 ${
                  targetIsActive
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {targetIsActive ? (
                  <>
                    <UserX className="h-3.5 w-3.5" />
                    {togglingId === statusTarget.user_id
                      ? 'Deactivating...'
                      : 'Yes, Deactivate'}
                  </>
                ) : (
                  <>
                    <UserCheck className="h-3.5 w-3.5" />
                    {togglingId === statusTarget.user_id
                      ? 'Activating...'
                      : 'Yes, Activate'}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Admin Reset Customer Password Modal ───────────────── */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-2xs">
          <form
            onSubmit={handleResetPassword}
            className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-extrabold text-slate-950">
                  Reset Customer Password
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Set a new temporary password for{' '}
                  <strong className="text-slate-800">{resetTarget.full_name}</strong> (
                  {resetTarget.email}).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2">
              <label className="block text-xs font-bold text-slate-700">
                New Temporary Password (min. 6 characters)
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new password..."
                  className="w-full rounded-xl border border-slate-200 py-2.5 pl-3.5 pr-10 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                disabled={resetting}
                onClick={() => setResetTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={resetting}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-blue-700 disabled:opacity-60"
              >
                <KeyRound className="h-3.5 w-3.5" />
                {resetting ? 'Resetting...' : 'Save New Password'}
              </button>
            </div>
          </form>
        </div>
      )}
    </Layout>
  );
};

export default ManageCustomers;