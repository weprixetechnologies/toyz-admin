'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { adminApi } from '@/lib/api';
import toast from 'react-hot-toast';
import {
  Radio,
  Save,
  RotateCcw,
  Copy,
  Check,
  AlertCircle,
  RefreshCw,
  ArrowRight,
  Code2,
  History,
  Info,
  Lock,
  ShieldCheck,
  PencilLine,
  EyeOff,
} from 'lucide-react';

const PARAM_NAME_REGEX = /^[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+)*$/;
const FORBIDDEN_SEGMENTS = new Set(['__proto__', 'constructor', 'prototype']);

function validateParamName(value, label) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) return `${label} parameter name is required.`;
  if (trimmed.length > 64) return `${label} parameter name must be 64 characters or fewer.`;
  if (!PARAM_NAME_REGEX.test(trimmed)) {
    return 'Use letters, numbers, "_", "-", or dot-separated segments.';
  }
  if (trimmed.split('.').some((seg) => FORBIDDEN_SEGMENTS.has(seg))) {
    return 'Reserved segment name is not allowed.';
  }
  return null;
}

function setNestedSample(target, path, sampleValue) {
  const trimmed = String(path ?? '').trim();
  if (!trimmed) return;
  const parts = trimmed.split('.');
  if (parts.some((p) => !p || FORBIDDEN_SEGMENTS.has(p))) return;

  let cursor = target;
  for (let i = 0; i < parts.length - 1; i += 1) {
    const key = parts[i];
    if (
      !Object.prototype.hasOwnProperty.call(cursor, key) ||
      typeof cursor[key] !== 'object' ||
      cursor[key] === null
    ) {
      cursor[key] = {};
    }
    cursor = cursor[key];
  }
  cursor[parts[parts.length - 1]] = sampleValue;
}

function legacyCopy(text) {
  const previousFocus = document.activeElement;
  const field = Object.assign(document.createElement('textarea'), { value: text });
  field.setAttribute('readonly', '');
  field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0';
  document.body.append(field);
  field.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    field.remove();
    previousFocus?.focus?.({ preventScroll: true });
  }
}

function CopyButton({ text, label = 'Copy', variant = 'secondary' }) {
  const [status, setStatus] = useState(null); // 'copied' | 'failed' | null
  const [liveMessage, setLiveMessage] = useState('');
  const timerRef = useRef(null);
  const lastMsgRef = useRef('');

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = async () => {
    if (!text) return;
    let ok = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        ok = true;
      } else {
        ok = legacyCopy(text);
      }
    } catch {
      ok = legacyCopy(text);
    }

    if (timerRef.current) clearTimeout(timerRef.current);

    let msg = ok ? 'Copied' : 'Copy failed';
    if (msg === lastMsgRef.current) msg += '\u00A0';
    lastMsgRef.current = msg;

    setStatus(ok ? 'copied' : 'failed');
    setLiveMessage('');
    requestAnimationFrame(() => setLiveMessage(msg));

    timerRef.current = setTimeout(() => {
      setStatus(null);
      setLiveMessage('');
    }, 2000);
  };

  const styles =
    variant === 'dark'
      ? 'bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700'
      : 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-200';

  return (
    <span className="relative inline-flex items-center">
      <button
        type="button"
        onClick={handleCopy}
        data-copied={status === 'copied' ? '' : undefined}
        data-failed={status === 'failed' ? '' : undefined}
        className={`inline-flex items-center justify-center gap-1.5 min-h-[34px] min-w-[34px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 ${styles}`}
      >
        {status === 'copied' ? (
          <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" aria-hidden="true" />
        ) : status === 'failed' ? (
          <AlertCircle className="w-3.5 h-3.5 text-rose-500 shrink-0" aria-hidden="true" />
        ) : (
          <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        )}
        <span>{label}</span>
      </button>
      <span
        role="status"
        className={`pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-slate-900 px-2 py-0.5 text-[11px] font-medium text-white shadow transition-opacity duration-150 ${
          status ? 'opacity-100' : 'opacity-0'
        }`}
      >
        {liveMessage}
      </span>
    </span>
  );
}

const MODE_OPTIONS = [
  {
    value: 'ignore',
    label: 'Ignore',
    icon: EyeOff,
    activeClass: 'bg-slate-200 text-slate-900 border-slate-300',
  },
  {
    value: 'match',
    label: 'Match Only',
    icon: ShieldCheck,
    activeClass: 'bg-amber-100 text-amber-900 border-amber-300',
  },
  {
    value: 'update',
    label: 'Update',
    icon: PencilLine,
    activeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  },
];

export default function InventoryWebhookSettingsPage() {
  const [schema, setSchema] = useState([]);
  const [defaults, setDefaults] = useState({});
  const [itemsParam, setItemsParam] = useState('items');
  const [savedItemsParam, setSavedItemsParam] = useState('items');
  const [maxBatchSize, setMaxBatchSize] = useState(500);
  const [previewFormat, setPreviewFormat] = useState('batch'); // 'single' | 'array' | 'batch'
  const [fields, setFields] = useState({});
  const [savedFields, setSavedFields] = useState({});
  const [viewFilter, setViewFilter] = useState('all'); // 'all' | 'active'

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [logs, setLogs] = useState([]);
  const [logsLoading, setLogsLoading] = useState(true);

  const webhookUrl = `${adminApi.baseURL}/webhooks/inventory`;

  const loadConfig = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.get('/admin/webhooks/inventory', {}, { skipCache: true });
      if (res.success && res.data) {
        setSchema(Array.isArray(res.data.schema) ? res.data.schema : []);
        setDefaults(res.data.defaults || {});
        const loadedItemsParam = res.data.items_param || 'items';
        setItemsParam(loadedItemsParam);
        setSavedItemsParam(loadedItemsParam);
        if (res.data.max_batch_size) setMaxBatchSize(res.data.max_batch_size);
        const loadedFields = res.data.fields || {};
        setFields(loadedFields);
        setSavedFields(loadedFields);
      } else {
        toast.error(res.message || 'Failed to load webhook configuration');
      }
    } catch (err) {
      toast.error(err.message || 'Error loading webhook configuration');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadLogs = useCallback(async () => {
    setLogsLoading(true);
    try {
      const res = await adminApi.get(
        '/admin/webhooks/inventory/logs',
        { limit: 20 },
        { skipCache: true }
      );
      if (res.success && Array.isArray(res.data?.logs)) {
        setLogs(res.data.logs);
      }
    } catch (_) {
      // Non-blocking
    } finally {
      setLogsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConfig();
    loadLogs();
  }, [loadConfig, loadLogs]);

  const updateField = (key, patch) => {
    setFields((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        ...patch,
      },
    }));
  };

  // Group schema entries preserving backend order
  const groupedSchema = useMemo(() => {
    const groups = [];
    const map = new Map();
    for (const def of schema) {
      const mode = fields[def.key]?.mode || def.defaultMode;
      if (viewFilter === 'active' && mode === 'ignore') continue;
      if (!map.has(def.group)) {
        const bucket = { name: def.group, items: [] };
        map.set(def.group, bucket);
        groups.push(bucket);
      }
      map.get(def.group).items.push(def);
    }
    return groups;
  }, [schema, fields, viewFilter]);

  const counts = useMemo(() => {
    let match = 0;
    let update = 0;
    let ignore = 0;
    for (const def of schema) {
      const mode = fields[def.key]?.mode || def.defaultMode;
      if (mode === 'match') match += 1;
      else if (mode === 'update') update += 1;
      else ignore += 1;
    }
    return { match, update, ignore };
  }, [schema, fields]);

  const validationState = useMemo(() => {
    const fieldErrors = {};
    const paramOwners = new Map();
    const duplicateParams = [];
    const itemsParamError = validateParamName(itemsParam, 'Batch items array');

    for (const def of schema) {
      const entry = fields[def.key];
      if (!entry) continue;
      const err = validateParamName(entry.param, def.label);
      if (err) {
        fieldErrors[def.key] = err;
      }
      if (entry.mode !== 'ignore') {
        const trimmed = String(entry.param ?? '').trim();
        if (trimmed) {
          if (paramOwners.has(trimmed)) {
            duplicateParams.push({
              param: trimmed,
              fields: [paramOwners.get(trimmed), def.label],
            });
            fieldErrors[def.key] = `Duplicate active parameter name '${trimmed}'.`;
          } else {
            paramOwners.set(trimmed, def.label);
          }
        }
      }
    }

    return {
      itemsParamError,
      fieldErrors,
      duplicateParams,
      hasError:
        Boolean(itemsParamError) ||
        Object.keys(fieldErrors).length > 0 ||
        duplicateParams.length > 0,
    };
  }, [schema, fields, itemsParam]);

  const isDirty = useMemo(() => {
    if (String(itemsParam).trim() !== String(savedItemsParam).trim()) return true;
    return schema.some((def) => {
      const cur = fields[def.key];
      const saved = savedFields[def.key];
      if (!cur || !saved) return false;
      return String(cur.param).trim() !== String(saved.param).trim() || cur.mode !== saved.mode;
    });
  }, [schema, fields, savedFields, itemsParam, savedItemsParam]);

  const activeFieldList = useMemo(() => {
    return schema
      .filter((def) => {
        const entry = fields[def.key];
        return entry && entry.mode !== 'ignore';
      })
      .map((def) => ({
        key: def.key,
        label: def.label,
        param: String(fields[def.key]?.param || def.defaultParam).trim() || def.defaultParam,
        mode: def.lockedMode || fields[def.key]?.mode || def.defaultMode,
        type: def.type,
        sample: def.sample,
      }));
  }, [schema, fields]);

  const effectiveItemsParam = useMemo(() => {
    const cleaned = String(itemsParam ?? '')
      .trim()
      .split('.')
      .filter((seg) => seg && !FORBIDDEN_SEGMENTS.has(seg))
      .join('.');
    return cleaned || 'items';
  }, [itemsParam]);

  const samplePayload = useMemo(() => {
    const buildItem = (skuSample, nameSample, invDelta = 0) => {
      const obj = {};
      for (const field of activeFieldList) {
        let val = field.sample;
        if (field.key === 'sku') val = skuSample;
        else if (field.key === 'name') val = nameSample;
        else if (field.key === 'stock_qty' && typeof val === 'number') {
          val = Math.max(0, val + invDelta);
        }
        setNestedSample(obj, field.param, val);
      }
      return obj;
    };

    const item1 = buildItem('PRD-1001', 'Sample RC Car', 0);
    if (previewFormat === 'single') {
      return JSON.stringify(item1, null, 2);
    }

    const item2 = buildItem('PRD-1002', 'Sample Action Figure', -10);
    if (previewFormat === 'array') {
      return JSON.stringify([item1, item2], null, 2);
    }

    const wrapped = {};
    setNestedSample(wrapped, effectiveItemsParam, [item1, item2]);
    return JSON.stringify(wrapped, null, 2);
  }, [activeFieldList, effectiveItemsParam, previewFormat]);

  const curlSnippet = useMemo(() => {
    let singleLine = '{}';
    try {
      singleLine = JSON.stringify(JSON.parse(samplePayload));
    } catch (_) {}
    return `curl -X POST "${webhookUrl}" \\\n  -H "Content-Type: application/json" \\\n  -d '${singleLine}'`;
  }, [samplePayload, webhookUrl]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (validationState.hasError) {
      const firstErr =
        validationState.itemsParamError || Object.values(validationState.fieldErrors)[0];
      toast.error(firstErr || 'Please fix validation errors before saving.');
      return;
    }

    setSaving(true);
    try {
      const payloadFields = {};
      for (const def of schema) {
        const entry = fields[def.key] || { param: def.defaultParam, mode: def.defaultMode };
        payloadFields[def.key] = {
          param: String(entry.param).trim(),
          mode: def.lockedMode ? def.lockedMode : entry.mode,
        };
      }

      const res = await adminApi.put('/admin/webhooks/inventory', {
        items_param: String(itemsParam).trim(),
        fields: payloadFields,
      });
      if (res.success && res.data?.fields) {
        const nextItemsParam = res.data.items_param || String(itemsParam).trim();
        setItemsParam(nextItemsParam);
        setSavedItemsParam(nextItemsParam);
        setFields(res.data.fields);
        setSavedFields(res.data.fields);
        toast.success('Webhook field configuration saved!');
      } else {
        toast.error(res.message || 'Failed to save webhook configuration');
      }
    } catch (err) {
      toast.error(err.message || 'Error saving webhook configuration');
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = () => {
    if (!defaults || Object.keys(defaults).length === 0) return;
    const next = {};
    for (const def of schema) {
      const d = defaults[def.key];
      next[def.key] = d
        ? { param: d.param, mode: d.mode }
        : { param: def.defaultParam, mode: def.defaultMode };
    }
    setItemsParam('items');
    setFields(next);
    toast('Reset to default field mappings. Click Save Configuration to apply.', {
      icon: '🔄',
    });
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto py-16 flex flex-col items-center justify-center gap-3 text-slate-500 text-sm">
        <RefreshCw className="w-6 h-6 motion-safe:animate-spin text-sky-600" aria-hidden="true" />
        <span>Loading webhook configuration...</span>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-600 shrink-0">
            <Radio className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">
              Product &amp; Inventory Webhook API
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Choose which incoming JSON fields are matched only, allowed to update (including
              pricing, inventory, tax, dimensions, and flags), or ignored. Primary matching is
              always by <strong>SKU</strong>.
            </p>
          </div>
        </div>

        {isDirty && (
          <span className="self-start sm:self-center inline-flex items-center px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-xs font-semibold shrink-0">
            Unsaved changes
          </span>
        )}
      </div>

      {/* Webhook Endpoint URL */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
            Webhook Endpoint
          </h2>
          <span className="text-xs text-slate-500">Outward system sends HTTP POST JSON here</span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 bg-slate-50 border border-slate-200 rounded-xl p-3">
          <span className="inline-flex items-center self-start sm:self-center px-2.5 py-1 rounded-md bg-emerald-600 text-white text-xs font-bold tracking-wide shrink-0">
            POST
          </span>
          <code className="flex-1 text-xs sm:text-sm font-mono text-slate-900 break-all select-all">
            {webhookUrl}
          </code>
          <div className="shrink-0">
            <CopyButton text={webhookUrl} label="Copy URL" />
          </div>
        </div>
      </section>

      {/* Field Mapping Form */}
      <form
        onSubmit={handleSave}
        className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm"
      >
        {/* Form Header & Counters */}
        <div className="p-6 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Field Mapping &amp; Permissions
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Set each field&apos;s incoming JSON parameter name (flat or dot-notation like{' '}
              <code className="font-mono text-slate-700">pricing.mrp</code>) and choose{' '}
              <strong>Match Only</strong>, <strong>Update</strong>, or <strong>Ignore</strong>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 font-semibold">
              {counts.match} Match
            </span>
            <span className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">
              {counts.update} Update
            </span>
            <span className="px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-slate-600 font-semibold">
              {counts.ignore} Ignored
            </span>

            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 ml-1">
              <button
                type="button"
                onClick={() => setViewFilter('all')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                  viewFilter === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                }`}
              >
                All ({schema.length})
              </button>
              <button
                type="button"
                onClick={() => setViewFilter('active')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                  viewFilter === 'active' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                }`}
              >
                Active ({counts.match + counts.update})
              </button>
            </div>
          </div>
        </div>

        {/* Batch Wrapper Key */}
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50/70 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          <div className="lg:col-span-7">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              Multiple SKUs / Batch Array Parameter
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Accepts a <strong>single JSON object</strong>, a <strong>top-level JSON array</strong>,
              or a <strong>wrapped array</strong> under the key below (up to {maxBatchSize} items
              per request). Each SKU is validated and updated independently.
            </p>
          </div>
          <div className="lg:col-span-5">
            <label className="block">
              <span className="sr-only">Batch items array JSON parameter name</span>
              <input
                type="text"
                value={itemsParam}
                onChange={(e) => setItemsParam(e.target.value)}
                placeholder="items"
                className={`w-full rounded-lg border px-3 py-2 text-xs sm:text-sm font-mono text-slate-900 bg-white focus:outline-none focus:ring-2 ${
                  validationState.itemsParamError
                    ? 'border-rose-400 focus:ring-rose-200'
                    : 'border-slate-300 focus:border-sky-500 focus:ring-sky-100'
                }`}
              />
            </label>
            {validationState.itemsParamError && (
              <span className="mt-1 block text-[11px] text-rose-600">
                {validationState.itemsParamError}
              </span>
            )}
          </div>
        </div>

        {/* Grouped Fields */}
        <div className="divide-y divide-slate-200">
          {groupedSchema.map((group) => (
            <div key={group.name}>
              <div className="px-6 py-2.5 bg-slate-50 border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {group.name}
              </div>

              <div className="divide-y divide-slate-100">
                {group.items.map((def) => {
                  const entry = fields[def.key] || {
                    param: def.defaultParam,
                    mode: def.defaultMode,
                  };
                  const err = validationState.fieldErrors[def.key];
                  const isLocked = Boolean(def.lockedMode);

                  return (
                    <div
                      key={def.key}
                      className={`px-6 py-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start lg:items-center transition-colors ${
                        entry.mode === 'ignore' ? 'bg-slate-50/40' : 'bg-white'
                      }`}
                    >
                      {/* Field Info */}
                      <div className="lg:col-span-4 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-slate-900">{def.label}</span>
                          <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                            {def.type}
                          </span>
                          {def.supportsVariant && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200">
                              +Variant
                            </span>
                          )}
                          {isLocked && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300">
                              <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                              Primary
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">{def.description}</p>
                      </div>

                      {/* Parameter Name Input */}
                      <div className="lg:col-span-4">
                        <label className="block">
                          <span className="sr-only">{def.label} JSON parameter name</span>
                          <input
                            type="text"
                            value={entry.param}
                            onChange={(e) => updateField(def.key, { param: e.target.value })}
                            placeholder={def.defaultParam}
                            className={`w-full rounded-lg border px-3 py-2 text-xs sm:text-sm font-mono text-slate-900 bg-white focus:outline-none focus:ring-2 ${
                              err
                                ? 'border-rose-400 focus:ring-rose-200'
                                : 'border-slate-300 focus:border-sky-500 focus:ring-sky-100'
                            }`}
                          />
                        </label>
                        {err && <span className="mt-1 block text-[11px] text-rose-600">{err}</span>}
                      </div>

                      {/* Mode Selector */}
                      <div className="lg:col-span-4 flex lg:justify-end">
                        {isLocked ? (
                          <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold">
                            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Primary Match (Required)</span>
                          </div>
                        ) : (
                          <div
                            className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-slate-50 p-0.5 gap-0.5"
                            role="group"
                            aria-label={`${def.label} action mode`}
                          >
                            {MODE_OPTIONS.map((opt) => {
                              const Icon = opt.icon;
                              const active = entry.mode === opt.value;
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  aria-pressed={active}
                                  onClick={() => updateField(def.key, { mode: opt.value })}
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold border transition-colors ${
                                    active
                                      ? opt.activeClass
                                      : 'border-transparent text-slate-500 hover:text-slate-800'
                                  }`}
                                >
                                  <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  <span>{opt.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Behavior Explanation + Actions */}
        <div className="p-6 border-t border-slate-200 bg-slate-50/60 space-y-4">
          <div className="flex items-start gap-2.5 rounded-xl bg-sky-50 border border-sky-200/80 px-4 py-3 text-xs text-sky-900">
            <Info className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" aria-hidden="true" />
            <ul className="space-y-1 list-disc list-inside">
              <li>
                <strong>Multiple SKUs</strong> in one POST (top-level array or under{' '}
                <code className="font-mono">{itemsParam || 'items'}</code>) are processed
                independently: valid items update even if another SKU fails. Mixed outcomes return{' '}
                <code className="font-mono">207 Multi-Status</code> with per-item{' '}
                <code className="font-mono">results</code> and <code className="font-mono">summary</code>.
              </li>
              <li>
                <strong>SKU</strong> is always required and matched against{' '}
                <code className="font-mono">products</code> first, then{' '}
                <code className="font-mono">product_variants</code>. Unknown SKUs return{' '}
                <code className="font-mono">404</code> without creating records.
              </li>
              <li>
                <strong>Match Only</strong> fields are never modified. If present in the payload and
                different from the database value, the webhook aborts with{' '}
                <code className="font-mono">409 Conflict</code>.
              </li>
              <li>
                <strong>Update</strong> fields overwrite the database value when present in the
                payload (omitted fields are left unchanged). Fields marked <strong>+Variant</strong>{' '}
                update the variant row when a variant SKU is matched.
              </li>
              <li>
                <strong>Ignore</strong> fields are completely untouched even if posted.
              </li>
            </ul>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-500">
              {validationState.hasError ? (
                <span className="text-rose-600 font-semibold">
                  Fix highlighted parameter errors before saving.
                </span>
              ) : isDirty ? (
                <span className="text-amber-700 font-semibold">
                  You have unsaved configuration changes.
                </span>
              ) : (
                <span>All changes saved.</span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleResetDefaults}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset Defaults</span>
              </button>

              <button
                type="submit"
                disabled={saving || validationState.hasError}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold bg-sky-600 hover:bg-sky-700 text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm"
              >
                {saving ? (
                  <RefreshCw className="w-3.5 h-3.5 motion-safe:animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{saving ? 'Saving...' : 'Save Configuration'}</span>
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Live Payload & cURL Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden shadow-sm flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-800">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                <Code2 className="w-4 h-4 text-sky-400" aria-hidden="true" />
                <span>Expected JSON Payload (Active Fields)</span>
              </div>
              <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                {previewFormat === 'batch'
                  ? `{ "${effectiveItemsParam}": [ { ... }, { ... } ] }`
                  : previewFormat === 'array'
                  ? `[ { ... }, { ... } ]`
                  : `{ ... }`}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-lg border border-slate-700 bg-slate-900 p-0.5 text-[11px]">
                {[
                  { key: 'batch', label: 'Wrapped Array' },
                  { key: 'array', label: 'Array' },
                  { key: 'single', label: 'Single' },
                ].map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setPreviewFormat(opt.key)}
                    className={`px-2 py-0.5 rounded font-semibold transition-colors ${
                      previewFormat === opt.key
                        ? 'bg-sky-600 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <CopyButton text={samplePayload} label="Copy JSON" variant="dark" />
            </div>
          </div>
          <pre
            tabIndex={0}
            className="p-4 text-xs leading-relaxed font-mono text-emerald-300 overflow-auto max-h-96 flex-1"
          >
            <code>{samplePayload}</code>
          </pre>
          {activeFieldList.length > 0 && (
            <div className="px-4 py-2.5 border-t border-slate-800 bg-slate-900/70 flex flex-wrap items-center gap-1.5 text-[11px]">
              {activeFieldList.map((field) => (
                <span
                  key={field.key}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-mono border ${
                    field.mode === 'update'
                      ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                      : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                  }`}
                >
                  <span>{field.param}</span>
                  <span className="opacity-70">
                    ({field.key === 'sku' ? 'primary match' : field.mode})
                  </span>
                </span>
              ))}
            </div>
          )}
        </section>

        <section className="bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden shadow-sm flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-800">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                <Code2 className="w-4 h-4 text-amber-400" aria-hidden="true" />
                <span>Sample cURL Request</span>
              </div>
              <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                Matches selected format: {previewFormat === 'batch' ? 'Wrapped Array' : previewFormat === 'array' ? 'Top-Level Array' : 'Single Object'}
              </p>
            </div>
            <CopyButton text={curlSnippet} label="Copy cURL" variant="dark" />
          </div>
          <pre
            tabIndex={0}
            className="p-4 text-xs leading-relaxed font-mono text-slate-200 overflow-auto max-h-96 flex-1"
          >
            <code>{curlSnippet}</code>
          </pre>
        </section>
      </div>

      {/* Recent Webhook Updates */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-slate-500" aria-hidden="true" />
            <h2 className="text-sm font-bold text-slate-900">Recent Webhook Updates</h2>
          </div>
          <button
            type="button"
            onClick={loadLogs}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${logsLoading ? 'motion-safe:animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          {logsLoading ? (
            <div className="p-6 text-center text-xs text-slate-500">Loading recent logs...</div>
          ) : logs.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              No webhook updates recorded yet.
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider border-b border-slate-100">
                <tr>
                  <th className="px-6 py-3 font-semibold">Time</th>
                  <th className="px-6 py-3 font-semibold">SKU</th>
                  <th className="px-6 py-3 font-semibold">Product</th>
                  <th className="px-6 py-3 font-semibold">Stock</th>
                  <th className="px-6 py-3 font-semibold">Updated Fields / Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/60">
                    <td className="px-6 py-3 whitespace-nowrap text-slate-500">
                      {log.created_at ? new Date(log.created_at).toLocaleString() : '—'}
                    </td>
                    <td className="px-6 py-3 font-mono font-semibold text-slate-900">
                      {log.sku || '—'}
                    </td>
                    <td className="px-6 py-3">{log.product_name || '—'}</td>
                    <td className="px-6 py-3 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 font-mono">
                        <span className="text-slate-500">{log.qty_before}</span>
                        <ArrowRight className="w-3 h-3 text-slate-400" aria-hidden="true" />
                        <span className="font-bold text-emerald-700">{log.qty_after}</span>
                      </span>
                    </td>
                    <td className="px-6 py-3 text-slate-500">{log.note || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
