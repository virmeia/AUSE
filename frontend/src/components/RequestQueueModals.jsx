import { useState, useEffect } from 'react';
import {
  XCircle,
  Plus,
  Trash2,
  GripVertical,
  AlertTriangle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axios';

/* ══════════════════════════════════════════════════════════════
   1. SUPPORTED APPLIANCE TYPES MODAL
   ══════════════════════════════════════════════════════════════ */
export const ApplianceCategoriesModal = ({ isOpen, onClose }) => {
  const [categories, setCategories] = useState([]);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [deleteCategoryTarget, setDeleteCategoryTarget] = useState(null);
  const [deletingCategory, setDeletingCategory] = useState(false);
  const [savingCategories, setSavingCategories] = useState(false);
  const [hasCategoryChanges, setHasCategoryChanges] = useState(false);
  const [confirmDiscardCategories, setConfirmDiscardCategories] = useState(false);
  const [draggedIndex, setDraggedIndex] = useState(null);

  const fetchCategories = async () => {
    setLoadingCategories(true);
    try {
      const { data } = await api.get('/services?all=1');
      setCategories(Array.isArray(data) ? data : []);
      setHasCategoryChanges(false);
    } catch {
      toast.error('Failed to load appliance categories.');
    } finally {
      setLoadingCategories(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return undefined;
    setConfirmDiscardCategories(false);
    setDeleteCategoryTarget(null);
    setNewCategoryName('');
    setDraggedIndex(null);
    fetchCategories();
  }, [isOpen]);

  const forceClose = () => {
    setDeleteCategoryTarget(null);
    setConfirmDiscardCategories(false);
    setHasCategoryChanges(false);
    setNewCategoryName('');
    setDraggedIndex(null);
    onClose?.();
  };

  const requestClose = () => {
    if (savingCategories || deletingCategory) return;
    if (hasCategoryChanges) {
      setConfirmDiscardCategories(true);
      return;
    }
    forceClose();
  };

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') requestClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, hasCategoryChanges, savingCategories, deletingCategory]);

  if (!isOpen) return null;

  const handleAddCategory = (e) => {
    e.preventDefault();
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;

    const alreadyExists = categories.some(
      (c) => c.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (alreadyExists) {
      return toast.error('That appliance category already exists.');
    }

    setCategories((prev) => [
      ...prev,
      {
        category_id: `temp-${Date.now()}`,
        name: trimmed,
        is_available: 1,
        isNew: true,
      },
    ]);
    setNewCategoryName('');
    setHasCategoryChanges(true);
  };

  const handleToggleCategory = (cat) => {
    setCategories((prev) =>
      prev.map((c) =>
        c.category_id === cat.category_id
          ? { ...c, is_available: c.is_available ? 0 : 1 }
          : c
      )
    );
    setHasCategoryChanges(true);
  };

  const handleDropCategory = (targetIndex) => {
    if (draggedIndex === null || draggedIndex === targetIndex) {
      setDraggedIndex(null);
      return;
    }
    const nextList = [...categories];
    const [moved] = nextList.splice(draggedIndex, 1);
    nextList.splice(targetIndex, 0, moved);
    setCategories(nextList);
    setDraggedIndex(null);
    setHasCategoryChanges(true);
  };

  const handleSaveCategories = async () => {
    if (!hasCategoryChanges) return;
    setSavingCategories(true);
    try {
      const { data } = await api.put('/services/sync', { categories });
      toast.success(data?.message || 'Appliance types saved!');
      setConfirmDiscardCategories(false);
      await fetchCategories();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save appliance types.');
    } finally {
      setSavingCategories(false);
    }
  };

  const confirmDeleteCategory = async () => {
    if (!deleteCategoryTarget) return;

    if (deleteCategoryTarget.isNew) {
      setCategories((prev) =>
        prev.filter((c) => c.category_id !== deleteCategoryTarget.category_id)
      );
      setDeleteCategoryTarget(null);
      return;
    }

    setDeletingCategory(true);
    try {
      const { data } = await api.delete(`/services/${deleteCategoryTarget.category_id}`);
      toast.success(data?.message || `${deleteCategoryTarget.name} removed.`);
      setCategories((prev) =>
        prev.filter((c) => c.category_id !== deleteCategoryTarget.category_id)
      );
      setDeleteCategoryTarget(null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to remove appliance type.');
    } finally {
      setDeletingCategory(false);
    }
  };

  return (
    <div
      onClick={requestClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="appliance-types-title"
        className="w-full max-w-md rounded-3xl border border-slate-100 bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
          <div>
            <h3
              id="appliance-types-title"
              className="text-base font-extrabold text-slate-950"
            >
              Supported Appliance Types
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Add, drag to reorder, toggle visibility, or remove booking options.
            </p>
          </div>
          <button
            type="button"
            onClick={requestClose}
            aria-label="Close"
            className="text-slate-400 hover:text-slate-900"
          >
            <XCircle className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleAddCategory} className="mt-4 flex gap-2">
          <input
            type="text"
            value={newCategoryName}
            onChange={(e) => setNewCategoryName(e.target.value)}
            placeholder="e.g., Induction Cooker / Range Hood"
            className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
          />
          <button
            type="submit"
            disabled={!newCategoryName.trim()}
            className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white shadow-2xs transition hover:bg-blue-700 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </button>
        </form>

        {confirmDiscardCategories && (
          <div className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs">
            <p className="font-bold text-amber-900">Discard unsaved appliance changes?</p>
            <p className="mt-0.5 text-xs text-amber-800">
              You have unsaved edits to the booking dropdown list.
            </p>
            <div className="mt-2.5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDiscardCategories(false)}
                className="rounded-lg border border-amber-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Keep Editing
              </button>
              <button
                type="button"
                onClick={forceClose}
                className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white shadow-2xs hover:bg-amber-700"
              >
                Discard
              </button>
            </div>
          </div>
        )}

        {deleteCategoryTarget && (
          <div className="mt-3 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs">
            <p className="font-bold text-rose-900">
              Remove &ldquo;{deleteCategoryTarget.name}&rdquo;?
            </p>
            <p className="mt-0.5 text-xs text-rose-700">
              This will permanently remove this option from the booking dropdown.
            </p>
            <div className="mt-2.5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteCategoryTarget(null)}
                className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingCategory}
                onClick={confirmDeleteCategory}
                className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white shadow-2xs hover:bg-rose-700 disabled:opacity-60"
              >
                {deletingCategory ? 'Removing...' : 'Yes, Remove'}
              </button>
            </div>
          </div>
        )}

        <div className="mt-4 max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-2xl border border-slate-100">
          {loadingCategories ? (
            <p className="py-6 text-center text-xs text-slate-400">
              Loading appliance list...
            </p>
          ) : categories.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              No appliance categories found.
            </p>
          ) : (
            categories.map((cat, idx) => {
              const isActive = Boolean(cat.is_available);
              const isDragging = draggedIndex === idx;
              return (
                <div
                  key={cat.category_id}
                  draggable={!savingCategories}
                  onDragStart={() => setDraggedIndex(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleDropCategory(idx)}
                  onDragEnd={() => setDraggedIndex(null)}
                  title="Drag to reorder"
                  className={`flex cursor-grab items-center justify-between gap-2 px-3.5 py-2.5 text-xs transition active:cursor-grabbing ${
                    isDragging ? 'bg-blue-50/80 opacity-60' : 'hover:bg-slate-50/80'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <GripVertical className="h-4 w-4 shrink-0 text-slate-300" />
                    <span className="w-4 shrink-0 text-xs font-bold text-slate-400">
                      {idx + 1}.
                    </span>
                    <span
                      className={`truncate font-semibold ${
                        isActive ? 'text-slate-900' : 'text-slate-400 line-through'
                      }`}
                    >
                      {cat.name}
                    </span>
                    {cat.isNew && (
                      <span className="shrink-0 rounded bg-blue-50 px-1.5 py-0.5 text-xs font-bold text-blue-600">
                        New
                      </span>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleToggleCategory(cat)}
                      className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                        isActive
                          ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                          : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                      }`}
                    >
                      {isActive ? 'Active' : 'Hidden'}
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeleteCategoryTarget(cat)}
                      title={`Remove ${cat.name}`}
                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Actions */}
        <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
          <span className="text-xs font-medium text-slate-400">
            {hasCategoryChanges ? 'Unsaved changes' : 'All changes saved'}
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={requestClose}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!hasCategoryChanges || savingCategories}
              onClick={handleSaveCategories}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-2xs transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {savingCategories ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ══════════════════════════════════════════════════════════════
   2. ACTION GUARD CONFIRMATION MODAL
   ══════════════════════════════════════════════════════════════ */
const GUARD_TONES = {
  warn: { box: 'bg-amber-100 text-amber-600', btn: 'bg-amber-600 hover:bg-amber-700' },
  info: { box: 'bg-blue-100 text-blue-600', btn: 'bg-blue-600 hover:bg-blue-700' },
};

export const ActionGuardModal = ({ info, onClose, onConfirm }) => {
  useEffect(() => {
    if (!info) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [info, onClose]);

  if (!info) return null;
  const tone = GUARD_TONES[info.tone] || GUARD_TONES.warn;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="guard-title"
        aria-describedby="guard-desc"
        className="w-full max-w-md rounded-3xl border border-slate-100 bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start gap-3.5">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${tone.box}`}
          >
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h3 id="guard-title" className="text-base font-extrabold text-slate-950">
              {info.title}
            </h3>
            <p id="guard-desc" className="mt-1.5 text-sm leading-relaxed text-slate-600">
              {info.body}
            </p>
          </div>
        </div>

        {info.summary && (
          <dl className="mt-4 divide-y divide-slate-100 rounded-xl bg-slate-50 px-3.5 text-sm">
            {info.summary.map(([label, value]) => (
              <div key={label} className="flex items-center justify-between py-2.5">
                <dt className="font-semibold text-slate-600">{label}</dt>
                <dd className="font-extrabold text-slate-950">{value}</dd>
              </div>
            ))}
          </dl>
        )}

        <div className="mt-5 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            type="button"
            autoFocus
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
          >
            Go back
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`rounded-xl px-4 py-2.5 text-sm font-bold text-white transition ${tone.btn}`}
          >
            {info.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};