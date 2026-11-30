import { useState, useEffect } from 'react';
import {
  CreditCard,
  Smartphone,
  Building2,
  Receipt,
  CheckCircle2,
  Edit3,
  ShieldCheck,
} from 'lucide-react';
import toast from 'react-hot-toast';

const STORAGE_KEY = 'ause_billing_preferences';

const SETTLEMENT_CHANNELS = [
  {
    id: 'gcash',
    label: 'GCash Merchant E-Wallet',
    accountName: 'AUSE Home Appliance Services Corp.',
    accountNumber: '0917 884 2210',
    badge: 'Primary Channel',
    icon: Smartphone,
    accent: 'bg-blue-50 text-blue-600',
  },
  {
    id: 'bpi',
    label: 'BPI Corporate Online Transfer',
    accountName: 'AUSE Home Appliance Services Corp.',
    accountNumber: 'Acct # 3049-1182-09',
    badge: 'Verified Bank',
    icon: Building2,
    accent: 'bg-rose-50 text-rose-600',
  },
  {
    id: 'cash',
    label: 'Cash on Service Completion',
    accountName: 'Doorstep Field Collection',
    accountNumber: 'Official Receipt Issued On-Site',
    badge: 'Doorstep Option',
    icon: CreditCard,
    accent: 'bg-emerald-50 text-emerald-600',
  },
];

const BillingPreferences = ({
  defaultName = 'AUSE Home Appliance Services Corp.',
  defaultEmail = 'billing@ause.ph',
  defaultAddress = '128 Rizal Avenue Extension, Grace Park, Caloocan City, Metro Manila',
  mode = 'admin', // 'admin' | 'customer'
}) => {
  const [selectedId, setSelectedId] = useState('gcash');
  const [editing, setEditing] = useState(false);
  const [billingProfile, setBillingProfile] = useState({
    billingName: defaultName,
    billingEmail: defaultEmail,
    tinNumber: '009-482-715-000',
    billingAddress: defaultAddress,
  });

  useEffect(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_${mode}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.selectedId) setSelectedId(parsed.selectedId);
        if (parsed.billingProfile) setBillingProfile(parsed.billingProfile);
      }
    } catch {
      // Ignore storage read errors
    }
  }, [mode]);

  const handleSelectChannel = (id) => {
    setSelectedId(id);
    try {
      localStorage.setItem(
        `${STORAGE_KEY}_${mode}`,
        JSON.stringify({ selectedId: id, billingProfile })
      );
    } catch {
      // Ignore storage write errors
    }
  };

  const handleSave = (e) => {
    e.preventDefault();
    setEditing(false);
    try {
      localStorage.setItem(
        `${STORAGE_KEY}_${mode}`,
        JSON.stringify({ selectedId, billingProfile })
      );
    } catch {
      // Ignore storage write errors
    }
    toast.success('Billing and Official Receipt details updated.');
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <Receipt className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-extrabold text-slate-900">
                Billing & Settlement Information
              </h3>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700">
                Active
              </span>
            </div>
            <p className="text-xs text-slate-500">
              {mode === 'admin'
                ? 'Company payment receiving accounts and registered BIR Official Receipt (OR) profile.'
                : 'Preferred settlement channel and Official Receipt (OR) billing details.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setEditing((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:border-blue-300 hover:bg-white"
        >
          <Edit3 className="h-3.5 w-3.5 text-blue-600" />
          {editing ? 'Cancel' : 'Edit Details'}
        </button>
      </div>

      {/* Settlement Channels */}
      <div className="mt-5">
        <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
          {mode === 'admin' ? 'Authorized Receiving Channels' : 'Preferred Payment Channels'}
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {SETTLEMENT_CHANNELS.map((channel) => {
            const Icon = channel.icon;
            const active = selectedId === channel.id;
            return (
              <button
                key={channel.id}
                type="button"
                onClick={() => handleSelectChannel(channel.id)}
                className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition ${
                  active
                    ? 'border-blue-600 bg-blue-50/40 ring-2 ring-blue-600/15'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-xl ${channel.accent}`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  {active ? (
                    <CheckCircle2 className="h-4 w-4 text-blue-600" />
                  ) : (
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                      {channel.badge}
                    </span>
                  )}
                </div>

                <div className="mt-3">
                  <p className="text-xs font-extrabold text-slate-900">{channel.label}</p>
                  <p className="mt-0.5 text-[11px] font-medium text-slate-600">
                    {channel.accountNumber}
                  </p>
                  <p className="mt-0.5 text-[10px] text-slate-400">{channel.accountName}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Official Receipt / Tax Registration Details */}
      <div className="mt-6 border-t border-slate-100 pt-5">
        <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">
          Official Receipt (OR) Registration Details
        </p>

        {editing ? (
          <form onSubmit={handleSave} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Registered Business / Billing Name
              </label>
              <input
                type="text"
                required
                value={billingProfile.billingName}
                onChange={(e) =>
                  setBillingProfile({ ...billingProfile, billingName: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Official Receipt Email
              </label>
              <input
                type="email"
                required
                value={billingProfile.billingEmail}
                onChange={(e) =>
                  setBillingProfile({ ...billingProfile, billingEmail: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                BIR TIN
              </label>
              <input
                type="text"
                value={billingProfile.tinNumber}
                onChange={(e) =>
                  setBillingProfile({ ...billingProfile, tinNumber: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Registered Billing Address
              </label>
              <input
                type="text"
                required
                value={billingProfile.billingAddress}
                onChange={(e) =>
                  setBillingProfile({ ...billingProfile, billingAddress: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="flex justify-end sm:col-span-2">
              <button
                type="submit"
                className="rounded-xl bg-linear-to-r from-blue-700 to-blue-500 px-4 py-2 text-xs font-bold text-white shadow-sm hover:from-blue-800 hover:to-blue-600"
              >
                Save Billing Details
              </button>
            </div>
          </form>
        ) : (
          <div className="grid grid-cols-1 gap-3 rounded-2xl bg-slate-50 p-4 text-xs sm:grid-cols-2">
            <div>
              <span className="text-[11px] font-semibold text-slate-400">
                Registered Entity
              </span>
              <p className="mt-0.5 font-bold text-slate-900">{billingProfile.billingName}</p>
            </div>
            <div>
              <span className="text-[11px] font-semibold text-slate-400">Receipt Email</span>
              <p className="mt-0.5 font-semibold text-slate-700">
                {billingProfile.billingEmail}
              </p>
            </div>
            <div>
              <span className="text-[11px] font-semibold text-slate-400">BIR TIN</span>
              <p className="mt-0.5 font-semibold text-slate-700">{billingProfile.tinNumber}</p>
            </div>
            <div>
              <span className="text-[11px] font-semibold text-slate-400">
                Registered Address
              </span>
              <p className="mt-0.5 font-semibold text-slate-700">
                {billingProfile.billingAddress}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Footer Note */}
      <div className="mt-4 flex items-center gap-2 text-[11px] text-slate-400">
        <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-500" />
        <span>
          All settled transactions generate a verifiable AUSE Official Receipt with a 30-day
          service warranty.
        </span>
      </div>
    </div>
  );
};

export default BillingPreferences;