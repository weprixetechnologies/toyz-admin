'use client';
import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { Wrench, CheckCircle2, AlertTriangle, RefreshCw } from 'lucide-react';

export default function CouponsPage() {
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [report, setReport] = useState(null);

  const loadCoupons = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/coupons', {}, { skipCache: true });
      if (res.success && res.data) {
        const list = Array.isArray(res.data.coupons)
          ? res.data.coupons
          : Array.isArray(res.data)
          ? res.data
          : [];
        setCoupons(list);
      } else {
        setCoupons([]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCoupons();
  }, [loadCoupons]);

  const handleCheckAndFix = async () => {
    setChecking(true);
    try {
      const res = await api.post('/admin/coupons/check-and-fix', {});
      if (res.success && res.data) {
        setReport(res.data);
        toast.success(res.message || 'Check complete');
        await loadCoupons();
      } else {
        toast.error(res.message || 'Diagnostic check failed');
      }
    } catch (err) {
      toast.error(err.message || 'Diagnostic check failed');
    } finally {
      setChecking(false);
    }
  };

  return (
    <>
      <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Coupons &amp; Promo Codes</h1>
          <p className="text-slate-500 text-sm">Manage single-use and bulk promotional coupons</p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleCheckAndFix}
            disabled={checking}
            className="inline-flex items-center gap-2 border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 px-4 py-2 rounded-lg text-sm font-semibold transition disabled:opacity-50"
          >
            {checking ? <RefreshCw size={15} className="animate-spin" /> : <Wrench size={15} />}
            <span>{checking ? 'Checking...' : 'Check Issue & Fix'}</span>
          </button>
          <Link
            href="/coupons/bulk-generate"
            className="bg-slate-800 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-slate-900 transition"
          >
            Bulk Generate
          </Link>
          <Link
            href="/coupons/new"
            className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 transition"
          >
            + New Coupon
          </Link>
        </div>
      </div>

      {report && (
        <div className="mb-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                  report.healthy
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-900'
                }`}
              >
                {report.fixes_applied > 0
                  ? `${report.fixes_applied} Fix${report.fixes_applied === 1 ? '' : 'es'} Applied`
                  : report.healthy
                  ? 'Healthy'
                  : 'Warnings Found'}
              </span>
              <span className="text-xs text-slate-500">
                Checked {report.checked_at ? new Date(report.checked_at).toLocaleString() : 'now'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setReport(null)}
              className="text-xs font-semibold text-slate-400 hover:text-slate-700"
            >
              Dismiss
            </button>
          </div>

          <ul className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
            {(report.checks || []).map((chk, idx) => (
              <li
                key={idx}
                className={`flex items-start gap-2 rounded-lg p-2.5 border ${
                  chk.status === 'fixed'
                    ? 'bg-sky-50 border-sky-200'
                    : chk.status === 'warning'
                    ? 'bg-amber-50 border-amber-200'
                    : 'bg-slate-50 border-slate-200'
                }`}
              >
                {chk.status === 'warning' ? (
                  <AlertTriangle size={15} className="text-amber-600 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2
                    size={15}
                    className={
                      chk.status === 'fixed'
                        ? 'text-sky-600 shrink-0 mt-0.5'
                        : 'text-emerald-600 shrink-0 mt-0.5'
                    }
                  />
                )}
                <div>
                  <div className="font-bold text-slate-900">{chk.name}</div>
                  <div className="text-slate-600 mt-0.5">{chk.detail}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-slate-500">Loading coupons...</div>
        ) : coupons.length === 0 ? (
          <div className="p-8 text-center text-slate-500">No coupons created yet.</div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase font-semibold text-slate-600">
                <th className="p-4">Code</th>
                <th className="p-4">Discount</th>
                <th className="p-4">Min Cart</th>
                <th className="p-4">Usage Limit</th>
                <th className="p-4">Used Count</th>
                <th className="p-4">Expiry</th>
                <th className="p-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {(Array.isArray(coupons) ? coupons : []).map((c) => {
                const isPercent =
                  c.discount_type === 'percent' || c.discount_type === 'percentage';
                const limitVal = c.max_uses ?? c.usage_limit;
                const usedVal = c.uses_count ?? c.used_count ?? 0;

                return (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="p-4 font-mono font-bold text-indigo-600">{c.code}</td>
                    <td className="p-4 font-semibold">
                      {isPercent ? `${c.discount_value}%` : `₹${c.discount_value}`}
                    </td>
                    <td className="p-4 text-slate-600">
                      ₹{c.min_cart_value ?? c.min_order_amount ?? 0}
                    </td>
                    <td className="p-4">{limitVal ? limitVal : 'Unlimited'}</td>
                    <td className="p-4 font-medium">{usedVal}</td>
                    <td className="p-4 text-slate-500">
                      {c.expires_at ? new Date(c.expires_at).toLocaleDateString() : 'Never'}
                    </td>
                    <td className="p-4">
                      <span
                        className={`px-2 py-1 rounded-full text-xs font-bold ${
                          c.is_active
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {c.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
