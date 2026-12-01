import { useState, useEffect } from 'react';
import {
  Mail,
  CheckCircle2,
  Clock,
  MessageSquare,
  Star,
  Globe,
  EyeOff,
  Search,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Layout from '../../components/Layout';
import api from '../../api/axios';

const ManageInquiries = () => {
  const [inquiries, setInquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('Inquiry'); // 'Inquiry' | 'Feedback'
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchInquiries = async () => {
    setLoading(true);
    try {
      const res = await api.get('/inquiries');
      setInquiries(res.data || []);
    } catch (err) {
      console.error('Failed to fetch inquiries:', err);
      toast.error('Failed to load inbox.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInquiries();
  }, []);

  const updateInquiry = async (id, payload, successMsg) => {
    try {
      await api.put(`/inquiries/${id}`, payload);
      if (successMsg) toast.success(successMsg);
      fetchInquiries();
    } catch {
      toast.error('Failed to update record.');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/inquiries/${deleteTarget.inquiry_id}`);
      toast.success(`${deleteTarget.category || 'Inquiry'} deleted permanently.`);
      setDeleteTarget(null);
      fetchInquiries();
    } catch {
      toast.error('Failed to delete record.');
    } finally {
      setDeleting(false);
    }
  };

  const inquiryCount = inquiries.filter((i) => (i.category || 'Inquiry') === 'Inquiry').length;
  const feedbackCount = inquiries.filter((i) => i.category === 'Feedback').length;
  const publishedCount = inquiries.filter(
    (i) => i.category === 'Feedback' && Boolean(i.is_published)
  ).length;

  const filteredItems = inquiries.filter((item) => {
    const itemCategory = item.category || 'Inquiry';
    if (itemCategory !== activeTab) return false;
    if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const match =
        item.sender_name?.toLowerCase().includes(q) ||
        item.sender_email?.toLowerCase().includes(q) ||
        item.message?.toLowerCase().includes(q);
      if (!match) return false;
    }
    return true;
  });

  return (
    <Layout>
      <div className="mx-auto max-w-6xl space-y-6">
        {/* ── Header ────────────────────────────────────────────── */}
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-950">
              Inquiries & Feedback
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Respond to customer inquiries and curate feedback published on the public landing page.
            </p>
          </div>

          <div className="inline-flex items-center gap-2 self-start rounded-xl border border-blue-100 bg-blue-50/70 px-3.5 py-2 text-xs font-bold text-blue-700">
            <Globe className="h-4 w-4" />
            {publishedCount} Published on Landing Page
          </div>
        </div>

        {/* ── Sticky Tabs & Filter Bar ──────────────────────────── */}
        <div className="sticky top-17 z-10 -mx-4 bg-slate-50/95 px-4 py-2 backdrop-blur-xs sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('Inquiry')}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                  activeTab === 'Inquiry'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                <Mail className="h-3.5 w-3.5" />
                Inquiries
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] ${
                    activeTab === 'Inquiry'
                      ? 'bg-white/20 text-white'
                      : 'bg-white text-slate-700'
                  }`}
                >
                  {inquiryCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('Feedback')}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                  activeTab === 'Feedback'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                <MessageSquare className="h-3.5 w-3.5" />
                Feedback
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] ${
                    activeTab === 'Feedback'
                      ? 'bg-white/20 text-white'
                      : 'bg-white text-slate-700'
                  }`}
                >
                  {feedbackCount}
                </span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search sender or message..."
                  className="rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-8 text-xs text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-blue-600 focus:outline-none"
              >
                <option value="ALL">All Statuses</option>
                <option value="New">New</option>
                <option value="Replied">Replied</option>
                <option value="Resolved">Resolved</option>
              </select>
            </div>
          </div>
        </div>

        {/* ── Messages List ─────────────────────────────────────── */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          {loading ? (
            <p className="py-8 text-center text-xs text-slate-400">Loading messages...</p>
          ) : filteredItems.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">
              No {activeTab.toLowerCase()} records match the current filter.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredItems.map((inq) => {
                const isPublished = Boolean(inq.is_published);
                return (
                  <div
                    key={inq.inquiry_id}
                    className="flex flex-col justify-between gap-4 py-4 lg:flex-row lg:items-center"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold text-slate-950">
                          {inq.sender_name}
                        </span>
                        <span className="text-xs text-slate-400">{inq.sender_email}</span>

                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                            inq.status === 'New'
                              ? 'bg-amber-50 text-amber-700'
                              : inq.status === 'Replied'
                                ? 'bg-blue-50 text-blue-700'
                                : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {inq.status}
                        </span>

                        {activeTab === 'Feedback' && isPublished && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                            <Globe className="h-3 w-3" />
                            Published
                          </span>
                        )}
                      </div>

                      {activeTab === 'Feedback' && inq.rating && (
                        <div className="flex items-center gap-0.5">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <Star
                              key={n}
                              className={`h-3.5 w-3.5 ${
                                n <= inq.rating
                                  ? 'fill-amber-400 text-amber-400'
                                  : 'text-slate-200'
                              }`}
                            />
                          ))}
                        </div>
                      )}

                      <p className="text-xs leading-relaxed text-slate-600">{inq.message}</p>
                      <p className="text-[10px] text-slate-400">
                        <Clock className="mr-1 inline h-3 w-3" />
                        {new Date(inq.created_at).toLocaleString()}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {activeTab === 'Feedback' && (
                        <button
                          type="button"
                          onClick={() =>
                            updateInquiry(
                              inq.inquiry_id,
                              { is_published: !isPublished },
                              !isPublished
                                ? 'Published to landing page!'
                                : 'Removed from landing page.'
                            )
                          }
                          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                            isPublished
                              ? 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                              : 'bg-blue-600 text-white shadow-xs hover:bg-blue-700'
                          }`}
                        >
                          {isPublished ? (
                            <>
                              <EyeOff className="h-3.5 w-3.5" />
                              Unpublish
                            </>
                          ) : (
                            <>
                              <Globe className="h-3.5 w-3.5" />
                              Publish to Landing
                            </>
                          )}
                        </button>
                      )}

                      <a
                        href={`mailto:${inq.sender_email}?subject=Re: AUSE Appliance Service ${activeTab}`}
                        onClick={() => updateInquiry(inq.inquiry_id, { status: 'Replied' })}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50 px-3.5 py-2 text-xs font-bold text-blue-600 transition hover:bg-blue-100"
                      >
                        <Mail className="h-3.5 w-3.5" />
                        Reply
                      </a>

                      {inq.status !== 'Resolved' && (
                        <button
                          type="button"
                          onClick={() =>
                            updateInquiry(
                              inq.inquiry_id,
                              { status: 'Resolved' },
                              'Marked as resolved.'
                            )
                          }
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-700 transition hover:bg-emerald-100"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Resolve
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setDeleteTarget(inq)}
                        title="Delete"
                        className="rounded-xl p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* In-App Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          onClick={() => setDeleteTarget(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-slate-100 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-950">
                  Delete {deleteTarget.category || 'Inquiry'}?
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Are you sure you want to permanently delete this message from{' '}
                  <strong>{deleteTarget.sender_name}</strong>? This action cannot be undone.
                </p>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={confirmDelete}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-rose-700 disabled:opacity-60"
              >
                {deleting ? 'Deleting...' : 'Yes, Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
};

export default ManageInquiries;