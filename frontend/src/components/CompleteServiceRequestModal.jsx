import React, { useState, useEffect } from 'react';
import { X, CheckCircle2 } from 'lucide-react';

export default function CompleteServiceRequestModal({
  isOpen,
  onClose,
  request,
  onSubmit,
  submitting = false
}) {
  const [review, setReview] = useState('');

  useEffect(() => {
    if (isOpen) {
      setReview('');
    }
  }, [isOpen, request?.serviceRequestId]);

  if (!isOpen || !request) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (submitting) return;
    onSubmit(review.trim());
  };

  const customerName = request.customer?.name || request.customerName || 'Customer';
  const productLabel = request.installation?.product || request.product || 'Service Only';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="portal-card w-full max-w-lg p-6 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between border-b border-floral-border pb-4 dark:border-floral-darkborder">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-floral-navy dark:text-white">
                Complete Service Request
              </h3>
              <p className="text-xs text-floral-steel dark:text-floral-soft">
                {request.serviceRequestId} • {customerName} ({productLabel})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg p-1 text-floral-steel hover:bg-floral-light dark:hover:bg-floral-darkbg disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 pt-4">
          {request.issue && (
            <div className="p-3 rounded-lg bg-floral-light/70 dark:bg-floral-darkbg/60 border border-floral-border/60 text-xs">
              <span className="font-semibold text-floral-navy dark:text-floral-powder block mb-1">
                Reported Issue:
              </span>
              <p className="text-floral-steel dark:text-floral-soft line-clamp-3">
                {request.issue}
              </p>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1.5">
              Service Completion Review / Comment
            </label>
            <textarea
              rows={4}
              value={review}
              onChange={(e) => setReview(e.target.value)}
              disabled={submitting}
              placeholder="Enter service work completed, observations, or additional remarks..."
              className="portal-input text-xs"
            />
            <p className="mt-1 text-[11px] text-floral-steel dark:text-floral-soft">
              Optional remarks will be visible to the Owner and Admin alongside your completion timestamp.
            </p>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-floral-border dark:border-floral-darkborder">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="btn-secondary text-xs disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition flex items-center gap-1.5 disabled:opacity-50"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>{submitting ? 'Submitting...' : 'Submit & Mark as Done'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

