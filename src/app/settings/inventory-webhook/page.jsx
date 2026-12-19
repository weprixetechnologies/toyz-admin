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
} from 'lucide-react';

const DEFAULT_CONFIG = {
  sku_param: 'sku',
  product_name_param: 'product_name',
  inventory_param: 'inventory',
};

const PARAM_NAME_REGEX = /^[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+)*$/;
const FORBIDDEN_SEGMENTS = new Set(['__proto__', 'constructor', 'prototype']);

function validateParamName(value, label) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) return `${label} is required.`;
  if (trimmed.length > 64) return `${label} must be 64 characters or fewer.`;
  if (!PARAM_NAME_REGEX.test(trimmed)) {
    return `${label} may only contain letters, numbers, underscores, hyphens, and dot-separated segments.`;
  }
  if (trimmed.split('.').some((seg) => FORBIDDEN_SEGMENTS.has(seg))) {
    return `${label} contains a reserved segment name.`;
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

export default function InventoryWebhookSettingsPage() {
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [savedConfig, setSavedConfig] = useState(DEFAULT_CONFIG);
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
        const next = {
          sku_param: res.data.sku_param || DEFAULT_CONFIG.sku_param,
          product_name_param: res.data.product_name_param || DEFAULT_CONFIG.product_name_param,
          inventory_param: res.data.inventory_param || DEFAULT_CONFIG.inventory_param,
        };
        setConfig(next);
        setSavedConfig(next);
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
      // Non-blocking: logs table stays empty if fetch fails
    } finally {
      setLogsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConfig();
    loadLogs();
  }, [loadConfig, loadLogs]);

  const validationErrors = useMemo(() => {
    const errors = {
      sku_param: validateParamName(config.sku_param, 'SKU parameter name'),
      product_name_param: validateParamName(config.product_name_param, 'Product Name parameter name'),
      inventory_param: validateParamName(config.inventory_param, 'Inventory parameter name'),
      duplicate: null,
    };

    const s = config.sku_param.trim();
    const n = config.product_name_param.trim();
    const i = config.inventory_param.trim();
    if (s && n && i && new Set([s, n, i]).size !== 3) {
      errors.duplicate = 'All three parameter names must be distinct.';
    }
    return errors;
  }, [config]);

  const hasValidationError = Boolean(
    validationErrors.sku_param ||
      validationErrors.product_name_param ||
      validationErrors.inventory_param ||
      validationErrors.duplicate
  );

  const isDirty =
    config.sku_param.trim() !== savedConfig.sku_param ||
    config.product_name_param.trim() !== savedConfig.product_name_param ||
    config.inventory_param.trim() !== savedConfig.inventory_param;

  const samplePayload = useMemo(() => {
    const obj = {};
    setNestedSample(obj, config.sku_param || DEFAULT_CONFIG.sku_param, 'PRD-1001');
    setNestedSample(
      obj,
      config.product_name_param || DEFAULT_CONFIG.product_name_param,
      'Sample RC Car'
    );
    setNestedSample(obj, config.inventory_param || DEFAULT_CONFIG.inventory_param, 25);
    return JSON.stringify(obj, null, 2);
  }, [config]);

  const curlSnippet = useMemo(() => {
    const singleLine = JSON.stringify(JSON.parse(samplePayload));
    return `curl -X POST "${webhookUrl}" \\\n  -H "Content-Type: application/json" \\\n  -d '${singleLine}'`;
  }, [samplePayload, webhookUrl]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (hasValidationError) {
      toast.error(
        validationErrors.duplicate ||
          validationErrors.sku_param ||
          validationErrors.product_name_param ||
          validationErrors.inventory_param
      );
      return;
    }

    setSaving(true);
    try {
      const payload = {
        sku_param: config.sku_param.trim(),
        product_name_param: config.product_name_param.trim(),
        inventory_param: config.inventory_param.trim(),
      };
      const res = await adminApi.put('/admin/webhooks/inventory', payload);
      if (res.success) {
        const updated = {
          sku_param: res.data?.sku_param || payload.sku_param,
          product_name_param: res.data?.product_name_param || payload.product_name_param,
          inventory_param: res.data?.inventory_param || payload.inventory_param,
        };
        setConfig(updated);
        setSavedConfig(updated);
        toast.success('Webhook parameter names updated successfully!');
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
    setConfig({ ...DEFAULT_CONFIG });
    toast('Reset to default parameter names. Click Save Configuration to apply.', {
      icon: '🔄',
    });
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto py-16 flex flex-col items-center justify-center gap-3 text-slate-500 text-sm">
        <RefreshCw className="w-6 h-6 motion-safe:animate-spin text-sky-600" aria-hidden="true" />
        <span>Loading inventory webhook configuration...</span>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-600 shrink-0">
            <Radio className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">
              Inventory Webhook API
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Configure the incoming JSON parameter names used by the outward inventory webhook.
              If the posted SKU exists, its stock quantity is updated directly.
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
        <div className="flex items-center justify-between gap-2">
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

      {/* Parameter Name Configuration Form */}
      <form
        onSubmit={handleSave}
        className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Parameter Names Mapping
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Only parameter names are configurable here. Flat keys (e.g.{' '}
              <code className="font-mono text-slate-700">sku_code</code>) and dot-notation paths
              (e.g. <code className="font-mono text-slate-700">item.sku</code>) are supported.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* SKU param */}
          <label className="block">
            <span className="text-xs font-bold text-slate-700 uppercase tracking-wide">
              SKU Parameter Name
            </span>
            <input
              type="text"
              value={config.sku_param}
              onChange={(e) => setConfig((prev) => ({ ...prev, sku_param: e.target.value }))}
              placeholder="sku"
              className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm font-mono text-slate-900 bg-white focus:outline-none focus:ring-2 ${
                validationErrors.sku_param
                  ? 'border-rose-400 focus:ring-rose-200'
                  : 'border-slate-300 focus:border-sky-500 focus:ring-sky-100'
              }`}
            />
            {validationErrors.sku_param ? (
              <span className="mt-1.5 block text-xs text-rose-600">{validationErrors.sku_param}</span>
            ) : (
              <span className="mt-1.5 block text-xs text-slate-400">
                Matched against product &amp; variant SKU
              </span>
            )}
          </label>

          {/* Product Name param */}
          <label className="block">
            <span className="text-xs font-bold text-slate-700 uppercase tracking-wide">
              Product Name Parameter Name
            </span>
            <input
              type="text"
              value={config.product_name_param}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, product_name_param: e.target.value }))
              }
              placeholder="product_name"
              className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm font-mono text-slate-900 bg-white focus:outline-none focus:ring-2 ${
                validationErrors.product_name_param
                  ? 'border-rose-400 focus:ring-rose-200'
                  : 'border-slate-300 focus:border-sky-500 focus:ring-sky-100'
              }`}
            />
            {validationErrors.product_name_param ? (
              <span className="mt-1.5 block text-xs text-rose-600">
                {validationErrors.product_name_param}
              </span>
            ) : (
              <span className="mt-1.5 block text-xs text-slate-400">
                Recorded in inventory update notes
              </span>
            )}
          </label>

          {/* Inventory param */}
          <label className="block">
            <span className="text-xs font-bold text-slate-700 uppercase tracking-wide">
              Inventory Parameter Name
            </span>
            <input
              type="text"
              value={config.inventory_param}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, inventory_param: e.target.value }))
              }
              placeholder="inventory"
              className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm font-mono text-slate-900 bg-white focus:outline-none focus:ring-2 ${
                validationErrors.inventory_param
                  ? 'border-rose-400 focus:ring-rose-200'
                  : 'border-slate-300 focus:border-sky-500 focus:ring-sky-100'
              }`}
            />
            {validationErrors.inventory_param ? (
              <span className="mt-1.5 block text-xs text-rose-600">
                {validationErrors.inventory_param}
              </span>
            ) : (
              <span className="mt-1.5 block text-xs text-slate-400">
                Sets exact stock quantity (non-negative integer)
              </span>
            )}
          </label>
        </div>

        {validationErrors.duplicate && (
          <div className="flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs font-medium text-rose-700">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{validationErrors.duplicate}</span>
          </div>
        )}

        <div className="flex items-start gap-2.5 rounded-xl bg-sky-50 border border-sky-200/80 px-4 py-3 text-xs text-sky-900">
          <Info className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" aria-hidden="true" />
          <p>
            When outward posts a payload, the API looks up the value of{' '}
            <code className="font-mono font-semibold">{config.sku_param || 'sku'}</code> in{' '}
            <strong>products</strong> and <strong>product variants</strong>. If found, its{' '}
            <code className="font-mono">stock_qty</code> is replaced with the posted{' '}
            <code className="font-mono font-semibold">{config.inventory_param || 'inventory'}</code>{' '}
            value and product cache is refreshed. If the SKU does not exist, no record is created
            and the API returns <code className="font-mono">404</code>.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-slate-100">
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
            disabled={saving || hasValidationError}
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
      </form>

      {/* Live Payload & cURL Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
              <Code2 className="w-4 h-4 text-sky-400" aria-hidden="true" />
              <span>Expected JSON Payload</span>
            </div>
            <CopyButton text={samplePayload} label="Copy JSON" variant="dark" />
          </div>
          <pre
            tabIndex={0}
            className="p-4 text-xs leading-relaxed font-mono text-emerald-300 overflow-auto"
          >
            <code>{samplePayload}</code>
          </pre>
        </section>

        <section className="bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
              <Code2 className="w-4 h-4 text-amber-400" aria-hidden="true" />
              <span>Sample cURL Request</span>
            </div>
            <CopyButton text={curlSnippet} label="Copy cURL" variant="dark" />
          </div>
          <pre
            tabIndex={0}
            className="p-4 text-xs leading-relaxed font-mono text-slate-200 overflow-auto"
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
              No webhook inventory updates recorded yet.
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider border-b border-slate-100">
                <tr>
                  <th className="px-6 py-3 font-semibold">Time</th>
                  <th className="px-6 py-3 font-semibold">SKU</th>
                  <th className="px-6 py-3 font-semibold">Product</th>
                  <th className="px-6 py-3 font-semibold">Stock Change</th>
                  <th className="px-6 py-3 font-semibold">Note</th>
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
