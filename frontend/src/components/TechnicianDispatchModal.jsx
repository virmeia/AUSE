import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  UserCheck,
  Calendar,
  Clock,
  X,
  AlertCircle,
  ExternalLink,
  Loader2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axios';

const TIME_SLOTS = [
  { label: '8:00 AM - 10:00 AM', startHour: 8 },
  { label: '10:00 AM - 12:00 PM', startHour: 10 },
  { label: '1:00 PM - 3:00 PM', startHour: 13 },
  { label: '3:00 PM - 5:00 PM', startHour: 15 },
];

const RESCHEDULE_REASONS = [
  'Customer requested new date/time',
  'Weather / traffic delay',
  'Technician schedule adjustment',
  'Replacement part delivery pending',
  'Others',
];

const TechnicianDispatchModal = ({
  request,
  isReschedule = false,
  onClose,
  onAssigned,
}) => {
  const initialTechId = String(request?.technician_id || '');
  const initialDate = request?.scheduled_date
    ? String(request.scheduled_date).slice(0, 10)
    : request?.preferred_date
      ? String(request.preferred_date).slice(0, 10)
      : '';
  const initialTime =
    request?.scheduled_time || request?.preferred_time || TIME_SLOTS[0].label;

  const [technicians, setTechnicians] = useState([]);
  const [techId, setTechId] = useState(initialTechId);
  const [scheduledDate, setScheduledDate] = useState(initialDate);
  const [scheduledTime, setScheduledTime] = useState(initialTime);
  const [rescheduleReason, setRescheduleReason] = useState('');
  const [customReason, setCustomReason] = useState('');

  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const today = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD in local time

  const isSlotPastToday = (startHour) => {
    if (scheduledDate !== today) return false;
    return new Date().getHours() >= startHour;
  };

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

  // Esc key listener
  useEffect(() => {
    if (!request) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape' && !saving) onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [request, saving, onClose]);

  // Auto-advance time slot if today is picked and the current slot has already passed
  useEffect(() => {
    if (scheduledDate !== today) return;
    const currentSlot = TIME_SLOTS.find((s) => s.label === scheduledTime);
    if (currentSlot && isSlotPastToday(currentSlot.startHour)) {
      const nextAvailable = TIME_SLOTS.find((s) => !isSlotPastToday(s.startHour));
      if (nextAvailable) setScheduledTime(nextAvailable.label);
    }
  }, [scheduledDate, today]);

  const hasRescheduleChanges = useMemo(() => {
    if (!isReschedule) return true;
    return (
      String(techId) !== initialTechId ||
      scheduledDate !== initialDate ||
      scheduledTime !== initialTime
    );
  }, [isReschedule, techId, initialTechId, scheduledDate, initialDate, scheduledTime, initialTime]);

  if (!request) return null;

  const currentSlotObj = TIME_SLOTS.find((s) => s.label === scheduledTime);
  const selectedSlotInvalidToday =
    scheduledDate === today &&
    currentSlotObj &&
    isSlotPastToday(currentSlotObj.startHour);

  const finalRescheduleReason =
    rescheduleReason === 'Others' ? customReason.trim() : rescheduleReason.trim();

  const handleAssign = async (e) => {
    e.preventDefault();
    setError('');

    if (selectedSlotInvalidToday) {
      setError('Selected arrival window has already passed for today. Please choose a later slot or future date.');
      return;
    }

    if (isReschedule && !hasRescheduleChanges) {
      setError('Please change the technician, visit date, or arrival window before confirming.');
      return;
    }

    if (isReschedule && !finalRescheduleReason) {
      setError(
        rescheduleReason === 'Others'
          ? 'Please specify your reason for rescheduling.'
          : 'Please select a reason for rescheduling.'
      );
      return;
    }

    setSaving(true);
    try {
      await api.put(`/admin/requests/${request.request_id}/assign`, {
        technician_id: techId,
        scheduled_date: scheduledDate,
        scheduled_time: scheduledTime,
        reschedule_reason: isReschedule ? finalRescheduleReason : undefined,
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
      onClick={() => !saving && onClose()}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dispatch-modal-title"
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
              <h3
                id="dispatch-modal-title"
                className="text-base font-extrabold text-slate-950"
              >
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
            aria-label="Close"
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {(request.preferred_date || request.preferred_time) && (
          <div className="mt-4 rounded-2xl border border-blue-100 bg-blue-50/70 px-3.5 py-2.5 text-xs text-blue-900">
            <span className="font-bold">Customer Preferred Window:</span>{' '}
            {[
              request.preferred_date
                ? new Date(request.preferred_date).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })
                : null,
              request.preferred_time,
            ]
              .filter(Boolean)
              .join(' • ')}
          </div>
        )}

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleAssign} className="mt-5 space-y-4">
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="dispatch-tech" className="text-xs font-semibold text-slate-600">
                Select Active Field Technician
              </label>
              <Link
                to="/admin/technicians"
                onClick={onClose}
                className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:underline"
              >
                Manage Technicians
                <ExternalLink className="h-3 w-3" />
              </Link>
            </div>
            <select
              id="dispatch-tech"
              required
              value={techId}
              onChange={(e) => setTechId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-900 outline-none focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/15"
            >
              <option value="">Choose active technician</option>
              {technicians.map((t) => (
                <option key={t.user_id} value={t.user_id}>
                  {t.full_name} ({t.specialty || 'General'}) — {t.active_jobs} active
                </option>
              ))}
            </select>
            {technicians.length === 0 && (
              <p className="mt-1.5 text-xs text-amber-600">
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
              <label htmlFor="dispatch-date" className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-slate-600">
                <Calendar className="h-3.5 w-3.5 text-blue-600" />
                Visit Date
              </label>
              <input
                type="date"
                id="dispatch-date"
                required
                min={today}
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-900 outline-none focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/15"
              />
            </div>

            <div>
              <label htmlFor="dispatch-time" className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-slate-600">
                <Clock className="h-3.5 w-3.5 text-blue-600" />
                Arrival Window
              </label>
              <select
                id="dispatch-time"
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-900 outline-none focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/15"
              >
                {TIME_SLOTS.map((slot) => {
                  const disabled = isSlotPastToday(slot.startHour);
                  return (
                    <option key={slot.label} value={slot.label} disabled={disabled}>
                      {slot.label}
                      {disabled ? ' (Passed)' : ''}
                    </option>
                  );
                })}
              </select>
              {scheduledDate === today && TIME_SLOTS.every((s) => isSlotPastToday(s.startHour)) && (
                <p className="mt-1.5 text-xs text-amber-700">
                  No arrival windows left today. Pick a later date.
                </p>
              )}
            </div>
          </div>

          {isReschedule && (
            <div className="space-y-2.5">
              <div>
                <label htmlFor="dispatch-reason" className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Reason for Rescheduling (Sent to Customer)
                </label>
                <select
                  id="dispatch-reason"
                  required
                  value={rescheduleReason}
                  onChange={(e) => {
                    setRescheduleReason(e.target.value);
                    if (e.target.value !== 'Others') setCustomReason('');
                  }}
                  className="w-full rounded-xl border border-amber-200 bg-amber-50/50 px-3.5 py-2.5 text-xs font-semibold text-slate-900 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
                >
                  <option value="">Select reason</option>
                  {RESCHEDULE_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              {rescheduleReason === 'Others' && (
                <div>
                  <label htmlFor="dispatch-custom-reason" className="mb-1.5 block text-xs font-semibold text-slate-600">
                    Specify Reason
                  </label>
                  <input
                    type="text"
                    id="dispatch-custom-reason"
                    required
                    value={customReason}
                    onChange={(e) => setCustomReason(e.target.value)}
                    placeholder="Enter specific reason for rescheduling..."
                    className="w-full rounded-xl border border-amber-200 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-900 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
                  />
                </div>
              )}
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
              disabled={
                saving ||
                selectedSlotInvalidToday ||
                (isReschedule && (!hasRescheduleChanges || !finalRescheduleReason))
              }
              className={`inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold text-white shadow-sm disabled:cursor-not-allowed disabled:opacity-50 ${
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