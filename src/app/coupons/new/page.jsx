'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { Wrench, CheckCircle2, AlertTriangle, RefreshCw } from 'lucide-react';

export default function NewCouponPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    code: '',
    discount_type: 'percent',
    discount_value: '',
    min_cart_value: '0',
    max_discount: '',
    max_uses: '',
    expires_at: '',
    is_active: true
  });
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState(null);
  const [checking, setChecking] = useState(false);
  const [report, setReport] = useState(null);

  const handleCheckAndFix = async () => {
    setChecking(true);
    try {
      const res = await api.post('/admin/coupons/check-and-fix', {});
      if (res.success && res.data) {
        setReport(res.data);
        setErr(null);
        toast.success(res.message || 'Check complete');
      } else {
        toast.error(res.message || 'Failed to run diagnostic');
      }
    } catch (error) {
      toast.error(error.message || 'Diagnostic failed');
    } finally {
      setChecking(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErr(null);
    try {
      const res = await api.post('/admin/coupons', {
        code: form.code.trim().toUpperCase(),
        discount_type: form.discount_type,
        discount_value: parseFloat(form.discount_value),
        min_cart_value: parseFloat(form.min_cart_value || 0),
        max_discount: form.max_discount ? parseFloat(form.max_discount) : null,
        max_uses: form.max_uses ? parseInt(form.max_uses, 10) : null,
        expires_at: form.expires_at || null,
        is_active: form.is_active ? 1 : 0,
      });
      if (res.success) {
        toast.success('Coupon created successfully!');
        router.push('/coupons');
      } else {
        setErr(res.message || 'Failed to create coupon');
      }
    } catch (error) {
      setErr(error.message || 'Error creating coupon');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="max-w-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <h1 className="text-2xl font-bold text-slate-800">Create Coupon Code</h1>
          <button
            type="button"
            onClick={handleCheckAndFix}
            disabled={checking}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold transition disabled:opacity-50"
          >
            {checking ? <RefreshCw size={14} className="animate-spin" /> : <Wrench size={14} />}
            <span>{checking ? 'Checking...' : 'Check Issue & Fix'}</span>
          </button>
        </div>

        {err && <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-lg mb-4 text-sm font-medium">{err}</div>}

        {report && (
          <div className="mb-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-slate-800">
              <span>Diagnostic Report ({report.fixes_applied} fix{report.fixes_applied === 1 ? '' : 'es'} applied)</span>
              <button type="button" onClick={() => setReport(null)} className="text-slate-400 hover:text-slate-600">Dismiss</button>
            </div>
            <ul className="space-y-1.5 text-xs">
              {(report.checks || []).map((chk, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  {chk.status === 'warning' ? (
                    <AlertTriangle size={14} className="text-amber-500 shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2 size={14} className={chk.status === 'fixed' ? 'text-sky-600 shrink-0 mt-0.5' : 'text-emerald-600 shrink-0 mt-0.5'} />
                  )}
                  <span>
                    <strong className="text-slate-800">{chk.name}:</strong>{' '}
                    <span className="text-slate-600">{chk.detail}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <form onSubmit={handleSubmit} className="bg-white p-6 rounded-lg border shadow-sm space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Coupon Code</label>
            <input
              type="text"
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
              placeholder="e.g. SAVE20"
              className="w-full border rounded px-3 py-2 font-mono text-lg font-bold text-indigo-600"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Discount Type</label>
              <select
                value={form.discount_type}
                onChange={(e) => setForm({ ...form, discount_type: e.target.value })}
                className="w-full border rounded px-3 py-2 text-sm bg-white"
              >
                <option value="percent">Percentage (%)</option>
                <option value="flat">Flat Amount (₹)</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Discount Value</label>
              <input
                type="number"
                step="0.01"
                value={form.discount_value}
                onChange={(e) => setForm({ ...form, discount_value: e.target.value })}
                className="w-full border rounded px-3 py-2 text-sm"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Min Order Amount (₹)</label>
              <input
                type="number"
                value={form.min_cart_value}
                onChange={(e) => setForm({ ...form, min_cart_value: e.target.value })}
                className="w-full border rounded px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Total Usage Limit (Optional)</label>
              <input
                type="number"
                value={form.max_uses}
                onChange={(e) => setForm({ ...form, max_uses: e.target.value })}
                placeholder="Unlimited if blank"
                className="w-full border rounded px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Max Discount Cap ₹ (Optional)</label>
              <input
                type="number"
                step="0.01"
                value={form.max_discount}
                onChange={(e) => setForm({ ...form, max_discount: e.target.value })}
                placeholder="No cap if blank"
                className="w-full border rounded px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Expiry Date (Optional)</label>
              <input
                type="date"
                value={form.expires_at}
                onChange={(e) => setForm({ ...form, expires_at: e.target.value })}
                className="w-full border rounded px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t">
            <button
              type="button"
              onClick={() => router.back()}
              className="px-4 py-2 border rounded text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2 bg-indigo-600 text-white rounded text-sm font-medium hover:bg-indigo-700"
            >
              {saving ? 'Creating...' : 'Create Coupon'}
            </button>
          </div>
        </form>
      </div>
    </>
  );
}
