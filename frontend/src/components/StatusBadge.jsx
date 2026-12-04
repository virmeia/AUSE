const STATUS_STYLES = {
  // Ticket Lifecycle Stages (Rounded-full pills with subtle distinct pastel hues & borders)
  Pending: 'bg-amber-50 text-amber-700 border-amber-200',
  Approved: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Quoted: 'bg-purple-50 text-purple-700 border-purple-200',
  'Quote Approved': 'bg-teal-50 text-teal-700 border-teal-200',
  'Quote Rejected': 'bg-orange-50 text-orange-700 border-orange-200',
  Scheduled: 'bg-sky-50 text-sky-700 border-sky-200',
  'In Progress': 'bg-cyan-50 text-cyan-700 border-cyan-300',
  Missed: 'bg-rose-50 text-rose-700 border-rose-200 ring-1 ring-rose-500/20',
  Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Cancelled: 'bg-rose-50 text-rose-600 border-rose-200',
  Rejected: 'bg-red-50 text-red-700 border-red-200',

  // Payment / Billing Statuses (Kept distinct if ever passed here)
  Paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Partial: 'bg-amber-50 text-amber-700 border-amber-200',
  Unpaid: 'bg-rose-50 text-rose-600 border-rose-200',
  Unbilled: 'bg-slate-100 text-slate-600 border-slate-200',
};

const StatusBadge = ({ status }) => {
  const label = status || 'Pending';
  const style = STATUS_STYLES[label] || 'bg-slate-100 text-slate-700 border-slate-200';

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold tracking-wide border whitespace-nowrap ${style}`}
    >
      {label}
    </span>
  );
};

export default StatusBadge;