import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { UserCheck, Calendar, Clock, X, AlertCircle, ExternalLink, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axios';

const TIME_SLOTS = [
  '8:00 AM - 10:00 AM',
  '10:00 AM - 12:00 PM',
  '1:00 PM - 3:00 PM',
  '3:00 PM - 5:00 PM',
];

const RESCHEDULE_REASONS = [
  'Customer requested new date/time',
  'Weather / traffic delay',
  'Technician schedule adjustment',
  'Replacement part delivery pending',
];

const TechnicianDispatchModal = ({
  request,
  isReschedule = false,
  onClose,
  onAssigned,
}) => {
  const [technicians, setTechnicians] = useState([]);
  const [techId, setTechId] = useState(request?.technician_id || '');
  const [scheduledDate, setScheduledDate] = useState(
    request?.scheduled_date ? String(request.scheduled_date).slice(0, 10) : ''
  );
  const [scheduledTime, setScheduledTime] = useState(
    request?.scheduled_time || TIME_SLOTS[0]
  );
  const [rescheduleReason, setRescheduleReason] = useState(RESCHEDULE_REASONS[0]);

  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const today = new Date().toISOString().split('T')[0];

  useEffect(() => {
    api
      .get('/admin/technicians')
      .then((res) => {
        const activeOnly = (res.data || []).filter(
          (t) => Number(t.is_available ?? 1) === 1
        );
        setTechnicians(activeOnly);
      })
      .catch(() => setTechnicians([]));
  }, []);

  if (!request) return null;

  const handleAssign = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await api.put(`/admin/requests/${request.request_id}/assign`, {
        technician_id: techId,
        scheduled_date: scheduledDate,
        scheduled_time: scheduledTime,
        reschedule_reason: isReschedule ? rescheduleReason : undefined,
      });
      toast.success(
        isReschedule
          ? `Ticket #${request.request_id} rescheduled!`
          : `Technician dispatched for Ticket #${request.request_id}!`
      );
      onAssigned?.();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not schedule dispatch.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-3xl border border-slate-100 bg-white p-6 shadow-2xl sm:p-8"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-xl text-white ${
                isReschedule ? 'bg-amber-500' : 'bg-blue-600'
              }`}
            >
              <UserCheck className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-950">
                {isReschedule
                  ? `Reschedule Visit — Ticket #${request.request_id}`
                  : `Dispatch Technician — Ticket #${request.request_id}`}
              </h3>
              <p className="text-xs text-slate-500">
                {request.appliance_type} • {request.service_address}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleAssign} className="mt-5 space-y-4">
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Select Active Field Technician
              </label>
              <Link
                to="/admin/technicians"
                onClick={onClose}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 hover:underline"
              >
                Manage Technicians
                <ExternalLink className="h-3 w-3" />
              </Link>
            </div>
            <select
              required
              value={techId}
              onChange={(e) => setTechId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
            >
              <option value="">-- Choose Active Technician --</option>
              {technicians.map((t) => (
                <option key={t.user_id} value={t.user_id}>
                  {t.full_name} ({t.specialty || 'General'}) — {t.active_jobs} active
                </option>
              ))}
            </select>
            {technicians.length === 0 && (
              <p className="mt-1.5 text-[11px] text-amber-600">
                No active technicians found. Onboard or activate one on the{' '}
                <Link to="/admin/technicians" onClick={onClose} className="font-bold underline">
                  Technicians page
                </Link>
                .
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <Calendar className="h-3.5 w-3.5 text-blue-600" />
                Visit Date
              </label>
              <input
                type="date"
                required
                min={today}
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <Clock className="h-3.5 w-3.5 text-blue-600" />
                Arrival Window
              </label>
              <select
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
              >
                {TIME_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {isReschedule && (
            <div>
              <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Reason for Rescheduling (Sent to Customer)
              </label>
              <select
                value={rescheduleReason}
                onChange={(e) => setRescheduleReason(e.target.value)}
                className="w-full rounded-xl border border-amber-200 bg-amber-50/50 px-3.5 py-2.5 text-xs font-semibold text-slate-900 outline-none focus:border-amber-500"
              >
                {RESCHEDULE_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className={`inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold text-white shadow-sm disabled:opacity-60 ${
                isReschedule
                  ? 'bg-amber-600 hover:bg-amber-700'
                  : 'bg-linear-to-r from-blue-700 to-blue-500 hover:from-blue-800 hover:to-blue-600'
              }`}
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {saving
                ? 'Saving...'
                : isReschedule
                  ? 'Confirm Reschedule'
                  : 'Confirm & Dispatch'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default TechnicianDispatchModal;