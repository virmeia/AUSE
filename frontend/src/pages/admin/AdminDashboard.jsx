import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Wallet,
  Wrench,
  Clock,
  CheckCircle2,
  ArrowUpRight,
  BarChart3,
  PieChart,
  FileSpreadsheet,
  TrendingUp,
  UserCheck,
} from 'lucide-react';
import Layout from '../../components/Layout';
import StatusBadge from '../../components/StatusBadge';
import api from '../../api/axios';

const formatPHP = (amount) =>
  new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
  }).format(Number(amount || 0));

const APPLIANCE_COLORS = [
  'bg-linear-to-r from-blue-700 to-blue-600',
  'bg-linear-to-r from-blue-600 to-blue-500',
  'bg-linear-to-r from-blue-500 to-sky-400',
  'bg-linear-to-r from-sky-500 to-cyan-400',
  'bg-linear-to-r from-cyan-500 to-cyan-400',
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const buildSmoothPath = (points) => {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const curr = points[i];
    const next = points[i + 1];
    const ctrlX = (curr.x + next.x) / 2;
    d += ` C ${ctrlX} ${curr.y}, ${ctrlX} ${next.y}, ${next.x} ${next.y}`;
  }
  return d;
};

const AdminDashboard = () => {
  const [requests, setRequests] = useState([]);
  const [payments, setPayments] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [loading, setLoading] = useState(true);
  const [animateCharts, setAnimateCharts] = useState(false);
  const [hoveredMonthIdx, setHoveredMonthIdx] = useState(null);

  useEffect(() => {
    const loadData = async ({ silent = false } = {}) => {
      if (!silent) setLoading(true);
      try {
        const [reqRes, payRes, techRes] = await Promise.all([
          api.get('/requests'),
          api.get('/admin/payments').catch(() => ({ data: [] })),
          api.get('/admin/technicians').catch(() => ({ data: [] })),
        ]);

        const rawReqs = Array.isArray(reqRes.data)
          ? reqRes.data
          : reqRes.data?.requests || [];
        const reqList = Array.from(
          new Map(rawReqs.map((r) => [r.request_id || r.id, r])).values()
        );

        const payList = Array.isArray(payRes.data)
          ? payRes.data
          : payRes.data?.payments || [];
        const techList = Array.isArray(techRes.data)
          ? techRes.data
          : techRes.data?.technicians || [];

        setRequests(reqList);
        setPayments(payList);
        setTechnicians(techList);
      } catch (err) {
        if (!silent) console.error('Error syncing dashboard data:', err);
      } finally {
        if (!silent) {
          setLoading(false);
          requestAnimationFrame(() => setAnimateCharts(true));
        }
      }
    };

    loadData();
    const timer = setInterval(() => loadData({ silent: true }), 20000);
    const onFocus = () => loadData({ silent: true });
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  const totalRevenue = payments.reduce(
    (sum, p) => sum + Number(p.amount_paid || 0),
    0
  );
  const verifiedPaymentsCount = payments.filter(
    (p) => Number(p.amount_paid || 0) > 0
  ).length;

  const totalRequests = requests.length;

  const activeQueueCount = requests.filter((r) =>
    ['Pending', 'Approved', 'Quoted', 'Quote Approved', 'Scheduled', 'In Progress'].includes(
      r.status
    )
  ).length;

  const completedRepairs = requests.filter((r) => r.status === 'Completed').length;

  const applianceCounts = requests.reduce((acc, r) => {
    const key = r.appliance_type || 'Other';
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  const applianceList = Object.entries(applianceCounts)
    .map(([appliance_type, count]) => ({ appliance_type, count }))
    .sort((a, b) => b.count - a.count);

  const totalAppliances = Math.max(
    applianceList.reduce((sum, item) => sum + Number(item.count || 0), 0),
    1
  );

  const monthlyMap = payments.reduce((acc, p) => {
    const paid = Number(p.amount_paid || 0);
    if (paid <= 0) return acc;
    const rawDate = p.payment_date || p.created_at;
    const d = rawDate ? new Date(rawDate) : new Date();
    const monthIndex = Number.isNaN(d.getTime()) ? new Date().getMonth() : d.getMonth();
    const label = MONTHS[monthIndex];
    acc[label] = (acc[label] || 0) + paid;
    return acc;
  }, {});

  const monthlyRevenue = MONTHS.filter((m) => monthlyMap[m] !== undefined).map((month) => ({
    month,
    total: monthlyMap[month],
  }));

  const maxMonthly = Math.max(...monthlyRevenue.map((m) => Number(m.total || 0)), 1);

  const currentYear = new Date().getFullYear();
  const yearlyWaveData = MONTHS.map((month, idx) => {
    const logged = requests.filter((r) => {
      const d = r.created_at ? new Date(r.created_at) : null;
      return (
        d &&
        !Number.isNaN(d.getTime()) &&
        d.getFullYear() === currentYear &&
        d.getMonth() === idx
      );
    }).length;

    const completed = requests.filter((r) => {
      const d = r.created_at ? new Date(r.created_at) : null;
      return (
        r.status === 'Completed' &&
        d &&
        !Number.isNaN(d.getTime()) &&
        d.getFullYear() === currentYear &&
        d.getMonth() === idx
      );
    }).length;

    return { month, logged, completed };
  });

  const maxWaveVal = Math.max(
    ...yearlyWaveData.flatMap((d) => [d.logged, d.completed]),
    4
  );

  const svgW = 760;
  const svgH = 210;
  const padL = 36;
  const padR = 16;
  const padT = 22;
  const padB = 28;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const loggedPoints = yearlyWaveData.map((d, i) => ({
    x: padL + (i / (MONTHS.length - 1)) * plotW,
    y: padT + plotH - (d.logged / maxWaveVal) * plotH,
    val: d.logged,
  }));

  const completedPoints = yearlyWaveData.map((d, i) => ({
    x: padL + (i / (MONTHS.length - 1)) * plotW,
    y: padT + plotH - (d.completed / maxWaveVal) * plotH,
    val: d.completed,
  }));

  const loggedLinePath = buildSmoothPath(loggedPoints);
  const loggedAreaPath = `${loggedLinePath} L ${loggedPoints[loggedPoints.length - 1].x} ${padT + plotH} L ${loggedPoints[0].x} ${padT + plotH} Z`;

  const completedLinePath = buildSmoothPath(completedPoints);
  const completedAreaPath = `${completedLinePath} L ${completedPoints[completedPoints.length - 1].x} ${padT + plotH} L ${completedPoints[0].x} ${padT + plotH} Z`;

  const technicianStats = useMemo(() => {
    const map = new Map();

    technicians.forEach((t) => {
      const id = t.user_id || t.technician_id;
      if (!id) return;
      map.set(String(id), {
        id: String(id),
        name: t.full_name || 'Technician',
        specialty: t.specialty || t.specialization || 'General Appliance Tech',
        activeCount: 0,
        completedCount: 0,
      });
    });

    requests.forEach((r) => {
      if (!r.technician_id && !r.technician_name) return;
      const key = r.technician_id ? String(r.technician_id) : r.technician_name;
      if (!map.has(key)) {
        map.set(key, {
          id: key,
          name: r.technician_name || 'Technician',
          specialty: 'General Appliance Tech',
          activeCount: 0,
          completedCount: 0,
        });
      }
      const entry = map.get(key);
      if (['Scheduled', 'In Progress'].includes(r.status)) {
        entry.activeCount += 1;
      } else if (r.status === 'Completed') {
        entry.completedCount += 1;
      }
    });

    return Array.from(map.values()).sort((a, b) => {
      if (a.activeCount !== b.activeCount) return a.activeCount - b.activeCount;
      return b.completedCount - a.completedCount;
    });
  }, [technicians, requests]);

  const kpiCards = [
    {
      label: 'Total Revenue',
      value: formatPHP(totalRevenue),
      sub: `${verifiedPaymentsCount} verified payment${verifiedPaymentsCount === 1 ? '' : 's'}`,
      icon: Wallet,
      iconBg: 'bg-blue-600 shadow-blue-600/20',
      subColor: 'text-blue-600',
      ringHover: 'hover:border-blue-300',
      to: '/admin/payments',
    },
    {
      label: 'Total Requests',
      value: totalRequests,
      sub: 'All logged repair tickets',
      icon: Wrench,
      iconBg: 'bg-cyan-500 shadow-cyan-500/20',
      subColor: 'text-cyan-600',
      ringHover: 'hover:border-cyan-300',
      to: '/admin/reports',
    },
    {
      label: 'Active & Pending',
      value: activeQueueCount,
      sub: 'Awaiting quote, dispatch, or repair',
      icon: Clock,
      iconBg: 'bg-amber-400 text-white shadow-amber-400/25',
      subColor: 'text-amber-600',
      ringHover: 'hover:border-amber-300',
      to: '/admin/requests',
    },
    {
      label: 'Completed Repairs',
      value: completedRepairs,
      sub: 'Closed doorstep visits',
      icon: CheckCircle2,
      iconBg: 'bg-emerald-500 shadow-emerald-500/20',
      subColor: 'text-emerald-600',
      ringHover: 'hover:border-emerald-300',
      to: '/admin/requests?status=Completed',
    },
  ];

  return (
    <Layout>
      <div className="mx-auto max-w-7xl space-y-6 selection:bg-cyan-100 selection:text-blue-950">
        {/* Top Welcome & Quick Report Shortcut */}
        <div
          className={`flex flex-wrap items-center justify-between gap-4 transition-all duration-500 ease-out ${
            animateCharts ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0'
          }`}
        >
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-950">
              Operations Overview
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Real-time repair tickets, technician schedule queue, and revenue metrics.
            </p>
          </div>

          <Link
            to="/admin/reports"
            className="inline-flex items-center gap-2 rounded-xl bg-linear-to-r from-blue-700 to-blue-500 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:from-blue-800 hover:to-blue-600"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Export Reports
          </Link>
        </div>

        {/* 4-Card KPI Grid */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {kpiCards.map((card, idx) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.label}
                to={card.to}
                style={{ transitionDelay: `${idx * 75}ms` }}
                className={`group flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-md ${
                  card.ringHover
                } ${
                  animateCharts ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'
                }`}
              >
                <div>
                  <p className="text-xs font-semibold text-slate-500">
                    {card.label}
                  </p>
                  <p className="mt-1.5 text-xl font-extrabold text-slate-950">
                    {loading ? '—' : card.value}
                  </p>
                  <p className={`mt-1 inline-flex items-center gap-1 text-xs font-semibold ${card.subColor}`}>
                    {card.sub}
                    <ArrowUpRight className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100" />
                  </p>
                </div>

                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm transition-transform duration-300 group-hover:scale-105 ${card.iconBg}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
              </Link>
            );
          })}
        </div>

        {/* Row 2: Monthly Revenue Bar Chart + Appliance Breakdown */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div
            style={{ transitionDelay: '240ms' }}
            className={`rounded-2xl border border-slate-100 bg-white p-6 shadow-sm transition-all duration-500 ease-out min-w-0 lg:col-span-7 ${
              animateCharts ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'
            }`}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-slate-950">
                  Monthly Revenue Collection
                </h3>
                <p className="text-xs text-slate-500">
                  Verified service fees collected per month
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="hidden items-center gap-1.5 text-xs font-bold text-blue-700 sm:inline-flex">
                  <span className="h-2.5 w-2.5 rounded-full bg-linear-to-t from-blue-700 to-blue-500" />
                  Peak Month
                </span>
                <span className="hidden items-center gap-1.5 text-xs font-bold text-cyan-600 sm:inline-flex">
                  <span className="h-2.5 w-2.5 rounded-full bg-linear-to-t from-cyan-500 to-cyan-400" />
                  Settled PHP
                </span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <BarChart3 className="h-4 w-4" />
                </div>
              </div>
            </div>

            <div className="mt-5 overflow-x-auto rounded-2xl border border-slate-100 bg-slate-50/60 p-4 sm:p-5">
              {monthlyRevenue.length > 0 ? (
                <div
                  style={{ minWidth: `${monthlyRevenue.length * 52}px` }}
                  className="relative flex h-52 items-end justify-between gap-2.5 border-b border-slate-200 pt-7 pb-1"
                >
                  <div className="pointer-events-none absolute inset-x-0 top-7 bottom-8 flex flex-col justify-between">
                    <div className="border-b border-dashed border-slate-200" />
                    <div className="border-b border-dashed border-slate-200" />
                    <div className="border-b border-dashed border-slate-200" />
                  </div>

                  {monthlyRevenue.map((item, idx) => {
                    const val = Number(item.total || 0);
                    const heightPct = animateCharts
                      ? Math.max(Math.round((val / maxMonthly) * 100), 10)
                      : 0;
                    const isPeak = val === maxMonthly;

                    return (
                      <div
                        key={item.month || idx}
                        className="group relative z-10 flex h-full min-w-10 flex-1 flex-col items-center justify-end gap-2"
                      >
                        <span
                          className={`text-xs font-extrabold tracking-tight transition-transform duration-200 group-hover:-translate-y-0.5 ${
                            isPeak
                              ? 'text-blue-700'
                              : 'text-slate-600 group-hover:text-cyan-600'
                          }`}
                        >
                          ₱{val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val.toLocaleString()}
                        </span>

                        <div className="flex h-36 w-full items-end justify-center">
                          <div
                            style={{
                              height: `${heightPct}%`,
                              transitionDelay: `${idx * 45}ms`,
                            }}
                            title={`${item.month}: ${formatPHP(val)}`}
                            className={`w-full max-w-7 rounded-t-lg transition-all duration-700 ease-out group-hover:brightness-110 ${
                              isPeak
                                ? 'bg-linear-to-t from-blue-700 to-blue-500 shadow-xs shadow-blue-600/20'
                                : 'bg-linear-to-t from-cyan-500 to-cyan-400'
                            }`}
                          />
                        </div>

                        <span
                          className={`text-xs font-bold transition-colors ${
                            isPeak
                              ? 'text-blue-700'
                              : 'text-slate-500 group-hover:text-cyan-700'
                          }`}
                        >
                          {item.month}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex h-52 items-center justify-center text-xs text-slate-500">
                  No payment records logged yet.
                </div>
              )}
            </div>
          </div>

          <div
            style={{ transitionDelay: '300ms' }}
            className={`flex min-w-0 flex-col justify-between rounded-2xl border border-slate-100 bg-white p-6 shadow-sm transition-all duration-500 ease-out lg:col-span-5 ${
              animateCharts ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'
            }`}
          >
            <div>
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-950">
                    Requests by Appliance
                  </h3>
                  <p className="text-xs text-slate-500">
                    Service demand across household units
                  </p>
                </div>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-50 text-cyan-600">
                  <PieChart className="h-4 w-4" />
                </div>
              </div>

              <div className="mt-6 space-y-4">
                {applianceList.length > 0 ? (
                  applianceList.map((item, idx) => {
                    const pct = Math.round(
                      (Number(item.count || 0) / totalAppliances) * 100
                    );
                    const barColor = APPLIANCE_COLORS[idx % APPLIANCE_COLORS.length];

                    return (
                      <div key={item.appliance_type} className="group space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-950">
                            {item.appliance_type}
                          </span>
                          <span className="font-semibold text-slate-500">
                            {item.count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            style={{
                              width: animateCharts ? `${pct}%` : '0%',
                              transitionDelay: `${idx * 80}ms`,
                            }}
                            className={`h-full rounded-full transition-all duration-700 ease-out group-hover:opacity-90 ${barColor}`}
                          />
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <p className="py-10 text-center text-xs text-slate-500">
                    No repair requests submitted yet.
                  </p>
                )}
              </div>
            </div>

            <div className="mt-6 border-t border-slate-100 pt-4">
              <Link
                to="/admin/requests"
                className="group inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 transition hover:text-cyan-600"
              >
                Open Full Repair Queue
                <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </Link>
            </div>
          </div>
        </div>

        {/* Row 3: Wave Area Graph */}
        <div
          style={{ transitionDelay: '360ms' }}
          className={`rounded-2xl border border-slate-100 bg-white p-6 shadow-sm transition-all duration-500 ease-out ${
            animateCharts ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h3 className="text-base font-extrabold text-slate-950">
                Service Volume Overview
              </h3>
              <p className="mt-0.5 text-xs font-semibold text-slate-500">
                <span className="font-bold text-cyan-600">
                  ({completedRepairs} completed)
                </span>{' '}
                out of {totalRequests} total tickets in {currentYear}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-bold text-slate-800">
              <span className="inline-flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />
                Logged Requests
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-cyan-500" />
                Completed Repairs
              </span>
              <div className="hidden h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 sm:flex">
                <TrendingUp className="h-4 w-4" />
              </div>
            </div>
          </div>

          <div className="mt-4 w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="h-56 w-full min-w-150 overflow-visible"
              onMouseLeave={() => setHoveredMonthIdx(null)}
            >
              <defs>
                <linearGradient id="loggedWaveGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#2563eb" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#2563eb" stopOpacity="0.0" />
                </linearGradient>
                <linearGradient id="completedWaveGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="#06b6d4" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
                const y = padT + plotH - ratio * plotH;
                const tickVal = Math.round(ratio * maxWaveVal);
                return (
                  <g key={idx}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={svgW - padR}
                      y2={y}
                      stroke="#e2e8f0"
                      strokeWidth="1"
                      strokeDasharray="4 4"
                    />
                    <text
                      x={padL - 10}
                      y={y + 3}
                      textAnchor="end"
                      className="fill-slate-400 text-xs font-semibold"
                    >
                      {tickVal}
                    </text>
                  </g>
                );
              })}

              <path d={loggedAreaPath} fill="url(#loggedWaveGrad)" />
              <path d={completedAreaPath} fill="url(#completedWaveGrad)" />

              <path
                d={completedLinePath}
                fill="none"
                stroke="#06b6d4"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <path
                d={loggedLinePath}
                fill="none"
                stroke="#2563eb"
                strokeWidth="3"
                strokeLinecap="round"
              />

              {hoveredMonthIdx !== null && (
                <line
                  x1={loggedPoints[hoveredMonthIdx].x}
                  y1={padT}
                  x2={loggedPoints[hoveredMonthIdx].x}
                  y2={padT + plotH}
                  stroke="#cbd5e1"
                  strokeWidth="1.5"
                  strokeDasharray="3 3"
                />
              )}

              {loggedPoints.map((pt, idx) => {
                const compPt = completedPoints[idx];
                const isHovered = hoveredMonthIdx === idx;
                const colWidth = plotW / MONTHS.length;

                return (
                  <g
                    key={yearlyWaveData[idx].month}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredMonthIdx(idx)}
                    onClick={() => setHoveredMonthIdx(idx)}
                  >
                    <rect
                      x={pt.x - colWidth / 2}
                      y={padT}
                      width={colWidth}
                      height={plotH + 24}
                      fill="transparent"
                    />

                    {compPt.val > 0 && (
                      <circle
                        cx={compPt.x}
                        cy={compPt.y}
                        r={isHovered ? '5' : '3.5'}
                        fill="#06b6d4"
                        stroke="#ffffff"
                        strokeWidth="2"
                        className="transition-all duration-150"
                      />
                    )}

                    {pt.val > 0 && (
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isHovered ? '5.5' : '4'}
                        fill="#2563eb"
                        stroke="#ffffff"
                        strokeWidth="2"
                        className="transition-all duration-150"
                      />
                    )}

                    <text
                      x={pt.x}
                      y={svgH - 4}
                      textAnchor="middle"
                      className={`text-xs font-bold transition-colors ${
                        isHovered ? 'fill-blue-900' : 'fill-slate-500'
                      }`}
                    >
                      {yearlyWaveData[idx].month}
                    </text>
                  </g>
                );
              })}

              {hoveredMonthIdx !== null && (() => {
                const item = yearlyWaveData[hoveredMonthIdx];
                const pt = loggedPoints[hoveredMonthIdx];
                const boxW = 128;
                const boxH = 44;
                const clampedX = Math.min(
                  Math.max(pt.x - boxW / 2, padL),
                  svgW - padR - boxW
                );
                const boxY = Math.max(Math.min(pt.y - boxH - 10, padT + plotH - boxH), 2);

                return (
                  <g className="pointer-events-none">
                    <rect
                      x={clampedX}
                      y={boxY}
                      width={boxW}
                      height={boxH}
                      rx="8"
                      fill="#172554"
                    />
                    <text
                      x={clampedX + 10}
                      y={boxY + 16}
                      fontSize="10"
                      fontWeight="700"
                      fill="#ffffff"
                    >
                      {item.month} {currentYear}
                    </text>
                    <text
                      x={clampedX + 10}
                      y={boxY + 32}
                      fontSize="10"
                      fontWeight="600"
                      fill="#67e8f9"
                    >
                      Logged: {item.logged} • Done: {item.completed}
                    </text>
                  </g>
                );
              })()}
            </svg>
          </div>
        </div>

        {/* Row 4: Recent Service Requests + Technician Dispatch Workload */}
        <div
          style={{ transitionDelay: '420ms' }}
          className={`grid grid-cols-1 gap-6 lg:grid-cols-12 transition-all duration-500 ease-out ${
            animateCharts ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'
          }`}
        >
          {/* Recent Repair Requests Table */}
          <div className="min-w-0 rounded-2xl border border-slate-100 bg-white p-6 shadow-sm lg:col-span-7">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-950">
                  Recent Service Requests
                </h3>
                <p className="text-xs text-slate-500">
                  Latest incoming appliance tickets requiring diagnosis or scheduling
                </p>
              </div>
              <Link
                to="/admin/requests"
                className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:border-cyan-300 hover:bg-white"
              >
                View All
              </Link>
            </div>

            <div className="mt-3 overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-100 text-xs font-bold text-slate-500">
                    <th className="py-3 pr-3">Ticket</th>
                    <th className="px-3 py-3">Customer</th>
                    <th className="px-3 py-3">Appliance</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="pl-3 py-3 text-right">Preferred Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {loading ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500">
                        Syncing dashboard records...
                      </td>
                    </tr>
                  ) : requests.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500">
                        No repair requests found.
                      </td>
                    </tr>
                  ) : (
                    requests.slice(0, 6).map((r) => (
                      <tr
                        key={r.request_id || r.id}
                        className="transition-colors hover:bg-slate-50/80"
                      >
                        <td className="py-3.5 pr-3 font-bold text-slate-950">
                          #{r.request_id || r.id}
                        </td>
                        <td className="px-3 py-3.5 font-semibold text-slate-900">
                          {r.customer_name || 'Customer'}
                        </td>
                        <td className="px-3 py-3.5 text-slate-600">{r.appliance_type}</td>
                        <td className="px-3 py-3.5">
                          <StatusBadge status={r.status} />
                        </td>
                        <td className="pl-3 py-3.5 text-right text-slate-500">
                          {r.preferred_date
                            ? new Date(r.preferred_date).toLocaleDateString()
                            : 'Flexible'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Technician Workload & Dispatch Ranking Table */}
          <div className="flex min-w-0 flex-col justify-between rounded-2xl border border-slate-100 bg-white p-6 shadow-sm lg:col-span-5">
            <div>
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-base font-extrabold text-slate-950">
                    Technician Dispatch Readiness
                  </h3>
                  <p className="text-xs text-slate-500">
                    Ranked by lowest active workload &amp; completed track record
                  </p>
                </div>
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <UserCheck className="h-4 w-4" />
                </div>
              </div>

              <div className="mt-3 overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-slate-100 text-xs font-bold text-slate-500">
                      <th className="py-3 pr-2">Technician</th>
                      <th className="px-2 py-3 text-center">Active</th>
                      <th className="px-2 py-3 text-center">Done</th>
                      <th className="pl-2 py-3 text-right">Load</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {loading ? (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-slate-500">
                          Loading technicians...
                        </td>
                      </tr>
                    ) : technicianStats.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-slate-500">
                          No technicians registered yet.
                        </td>
                      </tr>
                    ) : (
                      technicianStats.map((tech, idx) => {
                        const isRecommended = idx === 0 && tech.activeCount <= 1;
                        return (
                          <tr
                            key={tech.id}
                            className="transition-colors hover:bg-slate-50/80"
                          >
                            <td className="py-3 pr-2">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-slate-950">
                                  {tech.name}
                                </span>
                                {isRecommended && (
                                  <span className="rounded-md bg-cyan-50 px-1.5 py-0.5 text-xs font-bold text-cyan-700">
                                    Best Pick
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-500">{tech.specialty}</p>
                            </td>

                            <td className="px-2 py-3 text-center font-extrabold text-blue-600">
                              {tech.activeCount}
                            </td>

                            <td className="px-2 py-3 text-center font-extrabold text-cyan-600">
                              {tech.completedCount}
                            </td>

                            <td className="pl-2 py-3 text-right">
                              <span
                                className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                  tech.activeCount === 0
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : tech.activeCount <= 2
                                      ? 'bg-blue-50 text-blue-700'
                                      : 'bg-amber-50 text-amber-700'
                                }`}
                              >
                                {tech.activeCount === 0
                                  ? 'Available'
                                  : tech.activeCount <= 2
                                    ? 'Moderate'
                                    : 'Heavy Load'}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="mt-4 border-t border-slate-100 pt-3.5">
              <Link
                to="/admin/technicians"
                className="group inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 transition hover:text-cyan-600"
              >
                Manage Technician Roster
                <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default AdminDashboard;