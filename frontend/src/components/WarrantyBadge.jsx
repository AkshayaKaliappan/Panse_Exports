import React from 'react';
import { ShieldCheck, ShieldAlert, AlertTriangle } from 'lucide-react';

export default function WarrantyBadge({ status, isExpiringSoon = false }) {
  if (!status) return null;

  const s = String(status).toLowerCase();

  if (isExpiringSoon && s === 'active') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-300 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-700 animate-pulse">
        <AlertTriangle className="h-3.5 w-3.5" />
        Expiring Soon (&lt; 30d)
      </span>
    );
  }

  if (s === 'active') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
        <ShieldCheck className="h-3.5 w-3.5" />
        Active Warranty
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600 border border-gray-300 dark:bg-gray-800 dark:text-gray-400 dark:border-gray-700">
      <ShieldAlert className="h-3.5 w-3.5" />
      Inactive / Expired
    </span>
  );
}

