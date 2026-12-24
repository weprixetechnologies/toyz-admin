'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { adminApi, getAdminToken } from '@/lib/api';
import toast from 'react-hot-toast';
import {
  MessageSquareQuote,
  Plus,
  Save,
  RefreshCw,
  PencilLine,
  Trash2,
  Eye,
  EyeOff,
  ArrowUp,
  ArrowDown,
  Upload,
  Star,
  X,
  ExternalLink,
} from 'lucide-react';

const EMPTY_FORM = {
  author_name: '',
  author_role: '',
  avatar_url: '',
  quote: '',
  rating: 5,
  sort_order: 0,
  is_active: true,
};

export default function AdminHomepageReviewsPage() {
  const [section, setSection] = useState({
    enabled: true,
    subtitle: 'TESTIMONIALS',
    title: 'VOICES OF OUR CUSTOMERS',
  });
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingSection, setSavingSection] = useState(false);

  // Add/Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingReview, setEditingReview] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [savingReview, setSavingReview] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [reordering, setReordering] = useState(false);
  const avatarInputRef = useRef(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.get('/homepage-reviews/admin', {}, { skipCache: true });
      if (res.success && res.data) {
        if (res.data.section) setSection(res.data.section);
        setReviews(Array.isArray(res.data.reviews) ? res.data.reviews : []);
      } else {
        toast.error(res.message || 'Failed to load homepage reviews');
      }
    } catch (err) {
      toast.error(err.message || 'Error loading homepage reviews');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveSection = async (e) => {
    e.preventDefault();
    if (!section.title.trim()) {
      toast.error('Section title is required.');
      return;
    }
    setSavingSection(true);
    try {
      const res = await adminApi.put('/homepage-reviews/admin/section', {
        enabled: section.enabled,
        subtitle: section.subtitle.trim(),
        title: section.title.trim(),
      });
      if (res.success && res.data?.section) {
        setSection(res.data.section);
        toast.success('Section heading & visibility saved!');
      } else {
        toast.error(res.message || 'Failed to save section settings');
      }
    } catch (err) {
      toast.error(err.message || 'Error saving section settings');
    } finally {
      setSavingSection(false);
    }
  };

  const openCreateModal = () => {
    setEditingReview(null);
    setForm({ ...EMPTY_FORM, sort_order: reviews.length + 1 });
    setModalOpen(true);
  };

  const openEditModal = (rev) => {
    setEditingReview(rev);
    setForm({
      author_name: rev.author_name || '',
      author_role: rev.author_role || '',
      avatar_url: rev.avatar_url || '',
      quote: rev.quote || '',
      rating: rev.rating || 5,
      sort_order: rev.sort_order ?? 0,
      is_active: Boolean(rev.is_active),
    });
    setModalOpen(true);
  };

  const handleAvatarUpload = async (file) => {
    if (!file || !file.type.startsWith('image/')) {
      toast.error('Please select an image file.');
      return;
    }
    setUploadingAvatar(true);
    try {
      const formData = new FormData();
      formData.append('avatar', file);
      const token = getAdminToken();
      const response = await fetch(`${adminApi.baseURL}/homepage-reviews/admin/upload-avatar`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok && data.success && data.data?.avatar_url) {
        setForm((prev) => ({ ...prev, avatar_url: data.data.avatar_url }));
        toast.success('Avatar uploaded & compressed to AVIF!');
      } else {
        toast.error(data.message || 'Avatar upload failed');
      }
    } catch (err) {
      toast.error(err.message || 'Avatar upload failed');
    } finally {
      setUploadingAvatar(false);
      if (avatarInputRef.current) avatarInputRef.current.value = '';
    }
  };

  const handleSaveReview = async (e) => {
    e.preventDefault();
    if (!form.author_name.trim() || !form.quote.trim()) {
      toast.error('Reviewer name and quote text are required.');
      return;
    }

    setSavingReview(true);
    try {
      const payload = {
        author_name: form.author_name.trim(),
        author_role: form.author_role.trim() || null,
        avatar_url: form.avatar_url.trim() || null,
        quote: form.quote.trim(),
        rating: Number(form.rating) || 5,
        sort_order: parseInt(form.sort_order, 10) || 0,
        is_active: form.is_active ? 1 : 0,
      };

      const res = editingReview
        ? await adminApi.put(`/homepage-reviews/admin/${editingReview.id}`, payload)
        : await adminApi.post('/homepage-reviews/admin', payload);

      if (res.success) {
        toast.success(editingReview ? 'Review updated!' : 'Review added!');
        setModalOpen(false);
        await loadData();
      } else {
        toast.error(res.message || 'Failed to save review');
      }
    } catch (err) {
      toast.error(err.message || 'Error saving review');
    } finally {
      setSavingReview(false);
    }
  };

  const handleToggleActive = async (rev) => {
    try {
      const next = rev.is_active ? 0 : 1;
      const res = await adminApi.put(`/homepage-reviews/admin/${rev.id}`, { is_active: next });
      if (res.success) {
        toast.success(next ? 'Review visible on homepage' : 'Review hidden');
        await loadData();
      } else {
        toast.error(res.message || 'Failed to update status');
      }
    } catch (err) {
      toast.error(err.message || 'Failed to update status');
    }
  };

  const handleDelete = async (rev) => {
    if (!confirm(`Delete review from "${rev.author_name}"?`)) return;
    try {
      const res = await adminApi.delete(`/homepage-reviews/admin/${rev.id}`);
      if (res.success) {
        toast.success('Review deleted');
        await loadData();
      } else {
        toast.error(res.message || 'Failed to delete review');
      }
    } catch (err) {
      toast.error(err.message || 'Error deleting review');
    }
  };

  const handleMove = async (index, direction) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= reviews.length) return;
    const current = reviews[index];
    const swapWith = reviews[targetIdx];
    const orderA = current.sort_order ?? index;
    const orderB = swapWith.sort_order ?? targetIdx;

    const items =
      orderA === orderB
        ? [
            { id: current.id, sort_order: targetIdx },
            { id: swapWith.id, sort_order: index },
          ]
        : [
            { id: current.id, sort_order: orderB },
            { id: swapWith.id, sort_order: orderA },
          ];

    setReordering(true);
    try {
      const res = await adminApi.put('/homepage-reviews/admin/reorder', { items });
      if (res.success) {
        await loadData();
      } else {
        toast.error(res.message || 'Failed to reorder reviews');
      }
    } catch (err) {
      toast.error(err.message || 'Error reordering reviews');
    } finally {
      setReordering(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto py-16 flex flex-col items-center justify-center gap-3 text-slate-500 text-sm">
        <RefreshCw className="w-6 h-6 motion-safe:animate-spin text-sky-600" aria-hidden="true" />
        <span>Loading homepage reviews...</span>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-16">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 shrink-0">
            <MessageSquareQuote className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">
              Homepage Reviews &amp; Testimonials
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Customize the dark fanned testimonials section heading (title &amp; subtitle) and
              manage customer reviews displayed on the homepage.
            </p>
          </div>
        </div>

        <a
          href="http://localhost:3000"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 transition-colors self-start sm:self-center shrink-0"
        >
          <span>View Homepage</span>
          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
        </a>
      </div>

      {/* Section Title & Subtitle Settings */}
      <form
        onSubmit={handleSaveSection}
        className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm"
      >
        <div className="p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Section Heading Settings</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                These control the uppercase eyebrow subtitle and bold display title on the homepage
                testimonials section only.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl">
              <input
                type="checkbox"
                checked={section.enabled}
                onChange={(e) => setSection((prev) => ({ ...prev, enabled: e.target.checked }))}
                className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
              />
              <span>Show section on homepage</span>
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                Section Subtitle (Eyebrow)
              </span>
              <input
                type="text"
                value={section.subtitle}
                onChange={(e) => setSection((prev) => ({ ...prev, subtitle: e.target.value }))}
                placeholder="TESTIMONIALS"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                Section Title <span className="text-rose-500">*</span>
              </span>
              <input
                type="text"
                value={section.title}
                onChange={(e) => setSection((prev) => ({ ...prev, title: e.target.value }))}
                placeholder="VOICES OF OUR CUSTOMERS"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
              />
            </label>
          </div>

          {/* Live Heading Preview */}
          <div className="rounded-2xl bg-[#0B0B0D] px-6 py-8 text-center border border-slate-800">
            <p className="text-[11px] font-extrabold tracking-[0.24em] uppercase text-[#F51F2D]">
              {section.subtitle || 'TESTIMONIALS'}
            </p>
            <p className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white mt-2">
              {section.title || 'VOICES OF OUR CUSTOMERS'}
            </p>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingSection}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white disabled:opacity-50 transition-colors shadow-sm"
            >
              {savingSection ? (
                <RefreshCw className="w-3.5 h-3.5 motion-safe:animate-spin" aria-hidden="true" />
              ) : (
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{savingSection ? 'Saving...' : 'Save Section Settings'}</span>
            </button>
          </div>
        </div>
      </form>

      {/* Reviews List */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Reviews ({reviews.length})
            </h2>
            <p className="text-xs text-slate-500">
              Add 3–5+ reviews for the best fanned card carousel effect on the homepage.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadData}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loading ? 'motion-safe:animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white transition-colors"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add Review</span>
            </button>
          </div>
        </div>

        {reviews.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">
            No homepage reviews yet. Click <strong>Add Review</strong> to create your first testimonial.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {reviews.map((rev, idx) => (
              <article
                key={rev.id}
                className={`p-5 flex flex-col sm:flex-row sm:items-start gap-4 ${
                  rev.is_active ? 'bg-white' : 'bg-slate-50/70 opacity-75'
                }`}
              >
                {/* Avatar */}
                <div className="w-12 h-12 rounded-xl overflow-hidden bg-slate-200 shrink-0 flex items-center justify-center font-bold text-slate-600 text-sm">
                  {rev.avatar_url ? (
                    <img
                      src={rev.avatar_url}
                      alt={rev.author_name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span>{(rev.author_name || 'R').slice(0, 2).toUpperCase()}</span>
                  )}
                </div>

                {/* Body */}
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-slate-900">{rev.author_name}</span>
                    {rev.author_role && (
                      <span className="text-xs text-slate-500 italic">— {rev.author_role}</span>
                    )}
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        rev.is_active
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {rev.is_active ? 'Visible' : 'Hidden'}
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-amber-500 text-xs font-bold">
                      <Star className="w-3 h-3 fill-current" aria-hidden="true" />
                      {rev.rating || 5}
                    </span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">&ldquo;{rev.quote}&rdquo;</p>
                </div>

                {/* Controls */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleMove(idx, -1)}
                    disabled={idx === 0 || reordering}
                    title="Move up"
                    className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                  >
                    <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMove(idx, 1)}
                    disabled={idx === reviews.length - 1 || reordering}
                    title="Move down"
                    className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                  >
                    <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleActive(rev)}
                    title={rev.is_active ? 'Hide review' : 'Show review'}
                    className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                  >
                    {rev.is_active ? (
                      <Eye className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                    ) : (
                      <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(rev)}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold"
                  >
                    <PencilLine className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(rev)}
                    title="Delete review"
                    className="p-2 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Add / Edit Review Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="review-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h2 id="review-modal-title" className="text-base font-extrabold text-slate-900">
                {editingReview ? 'Edit Review' : 'Add Homepage Review'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSaveReview} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="text-xs font-bold text-slate-700">
                    Reviewer Name <span className="text-rose-500">*</span>
                  </span>
                  <input
                    type="text"
                    required
                    value={form.author_name}
                    onChange={(e) => setForm((p) => ({ ...p, author_name: e.target.value }))}
                    placeholder="e.g. Rohan Mehta"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-bold text-slate-700">Role / Label</span>
                  <input
                    type="text"
                    value={form.author_role}
                    onChange={(e) => setForm((p) => ({ ...p, author_role: e.target.value }))}
                    placeholder="e.g. Verified Buyer, Mumbai"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-bold text-slate-700">
                  Review Quote <span className="text-rose-500">*</span>
                </span>
                <textarea
                  rows={4}
                  required
                  value={form.quote}
                  onChange={(e) => setForm((p) => ({ ...p, quote: e.target.value }))}
                  placeholder="Write the customer testimonial..."
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
                />
              </label>

              {/* Avatar Upload / URL */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-slate-700 block">
                  Avatar Photo (optional, auto-compressed to AVIF)
                </span>
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                    {form.avatar_url ? (
                      <img
                        src={form.avatar_url}
                        alt="Avatar preview"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-xs font-bold text-slate-400">IMG</span>
                    )}
                  </div>
                  <input
                    type="text"
                    value={form.avatar_url}
                    onChange={(e) => setForm((p) => ({ ...p, avatar_url: e.target.value }))}
                    placeholder="Paste image URL or upload..."
                    className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-sky-500 focus:outline-none"
                  />
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    id="review-avatar-upload"
                    onChange={(e) => handleAvatarUpload(e.target.files?.[0])}
                  />
                  <label
                    htmlFor="review-avatar-upload"
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer shrink-0"
                  >
                    {uploadingAvatar ? (
                      <RefreshCw className="w-3.5 h-3.5 motion-safe:animate-spin" aria-hidden="true" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{uploadingAvatar ? 'Uploading' : 'Upload'}</span>
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <label className="block">
                  <span className="text-xs font-bold text-slate-700">Rating (1–5)</span>
                  <select
                    value={form.rating}
                    onChange={(e) => setForm((p) => ({ ...p, rating: Number(e.target.value) }))}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
                  >
                    {[5, 4, 3, 2, 1].map((r) => (
                      <option key={r} value={r}>
                        {r} Star{r > 1 ? 's' : ''}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="text-xs font-bold text-slate-700">Sort Order</span>
                  <input
                    type="number"
                    value={form.sort_order}
                    onChange={(e) => setForm((p) => ({ ...p, sort_order: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
                  />
                </label>
              </div>

              <label className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) => setForm((p) => ({ ...p, is_active: e.target.checked }))}
                  className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                />
                <span>Visible on homepage</span>
              </label>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingReview}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white disabled:opacity-50"
                >
                  {savingReview ? (
                    <RefreshCw className="w-3.5 h-3.5 motion-safe:animate-spin" aria-hidden="true" />
                  ) : (
                    <Save className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{editingReview ? 'Save Changes' : 'Add Review'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
