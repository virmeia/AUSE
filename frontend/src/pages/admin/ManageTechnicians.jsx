import { useState, useEffect, useMemo } from 'react';
import {
  UserPlus,
  Wrench,
  Mail,
  Phone,
  ShieldCheck,
  Search,
  Power,
  CheckCircle2,
  ClipboardList,
  Pencil,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Layout from '../../components/Layout';
import {
  AddTechnicianModal,
  EditTechnicianModal,
  TechnicianStatusModal,
  TechnicianJobsModal,
} from '../../components/ManageTechnicianModals';
import api from '../../api/axios';

const ManageTechnicians = () => {
  const [technicians, setTechnicians] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  // Modal Triggers
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editTech, setEditTech] = useState(null);
  const [confirmTech, setConfirmTech] = useState(null);
  const [jobsModalState, setJobsModalState] = useState({
    technician: null,
    tab: 'ACTIVE',
  });

  const fetchTechnicians = async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const res = await api.get('/admin/technicians');
      setTechnicians(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      if (!silent) {
        console.error('Failed to fetch technicians:', err);
        toast.error('Failed to load technicians.');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchTechnicians();
    const onFocus = () => fetchTechnicians({ silent: true });
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, []);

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

  const activeCount = technicians.filter((t) => Number(t.is_available ?? 1) === 1).length;
  const inactiveCount = technicians.length - activeCount;

  return (
    <Layout>
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-950">
              Technicians &amp; Field Staff
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Manage field technician accounts, edit profiles/specialties, review repairs, and control dispatch status.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setCreateModalOpen(true)}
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
                type="button"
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

                  {/* Workload + Edit & Status Action Footer */}
                  <div className="mt-5 space-y-3 border-t border-slate-100 pt-3.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setJobsModalState({ technician: tech, tab: 'ACTIVE' })
                          }
                          className="rounded-lg bg-blue-50 px-2.5 py-1 font-bold text-blue-700 transition hover:bg-blue-100"
                        >
                          {activeJobs} Active
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setJobsModalState({ technician: tech, tab: 'DONE' })
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 font-bold text-emerald-700 transition hover:bg-emerald-100"
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          {completedJobs} Done
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setJobsModalState({
                            technician: tech,
                            tab: activeJobs > 0 ? 'ACTIVE' : 'DONE',
                          })
                        }
                        className="inline-flex items-center gap-1 font-bold text-slate-600 hover:text-blue-600"
                      >
                        <ClipboardList className="h-3.5 w-3.5" />
                        View Repairs
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setEditTech(tech)}
                        className="flex items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50/70 py-2 text-[11px] font-bold text-blue-700 transition hover:bg-blue-100"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit Details
                      </button>

                      <button
                        type="button"
                        onClick={() => setConfirmTech(tech)}
                        className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-[11px] font-bold transition ${
                          isActive
                            ? 'border-rose-200 bg-rose-50/70 text-rose-700 hover:bg-rose-100'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                        }`}
                      >
                        <Power className="h-3.5 w-3.5" />
                        {isActive ? 'Deactivate' : 'Reactivate'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Extracted Technician Modals */}
      <AddTechnicianModal
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onCreated={() => fetchTechnicians()}
      />

      <EditTechnicianModal
        technician={editTech}
        onClose={() => setEditTech(null)}
        onUpdated={() => fetchTechnicians()}
      />

      <TechnicianStatusModal
        technician={confirmTech}
        onClose={() => setConfirmTech(null)}
        onStatusChanged={(userId, nextValue) =>
          setTechnicians((prev) =>
            prev.map((t) =>
              t.user_id === userId ? { ...t, is_available: nextValue } : t
            )
          )
        }
        onViewActiveJobs={(tech) =>
          setJobsModalState({ technician: tech, tab: 'ACTIVE' })
        }
      />

      <TechnicianJobsModal
        technician={jobsModalState.technician}
        initialTab={jobsModalState.tab}
        onClose={() => setJobsModalState({ technician: null, tab: 'ACTIVE' })}
        onReassigned={() => fetchTechnicians({ silent: true })}
      />
    </Layout>
  );
};

export default ManageTechnicians;