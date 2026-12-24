'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { adminApi } from '@/lib/api';
import toast from 'react-hot-toast';
import {
  LayoutGrid,
  Save,
  RotateCcw,
  RefreshCw,
  ArrowUp,
  ArrowDown,
  X,
  Plus,
  ExternalLink,
  ArrowRight,
  Eye,
} from 'lucide-react';

const DEFAULT_CONFIG = {
  enabled: true,
  title: 'Shop by Category',
  subtitle: '',
  selection_mode: 'auto',
  category_ids: [],
  max_items: 12,
  per_row_desktop: 6,
  per_row_tablet: 4,
  per_row_mobile: 2,
  image_shape: 'rounded',
  card_style: 'card',
  show_names: true,
  show_view_all: true,
  view_all_label: 'View All Categories',
  view_all_url: '/categories',
};

export default function HomepageCategoriesSettingsPage() {
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [allCategories, setAllCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [cfgRes, catRes] = await Promise.all([
        adminApi.get('/admin/settings/homepage-categories', {}, { skipCache: true }),
        adminApi.get('/categories', {}, { skipCache: true }),
      ]);

      if (cfgRes.success && cfgRes.data) {
        setConfig({ ...DEFAULT_CONFIG, ...cfgRes.data });
      }
      const cats = Array.isArray(catRes?.data?.categories)
        ? catRes.data.categories
        : Array.isArray(catRes?.data)
        ? catRes.data
        : [];
      setAllCategories(cats);
    } catch (err) {
      toast.error(err.message || 'Failed to load category section settings');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const categoryMap = useMemo(() => {
    const map = new Map();
    for (const cat of allCategories) {
      map.set(Number(cat.id), cat);
    }
    return map;
  }, [allCategories]);

  const selectedCategories = useMemo(() => {
    return (config.category_ids || [])
      .map((id) => categoryMap.get(Number(id)))
      .filter(Boolean);
  }, [config.category_ids, categoryMap]);

  const unselectedCategories = useMemo(() => {
    const chosen = new Set((config.category_ids || []).map(Number));
    return allCategories.filter((c) => !chosen.has(Number(c.id)));
  }, [allCategories, config.category_ids]);

  const previewCategories = useMemo(() => {
    const base =
      config.selection_mode === 'custom' && selectedCategories.length > 0
        ? selectedCategories
        : allCategories;
    const limit = Number(config.max_items);
    return limit > 0 ? base.slice(0, limit) : base;
  }, [config.selection_mode, config.max_items, selectedCategories, allCategories]);

  const addCategory = (id) => {
    const numId = Number(id);
    setConfig((prev) => ({
      ...prev,
      selection_mode: 'custom',
      category_ids: prev.category_ids.includes(numId)
        ? prev.category_ids
        : [...prev.category_ids, numId],
    }));
  };

  const removeCategory = (id) => {
    const numId = Number(id);
    setConfig((prev) => ({
      ...prev,
      category_ids: prev.category_ids.filter((cid) => Number(cid) !== numId),
    }));
  };

  const moveCategory = (index, direction) => {
    setConfig((prev) => {
      const list = [...(prev.category_ids || [])];
      const target = index + direction;
      if (target < 0 || target >= list.length) return prev;
      const [moved] = list.splice(index, 1);
      list.splice(target, 0, moved);
      return { ...prev, category_ids: list };
    });
  };

  const selectAllCategories = () => {
    setConfig((prev) => ({
      ...prev,
      selection_mode: 'custom',
      category_ids: allCategories.map((c) => Number(c.id)),
    }));
  };

  const handleSave = async (e) => {
    e?.preventDefault();
    setSaving(true);
    try {
      const res = await adminApi.put('/admin/settings/homepage-categories', config);
      if (res.success && res.data) {
        setConfig({ ...DEFAULT_CONFIG, ...res.data });
        toast.success('Shop by Category settings saved!');
      } else {
        toast.error(res.message || 'Failed to save settings');
      }
    } catch (err) {
      toast.error(err.message || 'Error saving settings');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    if (confirm('Reset Shop by Category settings to defaults?')) {
      setConfig(DEFAULT_CONFIG);
      toast('Reset to defaults. Click Save Changes to apply.', { icon: '🔄' });
    }
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto py-16 flex flex-col items-center justify-center gap-3 text-slate-500 text-sm">
        <RefreshCw className="w-6 h-6 motion-safe:animate-spin text-sky-600" aria-hidden="true" />
        <span>Loading Shop by Category settings...</span>
      </div>
    );
  }

  const shapeClass =
    config.image_shape === 'circle'
      ? 'rounded-full'
      : config.image_shape === 'square'
      ? 'rounded-none'
      : 'rounded-2xl';

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-16">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-600 shrink-0">
            <LayoutGrid className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">
              Shop by Category Section
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Control how many categories show per row, total count, exact categories, display
              order, image shape, and the minimal View All button.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href="http://localhost:3000"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200"
          >
            <span>Preview Site</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-300"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white disabled:opacity-50 shadow-sm"
          >
            {saving ? (
              <RefreshCw className="w-3.5 h-3.5 motion-safe:animate-spin" aria-hidden="true" />
            ) : (
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{saving ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </div>
      </div>

      {/* Headings & Layout Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
              Section Heading &amp; Visibility
            </h2>
            <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={config.enabled}
                onChange={(e) => setConfig((p) => ({ ...p, enabled: e.target.checked }))}
                className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
              />
              <span>Show Section</span>
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-bold text-slate-700">Section Title</span>
            <input
              type="text"
              value={config.title}
              onChange={(e) => setConfig((p) => ({ ...p, title: e.target.value }))}
              placeholder="Shop by Category"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-xs font-bold text-slate-700">Subtitle (Optional)</span>
            <input
              type="text"
              value={config.subtitle}
              onChange={(e) => setConfig((p) => ({ ...p, subtitle: e.target.value }))}
              placeholder="e.g. Browse our top toy collections"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
            />
          </label>

          <div className="pt-2 border-t border-slate-100 space-y-3">
            <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={config.show_view_all}
                onChange={(e) => setConfig((p) => ({ ...p, show_view_all: e.target.checked }))}
                className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
              />
              <span>Show minimal &ldquo;View All&rdquo; button</span>
            </label>

            {config.show_view_all && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-[11px] font-semibold text-slate-600">Button Text</span>
                  <input
                    type="text"
                    value={config.view_all_label}
                    onChange={(e) => setConfig((p) => ({ ...p, view_all_label: e.target.value }))}
                    placeholder="View All Categories"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-sky-500 focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] font-semibold text-slate-600">Button URL</span>
                  <input
                    type="text"
                    value={config.view_all_url}
                    onChange={(e) => setConfig((p) => ({ ...p, view_all_url: e.target.value }))}
                    placeholder="/categories"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono text-slate-900 focus:border-sky-500 focus:outline-none"
                  />
                </label>
              </div>
            )}
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider border-b border-slate-100 pb-3">
            Grid Count &amp; Appearance
          </h2>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <label className="block">
              <span className="text-[11px] font-bold text-slate-700">Desktop / Row</span>
              <select
                value={config.per_row_desktop}
                onChange={(e) =>
                  setConfig((p) => ({ ...p, per_row_desktop: Number(e.target.value) }))
                }
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-sm font-bold text-slate-900 focus:border-sky-500 focus:outline-none"
              >
                {[3, 4, 5, 6, 7, 8].map((n) => (
                  <option key={n} value={n}>
                    {n} cols
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-[11px] font-bold text-slate-700">Tablet / Row</span>
              <select
                value={config.per_row_tablet}
                onChange={(e) =>
                  setConfig((p) => ({ ...p, per_row_tablet: Number(e.target.value) }))
                }
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-sm font-bold text-slate-900 focus:border-sky-500 focus:outline-none"
              >
                {[2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n} cols
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-[11px] font-bold text-slate-700">Mobile / Row</span>
              <select
                value={config.per_row_mobile}
                onChange={(e) =>
                  setConfig((p) => ({ ...p, per_row_mobile: Number(e.target.value) }))
                }
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-sm font-bold text-slate-900 focus:border-sky-500 focus:outline-none"
              >
                {[1, 2, 3].map((n) => (
                  <option key={n} value={n}>
                    {n} cols
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-[11px] font-bold text-slate-700">Total to Show</span>
              <input
                type="number"
                min="0"
                max="60"
                value={config.max_items}
                onChange={(e) =>
                  setConfig((p) => ({ ...p, max_items: Math.max(0, parseInt(e.target.value, 10) || 0) }))
                }
                className="mt-1 w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm font-bold text-slate-900 focus:border-sky-500 focus:outline-none"
              />
              <span className="text-[10px] text-slate-400">0 = show all</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <label className="block">
              <span className="text-xs font-bold text-slate-700">Image Shape</span>
              <select
                value={config.image_shape}
                onChange={(e) => setConfig((p) => ({ ...p, image_shape: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
              >
                <option value="rounded">Rounded Square</option>
                <option value="square">Sharp Square</option>
                <option value="circle">Circle</option>
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-bold text-slate-700">Card Style</span>
              <select
                value={config.card_style}
                onChange={(e) => setConfig((p) => ({ ...p, card_style: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
              >
                <option value="card">Bordered Card (Shadow)</option>
                <option value="minimal">Minimal (No Border)</option>
              </select>
            </label>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={config.show_names}
              onChange={(e) => setConfig((p) => ({ ...p, show_names: e.target.checked }))}
              className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
            />
            <span>Show category names below images</span>
          </label>
        </section>
      </div>

      {/* Category Selection & Exact Ordering */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Which Categories to Show &amp; Order
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Choose <strong>Auto</strong> to display active categories automatically, or{' '}
              <strong>Custom Selection &amp; Order</strong> to pick exact categories and arrange them.
            </p>
          </div>

          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => setConfig((p) => ({ ...p, selection_mode: 'auto' }))}
              className={`px-3 py-1.5 rounded-lg transition ${
                config.selection_mode === 'auto'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Auto (All Active)
            </button>
            <button
              type="button"
              onClick={() => setConfig((p) => ({ ...p, selection_mode: 'custom' }))}
              className={`px-3 py-1.5 rounded-lg transition ${
                config.selection_mode === 'custom'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Custom Selection ({selectedCategories.length})
            </button>
          </div>
        </div>

        {config.selection_mode === 'custom' ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Selected & Ordered List */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Selected Order ({selectedCategories.length})
                </h3>
                {selectedCategories.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setConfig((p) => ({ ...p, category_ids: [] }))}
                    className="text-[11px] font-semibold text-rose-600 hover:underline"
                  >
                    Clear All
                  </button>
                )}
              </div>

              {selectedCategories.length === 0 ? (
                <div className="rounded-xl border-2 border-dashed border-slate-200 p-6 text-center text-xs text-slate-400">
                  No categories selected yet. Click <strong>+ Add</strong> from the right list.
                </div>
              ) : (
                <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
                  {selectedCategories.map((cat, idx) => (
                    <div
                      key={cat.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-[11px] font-mono font-bold text-slate-400 w-5">
                          {idx + 1}.
                        </span>
                        <div className="w-8 h-8 rounded-lg bg-white border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
                          {cat.image ? (
                            <img
                              src={cat.image}
                              alt={cat.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-sm">{cat.icon || '🧸'}</span>
                          )}
                        </div>
                        <span className="text-xs font-bold text-slate-900 truncate">
                          {cat.name}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => moveCategory(idx, -1)}
                          disabled={idx === 0}
                          className="p-1 rounded border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                        >
                          <ArrowUp size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveCategory(idx, 1)}
                          disabled={idx === selectedCategories.length - 1}
                          className="p-1 rounded border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                        >
                          <ArrowDown size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeCategory(cat.id)}
                          className="p-1 rounded border border-rose-200 bg-white text-rose-600 hover:bg-rose-50"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Available Categories to Add */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Available Categories ({unselectedCategories.length})
                </h3>
                {unselectedCategories.length > 0 && (
                  <button
                    type="button"
                    onClick={selectAllCategories}
                    className="text-[11px] font-semibold text-sky-600 hover:underline"
                  >
                    + Add All
                  </button>
                )}
              </div>

              {unselectedCategories.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-emerald-50/60 p-6 text-center text-xs font-medium text-emerald-700">
                  All available categories are selected!
                </div>
              ) : (
                <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
                  {unselectedCategories.map((cat) => (
                    <div
                      key={cat.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-slate-50 border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
                          {cat.image ? (
                            <img
                              src={cat.image}
                              alt={cat.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-sm">{cat.icon || '🧸'}</span>
                          )}
                        </div>
                        <span className="text-xs font-semibold text-slate-800 truncate">
                          {cat.name}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => addCategory(cat.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-[11px] font-bold shrink-0"
                      >
                        <Plus size={12} /> Add
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-500">
            In <strong>Auto</strong> mode, the homepage automatically shows up to{' '}
            <strong>{config.max_items > 0 ? config.max_items : 'all'}</strong> active categories in
            their catalog order. Switch to <strong>Custom Selection</strong> to pick specific
            categories and reorder them.
          </p>
        )}
      </section>

      {/* Live Preview */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
            <Eye size={14} /> Desktop Live Preview ({config.per_row_desktop} per row ·{' '}
            {previewCategories.length} shown)
          </h2>
          {!config.enabled && (
            <span className="text-[11px] font-bold text-rose-600">Section Hidden</span>
          )}
        </div>

        <div className={`${config.enabled ? '' : 'opacity-40'} space-y-5`}>
          <div className="flex flex-col items-center text-center gap-1">
            <h3 className="text-xl font-black text-slate-900">
              {config.title || 'Shop by Category'}
            </h3>
            {config.subtitle && <p className="text-xs text-slate-500">{config.subtitle}</p>}
          </div>

          <div
            className="grid gap-4"
            style={{ gridTemplateColumns: `repeat(${config.per_row_desktop}, minmax(0, 1fr))` }}
          >
            {previewCategories.map((cat) => (
              <div key={cat.id} className="flex flex-col items-center">
                <div
                  className={`w-full aspect-square bg-slate-50 overflow-hidden flex items-center justify-center ${shapeClass} ${
                    config.card_style === 'card' ? 'border border-slate-200 shadow-sm' : ''
                  }`}
                >
                  {cat.image ? (
                    <img
                      src={cat.image}
                      alt={cat.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-2xl">{cat.icon || '🧸'}</span>
                  )}
                </div>
                {config.show_names && (
                  <span className="text-xs font-bold text-slate-800 mt-2 text-center truncate w-full">
                    {cat.name}
                  </span>
                )}
              </div>
            ))}
          </div>

          {config.show_view_all && (
            <div className="flex justify-center pt-1">
              <span className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full border border-slate-300 bg-white text-xs font-bold text-slate-800 shadow-sm">
                <span>{config.view_all_label || 'View All Categories'}</span>
                <ArrowRight size={13} />
              </span>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
