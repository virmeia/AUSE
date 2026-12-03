import { useState, useEffect } from 'react';
import {
  Calendar,
  Clock,
  MapPin,
  Navigation,
  Phone,
  Package,
  Loader2,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import Layout from '../../components/Layout';
import StatusBadge from '../../components/StatusBadge';
import api from '../../api/axios';

const TechnicianSchedule = () => {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);

  // Parts checklist for today's route (remembered on this device, per day)
  const loadoutKey = `ause_loadout_${new Date().toLocaleDateString('en-CA')}`;
  const [loaded, setLoaded] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(loadoutKey) || '{}');
    } catch {
      return {};
    }
  });
  const toggleLoaded = (key) =>
    setLoaded((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem(loadoutKey, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });

  useEffect(() => {
    api
      .get('/technician/my-jobs')
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : res.data?.jobs || [];
        const upcoming = list.filter((j) =>
          ['Scheduled', 'In Progress', 'Quote Approved'].includes(j.status)
        );
        setJobs(upcoming);
      })
      .catch(() => toast.error('Failed to load schedule & route.'))
      .finally(() => setLoading(false));
  }, []);

  // Group active visits by scheduled_date
  const groupedByDate = jobs.reduce((acc, job) => {
    const key = job.scheduled_date
      ? new Date(job.scheduled_date).toLocaleDateString('en-CA')
      : 'Unscheduled';
    if (!acc[key]) acc[key] = [];
    acc[key].push(job);
    return acc;
  }, {});
  const sortedDates = Object.keys(groupedByDate).sort();

  const todayStr = new Date().toLocaleDateString('en-CA');
  const todaysJobs = groupedByDate[todayStr] || [];

  // Aggregate parts needed for today's route from quotation_items
  const todaysParts = todaysJobs.flatMap((j) =>
    (j.quotation_items || [])
      .filter((item) => String(item.item_type).toLowerCase() === 'part')
      .map((item) => ({
        ...item,
        ticket_id: j.request_id,
        appliance_type: j.appliance_type,
      }))
  );

  const loadedCount = todaysParts.filter((p, i) => loaded[`${p.ticket_id}-${i}`]).length;

  const formatHeadingDate = (dateKey) => {
    if (dateKey === 'Unscheduled') return 'Pending Date Assignment';
    if (dateKey === todayStr) return 'Today — Field Route';
    return new Date(`${dateKey}T00:00:00`).toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  return (
    <Layout>
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-950">
              Schedule & Daily Route
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              View your time-slotted home visits, navigation stops, and parts to bring before leaving the shop.
            </p>
          </div>

          <Link
            to="/technician/dashboard"
            className="inline-flex items-center gap-1.5 self-start rounded-xl bg-linear-to-br from-blue-600 to-cyan-500 px-4 py-2.5 text-sm font-bold text-white shadow-xs transition hover:opacity-95"
          >
            Go to Active Dispatch
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Today's Parts & Tools Prep Card */}
        {todaysJobs.length > 0 && (
          <div className="rounded-3xl border border-blue-100 bg-blue-50/50 p-5">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-600 text-white">
                <Package className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">
                  Today&apos;s Parts Loadout ({todaysJobs.length} Stop{todaysJobs.length === 1 ? '' : 's'})
                </h2>
                <p className="text-xs text-slate-500">
                  {todaysParts.length > 0
                    ? `${loadedCount}/${todaysParts.length} loaded · tap a part to check it off`
                    : 'Approved replacement parts for today’s scheduled repairs'}
                </p>
              </div>
            </div>

            {todaysParts.length === 0 ? (
              <p className="mt-3 rounded-xl bg-white px-3.5 py-2.5 text-sm text-slate-600">
                No replacement parts listed in today&apos;s quotations — bring standard diagnostic &amp; cleaning tools.
              </p>
            ) : (
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {todaysParts.map((part, idx) => {
                  const key = `${part.ticket_id}-${idx}`;
                  const isLoaded = !!loaded[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={isLoaded}
                      onClick={() => toggleLoaded(key)}
                      className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm transition ${
                        isLoaded
                          ? 'border-emerald-200 bg-emerald-50/60'
                          : 'border-slate-200/80 bg-white hover:border-blue-300'
                      }`}
                    >
                      <div className={isLoaded ? 'opacity-60' : ''}>
                        <p className={`font-bold text-slate-900 ${isLoaded ? 'line-through' : ''}`}>
                          {part.description} <span className="text-blue-600">×{part.quantity}</span>
                        </p>
                        <p className="text-xs text-slate-500">
                          For Ticket #{part.ticket_id} ({part.appliance_type})
                        </p>
                      </div>
                      <CheckCircle2
                        className={`h-5 w-5 shrink-0 ${isLoaded ? 'text-emerald-500' : 'text-slate-300'}`}
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Chronological Route Timeline */}
        {loading ? (
          <div className="flex h-48 items-center justify-center rounded-2xl border border-slate-200 bg-white">
            <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
          </div>
        ) : sortedDates.length === 0 ? (
          <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
              <Calendar className="h-6 w-6" />
            </div>
            <h3 className="mt-3 text-base font-extrabold text-slate-900">
              Your route calendar is clear
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Upcoming scheduled dispatches will be organized here by date and arrival window.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {sortedDates.map((dateKey) => (
              <div key={dateKey} className="space-y-3">
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-3 py-1 text-sm font-extrabold ${
                      dateKey === todayStr
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-200/70 text-slate-700'
                    }`}
                  >
                    {formatHeadingDate(dateKey)}
                  </span>
                  <span className="text-sm font-semibold text-slate-400">
                    {groupedByDate[dateKey].length} visit
                    {groupedByDate[dateKey].length === 1 ? '' : 's'}
                  </span>
                </div>

                <div className="space-y-3 border-l-2 border-blue-200 pl-4">
                  {groupedByDate[dateKey].map((job, idx) => {
                    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      job.service_address || ''
                    )}`;
                    return (
                      <div
                        key={job.request_id}
                        className="relative rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
                      >
                        <span
                          aria-hidden="true"
                          className={`absolute top-6 -left-5.75 h-3 w-3 rounded-full border-2 border-white ${
                            dateKey === todayStr ? 'bg-blue-600' : 'bg-slate-300'
                          }`}
                        />
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-extrabold text-slate-700">
                                <Clock className="h-3 w-3 text-blue-600" />
                                Stop #{idx + 1} • {job.scheduled_time || 'Standard Window'}
                              </span>
                              <span className="text-xs font-extrabold text-blue-600">
                                Ticket #{job.request_id}
                              </span>
                            </div>
                            <h3 className="mt-1.5 text-base font-extrabold text-slate-950">
                              {job.appliance_type}
                              {job.brand_model ? ` (${job.brand_model})` : ''} — {job.customer_name}
                            </h3>
                          </div>
                          <StatusBadge status={job.status} />
                        </div>

                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-sm">
                          <span className="flex items-center gap-1.5 text-slate-600">
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-cyan-600" />
                            {job.service_address}
                          </span>

                          <div className="flex items-center gap-2">
                            {job.customer_phone && (
                              <a
                                href={`tel:${job.customer_phone}`}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50"
                              >
                                <Phone className="h-3 w-3 text-blue-600" />
                                Call
                              </a>
                            )}
                            <a
                              href={mapsUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-3 py-2 text-sm font-bold text-blue-700 hover:bg-blue-100"
                            >
                              <Navigation className="h-3 w-3" />
                              Navigate
                            </a>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
};

export default TechnicianSchedule;