'use client';

import { useState } from 'react';
import {
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  CornerDownRight,
  ListTree,
} from 'lucide-react';

export const STATIC_PAGES = [
  { label: 'Home', url: '/' },
  { label: 'Shop / All Products', url: '/products' },
  { label: 'Categories Directory', url: '/categories' },
  { label: 'Offers', url: '/offers' },
  { label: 'Gallery', url: '/gallery' },
  { label: 'Blogs', url: '/blogs' },
  { label: 'Contact Us', url: '/contact' },
  { label: 'Policies & Legal', url: '/policies' },
  { label: 'My Account', url: '/account' },
  { label: 'Reseller Portal', url: '/reseller' },
  { label: 'Cart', url: '/cart' },
];

export const ICON_OPTIONS = [
  { value: 'none', label: 'No Icon' },
  { value: 'phone', label: 'Phone' },
  { value: 'mail', label: 'Email' },
  { value: 'tag', label: 'Tag / Offer' },
  { value: 'sparkles', label: 'Sparkles' },
  { value: 'gift', label: 'Gift' },
  { value: 'shield', label: 'Shield / Legal' },
  { value: 'image', label: 'Gallery / Image' },
  { value: 'book', label: 'Book / Blog' },
];

function makeId(prefix = 'nav') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function DestinationPicker({ currentUrl, linkOptions, onPick, compact = false }) {
  const { categories = [], brands = [], policies = [], blogs = [] } = linkOptions || {};

  // Match current URL to show selected value cleanly
  let selectedValue = '';
  if (STATIC_PAGES.some((p) => p.url === currentUrl)) {
    selectedValue = `page::${currentUrl}`;
  } else if (categories.some((c) => `/categories/${c.slug}` === currentUrl)) {
    selectedValue = `cat::${currentUrl}`;
  } else if (brands.some((b) => `/brands/${b.slug}` === currentUrl)) {
    selectedValue = `brand::${currentUrl}`;
  } else if (policies.some((p) => `/policies/${p.slug}` === currentUrl)) {
    selectedValue = `policy::${currentUrl}`;
  } else if (blogs.some((b) => `/blogs/${b.slug}` === currentUrl)) {
    selectedValue = `blog::${currentUrl}`;
  }

  const handleSelect = (e) => {
    const val = e.target.value;
    if (!val) return;
    const [, url] = val.split('::');
    const selectedOpt = e.target.options[e.target.selectedIndex];
    const cleanLabel = selectedOpt?.dataset?.label || '';
    onPick({ url, label: cleanLabel });
  };

  return (
    <select
      value={selectedValue}
      onChange={handleSelect}
      className={`w-full rounded-lg border border-slate-300 bg-white text-slate-700 focus:border-sky-500 focus:outline-none ${
        compact ? 'px-2.5 py-1.5 text-[11px]' : 'px-3 py-2 text-xs'
      }`}
    >
      <option value="">Quick pick (Page, Category, Policy...)</option>

      <optgroup label="Store Pages">
        {STATIC_PAGES.map((p) => (
          <option key={p.url} value={`page::${p.url}`} data-label={p.label}>
            {p.label} ({p.url})
          </option>
        ))}
      </optgroup>

      {categories.length > 0 && (
        <optgroup label="Categories">
          {categories.map((c) => (
            <option
              key={c.id || c.slug}
              value={`cat::/categories/${c.slug}`}
              data-label={c.name}
            >
              {c.name}
            </option>
          ))}
        </optgroup>
      )}

      {policies.length > 0 && (
        <optgroup label="Policies & Privacy Pages">
          {policies.map((p) => (
            <option
              key={p.id || p.slug}
              value={`policy::/policies/${p.slug}`}
              data-label={p.title || p.name || p.slug}
            >
              {p.title || p.name || p.slug}
            </option>
          ))}
        </optgroup>
      )}

      {brands.length > 0 && (
        <optgroup label="Brands">
          {brands.map((b) => (
            <option key={b.id || b.slug} value={`brand::/brands/${b.slug}`} data-label={b.name}>
              {b.name}
            </option>
          ))}
        </optgroup>
      )}

      {blogs.length > 0 && (
        <optgroup label="Blogs">
          {blogs.map((b) => (
            <option
              key={b.id || b.slug}
              value={`blog::/blogs/${b.slug}`}
              data-label={b.title || b.slug}
            >
              {b.title || b.slug}
            </option>
          ))}
        </optgroup>
      )}
    </select>
  );
}

export default function MenuBuilder({
  title,
  description,
  items = [],
  onChange,
  linkOptions,
  prefix = 'item',
}) {
  const [expandedIds, setExpandedIds] = useState({});

  const toggleExpand = (id) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const addItem = () => {
    const newItem = {
      id: makeId(prefix),
      label: 'New Link',
      url: '/',
      target: '_self',
      enabled: true,
      icon: 'none',
      children: [],
    };
    onChange([...items, newItem]);
  };

  const updateItem = (idx, patch) => {
    onChange(items.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
  };

  const removeItem = (idx) => {
    onChange(items.filter((_, i) => i !== idx));
  };

  const moveItem = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    onChange(copy);
  };

  const addChild = (parentIdx) => {
    const parent = items[parentIdx];
    const children = Array.isArray(parent.children) ? parent.children : [];
    const nextChild = {
      id: makeId(`${prefix}-sub`),
      label: 'Submenu Link',
      url: '/',
      target: '_self',
      enabled: true,
    };
    updateItem(parentIdx, { children: [...children, nextChild] });
    setExpandedIds((prev) => ({ ...prev, [parent.id]: true }));
  };

  const addBulkChildren = (parentIdx, entries) => {
    const parent = items[parentIdx];
    const existing = Array.isArray(parent.children) ? parent.children : [];
    const existingUrls = new Set(existing.map((c) => c.url));
    const additions = entries
      .filter((e) => e.url && !existingUrls.has(e.url))
      .map((e) => ({
        id: makeId(`${prefix}-sub`),
        label: e.label,
        url: e.url,
        target: '_self',
        enabled: true,
      }));
    if (additions.length === 0) return;
    updateItem(parentIdx, { children: [...existing, ...additions] });
    setExpandedIds((prev) => ({ ...prev, [parent.id]: true }));
  };

  const updateChild = (parentIdx, childIdx, patch) => {
    const children = Array.isArray(items[parentIdx].children) ? items[parentIdx].children : [];
    updateItem(parentIdx, {
      children: children.map((c, i) => (i === childIdx ? { ...c, ...patch } : c)),
    });
  };

  const removeChild = (parentIdx, childIdx) => {
    const children = Array.isArray(items[parentIdx].children) ? items[parentIdx].children : [];
    updateItem(parentIdx, { children: children.filter((_, i) => i !== childIdx) });
  };

  const moveChild = (parentIdx, childIdx, dir) => {
    const children = [...(items[parentIdx].children || [])];
    const target = childIdx + dir;
    if (target < 0 || target >= children.length) return;
    const [moved] = children.splice(childIdx, 1);
    children.splice(target, 0, moved);
    updateItem(parentIdx, { children });
  };

  return (
    <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <ListTree size={18} className="text-sky-600" />
            <span>{title}</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">{description}</p>
        </div>

        <button
          type="button"
          onClick={addItem}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition"
        >
          <Plus size={14} />
          <span>Add Menu Item</span>
        </button>
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border-2 border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
          No items in this menu yet. Click <strong>Add Menu Item</strong> to create one.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item, idx) => {
            const children = Array.isArray(item.children) ? item.children : [];
            const isExpanded = Boolean(expandedIds[item.id]);
            const isVisible = item.enabled !== false;

            return (
              <div
                key={item.id || idx}
                className={`rounded-xl border p-4 space-y-3 transition ${
                  isVisible ? 'border-slate-200 bg-slate-50/40' : 'border-slate-200 bg-slate-100/70 opacity-75'
                }`}
              >
                {/* Top Controls Row */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-slate-200 text-slate-700">
                      #{idx + 1}
                    </span>
                    <span className="text-sm font-bold text-slate-900 truncate">
                      {item.label || 'Untitled'}
                    </span>
                    {children.length > 0 && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-100 text-sky-700 border border-sky-200">
                        Dropdown ({children.length})
                      </span>
                    )}
                    {!isVisible && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-600">
                        Hidden
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveItem(idx, -1)}
                      disabled={idx === 0}
                      title="Move up"
                      className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                    >
                      <ArrowUp size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveItem(idx, 1)}
                      disabled={idx === items.length - 1}
                      title="Move down"
                      className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                    >
                      <ArrowDown size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => updateItem(idx, { enabled: !isVisible })}
                      title={isVisible ? 'Hide item' : 'Show item'}
                      className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                    >
                      {isVisible ? <Eye size={13} className="text-emerald-600" /> : <EyeOff size={13} />}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleExpand(item.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-700 text-[11px] font-bold"
                    >
                      <span>Dropdown ({children.length})</span>
                      {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeItem(idx)}
                      title="Delete item"
                      className="p-1.5 rounded-lg border border-rose-200 bg-white text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                {/* Item Fields */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
                  <div className="md:col-span-3">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Label
                    </label>
                    <input
                      type="text"
                      value={item.label || ''}
                      onChange={(e) => updateItem(idx, { label: e.target.value })}
                      placeholder="Menu label"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-sky-500 focus:outline-none"
                    />
                  </div>

                  <div className="md:col-span-4">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Select Page / Category / Policy
                    </label>
                    <DestinationPicker
                      currentUrl={item.url || ''}
                      linkOptions={linkOptions}
                      onPick={({ url, label }) => {
                        const shouldSetLabel =
                          !item.label || item.label === 'New Link' || item.label === 'Untitled';
                        updateItem(idx, {
                          url,
                          ...(shouldSetLabel && label ? { label } : {}),
                        });
                      }}
                    />
                  </div>

                  <div className="md:col-span-3">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      URL (# for dropdown only)
                    </label>
                    <input
                      type="text"
                      value={item.url || ''}
                      onChange={(e) => updateItem(idx, { url: e.target.value })}
                      placeholder="/products or #"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono text-slate-800 focus:border-sky-500 focus:outline-none"
                    />
                  </div>

                  <div className="md:col-span-2 grid grid-cols-2 gap-1.5">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Icon
                      </label>
                      <select
                        value={item.icon || 'none'}
                        onChange={(e) => updateItem(idx, { icon: e.target.value })}
                        className="w-full rounded-lg border border-slate-300 bg-white px-1.5 py-2 text-[11px] text-slate-700 focus:border-sky-500 focus:outline-none"
                      >
                        {ICON_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Tab
                      </label>
                      <select
                        value={item.target || '_self'}
                        onChange={(e) => updateItem(idx, { target: e.target.value })}
                        className="w-full rounded-lg border border-slate-300 bg-white px-1.5 py-2 text-[11px] text-slate-700 focus:border-sky-500 focus:outline-none"
                      >
                        <option value="_self">Same</option>
                        <option value="_blank">New</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Dropdown Submenu Panel */}
                {isExpanded && (
                  <div className="ml-2 sm:ml-6 pl-4 border-l-2 border-sky-200 space-y-2.5 pt-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-sky-800 flex items-center gap-1.5">
                        <CornerDownRight size={13} />
                        Dropdown Links under &ldquo;{item.label || 'Untitled'}&rdquo;
                      </span>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {linkOptions?.categories?.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              addBulkChildren(
                                idx,
                                linkOptions.categories.map((c) => ({
                                  label: c.name,
                                  url: `/categories/${c.slug}`,
                                }))
                              )
                            }
                            className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-[10px] font-bold text-slate-700"
                          >
                            + All Categories
                          </button>
                        )}
                        {linkOptions?.policies?.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              addBulkChildren(
                                idx,
                                linkOptions.policies.map((p) => ({
                                  label: p.title || p.name || p.slug,
                                  url: `/policies/${p.slug}`,
                                }))
                              )
                            }
                            className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-[10px] font-bold text-slate-700"
                          >
                            + All Policies
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => addChild(idx)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[10px] font-bold"
                        >
                          <Plus size={12} />
                          Add Link
                        </button>
                      </div>
                    </div>

                    {children.length === 0 ? (
                      <p className="text-[11px] text-slate-400 italic py-1">
                        No dropdown links yet. Add links individually or use the quick buttons above.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {children.map((child, cIdx) => {
                          const childVisible = child.enabled !== false;
                          return (
                            <div
                              key={child.id || cIdx}
                              className={`grid grid-cols-1 md:grid-cols-12 gap-2 items-center p-2.5 rounded-lg border bg-white ${
                                childVisible ? 'border-slate-200' : 'border-slate-200 opacity-60'
                              }`}
                            >
                              <div className="md:col-span-3">
                                <input
                                  type="text"
                                  value={child.label || ''}
                                  onChange={(e) =>
                                    updateChild(idx, cIdx, { label: e.target.value })
                                  }
                                  placeholder="Label"
                                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-[11px] font-semibold text-slate-900 focus:border-sky-500 focus:outline-none"
                                />
                              </div>

                              <div className="md:col-span-4">
                                <DestinationPicker
                                  compact
                                  currentUrl={child.url || ''}
                                  linkOptions={linkOptions}
                                  onPick={({ url, label }) => {
                                    const shouldSetLabel =
                                      !child.label || child.label === 'Submenu Link';
                                    updateChild(idx, cIdx, {
                                      url,
                                      ...(shouldSetLabel && label ? { label } : {}),
                                    });
                                  }}
                                />
                              </div>

                              <div className="md:col-span-3">
                                <input
                                  type="text"
                                  value={child.url || ''}
                                  onChange={(e) => updateChild(idx, cIdx, { url: e.target.value })}
                                  placeholder="/categories/..."
                                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-[11px] font-mono text-slate-700 focus:border-sky-500 focus:outline-none"
                                />
                              </div>

                              <div className="md:col-span-2 flex items-center justify-end gap-1">
                                <button
                                  type="button"
                                  onClick={() => moveChild(idx, cIdx, -1)}
                                  disabled={cIdx === 0}
                                  className="p-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                                >
                                  <ArrowUp size={11} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => moveChild(idx, cIdx, 1)}
                                  disabled={cIdx === children.length - 1}
                                  className="p-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                                >
                                  <ArrowDown size={11} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateChild(idx, cIdx, { enabled: !childVisible })
                                  }
                                  className="p-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                                >
                                  {childVisible ? (
                                    <Eye size={11} className="text-emerald-600" />
                                  ) : (
                                    <EyeOff size={11} />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removeChild(idx, cIdx)}
                                  className="p-1 rounded border border-rose-200 text-rose-600 hover:bg-rose-50"
                                >
                                  <Trash2 size={11} />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
