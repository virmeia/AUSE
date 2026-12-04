import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Wrench,
  Upload,
  Calendar,
  Clock,
  MapPin,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Layout from '../../components/Layout';
import { useAuth } from '../../context/AuthContext';
import api, { resolveMediaUrl } from '../../api/axios';

const FALLBACK_APPLIANCE_OPTIONS = [
  'Refrigerator',
  'Air Conditioner',
  'Washing Machine',
  'Microwave Oven',
  'Electric Fan',
  'Other Home Appliance',
];

const PREFERRED_TIME_SLOTS = [
  { label: '8:00 AM - 10:00 AM', startHour: 8 },
  { label: '10:00 AM - 12:00 PM', startHour: 10 },
  { label: '1:00 PM - 3:00 PM', startHour: 13 },
  { label: '3:00 PM - 5:00 PM', startHour: 15 },
];

const isOtherOption = (val = '') =>
  String(val).trim().toLowerCase().includes('other');

const normalizeApplianceOption = (rawType = '', optionsList = FALLBACK_APPLIANCE_OPTIONS) => {
  const clean = String(rawType).trim().toLowerCase();
  if (!clean) return { selected: '', custom: '' };

  const exact = optionsList.find((opt) => opt.toLowerCase() === clean);
  if (exact) return { selected: exact, custom: '' };

  if (clean.includes('microwave') || clean.includes('oven')) {
    const match = optionsList.find((o) => o.toLowerCase().includes('microwave'));
    if (match) return { selected: match, custom: '' };
  }
  if (
    clean.includes('aircon') ||
    clean.includes('air con') ||
    clean.includes('air conditioner') ||
    clean === 'ac'
  ) {
    const match = optionsList.find((o) => o.toLowerCase().includes('air conditioner'));
    if (match) return { selected: match, custom: '' };
  }
  if (clean.includes('ref') || clean.includes('fridge')) {
    const match = optionsList.find((o) => o.toLowerCase().includes('refrigerator'));
    if (match) return { selected: match, custom: '' };
  }
  if (clean.includes('wash')) {
    const match = optionsList.find((o) => o.toLowerCase().includes('washing'));
    if (match) return { selected: match, custom: '' };
  }
  if (clean.includes('fan') || clean.includes('cooler')) {
    const match = optionsList.find((o) => o.toLowerCase().includes('fan'));
    if (match) return { selected: match, custom: '' };
  }

  const otherOpt =
    optionsList.find((o) => isOtherOption(o)) || 'Other Home Appliance';
  return { selected: otherOpt, custom: String(rawType).trim() };
};

const NewRequest = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [applianceOptions, setApplianceOptions] = useState(FALLBACK_APPLIANCE_OPTIONS);
  const [applianceType, setApplianceType] = useState('');
  const [customApplianceType, setCustomApplianceType] = useState('');
  const [brandModel, setBrandModel] = useState('');
  const [problemDescription, setProblemDescription] = useState('');
  const [serviceAddress, setServiceAddress] = useState('');
  const [preferredDate, setPreferredDate] = useState('');
  const [preferredTime, setPreferredTime] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [savedImageUrl, setSavedImageUrl] = useState('');
  const [imagePreview, setImagePreview] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [savedAppliances, setSavedAppliances] = useState([]);
  const [selectedApplianceId, setSelectedApplianceId] = useState('');

  const today = new Date().toLocaleDateString('en-CA');

  const isSlotPastToday = (startHour) => {
    if (preferredDate !== today) return false;
    return new Date().getHours() >= startHour;
  };

  useEffect(() => {
    if (preferredDate !== today || !preferredTime) return;
    const currentSlot = PREFERRED_TIME_SLOTS.find((s) => s.label === preferredTime);
    if (currentSlot && isSlotPastToday(currentSlot.startHour)) {
      const nextAvailable = PREFERRED_TIME_SLOTS.find((s) => !isSlotPastToday(s.startHour));
      setPreferredTime(nextAvailable ? nextAvailable.label : '');
    }
  }, [preferredDate, today]);

  useEffect(() => {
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
    if (user?.default_address) {
      setServiceAddress((prev) => prev || user.default_address);
    }
  }, [user]);

  const applyAppliancePrefill = useCallback(
    (appliance, showToast = false) => {
      if (!appliance) return;
      const { selected, custom } = normalizeApplianceOption(
        appliance.appliance_type,
        applianceOptions
      );
      setSelectedApplianceId(
        appliance.appliance_id !== undefined && appliance.appliance_id !== null
          ? String(appliance.appliance_id)
          : ''
      );
      setApplianceType(selected);
      setCustomApplianceType(custom);
      setBrandModel(appliance.brand_model || '');

      // Load saved appliance photo if user hasn't picked a custom file yet
      if (appliance.appliance_image) {
        setImageFile(null);
        setSavedImageUrl(appliance.appliance_image);
        setImagePreview(resolveMediaUrl(appliance.appliance_image));
      } else {
        setImageFile(null);
        setSavedImageUrl('');
        setImagePreview(null);
      }

      if (showToast) {
        toast.success(`Loaded ${appliance.appliance_type} from My Appliances!`, {
          id: 'appliance-quick-fill',
        });
      }
    },
    [applianceOptions]
  );

  useEffect(() => {
    const prefill = location.state?.prefillAppliance;
    if (prefill) {
      applyAppliancePrefill(prefill, true);
    }
  }, [location.state, applyAppliancePrefill]);

  useEffect(() => {
    api
      .get('/appliances')
      .then((res) => setSavedAppliances(Array.isArray(res.data) ? res.data : []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    return () => {
      if (imagePreview && imagePreview.startsWith('blob:')) {
        URL.revokeObjectURL(imagePreview);
      }
    };
  }, [imagePreview]);

  const handleQuickFillChange = (e) => {
    const id = e.target.value;
    setSelectedApplianceId(id);
    if (!id) return;

    const found = savedAppliances.find((app) => String(app.appliance_id) === id);
    if (found) {
      applyAppliancePrefill(found, true);
    }
  };

  const handleClearQuickFill = () => {
    if (imagePreview && imagePreview.startsWith('blob:')) {
      URL.revokeObjectURL(imagePreview);
    }
    setSelectedApplianceId('');
    setApplianceType('');
    setCustomApplianceType('');
    setBrandModel('');
    setImageFile(null);
    setSavedImageUrl('');
    setImagePreview(null);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be smaller than 5MB.');
      e.target.value = '';
      return;
    }

    if (imagePreview && imagePreview.startsWith('blob:')) {
      URL.revokeObjectURL(imagePreview);
    }
    setImageFile(file);
    setSavedImageUrl('');
    setImagePreview(URL.createObjectURL(file));
  };

  const handleRemoveImage = () => {
    if (imagePreview && imagePreview.startsWith('blob:')) {
      URL.revokeObjectURL(imagePreview);
    }
    setImageFile(null);
    setSavedImageUrl('');
    setImagePreview(null);
  };

  const showSpecifyInput = isOtherOption(applianceType);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!applianceType) {
      return toast.error('Please select the type of appliance.');
    }

    const finalApplianceType = showSpecifyInput
      ? customApplianceType.trim()
      : applianceType;

    if (showSpecifyInput && !finalApplianceType) {
      return toast.error('Please specify your appliance type (e.g., Television, Rice Cooker).');
    }

    if (!preferredDate) {
      return toast.error('Please choose your preferred visit date.');
    }

    if (!preferredTime) {
      return toast.error('Please choose your preferred arrival window.');
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('appliance_type', finalApplianceType);
      formData.append('brand_model', brandModel);
      formData.append('problem_description', problemDescription);
      formData.append('service_address', serviceAddress);
      formData.append('preferred_date', preferredDate);
      formData.append('preferred_time', preferredTime);
      if (imageFile) {
        formData.append('appliance_image', imageFile);
      } else if (savedImageUrl) {
        formData.append('existing_appliance_image', savedImageUrl);
      }

      await api.post('/requests', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      toast.success('Repair request submitted! Our team will review it shortly.');
      navigate('/customer/dashboard');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to submit repair request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Layout>
      <div className="mx-auto max-w-2xl space-y-6">
        <div>
          <Link
            to="/customer/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition hover:text-blue-600"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to My Repairs
          </Link>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-950">
            Book a Home-Service Repair
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Tell us what is wrong with your appliance and when you would prefer a technician visit.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs sm:p-7"
        >
          {savedAppliances.length > 0 && (
            <div className="rounded-xl border border-cyan-200 bg-cyan-50/60 p-3.5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <label
                  htmlFor="quick-fill-appliance"
                  className="flex min-w-0 items-center gap-1.5 truncate text-xs font-bold text-slate-800"
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-cyan-600" />
                  <span className="truncate">Quick-Fill from My Saved Appliances</span>
                </label>

                {selectedApplianceId && (
                  <button
                    type="button"
                    onClick={handleClearQuickFill}
                    className="shrink-0 whitespace-nowrap text-[11px] font-bold text-blue-600 hover:underline"
                  >
                    Clear selection
                  </button>
                )}
              </div>

              <select
                id="quick-fill-appliance"
                value={selectedApplianceId}
                onChange={handleQuickFillChange}
                className={`w-full rounded-xl border border-cyan-200 bg-white px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none ${
                  selectedApplianceId === '' ? 'text-slate-400' : 'font-semibold text-slate-800'
                }`}
              >
                <option value="" disabled>
                  Choose a saved appliance to auto-fill
                </option>
                {savedAppliances.map((app) => (
                  <option
                    key={app.appliance_id}
                    value={String(app.appliance_id)}
                    className="font-normal text-slate-800"
                  >
                    {app.appliance_type}
                    {app.brand_model ? ` — ${app.brand_model}` : ''}
                    {app.serial_number ? ` (${app.serial_number})` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Appliance Type & Brand/Model */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700">
                Appliance Type <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Wrench className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <select
                  required
                  value={applianceType}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setSelectedApplianceId('');
                    setApplianceType(nextVal);
                    if (!isOtherOption(nextVal)) {
                      setCustomApplianceType('');
                    }
                  }}
                  className={`w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-3 pl-9 text-sm focus:border-blue-600 focus:outline-none ${
                    applianceType === '' ? 'text-slate-400' : 'text-slate-800'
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
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700">
                Brand &amp; Model (Optional)
              </label>
              <input
                type="text"
                value={brandModel}
                onChange={(e) => setBrandModel(e.target.value)}
                placeholder="e.g., LG Inverter 2-Door"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          {/* Conditional "Specify Appliance Type" Input when Other Home Appliance is selected */}
          {showSpecifyInput && (
            <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3.5">
              <label
                htmlFor="specify-appliance"
                className="mb-1.5 block text-xs font-bold text-slate-800"
              >
                Specify Appliance Type <span className="text-rose-500">*</span>
              </label>
              <input
                id="specify-appliance"
                type="text"
                required
                value={customApplianceType}
                onChange={(e) => setCustomApplianceType(e.target.value)}
                placeholder="e.g., Television, Water Dispenser, Induction Cooker"
                className="w-full rounded-xl border border-blue-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>
          )}

          {/* Problem Description */}
          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">
              Problem Description <span className="text-rose-500">*</span>
            </label>
            <textarea
              required
              rows="4"
              value={problemDescription}
              onChange={(e) => setProblemDescription(e.target.value)}
              placeholder="Describe the symptoms (e.g., not cooling, unusual noise, leaking water, won't turn on)..."
              className="w-full resize-none rounded-xl border border-slate-300 p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          {/* Service Address */}
          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">
              Home Service Address <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <MapPin className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-400" />
              <textarea
                required
                rows="2"
                value={serviceAddress}
                onChange={(e) => setServiceAddress(e.target.value)}
                placeholder="House/Unit #, Street, Barangay, City"
                className="w-full resize-none rounded-xl border border-slate-300 py-2.5 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          {/* Preferred Visit Date & Arrival Window */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700">
                Preferred Service Visit Date <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Calendar className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="date"
                  required
                  min={today}
                  value={preferredDate}
                  onChange={(e) => setPreferredDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 py-2.5 pr-3 pl-9 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700">
                Preferred Arrival Window <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Clock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <select
                  required
                  value={preferredTime}
                  onChange={(e) => setPreferredTime(e.target.value)}
                  className={`w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-3 pl-9 text-sm focus:border-blue-600 focus:outline-none ${
                    preferredTime === '' ? 'text-slate-400' : 'text-slate-800'
                  }`}
                >
                  <option value="" disabled>
                    Select preferred window
                  </option>
                  {PREFERRED_TIME_SLOTS.map((slot) => {
                    const disabled = isSlotPastToday(slot.startHour);
                    return (
                      <option
                        key={slot.label}
                        value={slot.label}
                        disabled={disabled}
                        className="text-slate-800"
                      >
                        {slot.label}
                        {disabled ? ' (Passed)' : ''}
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>
          </div>

          {/* Optional Image Attachment */}
          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">
              Photo of Appliance / Issue (Optional, Max 5MB)
            </label>
            {!imagePreview ? (
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-4 text-center transition hover:border-cyan-500 hover:bg-cyan-50/40">
                <Upload className="h-5 w-5 text-slate-400" />
                <span className="mt-1 text-xs font-medium text-slate-600">
                  Click to upload JPG, PNG, or WEBP
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            ) : (
              <div className="space-y-2">
                <div className="relative inline-block">
                  <img
                    src={imagePreview}
                    alt="Preview"
                    className="max-h-48 rounded-xl border border-slate-200 object-cover"
                  />
                  {savedImageUrl && !imageFile && (
                    <span className="mt-1.5 block text-[11px] font-semibold text-cyan-700">
                      Loaded from your saved appliance profile
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-blue-600 shadow-2xs hover:bg-blue-50">
                    <Upload className="h-3.5 w-3.5" />
                    Replace Photo
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={handleRemoveImage}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-rose-600 shadow-2xs hover:bg-rose-50"
                  >
                    <X className="h-3.5 w-3.5" />
                    Remove Photo
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
            <Link
              to="/customer/dashboard"
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-600 transition hover:bg-slate-50"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-linear-to-br from-blue-600 to-cyan-500 px-5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:opacity-95 disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Submit Repair Request
            </button>
          </div>
        </form>
      </div>
    </Layout>
  );
};

export default NewRequest;