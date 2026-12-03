import { useState, useEffect, useMemo } from 'react';
import {
  UserPlus,
  X,
  AlertCircle,
  CheckCircle2,
  Calendar,
  MapPin,
  ArrowRightLeft,
  AlertTriangle,
  Pencil,
  Eye,
  EyeOff,
  RefreshCw,
  Copy,
} from 'lucide-react';
import toast from 'react-hot-toast';
import StatusBadge from './StatusBadge';
import TechnicianDispatchModal from './TechnicianDispatchModal';
import api from '../api/axios';

export const SPECIALTIES = [
  'Aircon & Refrigeration',
  'Washing Machines & Dryers',
  'Kitchen Appliances & Ovens',
  'TVs & Home Electronics',
  'General Appliances',
];

const generateTempPassword = () => {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghjkmnpqrstuvwxyz';
  const digits = '23456789';
  const symbols = '@#$!';
  const all = upper + lower + digits + symbols;

  const pick = (str) => str[Math.floor(Math.random() * str.length)];
  const chars = [pick(upper), pick(lower), pick(digits), pick(symbols)];
  for (let i = 0; i < 6; i += 1) {
    chars.push(pick(all));
  }
  return chars.sort(() => Math.random() - 0.5).join('');
};

const buildTechEmail = (firstName, lastName) => {
  const cleanFirst = firstName.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  const cleanLast = lastName.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!cleanFirst && !cleanLast) return '';
  if (!cleanLast) return `${cleanFirst}.tech@ause.ph`;
  return `${cleanFirst[0] || ''}${cleanLast}.tech@ause.ph`;
};

const copyToClipboard = async (text, label) => {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${label} copied to clipboard!`);
  } catch {
    toast.error('Failed to copy.');
  }
};

/* ══════════════════════════════════════════════════════════════
   1. ADD TECHNICIAN MODAL (Auto-Email + Random Password)
   ══════════════════════════════════════════════════════════════ */
export const AddTechnicianModal = ({ open, onClose, onCreated }) => {
  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone_number: '',
    password: generateTempPassword(),
    specialty: '',
  });
  const [emailManuallyEdited, setEmailManuallyEdited] = useState(false);
  const [showTempPassword, setShowTempPassword] = useState(true);
  const [createdCredentials, setCreatedCredentials] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return undefined;
    setError('');
    setCreatedCredentials(null);
    setEmailManuallyEdited(false);
    setShowTempPassword(true);
    setForm({
      first_name: '',
      last_name: '',
      email: '',
      phone_number: '',
      password: generateTempPassword(),
      specialty: '',
    });

    const onKey = (e) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (!open) return null;

  const handleNameChange = (field, value) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      if (!emailManuallyEdited) {
        next.email = buildTechEmail(next.first_name, next.last_name);
      }
      return next;
    });
  };

  const handlePhoneChange = (rawValue) => {
    let digits = rawValue.replace(/\D/g, '');
    if (digits.startsWith('63')) digits = digits.slice(2);
    if (digits.startsWith('0')) digits = digits.slice(1);
    setForm((prev) => ({ ...prev, phone_number: digits.slice(0, 10) }));
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    const fullName = `${form.first_name.trim()} ${form.last_name.trim()}`.trim();
    if (!form.first_name.trim() || !form.last_name.trim()) {
      setError('Both First Name and Last Name are required.');
      return;
    }
    if (!form.specialty) {
      setError("Please select the technician's primary specialty.");
      return;
    }
    if (form.phone_number && !/^9\d{9}$/.test(form.phone_number)) {
      setError('Philippine mobile number must be 10 digits starting with 9 (e.g. 9171234567).');
      return;
    }

    setSaving(true);
    try {
      await api.post('/admin/technicians', {
        full_name: fullName,
        email: form.email.trim().toLowerCase(),
        phone_number: form.phone_number ? `+63${form.phone_number}` : '',
        password: form.password,
        specialty: form.specialty,
      });

      toast.success(`Technician account created for ${fullName}.`);
      setCreatedCredentials({
        full_name: fullName,
        email: form.email.trim().toLowerCase(),
        password: form.password,
      });
      onCreated?.();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create technician account.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-xs"
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-3xl border border-slate-100 bg-white p-6 shadow-2xl sm:p-8"
      >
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
                Auto-generates <span className="font-semibold">@ause.ph</span> email &amp; temporary password.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {createdCredentials ? (
          <div className="mt-5 space-y-4">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4">
              <div className="flex items-center gap-2 text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                <p className="text-xs font-extrabold">
                  Technician Account Ready — {createdCredentials.full_name}
                </p>
              </div>
              <p className="mt-1 text-[11px] text-emerald-700">
                Copy and share these login credentials with the technician now. For security, this temporary password will not be shown again once closed.
              </p>

              <div className="mt-3 space-y-2 rounded-xl border border-emerald-200/80 bg-white p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-400">
                      Login Email
                    </span>
                    <p className="font-bold text-slate-900">{createdCredentials.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(createdCredentials.email, 'Email')}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-50"
                  >
                    Copy
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-400">
                      Temporary Password
                    </span>
                    <p className="font-mono font-extrabold text-blue-700">
                      {createdCredentials.password}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(createdCredentials.password, 'Password')}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-50"
                  >
                    Copy
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2.5 pt-1">
              <button
                type="button"
                onClick={() =>
                  copyToClipboard(
                    `AUSE Technician Login\nName: ${createdCredentials.full_name}\nEmail: ${createdCredentials.email}\nTemporary Password: ${createdCredentials.password}`,
                    'All credentials'
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs font-bold text-blue-700 hover:bg-blue-100"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy Both
              </button>

              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <>
            {error && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleCreate} className="mt-5 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    First Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Enter First Name"
                    value={form.first_name}
                    onChange={(e) => handleNameChange('first_name', e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Last Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Enter Last Name"
                    value={form.last_name}
                    onChange={(e) => handleNameChange('last_name', e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700">
                    Generated Login Email <span className="text-rose-500">*</span>
                  </label>
                  {emailManuallyEdited && (
                    <button
                      type="button"
                      onClick={() => {
                        setEmailManuallyEdited(false);
                        setForm((prev) => ({
                          ...prev,
                          email: buildTechEmail(prev.first_name, prev.last_name),
                        }));
                      }}
                      className="text-[11px] font-bold text-blue-600 hover:underline"
                    >
                      Reset auto-email
                    </button>
                  )}
                </div>
                <input
                  type="email"
                  required
                  placeholder="flastname.tech@ause.ph"
                  value={form.email}
                  onChange={(e) => {
                    setEmailManuallyEdited(true);
                    setForm({ ...form, email: e.target.value });
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
                />
                <p className="mt-1 text-[11px] text-slate-400">
                  Auto-formatted as <span className="font-semibold">flastname.tech@ause.ph</span> (editable if namesake exists).
                </p>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Auto-Generated Password <span className="text-rose-500">*</span>
                </label>
                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1">
                    <input
                      type={showTempPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-9 pl-3.5 font-mono text-xs font-bold text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowTempPassword((prev) => !prev)}
                      title={showTempPassword ? 'Hide password' : 'View password'}
                      className="absolute inset-y-0 right-2.5 flex items-center text-slate-400 hover:text-slate-700"
                    >
                      {showTempPassword ? (
                        <EyeOff className="h-3.5 w-3.5" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({ ...prev, password: generateTempPassword() }))
                    }
                    title="Generate another random password"
                    className="rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-600 transition hover:bg-slate-100 hover:text-blue-600"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => copyToClipboard(form.password, 'Password')}
                    title="Copy password"
                    className="rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-600 transition hover:bg-slate-100 hover:text-blue-600"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Phone Number <span className="font-normal text-slate-400">(Optional)</span>
                  </label>
                  <div className="flex items-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 focus-within:border-blue-600 focus-within:bg-white">
                    <span className="border-r border-slate-200 bg-slate-100/80 px-2.5 py-2 text-xs font-bold text-slate-600 select-none">
                      +63
                    </span>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      placeholder="9871234567"
                      value={form.phone_number}
                      onChange={(e) => handlePhoneChange(e.target.value)}
                      className="w-full bg-transparent px-2.5 py-2 text-xs text-slate-900 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Primary Specialty <span className="text-rose-500">*</span>
                  </label>
                  <select
                    required
                    value={form.specialty}
                    onChange={(e) => setForm({ ...form, specialty: e.target.value })}
                    className={`w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none focus:border-blue-600 focus:bg-white ${
                      form.specialty ? 'text-slate-900' : 'text-slate-400'
                    }`}
                  >
                    <option value="" disabled>
                      Select specialty...
                    </option>
                    {SPECIALTIES.map((s) => (
                      <option key={s} value={s} className="text-slate-900">
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-3">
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
                  className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60"
                >
                  {saving ? 'Creating...' : 'Create Account'}
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
};

/* ══════════════════════════════════════════════════════════════
   2. EDIT TECHNICIAN MODAL
   ══════════════════════════════════════════════════════════════ */
export const EditTechnicianModal = ({ technician, onClose, onUpdated }) => {
  const [editForm, setEditForm] = useState({
    full_name: '',
    email: '',
    phone_number: '',
    specialty: '',
    password: '',
  });
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [updatingTech, setUpdatingTech] = useState(false);
  const [editError, setEditError] = useState('');

  const normalizeLocalPhDigits = (raw = '') => {
    let digits = String(raw).replace(/\D/g, '');
    if (digits.startsWith('63')) digits = digits.slice(2);
    if (digits.startsWith('0')) digits = digits.slice(1);
    return digits.slice(0, 10);
  };

  useEffect(() => {
    if (!technician) return undefined;
    setEditError('');
    setShowNewPassword(false);
    setEditForm({
      full_name: technician.full_name || '',
      email: technician.email || '',
      phone_number: normalizeLocalPhDigits(technician.phone_number),
      specialty: technician.specialty || '',
      password: '',
    });

    const onKey = (e) => {
      if (e.key === 'Escape' && !updatingTech) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [technician]);

  if (!technician) return null;

  const handleUpdateTech = async (e) => {
    e.preventDefault();
    setEditError('');

    if (!editForm.full_name.trim()) {
      setEditError('Full Name is required.');
      return;
    }
    if (!editForm.specialty) {
      setEditError("Please select the technician's primary specialty.");
      return;
    }
    if (editForm.phone_number && !/^9\d{9}$/.test(editForm.phone_number)) {
      setEditError('Philippine mobile number must be 10 digits starting with 9 (e.g. 9171234567).');
      return;
    }

    setUpdatingTech(true);
    try {
      const payload = {
        full_name: editForm.full_name.trim(),
        email: editForm.email.trim().toLowerCase(),
        phone_number: editForm.phone_number ? `+63${editForm.phone_number}` : '',
        specialty: editForm.specialty,
      };
      if (editForm.password.trim()) {
        payload.password = editForm.password.trim();
      }
      await api.put(`/admin/technicians/${technician.user_id}`, payload);
      toast.success(`Updated ${editForm.full_name.trim()}'s profile.`);
      onUpdated?.();
      onClose();
    } catch (err) {
      setEditError(err.response?.data?.message || 'Failed to update technician details.');
    } finally {
      setUpdatingTech(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-xs"
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-3xl border border-slate-100 bg-white p-6 shadow-2xl sm:p-8"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white">
              <Pencil className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-950">
                Edit Technician Profile
              </h3>
              <p className="text-xs text-slate-500">
                Update contact information, specialty, or reset password.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {editError && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{editError}</span>
          </div>
        )}

        <form onSubmit={handleUpdateTech} className="mt-5 space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Full Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={editForm.full_name}
              onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Login Email <span className="text-rose-500">*</span>
            </label>
            <input
              type="email"
              required
              value={editForm.email}
              onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Phone Number <span className="font-normal text-slate-400">(Optional)</span>
              </label>
              <div className="flex items-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 focus-within:border-blue-600 focus-within:bg-white">
                <span className="border-r border-slate-200 bg-slate-100/80 px-2.5 py-2 text-xs font-bold text-slate-600 select-none">
                  +63
                </span>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  placeholder="9171234567"
                  value={editForm.phone_number}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      phone_number: normalizeLocalPhDigits(e.target.value),
                    })
                  }
                  className="w-full bg-transparent px-2.5 py-2 text-xs text-slate-900 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Primary Specialty <span className="text-rose-500">*</span>
              </label>
              <select
                required
                value={editForm.specialty}
                onChange={(e) => setEditForm({ ...editForm, specialty: e.target.value })}
                className={`w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none focus:border-blue-600 focus:bg-white ${
                  editForm.specialty ? 'text-slate-900' : 'text-slate-400'
                }`}
              >
                <option value="" disabled>
                  Select specialty...
                </option>
                {SPECIALTIES.map((s) => (
                  <option key={s} value={s} className="text-slate-900">
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Reset Password <span className="font-normal text-slate-400">(Optional)</span>
            </label>
            <div className="flex items-center gap-1.5">
              <div className="relative flex-1">
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  minLength={6}
                  placeholder="Leave blank to keep current password"
                  value={editForm.password}
                  onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-9 pl-3.5 text-xs text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((prev) => !prev)}
                  title={showNewPassword ? 'Hide password' : 'View password'}
                  className="absolute inset-y-0 right-2.5 flex items-center text-slate-400 hover:text-slate-700"
                >
                  {showNewPassword ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowNewPassword(true);
                  setEditForm((prev) => ({ ...prev, password: generateTempPassword() }));
                }}
                title="Generate random password"
                className="rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-600 transition hover:bg-slate-100 hover:text-blue-600"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>

              {editForm.password && (
                <button
                  type="button"
                  onClick={() => copyToClipboard(editForm.password, 'New password')}
                  title="Copy new password"
                  className="rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-600 transition hover:bg-slate-100 hover:text-blue-600"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={updatingTech}
              className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60"
            >
              {updatingTech ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

/* ══════════════════════════════════════════════════════════════
   3. ACTIVATE / DEACTIVATE CONFIRMATION MODAL
   ══════════════════════════════════════════════════════════════ */
export const TechnicianStatusModal = ({
  technician,
  onClose,
  onStatusChanged,
  onViewActiveJobs,
}) => {
  const [togglingStatus, setTogglingStatus] = useState(false);

  useEffect(() => {
    if (!technician) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape' && !togglingStatus) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [technician, togglingStatus]);

  if (!technician) return null;

  const isCurrentlyActive = Number(technician.is_available ?? 1) === 1;
  const activeJobs = Number(technician.active_jobs || 0);
  const blockedByJobs = isCurrentlyActive && activeJobs > 0;

  const handleConfirmToggleStatus = async () => {
    const nextValue = isCurrentlyActive ? 0 : 1;
    setTogglingStatus(true);
    try {
      const { data } = await api.put(`/admin/technicians/${technician.user_id}/status`, {
        is_available: nextValue,
      });
      toast.success(data.message);
      onStatusChanged?.(technician.user_id, nextValue);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not update technician status.');
    } finally {
      setTogglingStatus(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-xs"
    >
      <div
        role="alertdialog"
        aria-modal="true"
        className="w-full max-w-md rounded-3xl border border-slate-100 bg-white p-6 shadow-2xl"
      >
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
                ? 'Reassign Active Jobs First'
                : isCurrentlyActive
                  ? `Deactivate ${technician.full_name}?`
                  : `Reactivate ${technician.full_name}?`}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              {blockedByJobs ? (
                <>
                  <strong>{technician.full_name}</strong> currently has{' '}
                  <strong className="text-amber-700">{activeJobs} active repair(s)</strong>.
                  Please reassign those tickets to another technician before deactivating this account.
                </>
              ) : isCurrentlyActive ? (
                <>
                  Marking <strong>{technician.full_name}</strong> as <strong>Inactive</strong>{' '}
                  will hide them from future dispatch assignments while preserving all past repair records.
                </>
              ) : (
                <>
                  Marking <strong>{technician.full_name}</strong> as <strong>Active</strong>{' '}
                  will make them available again for home-service repair dispatches.
                </>
              )}
            </p>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
          >
            Cancel
          </button>

          {blockedByJobs ? (
            <button
              type="button"
              onClick={() => {
                const target = technician;
                onClose();
                onViewActiveJobs?.(target);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700"
            >
              <ArrowRightLeft className="h-3.5 w-3.5" />
              View &amp; Reassign Jobs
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
};

/* ══════════════════════════════════════════════════════════════
   4. TECHNICIAN REPAIRS MODAL (Active & Completed + Reassign)
   ══════════════════════════════════════════════════════════════ */
export const TechnicianJobsModal = ({
  technician,
  initialTab = 'ACTIVE',
  onClose,
  onReassigned,
}) => {
  const [techJobs, setTechJobs] = useState([]);
  const [jobsLoading, setJobsLoading] = useState(false);
  const [jobsTab, setJobsTab] = useState(initialTab);
  const [reassignTicket, setReassignTicket] = useState(null);

  const loadJobs = async (techId) => {
    setJobsLoading(true);
    try {
      const { data } = await api.get(`/admin/technicians/${techId}/jobs`);
      setTechJobs(Array.isArray(data.jobs) ? data.jobs : []);
    } catch {
      toast.error('Failed to load technician repairs.');
      setTechJobs([]);
    } finally {
      setJobsLoading(false);
    }
  };

  useEffect(() => {
    if (!technician) return undefined;
    setJobsTab(initialTab);
    loadJobs(technician.user_id);

    const onKey = (e) => {
      if (e.key === 'Escape' && !reassignTicket) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [technician, initialTab]);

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

  if (!technician) return null;

  const formatDate = (d) =>
    d
      ? new Date(d).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        })
      : 'TBD';

  const handleReassignComplete = async () => {
    toast.success('Ticket reassigned successfully.');
    await onReassigned?.();
    await loadJobs(technician.user_id);
  };

  return (
    <>
      <div
        onClick={onClose}
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-xs"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
          className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-3xl border border-slate-100 bg-white shadow-2xl"
        >
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <div>
              <h3 className="text-base font-extrabold text-slate-950">
                {technician.full_name} — Assigned Repairs
              </h3>
              <p className="text-xs text-slate-500">
                {technician.specialty || 'General Appliances'} • Reassign active tickets before deactivating
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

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

      {reassignTicket && (
        <TechnicianDispatchModal
          request={reassignTicket}
          isReschedule={true}
          onClose={() => setReassignTicket(null)}
          onAssigned={handleReassignComplete}
        />
      )}
    </>
  );
};