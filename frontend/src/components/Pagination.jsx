import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function Pagination({ page, totalPages, total, onPageChange }) {
  if (totalPages <= 1) return null;

  return (
    <div className="flex items-center justify-between border-t border-floral-border px-4 py-3 sm:px-6 dark:border-floral-darkborder">
      <div className="hidden sm:block">
        <p className="text-xs text-floral-steel dark:text-floral-soft">
          Showing page <span className="font-semibold text-floral-navy dark:text-white">{page}</span> of{' '}
          <span className="font-semibold text-floral-navy dark:text-white">{totalPages}</span> ({total} records)
        </p>
      </div>
      <div className="flex items-center gap-2">
        <button
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          className="btn-secondary flex items-center gap-1 text-xs px-2.5 py-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <ChevronLeft className="h-4 w-4" />
          Previous
        </button>
        <span className="text-xs font-medium text-floral-navy px-2 dark:text-floral-powder sm:hidden">
          {page} / {totalPages}
        </span>
        <button
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          className="btn-secondary flex items-center gap-1 text-xs px-2.5 py-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Next
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

