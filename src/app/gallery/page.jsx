'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { adminApi, getAdminToken } from '@/lib/api';
import toast from 'react-hot-toast';
import {
  Images,
  Upload,
  RefreshCw,
  Trash2,
  PencilLine,
  Eye,
  EyeOff,
  ArrowUp,
  ArrowDown,
  Search,
  CheckCircle2,
  AlertTriangle,
  X,
  Save,
  ExternalLink,
  Sparkles,
  Link2,
} from 'lucide-react';

function formatBytes(bytes) {
  const num = Number(bytes) || 0;
  if (num === 0) return '0 B';
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

export default function AdminGalleryPage() {
  const [images, setImages] = useState([]);
  const [categories, setCategories] = useState([]);
  const [stats, setStats] = useState({
    total: 0,
    active: 0,
    hidden: 0,
    missing_seo: 0,
    total_original_bytes: 0,
    total_compressed_bytes: 0,
    savings_percent: 0,
  });

  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [uploadCategory, setUploadCategory] = useState('');
  const [lastUploadSummary, setLastUploadSummary] = useState(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'active' | 'hidden' | 'missing_seo'

  // SEO Edit Drawer/Modal
  const [editingImage, setEditingImage] = useState(null);
  const [seoForm, setSeoForm] = useState({
    title: '',
    alt_text: '',
    caption: '',
    description: '',
    category: '',
    tags: '',
    seo_filename: '',
    link_url: '',
    sort_order: 0,
    is_active: true,
  });
  const [savingSeo, setSavingSeo] = useState(false);
  const [reordering, setReordering] = useState(false);

  const fileInputRef = useRef(null);

  const loadGallery = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.get('/gallery/admin', {}, { skipCache: true });
      if (res.success && res.data) {
        setImages(Array.isArray(res.data.images) ? res.data.images : []);
        setCategories(Array.isArray(res.data.categories) ? res.data.categories : []);
        if (res.data.stats) setStats(res.data.stats);
      } else {
        toast.error(res.message || 'Failed to load gallery images');
      }
    } catch (err) {
      toast.error(err.message || 'Error loading gallery');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGallery();
  }, [loadGallery]);

  const handleFilesUpload = async (fileList) => {
    const files = Array.from(fileList || []).filter((f) => f.type && f.type.startsWith('image/'));
    if (files.length === 0) {
      toast.error('Please select image files (JPG, PNG, WebP, AVIF, etc.).');
      return;
    }
    if (files.length > 30) {
      toast.error('Please upload up to 30 images per batch.');
      return;
    }

    setUploading(true);
    setLastUploadSummary(null);
    try {
      const formData = new FormData();
      files.forEach((file) => formData.append('images', file));
      if (uploadCategory.trim()) {
        formData.append('category', uploadCategory.trim());
      }

      const token = getAdminToken();
      const response = await fetch(`${adminApi.baseURL}/gallery/admin/upload`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) {
        toast.error(data.message || 'Upload failed');
        return;
      }

      const uploadedList = data.data?.images || [];
      const errList = data.data?.errors || [];
      const origSum = uploadedList.reduce((acc, i) => acc + (Number(i.original_size) || 0), 0);
      const compSum = uploadedList.reduce((acc, i) => acc + (Number(i.file_size) || 0), 0);
      const savedPct = origSum > 0 ? Math.round(((origSum - compSum) / origSum) * 100) : 0;

      setLastUploadSummary({
        count: uploadedList.length,
        errors: errList,
        origBytes: origSum,
        compBytes: compSum,
        savingsPercent: savedPct,
      });

      toast.success(
        `Uploaded ${uploadedList.length} image(s) as AVIF (${savedPct > 0 ? `-${savedPct}%` : 'optimized'})`
      );
      await loadGallery();
    } catch (err) {
      toast.error(err.message || 'Upload failed');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer?.files?.length) {
      handleFilesUpload(e.dataTransfer.files);
    }
  };

  const openSeoEditor = (img) => {
    setEditingImage(img);
    setSeoForm({
      title: img.title || '',
      alt_text: img.alt_text || '',
      caption: img.caption || '',
      description: img.description || '',
      category: img.category || '',
      tags: img.tags || '',
      seo_filename: img.seo_filename || '',
      link_url: img.link_url || '',
      sort_order: img.sort_order ?? 0,
      is_active: Boolean(img.is_active),
    });
  };

  const handleSaveSeo = async (e) => {
    e.preventDefault();
    if (!editingImage) return;

    setSavingSeo(true);
    try {
      const res = await adminApi.put(`/gallery/admin/${editingImage.id}`, {
        ...seoForm,
        sort_order: parseInt(seoForm.sort_order, 10) || 0,
        is_active: seoForm.is_active ? 1 : 0,
      });
      if (res.success && res.data?.image) {
        toast.success('SEO details saved & gallery cache refreshed!');
        setEditingImage(null);
        await loadGallery();
      } else {
        toast.error(res.message || 'Failed to save SEO details');
      }
    } catch (err) {
      toast.error(err.message || 'Error saving SEO details');
    } finally {
      setSavingSeo(false);
    }
  };

  const handleToggleActive = async (img) => {
    try {
      const next = img.is_active ? 0 : 1;
      const res = await adminApi.put(`/gallery/admin/${img.id}`, { is_active: next });
      if (res.success) {
        toast.success(next ? 'Image published to gallery' : 'Image hidden from gallery');
        await loadGallery();
      } else {
        toast.error(res.message || 'Failed to update visibility');
      }
    } catch (err) {
      toast.error(err.message || 'Failed to update visibility');
    }
  };

  const handleDelete = async (img) => {
    if (!confirm(`Delete "${img.title || img.seo_filename || 'this image'}" from the gallery?`)) {
      return;
    }
    try {
      const res = await adminApi.delete(`/gallery/admin/${img.id}`);
      if (res.success) {
        toast.success('Image deleted from gallery');
        if (editingImage?.id === img.id) setEditingImage(null);
        await loadGallery();
      } else {
        toast.error(res.message || 'Failed to delete image');
      }
    } catch (err) {
      toast.error(err.message || 'Error deleting image');
    }
  };

  const handleMove = async (index, direction) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= filteredImages.length) return;

    const current = filteredImages[index];
    const swapWith = filteredImages[targetIdx];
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
      const res = await adminApi.put('/gallery/admin/reorder', { items });
      if (res.success) {
        await loadGallery();
      } else {
        toast.error(res.message || 'Failed to reorder images');
      }
    } catch (err) {
      toast.error(err.message || 'Error reordering images');
    } finally {
      setReordering(false);
    }
  };

  const filteredImages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return images.filter((img) => {
      if (categoryFilter !== 'all' && (img.category || '').toLowerCase() !== categoryFilter.toLowerCase()) {
        return false;
      }
      if (statusFilter === 'active' && !img.is_active) return false;
      if (statusFilter === 'hidden' && img.is_active) return false;
      if (statusFilter === 'missing_seo') {
        const missing = !img.alt_text?.trim() || !img.title?.trim();
        if (!missing) return false;
      }
      if (q) {
        const hay = `${img.title || ''} ${img.alt_text || ''} ${img.caption || ''} ${
          img.category || ''
        } ${img.tags || ''} ${img.seo_filename || ''}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
  }, [images, searchQuery, categoryFilter, statusFilter]);

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-16">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-600 shrink-0">
            <Images className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">Gallery Manager &amp; SEO</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Upload multiple images at once with automatic <strong>AVIF compression</strong>,
              dimension detection (zero CLS), Redis caching, and per-image SEO metadata.
            </p>
          </div>
        </div>

        <a
          href="http://localhost:3000/gallery"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 transition-colors self-start sm:self-center shrink-0"
        >
          <span>View Public Gallery</span>
          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
        </a>
      </div>

      {/* Stats Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">Total Images</div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">{stats.total}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">Published / Hidden</div>
          <div className="text-2xl font-extrabold text-emerald-700 mt-1">
            {stats.active} <span className="text-sm font-semibold text-slate-400">/ {stats.hidden}</span>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">Missing SEO (Alt/Title)</div>
          <div
            className={`text-2xl font-extrabold mt-1 ${
              stats.missing_seo > 0 ? 'text-amber-600' : 'text-emerald-700'
            }`}
          >
            {stats.missing_seo}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">AVIF Space Saved</div>
          <div className="text-2xl font-extrabold text-sky-700 mt-1">
            {stats.savings_percent > 0 ? `-${stats.savings_percent}%` : '—'}
          </div>
          {stats.total_original_bytes > 0 && (
            <div className="text-[11px] text-slate-400 mt-0.5">
              {formatBytes(stats.total_original_bytes)} → {formatBytes(stats.total_compressed_bytes)}
            </div>
          )}
        </div>
      </div>

      {/* Multi-Image AVIF Upload Zone */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-sky-600" aria-hidden="true" />
              <span>Bulk Upload (Auto AVIF Compression)</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Drop up to 30 images at once. Every image is compressed to AVIF and saved with its
              intrinsic dimensions; edit alt text, title, caption &amp; tags individually below.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-slate-600 whitespace-nowrap">
              Default category:
            </label>
            <input
              type="text"
              list="gallery-category-options"
              value={uploadCategory}
              onChange={(e) => setUploadCategory(e.target.value)}
              placeholder="Optional (e.g. RC Cars)"
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-sky-500 focus:outline-none w-44"
            />
          </div>
        </div>

        <div
          onDragEnter={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setDragActive(false);
          }}
          onDrop={handleDrop}
          className={`rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${
            dragActive
              ? 'border-sky-500 bg-sky-50'
              : 'border-slate-300 bg-slate-50/70 hover:border-sky-400'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={(e) => handleFilesUpload(e.target.files)}
            className="sr-only"
            id="gallery-bulk-upload-input"
            disabled={uploading}
          />
          <Upload className="w-8 h-8 text-sky-600 mx-auto mb-2" aria-hidden="true" />
          <p className="text-sm font-bold text-slate-900">
            {uploading ? 'Compressing to AVIF & uploading...' : 'Drag & drop multiple images here'}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            JPG, PNG, WebP, AVIF, TIFF, HEIC — max 15 MB per file, up to 30 files per batch
          </p>
          <label
            htmlFor="gallery-bulk-upload-input"
            className={`mt-4 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
              uploading
                ? 'bg-slate-300 text-slate-600 cursor-not-allowed'
                : 'bg-sky-600 hover:bg-sky-700 text-white shadow-sm'
            }`}
          >
            {uploading ? (
              <RefreshCw className="w-4 h-4 motion-safe:animate-spin" aria-hidden="true" />
            ) : (
              <Upload className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{uploading ? 'Uploading...' : 'Select Images'}</span>
          </label>
        </div>

        {lastUploadSummary && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs text-emerald-900 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
              <span>
                Uploaded <strong>{lastUploadSummary.count}</strong> image(s):{' '}
                {formatBytes(lastUploadSummary.origBytes)} →{' '}
                <strong>{formatBytes(lastUploadSummary.compBytes)}</strong> (AVIF{' '}
                {lastUploadSummary.savingsPercent >= 0
                  ? `-${lastUploadSummary.savingsPercent}%`
                  : `+${Math.abs(lastUploadSummary.savingsPercent)}%`}
                )
              </span>
            </div>
            {lastUploadSummary.errors.length > 0 && (
              <span className="text-rose-700 font-semibold">
                {lastUploadSummary.errors.length} failed
              </span>
            )}
          </div>
        )}
      </section>

      {/* Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex flex-col md:flex-row md:items-center gap-3">
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by title, alt text, tags, category..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-xs text-slate-900 focus:bg-white focus:border-sky-500 focus:outline-none"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-sky-500 focus:outline-none"
        >
          <option value="all">All Categories</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-sky-500 focus:outline-none"
        >
          <option value="all">All Status</option>
          <option value="active">Published</option>
          <option value="hidden">Hidden</option>
          <option value="missing_seo">Missing SEO</option>
        </select>

        <button
          type="button"
          onClick={loadGallery}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${loading ? 'motion-safe:animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>Refresh</span>
        </button>
      </div>

      {/* Images List Grid */}
      {loading ? (
        <div className="py-16 text-center text-sm text-slate-500">Loading gallery images...</div>
      ) : filteredImages.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-sm text-slate-500 shadow-sm">
          {images.length === 0
            ? 'No gallery images yet. Upload multiple images above to get started!'
            : 'No gallery images match your current filters.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filteredImages.map((img, idx) => {
            const missingSeo = !img.alt_text?.trim() || !img.title?.trim();
            const savings =
              img.original_size && img.file_size
                ? Math.round(((img.original_size - img.file_size) / img.original_size) * 100)
                : null;

            return (
              <article
                key={img.id}
                className={`bg-white border rounded-2xl overflow-hidden shadow-sm flex flex-col ${
                  img.is_active ? 'border-slate-200' : 'border-slate-300 opacity-75'
                }`}
              >
                <div className="relative bg-slate-100 aspect-[4/3] overflow-hidden">
                  <img
                    src={img.image_url}
                    alt={img.alt_text || img.title || 'Gallery image'}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />

                  <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full shadow-sm ${
                        img.is_active
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-800 text-white'
                      }`}
                    >
                      {img.is_active ? 'Published' : 'Hidden'}
                    </span>
                    {missingSeo && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 shadow-sm">
                        <AlertTriangle className="w-2.5 h-2.5" aria-hidden="true" />
                        SEO Needed
                      </span>
                    )}
                  </div>

                  {savings !== null && (
                    <span className="absolute bottom-2 right-2 text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-900/80 text-white backdrop-blur-sm">
                      AVIF {savings >= 0 ? `-${savings}%` : `+${Math.abs(savings)}%`}
                    </span>
                  )}
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-slate-900 truncate">
                      {img.title || <span className="text-amber-600 italic">Untitled image</span>}
                    </h3>
                    <p className="text-[11px] text-slate-500 line-clamp-2">
                      <strong>Alt:</strong>{' '}
                      {img.alt_text || <span className="text-amber-600 italic">Missing alt text</span>}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[10px] text-slate-500 font-mono">
                      {img.width && img.height && (
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200">
                          {img.width}×{img.height}
                        </span>
                      )}
                      {img.file_size > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200">
                          {formatBytes(img.file_size)}
                        </span>
                      )}
                      {img.category && (
                        <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200 font-sans font-semibold">
                          {img.category}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-slate-100">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleMove(idx, -1)}
                        disabled={idx === 0 || reordering}
                        title="Move earlier"
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                      >
                        <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMove(idx, 1)}
                        disabled={idx === filteredImages.length - 1 || reordering}
                        title="Move later"
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                      >
                        <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleActive(img)}
                        title={img.is_active ? 'Hide from gallery' : 'Publish to gallery'}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                      >
                        {img.is_active ? (
                          <Eye className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openSeoEditor(img)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-bold transition-colors"
                      >
                        <PencilLine className="w-3 h-3" aria-hidden="true" />
                        <span>Edit SEO</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(img)}
                        title="Delete image"
                        className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Category Suggestions Datalist */}
      <datalist id="gallery-category-options">
        {categories.map((cat) => (
          <option key={cat} value={cat} />
        ))}
      </datalist>

      {/* Per-Image SEO Edit Modal */}
      {editingImage && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="seo-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingImage(null);
          }}
        >
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 sticky top-0 bg-white z-10">
              <div>
                <h2 id="seo-modal-title" className="text-base font-extrabold text-slate-900">
                  Edit Image SEO &amp; Details
                </h2>
                <p className="text-xs text-slate-500">
                  Optimize alt text, title, caption, description &amp; tags for Google Images.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingImage(null)}
                aria-label="Close editor"
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSaveSeo} className="p-6 grid grid-cols-1 md:grid-cols-12 gap-6">
              {/* Preview Column */}
              <div className="md:col-span-4 space-y-3">
                <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                  <img
                    src={editingImage.image_url}
                    alt={seoForm.alt_text || seoForm.title || 'Preview'}
                    className="w-full h-auto block"
                  />
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-[11px] space-y-1 text-slate-600 font-mono">
                  <div>
                    <strong>Dimensions:</strong> {editingImage.width || '—'} ×{' '}
                    {editingImage.height || '—'} px
                  </div>
                  <div>
                    <strong>Format:</strong> {editingImage.mime_type || 'image/avif'}
                  </div>
                  {editingImage.file_size > 0 && (
                    <div>
                      <strong>Size:</strong> {formatBytes(editingImage.file_size)}
                      {editingImage.original_size > 0
                        ? ` (was ${formatBytes(editingImage.original_size)})`
                        : ''}
                    </div>
                  )}
                </div>
              </div>

              {/* SEO Fields Column */}
              <div className="md:col-span-8 space-y-4">
                <label className="block">
                  <span className="text-xs font-bold text-slate-700">Image Title</span>
                  <input
                    type="text"
                    value={seoForm.title}
                    onChange={(e) => setSeoForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder="e.g. Provoke 4WD Drift RC Car"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-bold text-slate-700">
                    Alt Text <span className="text-rose-500">*</span>
                  </span>
                  <input
                    type="text"
                    value={seoForm.alt_text}
                    onChange={(e) => setSeoForm((p) => ({ ...p, alt_text: e.target.value }))}
                    placeholder="Describe what is shown in the image for SEO & accessibility"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
                  />
                  <span className="text-[11px] text-slate-400 mt-0.5 block">
                    Recommended: concise, descriptive phrase with relevant keywords (under 125 chars).
                  </span>
                </label>

                <label className="block">
                  <span className="text-xs font-bold text-slate-700">Caption</span>
                  <input
                    type="text"
                    value={seoForm.caption}
                    onChange={(e) => setSeoForm((p) => ({ ...p, caption: e.target.value }))}
                    placeholder="Short caption shown in hover overlay & lightbox"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-bold text-slate-700">SEO Description</span>
                  <textarea
                    rows={3}
                    value={seoForm.description}
                    onChange={(e) => setSeoForm((p) => ({ ...p, description: e.target.value }))}
                    placeholder="Longer description included in JSON-LD ImageObject structured data"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-xs font-bold text-slate-700">Category</span>
                    <input
                      type="text"
                      list="gallery-category-options"
                      value={seoForm.category}
                      onChange={(e) => setSeoForm((p) => ({ ...p, category: e.target.value }))}
                      placeholder="e.g. RC Cars"
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
                    />
                  </label>

                  <label className="block">
                    <span className="text-xs font-bold text-slate-700">SEO Filename Slug</span>
                    <input
                      type="text"
                      value={seoForm.seo_filename}
                      onChange={(e) => setSeoForm((p) => ({ ...p, seo_filename: e.target.value }))}
                      placeholder="e.g. provoke-rc-car-blue"
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono text-slate-900 focus:border-sky-500 focus:outline-none"
                    />
                  </label>
                </div>

                <label className="block">
                  <span className="text-xs font-bold text-slate-700">Tags (comma-separated)</span>
                  <input
                    type="text"
                    value={seoForm.tags}
                    onChange={(e) => setSeoForm((p) => ({ ...p, tags: e.target.value }))}
                    placeholder="rc car, drift, toys, stunt"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                  <label className="block sm:col-span-2">
                    <span className="text-xs font-bold text-slate-700 flex items-center gap-1">
                      <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Optional Click Link URL
                    </span>
                    <input
                      type="text"
                      value={seoForm.link_url}
                      onChange={(e) => setSeoForm((p) => ({ ...p, link_url: e.target.value }))}
                      placeholder="/products/example-product"
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
                    />
                  </label>

                  <label className="block">
                    <span className="text-xs font-bold text-slate-700">Sort Order</span>
                    <input
                      type="number"
                      value={seoForm.sort_order}
                      onChange={(e) => setSeoForm((p) => ({ ...p, sort_order: e.target.value }))}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
                    />
                  </label>
                </div>

                <label className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={seoForm.is_active}
                    onChange={(e) => setSeoForm((p) => ({ ...p, is_active: e.target.checked }))}
                    className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                  />
                  <span>Visible on public /gallery page</span>
                </label>

                <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setEditingImage(null)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-300"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingSeo}
                    className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white disabled:opacity-50"
                  >
                    {savingSeo ? (
                      <RefreshCw className="w-3.5 h-3.5 motion-safe:animate-spin" aria-hidden="true" />
                    ) : (
                      <Save className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{savingSeo ? 'Saving...' : 'Save SEO Details'}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
