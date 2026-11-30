import { useState, useEffect, useMemo } from 'react';
import {
  UserPlus,
  Wrench,
  Mail,
  Phone,
  ShieldCheck,
  X,
  AlertCircle,
  Search,
  Power,
  CheckCircle2,
  ClipboardList,
  Calendar,
  MapPin,
  ArrowRightLeft,
  AlertTriangle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Layout from '../../components/Layout';
import StatusBadge from '../../components/StatusBadge';
import TechnicianDispatchModal from '../../components/TechnicianDispatchModal';
import api from '../../api/axios';

const ManageTechnicians = () => {
  const [technicians, setTechnicians] = useState([]);
  const [loading, setLoading] = useState(true);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState('ALL'); // 'ALL' | 'ACTIVE' | 'INACTIVE'
  const [search, setSearch] = useState('');

  // Create Technician Form State
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone_number: '',
    password: '',
    specialty: 'Aircon & Refrigeration',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Status Confirmation Modal State
  const [confirmTech, setConfirmTech] = useState(null);
  const [togglingStatus, setTogglingStatus] = useState(false);

  // Technician Repairs Drawer/Modal State
  const [jobsModalTech, setJobsModalTech] = useState(null);
  const [techJobs, setTechJobs] = useState([]);
  const [jobsLoading, setJobsLoading] = useState(false);
  const [jobsTab, setJobsTab] = useState('ACTIVE'); // 'ACTIVE' | 'DONE'

  // Inline Reassign Modal State
  const [reassignTicket, setReassignTicket] = useState(null);

  const fetchTechnicians = async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/technicians');
      setTechnicians(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('Failed to fetch technicians:', err);
      toast.error('Failed to load technicians.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTechnicians();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);

    try {
      await api.post('/admin/technicians', form);
      toast.success(`Technician account created for ${form.full_name}.`);
      setForm({
        full_name: '',
        email: '',
        phone_number: '',
        password: '',
        specialty: 'Aircon & Refrigeration',
      });
      setCreateModalOpen(false);
      fetchTechnicians();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create technician account.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmToggleStatus = async () => {
    if (!confirmTech) return;
    const currentlyActive = Number(confirmTech.is_available ?? 1) === 1;
    const nextValue = currentlyActive ? 0 : 1;

    setTogglingStatus(true);
    try {
      const { data } = await api.put(`/admin/technicians/${confirmTech.user_id}/status`, {
        is_available: nextValue,
      });
      toast.success(data.message);
      setTechnicians((prev) =>
        prev.map((t) =>
          t.user_id === confirmTech.user_id ? { ...t, is_available: nextValue } : t
        )
      );
      setConfirmTech(null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not update technician status.');
    } finally {
      setTogglingStatus(false);
    }
  };

  const openJobsModal = async (tech, defaultTab = 'ACTIVE') => {
    setJobsModalTech(tech);
    setJobsTab(defaultTab);
    setJobsLoading(true);
    try {
      const { data } = await api.get(`/admin/technicians/${tech.user_id}/jobs`);
      setTechJobs(Array.isArray(data.jobs) ? data.jobs : []);
    } catch (err) {
      toast.error('Failed to load technician repairs.');
      setTechJobs([]);
    } finally {
      setJobsLoading(false);
    }
  };

  const handleReassignComplete = async () => {
    toast.success('Ticket reassigned successfully.');
    await fetchTechnicians();
    if (jobsModalTech) {
      await openJobsModal(jobsModalTech, 'ACTIVE');
    }
  };

  const filteredTechnicians = useMemo(() => {
    return technicians.filter((tech) => {
      const isActive = Number(tech.is_available ?? 1) === 1;
      if (statusFilter === 'ACTIVE' && !isActive) return false;
      if (statusFilter === 'INACTIVE' && isActive) return false;

      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        (tech.full_name || '').toLowerCase().includes(q) ||
        (tech.email || '').toLowerCase().includes(q) ||
        (tech.specialty || '').toLowerCase().includes(q) ||
        (tech.phone_number || '').toLowerCase().includes(q)
      );
    });
  }, [technicians, statusFilter, search]);

  const activeTechJobs = useMemo(
    () =>
      techJobs.filter((j) =>
        ['Quote Approved', 'Scheduled', 'In Progress'].includes(j.status)
      ),
    [techJobs]
  );

  const doneTechJobs = useMemo(
    () => techJobs.filter((j) => j.status === 'Completed'),
    [techJobs]
  );

  const activeCount = technicians.filter((t) => Number(t.is_available ?? 1) === 1).length;
  const inactiveCount = technicians.length - activeCount;

  const formatDate = (d) =>
    d
      ? new Date(d).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        })
      : 'TBD';

  return (
    <Layout>
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-950">
              Technicians & Field Staff
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Manage field technician accounts, review active/completed repairs, and control dispatch status.
            </p>
          </div>

          <button
            onClick={() => {
              setError('');
              setCreateModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-linear-to-r from-blue-700 to-blue-500 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:from-blue-800 hover:to-blue-600"
          >
            <UserPlus className="h-4 w-4" />
            Add Technician Account
          </button>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-xs sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'ALL', label: `All (${technicians.length})` },
              { id: 'ACTIVE', label: `Active (${activeCount})` },
              { id: 'INACTIVE', label: `Inactive (${inactiveCount})` },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setStatusFilter(tab.id)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                  statusFilter === tab.id
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search name, specialty, email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-8 text-xs font-medium text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {/* Technician Grid */}
        {loading ? (
          <div className="rounded-2xl border border-slate-100 bg-white p-12 text-center text-xs text-slate-400">
            Loading technicians...
          </div>
        ) : filteredTechnicians.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
              <Wrench className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-base font-extrabold text-slate-950">
              No technicians match your filter
            </h3>
            <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500">
              Adjust your search filter or onboard a new field technician account.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredTechnicians.map((tech) => {
              const isActive = Number(tech.is_available ?? 1) === 1;
              const activeJobs = Number(tech.active_jobs || 0);
              const completedJobs = Number(tech.completed_jobs || 0);

              return (
                <div
                  key={tech.user_id}
                  className={`flex flex-col justify-between rounded-2xl border bg-white p-6 shadow-xs transition ${
                    isActive
                      ? 'border-slate-100 hover:border-blue-200'
                      : 'border-slate-200/80 bg-slate-50/70 opacity-90'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-sm font-extrabold text-white ${
                            isActive
                              ? 'bg-linear-to-br from-blue-600 to-cyan-500'
                              : 'bg-slate-400'
                          }`}
                        >
                          {(tech.full_name || 'T')
                            .split(' ')
                            .map((n) => n[0])
                            .join('')
                            .slice(0, 2)
                            .toUpperCase()}
                        </div>
                        <div>
                          <h3 className="text-sm font-extrabold text-slate-950">
                            {tech.full_name}
                          </h3>
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            {tech.specialty || 'General Appliances'}
                          </span>
                        </div>
                      </div>

                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${
                          isActive
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>

                    <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-4 text-xs text-slate-600">
                      <p className="flex items-center gap-2">
                        <Mail className="h-3.5 w-3.5 text-slate-400" />
                        <span className="truncate">{tech.email}</span>
                      </p>
                      <p className="flex items-center gap-2">
                        <Phone className="h-3.5 w-3.5 text-slate-400" />
                        <span>{tech.phone_number || 'No phone provided'}</span>
                      </p>
                    </div>
                  </div>

                  {/* Clickable Workload + Action Footer */}
                  <div className="mt-5 space-y-3 border-t border-slate-100 pt-3.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => openJobsModal(tech, 'ACTIVE')}
                          className="rounded-lg bg-blue-50 px-2.5 py-1 font-bold text-blue-700 transition hover:bg-blue-100"
                        >
                          {activeJobs} Active
                        </button>
                        <button
                          type="button"
                          onClick={() => openJobsModal(tech, 'DONE')}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 font-bold text-emerald-700 transition hover:bg-emerald-100"
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          {completedJobs} Done
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => openJobsModal(tech, activeJobs > 0 ? 'ACTIVE' : 'DONE')}
                        className="inline-flex items-center gap-1 font-bold text-slate-600 hover:text-blue-600"
                      >
                        <ClipboardList className="h-3.5 w-3.5" />
                        View Repairs
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setConfirmTech(tech)}
                      className={`flex w-full items-center justify-center gap-1.5 rounded-xl border py-2 text-[11px] font-bold transition ${
                        isActive
                          ? 'border-rose-200 bg-rose-50/70 text-rose-700 hover:bg-rose-100'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                      }`}
                    >
                      <Power className="h-3.5 w-3.5" />
                      {isActive ? 'Deactivate Account' : 'Reactivate Account'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 1. Confirmation Modal for Activate / Deactivate */}
      {confirmTech && (() => {
        const isCurrentlyActive = Number(confirmTech.is_available ?? 1) === 1;
        const activeJobs = Number(confirmTech.active_jobs || 0);
        const blockedByJobs = isCurrentlyActive && activeJobs > 0;

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-3xl border border-slate-100 bg-white p-6 shadow-2xl">
              <div className="flex items-start gap-3">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
                    blockedByJobs
                      ? 'bg-amber-100 text-amber-700'
                      : isCurrentlyActive
                        ? 'bg-rose-100 text-rose-600'
                        : 'bg-emerald-100 text-emerald-600'
                  }`}
                >
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-950">
                    {blockedByJobs
                      ? `Reassign Active Jobs First`
                      : isCurrentlyActive
                        ? `Deactivate ${confirmTech.full_name}?`
                        : `Reactivate ${confirmTech.full_name}?`}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {blockedByJobs ? (
                      <>
                        <strong>{confirmTech.full_name}</strong> currently has{' '}
                        <strong className="text-amber-700">{activeJobs} active repair(s)</strong>.
                        Please reassign those tickets to another technician before deactivating this account.
                      </>
                    ) : isCurrentlyActive ? (
                      <>
                        Marking <strong>{confirmTech.full_name}</strong> as <strong>Inactive</strong>{' '}
                        will hide them from future dispatch assignments while preserving all past repair records.
                      </>
                    ) : (
                      <>
                        Marking <strong>{confirmTech.full_name}</strong> as <strong>Active</strong>{' '}
                        will make them available again for home-service repair dispatches.
                      </>
                    )}
                  </p>
                </div>
              </div>

              <div className="mt-6 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setConfirmTech(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>

                {blockedByJobs ? (
                  <button
                    type="button"
                    onClick={() => {
                      const target = confirmTech;
                      setConfirmTech(null);
                      openJobsModal(target, 'ACTIVE');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700"
                  >
                    <ArrowRightLeft className="h-3.5 w-3.5" />
                    View & Reassign Jobs
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={togglingStatus}
                    onClick={handleConfirmToggleStatus}
                    className={`rounded-xl px-4 py-2 text-xs font-bold text-white shadow-sm disabled:opacity-60 ${
                      isCurrentlyActive
                        ? 'bg-rose-600 hover:bg-rose-700'
                        : 'bg-emerald-600 hover:bg-emerald-700'
                    }`}
                  >
                    {togglingStatus
                      ? 'Updating...'
                      : isCurrentlyActive
                        ? 'Yes, Deactivate'
                        : 'Yes, Reactivate'}
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* 2. Technician Repairs Modal (Active & Completed + Inline Reassign) */}
      {jobsModalTech && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-xs">
          <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-3xl border border-slate-100 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-950">
                  {jobsModalTech.full_name} — Assigned Repairs
                </h3>
                <p className="text-xs text-slate-500">
                  {jobsModalTech.specialty || 'General Appliances'} • Reassign active tickets before deactivating
                </p>
              </div>
              <button
                onClick={() => setJobsModalTech(null)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Tabs */}
            <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-50/60 px-6 py-3">
              <button
                type="button"
                onClick={() => setJobsTab('ACTIVE')}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                  jobsTab === 'ACTIVE'
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'bg-white text-slate-600 hover:bg-slate-100'
                }`}
              >
                Active Repairs ({activeTechJobs.length})
              </button>
              <button
                type="button"
                onClick={() => setJobsTab('DONE')}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                  jobsTab === 'DONE'
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : 'bg-white text-slate-600 hover:bg-slate-100'
                }`}
              >
                Completed Repairs ({doneTechJobs.length})
              </button>
            </div>

            {/* Job List */}
            <div className="flex-1 space-y-3 overflow-y-auto p-6">
              {jobsLoading ? (
                <p className="py-8 text-center text-xs text-slate-400">
                  Loading repair tickets...
                </p>
              ) : (jobsTab === 'ACTIVE' ? activeTechJobs : doneTechJobs).length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 py-10 text-center text-xs text-slate-400">
                  {jobsTab === 'ACTIVE'
                    ? 'No active repairs assigned to this technician.'
                    : 'No completed repairs recorded yet.'}
                </div>
              ) : (
                (jobsTab === 'ACTIVE' ? activeTechJobs : doneTechJobs).map((job) => (
                  <div
                    key={job.request_id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-4 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-extrabold text-blue-600">
                          #{job.request_id}
                        </span>
                        <span className="text-xs font-extrabold text-slate-950">
                          {job.appliance_type}
                        </span>
                        <StatusBadge status={job.status} />
                      </div>
                      <p className="text-xs font-semibold text-slate-700">
                        Customer: {job.customer_name} ({job.customer_phone || 'No phone'})
                      </p>
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3 text-blue-500" />
                          {formatDate(job.scheduled_date)}{' '}
                          {job.scheduled_time ? `(${job.scheduled_time})` : ''}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3 text-slate-400" />
                          <span className="max-w-xs truncate">{job.service_address}</span>
                        </span>
                      </div>
                    </div>

                    {jobsTab === 'ACTIVE' && (
                      <button
                        type="button"
                        onClick={() => setReassignTicket(job)}
                        className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-white shadow-2xs transition hover:bg-amber-600"
                      >
                        <ArrowRightLeft className="h-3.5 w-3.5" />
                        Reassign
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* 3. Inline Reassign Modal */}
      {reassignTicket && (
        <TechnicianDispatchModal
          request={reassignTicket}
          isReschedule={true}
          onClose={() => setReassignTicket(null)}
          onAssigned={handleReassignComplete}
        />
      )}

      {/* 4. Add Technician Modal */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl border border-slate-100 bg-white p-6 shadow-2xl sm:p-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white">
                  <UserPlus className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-950">
                    New Technician Account
                  </h3>
                  <p className="text-xs text-slate-500">
                    Technician signs in via the login page using this email & password.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setCreateModalOpen(false)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {error && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleCreate} className="mt-5 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Carlo Mendoza"
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Login Email *
                </label>
                <input
                  type="email"
                  required
                  placeholder="technician@ause.ph"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Phone Number
                  </label>
                  <input
                    type="text"
                    placeholder="0917 123 4567"
                    value={form.phone_number}
                    onChange={(e) =>
                      setForm({ ...form, phone_number: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Temporary Password *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    placeholder="Min. 6 characters"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Primary Specialty
                </label>
                <select
                  value={form.specialty}
                  onChange={(e) => setForm({ ...form, specialty: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
                >
                  <option value="Aircon & Refrigeration">Aircon & Refrigeration</option>
                  <option value="Washing Machines & Dryers">Washing Machines & Dryers</option>
                  <option value="Kitchen Appliances & Ovens">Kitchen Appliances & Ovens</option>
                  <option value="TVs & Home Electronics">TVs & Home Electronics</option>
                  <option value="General Appliances">General Appliances</option>
                </select>
              </div>

              <div className="flex justify-end gap-2.5 pt-3">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60"
                >
                  {saving ? 'Creating...' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
};

export default ManageTechnicians;