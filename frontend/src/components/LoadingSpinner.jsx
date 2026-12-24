import React from 'react';
import { Loader2 } from 'lucide-react';

export default function LoadingSpinner({ size = 'md', message = '' }) {
  const sizeMap = {
    sm: 'h-4 w-4',
    md: 'h-8 w-8',
    lg: 'h-12 w-12'
  };

  return (
    <div className="flex flex-col items-center justify-center p-6 text-floral-steel dark:text-floral-soft">
      <Loader2 className={`${sizeMap[size] || sizeMap.md} animate-spin`} />
      {message && <p className="mt-3 text-sm font-medium">{message}</p>}
    </div>
  );
}

