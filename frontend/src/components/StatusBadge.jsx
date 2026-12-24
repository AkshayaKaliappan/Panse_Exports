import React from 'react';

export default function StatusBadge({ status, type = 'status' }) {
  if (!status) return null;

  const s = String(status).toUpperCase();

  // Color mappings adhering to Blue Floral palette
  let bgClass = 'bg-floral-powder/20 text-floral-navy border-floral-soft/30 dark:bg-floral-navy/60 dark:text-floral-powder';

  if (s === 'COMPLETED' || s === 'ACTIVE') {
    bgClass = 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800';
  } else if (s === 'PENDING') {
    bgClass = 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800';
  } else if (s === 'IN_PROGRESS') {
    bgClass = 'bg-floral-soft/20 text-floral-steel border-floral-soft dark:bg-floral-steel/30 dark:text-floral-powder dark:border-floral-steel';
  } else if (s === 'OVERDUE' || s === 'URGENT' || s === 'INACTIVE' || s === 'EXPIRED') {
    bgClass = 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800';
  } else if (s === 'HIGH') {
    bgClass = 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-800';
  } else if (s === 'MEDIUM') {
    bgClass = 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800';
  } else if (s === 'LOW') {
    bgClass = 'bg-gray-100 text-gray-700 border-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-700';
  }

  // Format label nicely
  const label = s.replace('_', ' ');

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${bgClass}`}>
      {label}
    </span>
  );
}

