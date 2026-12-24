import React, { useState, useEffect } from 'react';
import { activityAPI } from '../api';
import Pagination from '../components/Pagination';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import ConfirmDialog from '../components/ConfirmDialog';
import {
  History,
  Activity,
  User,
  Clock,
  Filter,
  Trash2
} from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';

export default function ActivityHistory() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [entityFilter, setEntityFilter] = useState('');
  const [clearDialog, setClearDialog] = useState({ isOpen: false, loading: false });

  const fetchLogs = async (page = 1) => {
    try {
      setLoading(true);
      const res = await activityAPI.getAll({
        page,
        limit: 20,
        entityType: entityFilter
      });
      if (res.data.success) {
        setLogs(res.data.data);
        setPagination(res.data.pagination);
      }
    } catch (err) {
      toast.error('Failed to load activity logs.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs(1);
  }, [entityFilter]);

  const handleClearAll = async () => {
    try {
      setClearDialog((prev) => ({ ...prev, loading: true }));
      const res = await activityAPI.clearAll();
      if (res.data.success) {
        toast.success(res.data.message || 'All activity history cleared.');
        setClearDialog({ isOpen: false, loading: false });
        fetchLogs(1);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to clear activity logs.');
      setClearDialog((prev) => ({ ...prev, loading: false }));
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-floral-navy dark:text-white">System Activity & Audit Log</h1>
          <p className="text-xs text-floral-steel dark:text-floral-soft mt-1">
            Complete immutable audit trail of user actions, service status changes, and financial records
          </p>
        </div>

        {/* Entity Filter & Clear All */}
        <div className="flex items-center gap-2.5 self-start sm:self-auto flex-wrap">
          <select
            value={entityFilter}
            onChange={(e) => setEntityFilter(e.target.value)}
            className="portal-input sm:w-48 text-xs"
          >
            <option value="">All Entity Types</option>
            <option value="CUSTOMER">Customers</option>
            <option value="INSTALLATION">Installations</option>
            <option value="SERVICE_REQUEST">Service Requests</option>
            <option value="FOLLOW_UP">Follow-ups</option>
            <option value="BILLING">Billing</option>
            <option value="PAYMENT">Payments</option>
            <option value="USER">Users</option>
          </select>

          <button
            onClick={() => setClearDialog({ isOpen: true, loading: false })}
            disabled={loading || pagination.total === 0}
            className="btn-secondary text-xs flex items-center gap-1.5 text-rose-600 border-rose-200 hover:bg-rose-50 dark:border-rose-900/50 dark:text-rose-400 dark:hover:bg-rose-950/40 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear All</span>
          </button>
        </div>
      </div>

      {/* Logs Table */}
      <div className="portal-card overflow-hidden">
        {loading ? (
          <LoadingSpinner size="md" message="Loading audit trail..." />
        ) : logs.length === 0 ? (
          <EmptyState
            title="No activity logs found"
            description="No actions logged under this filter."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left portal-table text-xs">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Performed By</th>
                  <th>Action</th>
                  <th>Entity & Ref</th>
                  <th>Description</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td className="whitespace-nowrap font-mono text-floral-steel">
                      {format(new Date(log.createdAt), 'dd/MM/yyyy HH:mm:ss')}
                    </td>
                    <td>
                      <div className="font-semibold text-floral-navy dark:text-white">
                        {log.user ? log.user.fullName : 'System'}
                      </div>
                      <div className="text-[10px] text-floral-steel uppercase font-mono">
                        {log.user?.role || 'SYSTEM'}
                      </div>
                    </td>
                    <td>
                      <span className="font-mono font-semibold px-2 py-0.5 rounded bg-floral-powder/25 text-floral-navy dark:text-floral-powder">
                        {log.action}
                      </span>
                    </td>
                    <td>
                      <span className="font-semibold text-floral-navy dark:text-white">{log.entityType}</span>
                      {log.entityId && (
                        <span className="block font-mono text-floral-steel">{log.entityId}</span>
                      )}
                    </td>
                    <td className="text-floral-steel dark:text-floral-soft max-w-md">
                      {log.description}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          page={pagination.page}
          totalPages={pagination.totalPages}
          total={pagination.total}
          onPageChange={fetchLogs}
        />
      </div>

      {/* Clear All Confirmation */}
      <ConfirmDialog
        isOpen={clearDialog.isOpen}
        title="Clear Activity History"
        message="Are you sure you want to clear all activity history? All audit log records will be permanently cleared, while business records (users, customers, installations, service requests, and billing) will remain intact."
        confirmText="Confirm Clear"
        cancelText="Cancel"
        loading={clearDialog.loading}
        onConfirm={handleClearAll}
        onCancel={() => setClearDialog({ isOpen: false, loading: false })}
      />
    </div>
  );
}

