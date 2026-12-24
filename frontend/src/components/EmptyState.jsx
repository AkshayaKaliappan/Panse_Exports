import React from 'react';
import { PackageOpen } from 'lucide-react';

export default function EmptyState({ title = 'No records found', description = 'There are no items to display at this time.', action = null, icon: Icon = PackageOpen }) {
  return (
    <div className="flex flex-col items-center justify-center p-12 text-center portal-card my-4">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-floral-powder/20 text-floral-steel dark:bg-floral-steel/20 dark:text-floral-powder mb-4">
        <Icon className="h-8 w-8" />
      </div>
      <h3 className="text-lg font-semibold text-floral-navy dark:text-gray-100">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-floral-steel dark:text-floral-soft">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

