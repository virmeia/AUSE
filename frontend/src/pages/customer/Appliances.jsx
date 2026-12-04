import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Wrench,
  Plus,
  Trash2,
  Pencil,
  Snowflake,
  Wind,
  Waves,
  Tv,
  Flame,
  ArrowUpRight,
  Loader2,
  X,
  AlertTriangle,
  Camera,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Layout from '../../components/Layout';
import api, { resolveMediaUrl } from '../../api/axios';

const FALLBACK_APPLIANCE_OPTIONS = [
  'Refrigerator',
  'Air Conditioner',
  'Washing Machine',
  'Microwave Oven',
  'Electric Fan',
  'Other Home Appliance',
];

const normalizeApplianceOption = (rawType = '', optionsList = FALLBACK_APPLIANCE_OPTIONS) => {
  const clean = String(rawType).trim().toLowerCase();
  if (!clean) return '';

  const exact = optionsList.find((opt) => opt.toLowerCase() === clean);
  if (exact) return exact;

  if (clean.includes('microwave') || clean.includes('oven')) {
    return optionsList.find((o) => o.toLowerCase().includes('microwave')) || rawType;
  }
  if (clean.includes('aircon') || clean.includes('air con') || clean.includes('air conditioner')) {
    return optionsList.find((o) => o.toLowerCase().includes('air conditioner')) || rawType;
  }
  if (clean.includes('ref') || clean.includes('fridge')) {
    return optionsList.find((o) => o.toLowerCase().includes('refrigerator')) || rawType;
  }
  if (clean.includes('wash')) {
    return optionsList.find((o) => o.toLowerCase().includes('washing')) || rawType;
  }
  if (clean.includes('fan') || clean.includes('cooler')) {
    return optionsList.find((o) => o.toLowerCase().includes('fan')) || rawType;
  }
  return rawType;
};

const getApplianceVisual = (type = '') => {
  const t = type.toLowerCase();
  if (t.includes('air') || t.includes('fan')) {
    return { Icon: Wind, bg: 'bg-cyan-50 text-cyan-600 ring-cyan-100' };
  }
  if (t.includes('refrigerator') || t.includes('fridge')) {
    return { Icon: Snowflake, bg: 'bg-sky-50 text-sky-600 ring-sky-100' };
  }
  if (t.includes('washing')) {
    return { Icon: Waves, bg: 'bg-blue-50 text-blue-600 ring-blue-100' };
  }
  if (t.includes('tv') || t.includes('television')) {
    return { Icon: Tv, bg: 'bg-indigo-50 text-indigo-600 ring-indigo-100' };
  }
  if (t.includes('microwave') || t.includes('oven') || t.includes('heater')) {
    return { Icon: Flame, bg: 'bg-amber-50 text-amber-600 ring-amber-100' };
  }
  return { Icon: Wrench, bg: 'bg-blue-50 text-blue-600 ring-blue-100' };
};

const Appliances = () => {
  const navigate = useNavigate();
  const [appliances, setAppliances] = useState([]);
  const [applianceOptions, setApplianceOptions] = useState(FALLBACK_APPLIANCE_OPTIONS);
  const [loading, setLoading] = useState(true);

  // Add / Edit Modal State
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingAppliance, setEditingAppliance] = useState(null);
  const [formData, setFormData] = useState({
    appliance_type: '',
    brand_model: '',
    serial_number: '',
  });
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [removeExistingImage, setRemoveExistingImage] = useState(false);
  const [saving, setSaving] = useState(false);

  // Delete Confirmation Modal State
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadAppliances = async () => {
    try {
      const { data } = await api.get('/appliances');
      setAppliances(Array.isArray(data) ? data : []);
    } catch {
      toast.error('Failed to load saved appliances.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAppliances();
    api
      .get('/services')
      .then((res) => {
        if (Array.isArray(res.data) && res.data.length > 0) {
          setApplianceOptions(res.data.map((c) => c.name));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    return () => {
      if (imagePreview && imagePreview.startsWith('blob:')) {
        URL.revokeObjectURL(imagePreview);
      }
    };
  }, [imagePreview]);

  const clearPreviewBlob = () => {
    if (imagePreview && imagePreview.startsWith('blob:')) {
      URL.revokeObjectURL(imagePreview);
    }
  };

  const openAddModal = () => {
    clearPreviewBlob();
    setEditingAppliance(null);
    setFormData({
      appliance_type: '',
      brand_model: '',
      serial_number: '',
    });
    setImageFile(null);
    setImagePreview('');
    setRemoveExistingImage(false);
    setFormModalOpen(true);
  };

  const openEditModal = (app) => {
    clearPreviewBlob();
    setEditingAppliance(app);
    setFormData({
      appliance_type: normalizeApplianceOption(app.appliance_type, applianceOptions),
      brand_model: app.brand_model || '',
      serial_number: app.serial_number || '',
    });
    setImageFile(null);
    setImagePreview(app.appliance_image ? resolveMediaUrl(app.appliance_image) : '');
    setRemoveExistingImage(false);
    setFormModalOpen(true);
  };

  const closeFormModal = () => {
    if (saving) return;
    clearPreviewBlob();
    setFormModalOpen(false);
    setEditingAppliance(null);
    setImageFile(null);
    setImagePreview('');
    setRemoveExistingImage(false);
  };

  const handleImageChange = (e) => {
    const file = e.target.files?.[0] || null;
    if (!file) return;

    if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.type)) {
      toast.error('Only JPG, PNG, and WEBP images are allowed.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be 5MB or smaller.');
      return;
    }

    clearPreviewBlob();
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
    setRemoveExistingImage(false);
  };

  const handleRemovePhoto = () => {
    clearPreviewBlob();
    setImageFile(null);
    setImagePreview('');
    if (editingAppliance?.appliance_image) {
      setRemoveExistingImage(true);
    }
  };

  const handleSaveAppliance = async (e) => {
    e.preventDefault();
    if (!formData.appliance_type) {
      return toast.error('Please select an appliance type.');
    }
    if (!formData.brand_model.trim()) {
      return toast.error('Brand & model is required.');
    }

    setSaving(true);
    const payload = new FormData();
    payload.append('appliance_type', formData.appliance_type);
    payload.append('brand_model', formData.brand_model.trim());
    payload.append('serial_number', formData.serial_number.trim());
    if (imageFile) {
      payload.append('appliance_image', imageFile);
    }
    if (removeExistingImage) {
      payload.append('remove_image', 'true');
    }

    try {
      if (editingAppliance) {
        await api.put(`/appliances/${editingAppliance.appliance_id}`, payload, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        toast.success('Appliance updated!');
      } else {
        await api.post('/appliances', payload, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        toast.success('Appliance saved!');
      }
      clearPreviewBlob();
      setFormModalOpen(false);
      setEditingAppliance(null);
      setImageFile(null);
      setImagePreview('');
      setRemoveExistingImage(false);
      loadAppliances();
    } catch (err) {
      toast.error(
        err.response?.data?.message ||
          (editingAppliance ? 'Could not update appliance.' : 'Could not save appliance.')
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/appliances/${deleteTarget.appliance_id}`);
      setAppliances((prev) =>
        prev.filter((a) => a.appliance_id !== deleteTarget.appliance_id)
      );
      toast.success('Appliance removed.');
      setDeleteTarget(null);
    } catch {
      toast.error('Failed to remove appliance.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Layout>
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Header + Add Appliance Button */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-950">
              My Saved Appliances
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Keep your household units registered for 1-click repair booking and model tracking.
            </p>
          </div>

          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-linear-to-br from-blue-600 to-cyan-500 px-4 py-2.5 text-sm font-bold text-white shadow-xs transition hover:opacity-95"
          >
            <Plus className="h-4 w-4" />
            Add Appliance
          </button>
        </div>

        {/* Saved Appliances Grid */}
        {loading ? (
          <div className="flex h-48 items-center justify-center rounded-2xl border border-slate-200 bg-white">
            <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
          </div>
        ) : appliances.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
              <Wrench className="h-6 w-6" />
            </div>
            <h3 className="mt-3 text-base font-extrabold text-slate-900">
              No saved appliances yet
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Register your home appliances once so you can book repairs in a single click.
            </p>
            <button
              type="button"
              onClick={openAddModal}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-linear-to-br from-blue-600 to-cyan-500 px-4 py-2 text-sm font-bold text-white shadow-xs transition hover:opacity-95"
            >
              <Plus className="h-4 w-4" />
              Add Your First Appliance
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {appliances.map((app) => {
              const { Icon, bg } = getApplianceVisual(app.appliance_type);
              const photoUrl = app.appliance_image ? resolveMediaUrl(app.appliance_image) : '';

              return (
                <div
                  key={app.appliance_id}
                  className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs transition hover:border-blue-200"
                >
                  {photoUrl && (
                    <a
                      href={photoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="block border-b border-slate-100 bg-slate-50"
                    >
                      <img
                        src={photoUrl}
                        alt={app.brand_model || app.appliance_type}
                        className="h-36 w-full object-cover transition hover:opacity-95"
                      />
                    </a>
                  )}

                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ring-1 ${bg}`}>
                          <Icon className="h-5 w-5" />
                        </div>
                        <div>
                          <h3 className="text-base font-extrabold text-slate-950">
                            {app.appliance_type}
                          </h3>
                          <p className="text-sm font-medium text-slate-600">
                            {app.brand_model || 'No model specified'}
                          </p>
                          {app.serial_number && (
                            <p className="mt-0.5 text-xs font-medium text-slate-400">
                              SN: {app.serial_number}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Edit & Delete Actions */}
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(app)}
                          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-blue-50 hover:text-blue-600"
                          title="Edit appliance"
                          aria-label="Edit appliance"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(app)}
                          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                          title="Remove appliance"
                          aria-label="Remove appliance"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-4 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() =>
                          navigate('/customer/new-request', {
                            state: { prefillAppliance: app },
                          })
                        }
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-50 py-2 text-xs font-bold text-blue-700 transition hover:bg-blue-600 hover:text-white"
                      >
                        Book Repair for This Unit
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add / Edit Appliance Modal */}
      {formModalOpen && (
        <div
          onClick={closeFormModal}
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            className="my-auto w-full max-w-md rounded-2xl border border-slate-100 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <Wrench className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-950">
                    {editingAppliance ? 'Edit Saved Appliance' : 'Add Saved Appliance'}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {editingAppliance
                      ? 'Update your appliance details below'
                      : 'Register a unit for 1-click repair booking'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={closeFormModal}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAppliance} className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Appliance Type <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={formData.appliance_type}
                  onChange={(e) =>
                    setFormData((p) => ({ ...p, appliance_type: e.target.value }))
                  }
                  className={`w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 ${
                    formData.appliance_type === '' ? 'text-slate-400' : 'text-slate-800'
                  }`}
                >
                  <option value="" disabled>
                    Select an appliance
                  </option>
                  {applianceOptions.map((item) => (
                    <option key={item} value={item} className="text-slate-800">
                      {item}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Brand &amp; Model <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., LG Dual Inverter 1.5HP"
                  value={formData.brand_model}
                  onChange={(e) =>
                    setFormData((p) => ({ ...p, brand_model: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Serial # / Year (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g., SN-10492 • 2024"
                  value={formData.serial_number}
                  onChange={(e) =>
                    setFormData((p) => ({ ...p, serial_number: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
              </div>

              {/* Optional Appliance Photo Upload */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700">
                    <Camera className="h-4 w-4 text-blue-600" />
                    Appliance Photo (Optional)
                  </label>
                  {imagePreview && (
                    <button
                      type="button"
                      onClick={handleRemovePhoto}
                      className="text-xs font-bold text-rose-600 hover:underline"
                    >
                      Remove Photo
                    </button>
                  )}
                </div>

                {imagePreview ? (
                  <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                    <img
                      src={imagePreview}
                      alt="Appliance preview"
                      className="max-h-40 w-full object-cover"
                    />
                  </div>
                ) : (
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleImageChange}
                    className="block w-full rounded-xl border border-slate-300 bg-slate-50 p-2 text-xs text-slate-600 file:mr-2.5 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-blue-700 hover:file:bg-blue-100"
                  />
                )}
                <p className="mt-1 text-[11px] text-slate-400">
                  JPG, PNG, or WEBP up to 5MB (helpful for model sticker or unit reference).
                </p>
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={closeFormModal}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-linear-to-br from-blue-600 to-cyan-500 px-4 py-2 text-sm font-bold text-white shadow-xs transition hover:opacity-95 disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {editingAppliance ? 'Update Appliance' : 'Save Appliance'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          onClick={() => !deleting && setDeleteTarget(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md rounded-2xl border border-slate-100 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-950">
                  Remove {deleteTarget.appliance_type}?
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Are you sure you want to remove{' '}
                  <span className="font-bold text-slate-900">
                    {deleteTarget.brand_model || deleteTarget.appliance_type}
                  </span>{' '}
                  from your saved appliances? This will not affect your past repair records.
                </p>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-sm font-bold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {deleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {deleting ? 'Removing...' : 'Yes, Remove'}
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
};

export default Appliances;