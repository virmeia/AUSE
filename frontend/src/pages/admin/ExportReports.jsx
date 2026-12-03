import { useState, useEffect } from 'react';
import {
  FileBarChart2,
  Filter,
  RotateCcw,
  Download,
  FileText,
  Wrench,
  Loader2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Layout from '../../components/Layout';
import StatusBadge from '../../components/StatusBadge';
import api from '../../api/axios';

const MONTHS = [
  { value: '1', label: 'January' },
  { value: '2', label: 'February' },
  { value: '3', label: 'March' },
  { value: '4', label: 'April' },
  { value: '5', label: 'May' },
  { value: '6', label: 'June' },
  { value: '7', label: 'July' },
  { value: '8', label: 'August' },
  { value: '9', label: 'September' },
  { value: '10', label: 'October' },
  { value: '11', label: 'November' },
  { value: '12', label: 'December' },
];

const formatPHP = (val) =>
  `₱${Number(val || 0).toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const ExportReports = () => {
  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exportingPdf, setExportingPdf] = useState(false);

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedYear, setSelectedYear] = useState('ALL');
  const [selectedMonth, setSelectedMonth] = useState('ALL');
  const [billingStatus, setBillingStatus] = useState('ALL');

  const isCustomDateRange = Boolean(startDate || endDate);

  const currentYear = new Date().getFullYear();
  const yearOptions = Array.from(
    { length: Math.max(1, currentYear - 2026 + 1) },
    (_, idx) => String(2026 + idx)
  );

  const fetchReports = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (isCustomDateRange) {
        if (startDate) params.append('start_date', startDate);
        if (endDate) params.append('end_date', endDate);
      } else {
        if (selectedYear !== 'ALL') params.append('year', selectedYear);
        if (selectedMonth !== 'ALL') params.append('month', selectedMonth);
      }

      const { data } = await api.get(`/admin/reports?${params.toString()}`);
      setReportData(data);
    } catch {
      toast.error('Failed to load report data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startDate, endDate, selectedYear, selectedMonth]);

  const handleStartDateChange = (val) => {
    setStartDate(val);
    if (val) {
      setSelectedYear('ALL');
      setSelectedMonth('ALL');
    }
  };

  const handleEndDateChange = (val) => {
    setEndDate(val);
    if (val) {
      setSelectedYear('ALL');
      setSelectedMonth('ALL');
    }
  };

  const handleResetFilters = () => {
    setStartDate('');
    setEndDate('');
    setSelectedYear('ALL');
    setSelectedMonth('ALL');
    setBillingStatus('ALL');
  };

  // Client-side filtering (respects custom date range override)
  const rawRows = reportData?.reportRows || [];
  const reportRows = rawRows.filter((row) => {
    const parsed = row.date_requested ? new Date(row.date_requested) : null;
    const validDate = parsed && !Number.isNaN(parsed.getTime());

    if (isCustomDateRange && validDate) {
      const rowYmd = parsed.toISOString().split('T')[0];
      if (startDate && rowYmd < startDate) return false;
      if (endDate && rowYmd > endDate) return false;
    } else if (!isCustomDateRange && validDate) {
      if (selectedYear !== 'ALL' && String(parsed.getFullYear()) !== selectedYear) {
        return false;
      }
      if (selectedMonth !== 'ALL' && String(parsed.getMonth() + 1) !== selectedMonth) {
        return false;
      }
    }

    if (billingStatus !== 'ALL' && (row.billing_status || 'Unbilled') !== billingStatus) {
      return false;
    }
    return true;
  });

  // Live totals for the Quoted / Settled / Outstanding bar
  const totalQuoted = reportRows.reduce((sum, r) => sum + Number(r.quoted_fee || 0), 0);
  const totalSettled = reportRows.reduce((sum, r) => sum + Number(r.settled_amount || 0), 0);
  const totalOutstanding = reportRows.reduce(
    (sum, r) => sum + Number(r.remaining_balance || 0),
    0
  );

  const getDateSuffix = () => {
    if (isCustomDateRange) {
      return `${startDate || 'start'}_to_${endDate || 'today'}`;
    }
    const monthLabel =
      selectedMonth !== 'ALL'
        ? MONTHS.find((m) => m.value === selectedMonth)?.label || selectedMonth
        : '';

    return (
      [selectedYear !== 'ALL' ? selectedYear : '', monthLabel].filter(Boolean).join('_') ||
      new Date().toISOString().split('T')[0]
    );
  };

  const handleExportCSV = () => {
    if (reportRows.length === 0)
      return toast.error('No records available for the selected range.');

    const headers = [
      'Ticket Reference',
      'Date Requested',
      'Client Full Name',
      'Client Contact',
      'Appliance Category',
      'Unit Model',
      'Repair Stage',
      'Quoted Fee (PHP)',
      'Settled Amount (PHP)',
      'Remaining Balance (PHP)',
      'Payment Channel',
      'Billing Status',
    ];

    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;

    const csvContent = [
      headers.join(','),
      ...reportRows.map((r) =>
        [
          `#${r.ticket_reference}`,
          r.date_requested,
          r.client_full_name,
          r.client_contact || 'N/A',
          r.appliance_category,
          r.unit_model,
          r.repair_stage,
          Number(r.quoted_fee || 0).toFixed(2),
          Number(r.settled_amount || 0).toFixed(2),
          Number(r.remaining_balance || 0).toFixed(2),
          r.payment_channel,
          r.billing_status,
        ]
          .map(escapeCsv)
          .join(',')
      ),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.setAttribute('download', `AUSE_Service_Report_${getDateSuffix()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success('CSV Report downloaded!');
  };

  const handleExportPDF = async () => {
    if (reportRows.length === 0) {
      return toast.error('No records available for the selected filter.');
    }

    setExportingPdf(true);
    try {
      const params = new URLSearchParams();
      if (isCustomDateRange) {
        if (startDate) params.append('start_date', startDate);
        if (endDate) params.append('end_date', endDate);
      } else {
        if (selectedYear !== 'ALL') params.append('year', selectedYear);
        if (selectedMonth !== 'ALL') params.append('month', selectedMonth);
      }
      if (billingStatus !== 'ALL') params.append('billing_status', billingStatus);

      const response = await api.get(`/admin/reports/pdf?${params.toString()}`, {
        responseType: 'blob',
      });

      const url = window.URL.createObjectURL(
        new Blob([response.data], { type: 'application/pdf' })
      );
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `AUSE_Service_Report_${getDateSuffix()}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success('PDF Report downloaded!');
    } catch {
      toast.error('Failed to download PDF report.');
    } finally {
      setExportingPdf(false);
    }
  };

  const hasFilters =
    isCustomDateRange ||
    selectedYear !== 'ALL' ||
    selectedMonth !== 'ALL' ||
    billingStatus !== 'ALL';

  return (
    <Layout>
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <FileBarChart2 className="h-5 w-5" />
              </div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
                Reports &amp; Export
              </h1>
            </div>
            <p className="ml-11 mt-1 text-sm text-slate-500">
              Filterable consolidated service and billing records. Export as CSV or PDF.
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2.5">
            <button
              onClick={handleExportCSV}
              className="inline-flex items-center gap-2 rounded-xl bg-linear-to-r from-blue-700 to-blue-500 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:from-blue-800 hover:to-blue-600"
            >
              <Download className="h-4 w-4" />
              Export CSV
            </button>
            <button
              onClick={handleExportPDF}
              disabled={exportingPdf}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-900 shadow-sm transition hover:border-blue-300 hover:bg-slate-50 disabled:opacity-60"
            >
              <FileText className="h-4 w-4 text-rose-600" />
              {exportingPdf ? 'Generating PDF...' : 'Export PDF'}
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="no-print flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500 sm:mr-2 sm:self-center">
            <Filter className="h-4 w-4 text-blue-600" />
            Filter:
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-500">
              Year
            </label>
            <select
              value={selectedYear}
              disabled={isCustomDateRange}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
            >
              <option value="ALL">All Years</option>
              {yearOptions.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-500">
              Month
            </label>
            <select
              value={selectedMonth}
              disabled={isCustomDateRange}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
            >
              <option value="ALL">All Months</option>
              {MONTHS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-500">
              Billing Status
            </label>
            <select
              value={billingStatus}
              onChange={(e) => setBillingStatus(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
            >
              <option value="ALL">All</option>
              <option value="Paid">Paid</option>
              <option value="Partial">Partial</option>
              <option value="Unpaid">Unpaid</option>
              <option value="Unbilled">Unbilled</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-500">
              From Date
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => handleStartDateChange(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-700 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-500">
              To Date
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => handleEndDateChange(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-700 focus:border-blue-600 focus:outline-none"
            />
          </div>

          {hasFilters && (
            <button
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          )}

          <span className="ml-auto self-center text-xs text-slate-400">
            {!loading && `${reportRows.length} records`}
          </span>
        </div>

        {/* Report Table Card with Restored Quoted / Settled / Outstanding Strip */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-6 py-4">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Wrench className="h-4 w-4 text-blue-600" />
              Consolidated Service &amp; Billing Report
            </div>
            <span className="text-xs text-slate-400">
              Joined across Repair Requests, Clients &amp; Payments
            </span>
          </div>

          {/* Quoted / Settled / Outstanding Summary Strip */}
          <div className="grid grid-cols-1 divide-y divide-slate-200 border-b border-slate-200 bg-slate-50/40 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <div className="px-6 py-4">
              <p className="text-xs font-medium text-slate-500">Quoted</p>
              <p className="mt-1 text-base font-extrabold text-slate-950">
                {loading ? '—' : formatPHP(totalQuoted)}
              </p>
            </div>
            <div className="px-6 py-4">
              <p className="text-xs font-medium text-slate-500">Settled</p>
              <p className="mt-1 text-base font-extrabold text-emerald-600">
                {loading ? '—' : formatPHP(totalSettled)}
              </p>
            </div>
            <div className="px-6 py-4">
              <p className="text-xs font-medium text-slate-500">Outstanding</p>
              <p className="mt-1 text-base font-extrabold text-amber-600">
                {loading ? '—' : formatPHP(totalOutstanding)}
              </p>
            </div>
          </div>

          {loading ? (
            <div className="flex h-52 items-center justify-center">
              <Loader2 className="h-7 w-7 animate-spin text-blue-600" />
            </div>
          ) : reportRows.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-14">
              <FileBarChart2 className="h-10 w-10 text-slate-200" />
              <p className="text-sm text-slate-400">No records match the selected filter.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3.5">Ticket Ref</th>
                    <th className="px-4 py-3.5">Date</th>
                    <th className="px-4 py-3.5">Client Name</th>
                    <th className="px-4 py-3.5">Appliance</th>
                    <th className="px-4 py-3.5">Stage</th>
                    <th className="px-4 py-3.5">Quoted Fee</th>
                    <th className="px-4 py-3.5">Settled</th>
                    <th className="px-4 py-3.5">Billing</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reportRows.map((row) => (
                    <tr key={row.ticket_reference} className="transition hover:bg-blue-50/30">
                      <td className="px-4 py-3 font-bold text-blue-700">
                        #{row.ticket_reference}
                      </td>
                      <td className="px-4 py-3 text-slate-500">{row.date_requested}</td>
                      <td className="px-4 py-3 font-medium text-slate-800">
                        {row.client_full_name}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{row.appliance_category}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={row.repair_stage} />
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        ₱{Number(row.quoted_fee || 0).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 font-semibold text-emerald-600">
                        ₱{Number(row.settled_amount || 0).toLocaleString()}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-lg border px-2.5 py-0.5 text-[11px] font-bold ${
                            row.billing_status === 'Paid'
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : row.billing_status === 'Partial'
                                ? 'border-amber-200 bg-amber-50 text-amber-700'
                                : row.billing_status === 'Unpaid'
                                  ? 'border-rose-200 bg-rose-50 text-rose-600'
                                  : 'border-slate-200 bg-slate-100 text-slate-600'
                          }`}
                        >
                          {row.billing_status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
};

export default ExportReports;