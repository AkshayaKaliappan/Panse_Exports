import React from 'react';
import StatusBadge from './StatusBadge';
import WarrantyBadge from './WarrantyBadge';
import {
  X,
  Wrench,
  User,
  Phone,
  MapPin,
  Cpu,
  Calendar,
  AlertTriangle,
  Clock,
  ShoppingBag,
  CheckCircle2,
  FileText,
  MessageSquare
} from 'lucide-react';
import { format } from 'date-fns';

export default function ServiceRequestDetailModal({
  isOpen,
  onClose,
  request,
  onUpdateStatus
}) {
  if (!isOpen || !request) return null;

  const isOverdue =
    (request.status === 'PENDING' || request.status === 'IN_PROGRESS') &&
    request.dueDate &&
    new Date(request.dueDate) < new Date();

  const hasInstallation = Boolean(request.installation || request.product || request.installationId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="portal-card w-full max-w-2xl p-6 animate-in fade-in zoom-in-95 duration-150 max-h-[92vh] overflow-y-auto space-y-5">
        {/* Modal Header */}
        <div className="flex items-start justify-between border-b border-floral-border pb-4 dark:border-floral-darkborder">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="font-mono text-base font-bold text-floral-navy dark:text-white">
                {request.serviceRequestId}
              </span>
              <StatusBadge status={request.status} />
              <StatusBadge status={request.priority} />
              {isOverdue && (
                <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                  OVERDUE
                </span>
              )}
            </div>
            <p className="text-xs text-floral-steel dark:text-floral-soft mt-1">
              Complaint logged on{' '}
              {request.complaintDate ? format(new Date(request.complaintDate), 'dd MMMM yyyy') : 'N/A'} • Due by{' '}
              <strong className={isOverdue ? 'text-rose-600' : 'text-floral-navy dark:text-white'}>
                {request.dueDate ? format(new Date(request.dueDate), 'dd MMMM yyyy') : 'N/A'}
              </strong>
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-floral-steel hover:bg-floral-light dark:hover:bg-floral-darkbg"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Unabridged Issue Description */}
        <div className="rounded-xl border border-floral-border/80 bg-floral-light/50 p-4 dark:border-floral-darkborder dark:bg-floral-darkbg/40">
          <div className="flex items-center gap-2 mb-2 text-xs font-bold text-floral-navy dark:text-floral-powder uppercase tracking-wider">
            <FileText className="h-4 w-4 text-floral-steel" />
            <span>Complete Issue Description & Diagnostic Notes</span>
          </div>
          <p className="text-xs leading-relaxed text-floral-navy dark:text-white whitespace-pre-wrap font-sans">
            {request.issue || 'No detailed issue notes recorded.'}
          </p>
        </div>

        {/* Service Completion Details (Technician Review / Comment & Timestamp) */}
        {(request.status === 'COMPLETED' || request.completedAt || request.completionReview) && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/20 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider">
                <MessageSquare className="h-4 w-4" />
                <span>Technician Service Completion Review</span>
              </div>
              <StatusBadge status={request.status} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-emerald-700/80 dark:text-emerald-400/80 block text-[11px]">
                  Completed By
                </span>
                <span className="font-semibold text-floral-navy dark:text-white">
                  {request.completedByName || request.technician?.name || 'Technician'}
                </span>
              </div>
              <div>
                <span className="text-emerald-700/80 dark:text-emerald-400/80 block text-[11px]">
                  Completion Date & Time
                </span>
                <span className="font-medium text-floral-navy dark:text-white">
                  {request.completedAt
                    ? format(new Date(request.completedAt), 'dd MMM yyyy, HH:mm')
                    : request.updatedAt
                    ? format(new Date(request.updatedAt), 'dd MMM yyyy, HH:mm')
                    : 'N/A'}
                </span>
              </div>
            </div>

            <div className="pt-1">
              <span className="text-emerald-700/80 dark:text-emerald-400/80 block text-[11px] mb-1">
                Review / Remarks
              </span>
              <p className="text-xs leading-relaxed text-floral-navy dark:text-white whitespace-pre-wrap bg-white/80 dark:bg-floral-card p-3 rounded-lg border border-emerald-200/70 dark:border-emerald-900/40">
                {request.completionReview || 'Completed with no additional remarks entered.'}
              </p>
            </div>
          </div>
        )}

        {/* Customer Profile & Hardware Details (2-col grid) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Customer Details */}
          <div className="rounded-xl border border-floral-border/70 p-4 dark:border-floral-darkborder bg-white dark:bg-floral-card">
            <div className="flex items-center gap-2 mb-3 text-xs font-bold text-floral-navy dark:text-floral-powder uppercase tracking-wider">
              <User className="h-4 w-4 text-floral-steel" />
              <span>Customer Information</span>
            </div>
            <div className="space-y-2 text-xs">
              <div>
                <span className="text-floral-steel block text-[11px]">Customer Name</span>
                <span className="font-semibold text-floral-navy dark:text-white">
                  {request.customer?.name || request.customerName || 'N/A'}
                </span>
              </div>
              <div>
                <span className="text-floral-steel block text-[11px]">Phone Contact</span>
                <a
                  href={`tel:${request.customer?.phone || request.customerPhone}`}
                  className="font-medium text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1.5"
                >
                  <Phone className="h-3 w-3" />
                  <span>{request.customer?.phone || request.customerPhone || 'N/A'}</span>
                </a>
              </div>
              <div>
                <span className="text-floral-steel block text-[11px]">Location / Address</span>
                <div className="flex items-start gap-1.5 text-floral-navy dark:text-floral-powder mt-0.5">
                  <MapPin className="h-3.5 w-3.5 text-floral-steel shrink-0 mt-0.5" />
                  <span>
                    {request.customer?.address || request.customerAddress || ''}
                    {request.customer?.city || request.customerCity
                      ? `, ${request.customer?.city || request.customerCity}`
                      : ''}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Installed Hardware Specs & Warranty */}
          <div className="rounded-xl border border-floral-border/70 p-4 dark:border-floral-darkborder bg-white dark:bg-floral-card">
            <div className="flex items-center gap-2 mb-3 text-xs font-bold text-floral-navy dark:text-floral-powder uppercase tracking-wider">
              <Cpu className="h-4 w-4 text-floral-steel" />
              <span>Installed Unit & Hardware Specs</span>
            </div>
            {!hasInstallation ? (
              <div className="p-3 rounded-lg bg-floral-light/70 dark:bg-floral-darkbg border border-floral-border/60 text-xs space-y-1">
                <div className="inline-flex items-center gap-1.5 font-semibold text-floral-navy dark:text-white">
                  <Wrench className="h-3.5 w-3.5 text-floral-steel" />
                  <span>Service Only</span>
                </div>
                <p className="text-[11px] text-floral-steel dark:text-floral-soft">
                  General service request without a linked installed product or serial number.
                </p>
              </div>
            ) : (
              <div className="space-y-2 text-xs">
                <div>
                  <span className="text-floral-steel block text-[11px]">Product & Brand</span>
                  <span className="font-semibold text-floral-navy dark:text-white">
                    {request.installation?.product || request.product || 'N/A'}
                  </span>
                  <div className="text-[11px] text-floral-steel">
                    Brand: {request.installation?.brand || request.brand || 'N/A'} • Model:{' '}
                    <span className="font-mono">{request.installation?.model || request.model || 'N/A'}</span>
                  </div>
                </div>

                <div>
                  <span className="text-floral-steel block text-[11px]">Hardware Serial Number</span>
                  <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-floral-light text-floral-navy dark:bg-floral-darkbg dark:text-floral-powder border border-floral-border/60 inline-block">
                    {request.installation?.serialNumber || request.serialNumber || 'N/A'}
                  </span>
                </div>

                {(request.installation?.purchasedFrom || request.purchasedFrom) && (
                  <div>
                    <span className="text-floral-steel block text-[11px]">Purchased From (Vendor)</span>
                    <div className="flex items-center gap-1 font-medium text-floral-navy dark:text-white">
                      <ShoppingBag className="h-3 w-3 text-floral-steel shrink-0" />
                      <span>{request.installation?.purchasedFrom || request.purchasedFrom}</span>
                    </div>
                  </div>
                )}

                <div>
                  <span className="text-floral-steel block text-[11px]">Warranty Status</span>
                  <div className="flex items-center gap-2 mt-0.5">
                    <WarrantyBadge status={request.warrantyStatus || request.installation?.warrantyStatus} />
                    <span className="text-[11px] text-floral-steel">
                      Expiry:{' '}
                      {request.warrantyExpiryDate || request.installation?.warrantyExpiryDate
                        ? format(
                            new Date(request.warrantyExpiryDate || request.installation?.warrantyExpiryDate),
                            'dd/MM/yyyy'
                          )
                        : 'N/A'}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Follow-up Notes Timeline if available */}
        {request.followUps && request.followUps.length > 0 && (
          <div className="rounded-xl border border-floral-border/70 p-4 dark:border-floral-darkborder bg-floral-light/30">
            <div className="flex items-center gap-2 mb-2 text-xs font-bold text-floral-navy dark:text-floral-powder uppercase tracking-wider">
              <Clock className="h-4 w-4 text-floral-steel" />
              <span>Follow-up & Task History</span>
            </div>
            <div className="space-y-2">
              {request.followUps.map((flw) => (
                <div
                  key={flw.id || flw.followUpId}
                  className="p-2.5 rounded-lg bg-white dark:bg-floral-card border border-floral-border/50 text-xs"
                >
                  <div className="flex items-center justify-between text-[11px] text-floral-steel mb-1">
                    <span>Task ID: {flw.followUpId}</span>
                    <StatusBadge status={flw.status} />
                  </div>
                  {flw.notes && (
                    <p className="text-floral-navy dark:text-white font-sans whitespace-pre-wrap">{flw.notes}</p>
                  )}
                  {flw.lastUpdatedBy && (
                    <div className="text-[10px] text-floral-soft mt-1">
                      Updated by {flw.lastUpdatedBy} on{' '}
                      {flw.lastUpdatedAt ? format(new Date(flw.lastUpdatedAt), 'dd/MM/yyyy HH:mm') : ''}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex items-center justify-between pt-4 border-t border-floral-border dark:border-floral-darkborder flex-wrap gap-2">
          <div>
            {onUpdateStatus && request.status !== 'COMPLETED' && (
              <button
                onClick={() => onUpdateStatus(request)}
                className="btn-primary text-xs flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 border-none"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Mark as Done</span>
              </button>
            )}
          </div>
          <button onClick={onClose} className="btn-secondary text-xs">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
