import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { followUpAPI, employeeAPI, serviceRequestAPI } from '../api';
import Pagination from '../components/Pagination';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import ConfirmDialog from '../components/ConfirmDialog';
import ServiceRequestDetailModal from '../components/ServiceRequestDetailModal';
import CompleteServiceRequestModal from '../components/CompleteServiceRequestModal';
import {
  Clock,
  Search,
  CheckCircle2,
  AlertTriangle,
  Calendar,
  User,
  Phone,
  MessageSquare,
  X,
  Plus,
  Trash2,
  Eye
} from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';

export default function FollowUps() {
  const { user, isTechnician, isOwnerOrAdmin } = useAuth();
  const [searchParams] = useSearchParams();

  const [followUps, setFollowUps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState(searchParams.get('type') || 'all'); // 'all', 'pending', 'upcoming', 'overdue', 'completed'
  const [technicianFilter, setTechnicianFilter] = useState('');
  const [techniciansList, setTechniciansList] = useState([]);

  // Note dialog, clear dialog, detail & completion modals
  const [noteDialog, setNoteDialog] = useState({ isOpen: false, item: null, note: '', submitting: false });
  const [clearDialog, setClearDialog] = useState({ isOpen: false, loading: false });
  const [selectedSRForView, setSelectedSRForView] = useState(null);
  const [completeModal, setCompleteModal] = useState({ isOpen: false, request: null, submitting: false });
  const [actionLoadingId, setActionLoadingId] = useState(null);

  const fetchFollowUps = async (page = 1) => {
    try {
      setLoading(true);
      const params = {
        page,
        limit: 15,
        search,
        technicianId: technicianFilter
      };

      if (activeTab === 'overdue') params.type = 'overdue';
      else if (activeTab === 'upcoming') params.type = 'upcoming';
      else if (activeTab === 'pending') params.type = 'pending';
      else if (activeTab === 'completed') params.type = 'completed';

      const res = await followUpAPI.getAll(params);
      if (res.data.success) {
        setFollowUps(res.data.data);
        setPagination(res.data.pagination);
      }
    } catch (err) {
      toast.error('Failed to load follow-up tasks.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFollowUps(1);
  }, [search, activeTab, technicianFilter]);

  useEffect(() => {
    async function loadTechnicians() {
      try {
        const res = await employeeAPI.getAll({ role: 'TECHNICIAN', limit: 100 });
        if (res.data.success) setTechniciansList(res.data.data);
      } catch (e) {
        console.error(e);
      }
    }
    if (isOwnerOrAdmin) loadTechnicians();
  }, [isOwnerOrAdmin]);

  // CRITICAL STATUS SYNCHRONIZATION:
  // Technician / Admin marks Completed or Pending
  const handleUpdateStatus = async (item, newStatus) => {
    if (newStatus === 'COMPLETED' && item.serviceRequest) {
      setCompleteModal({ isOpen: true, request: item.serviceRequest, submitting: false });
      return;
    }
    try {
      setActionLoadingId(item.followUpId);
      const res = await followUpAPI.updateStatus(item.followUpId, {
        status: newStatus
      });
      if (res.data.success) {
        toast.success(`Task marked as ${newStatus}. Corresponding Service Request synchronized!`);
        fetchFollowUps(pagination.page);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update follow-up status.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleCompleteSubmit = async (review) => {
    if (!completeModal.request) return;
    try {
      setCompleteModal(prev => ({ ...prev, submitting: true }));
      const res = await serviceRequestAPI.complete(completeModal.request.serviceRequestId, { review });
      if (res.data.success) {
        toast.success(res.data.message || 'Task completed & synchronized!');
        setCompleteModal({ isOpen: false, request: null, submitting: false });
        window.dispatchEvent(new CustomEvent('panse:notifications_updated'));
        fetchFollowUps(pagination.page);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to complete task.');
      setCompleteModal(prev => ({ ...prev, submitting: false }));
    }
  };

  const handleClearAll = async () => {
    try {
      setClearDialog({ isOpen: true, loading: true });
      const res = await followUpAPI.clearAll();
      if (res.data.success) {
        toast.success(res.data.message || 'All follow-up tasks cleared.');
        setClearDialog({ isOpen: false, loading: false });
        fetchFollowUps(1);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to clear follow-up tasks.');
      setClearDialog(prev => ({ ...prev, loading: false }));
    }
  };

  const handleAddNoteSubmit = async (e) => {
    e.preventDefault();
    if (!noteDialog.note.trim()) return;

    try {
      setNoteDialog(prev => ({ ...prev, submitting: true }));
      const res = await followUpAPI.addNote(noteDialog.item.followUpId, {
        notes: noteDialog.note.trim()
      });
      if (res.data.success) {
        toast.success('Inspection note recorded.');
        setNoteDialog({ isOpen: false, item: null, note: '', submitting: false });
        fetchFollowUps(pagination.page);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add note.');
      setNoteDialog(prev => ({ ...prev, submitting: false }));
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-floral-navy dark:text-white">Follow-up Management</h1>
          <p className="text-xs text-floral-steel dark:text-floral-soft mt-1">
            Real-time status synchronization with Service Requests, overdue tracking, and technician dispatch
          </p>
        </div>

        {isOwnerOrAdmin && (
          <button
            onClick={() => setClearDialog({ isOpen: true, loading: false })}
            disabled={loading || pagination.total === 0}
            className="btn-secondary text-xs flex items-center gap-1.5 self-start text-rose-600 border-rose-200 hover:bg-rose-50 dark:border-rose-900/50 dark:text-rose-400 dark:hover:bg-rose-950/40 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear All</span>
          </button>
        )}
      </div>

      {/* Tabs bar */}
      <div className="flex border-b border-floral-border dark:border-floral-darkborder gap-2 sm:gap-6 text-xs sm:text-sm font-semibold overflow-x-auto">
        <button
          onClick={() => setActiveTab('all')}
          className={`pb-3 whitespace-nowrap transition border-b-2 ${
            activeTab === 'all'
              ? 'border-floral-steel text-floral-steel dark:border-floral-soft dark:text-floral-soft'
              : 'border-transparent text-floral-muted hover:text-floral-navy dark:hover:text-white'
          }`}
        >
          All Tasks
        </button>

        <button
          onClick={() => setActiveTab('pending')}
          className={`pb-3 whitespace-nowrap transition border-b-2 ${
            activeTab === 'pending'
              ? 'border-amber-600 text-amber-600 dark:border-amber-400 dark:text-amber-400'
              : 'border-transparent text-floral-muted hover:text-floral-navy dark:hover:text-white'
          }`}
        >
          Pending Tasks
        </button>

        <button
          onClick={() => setActiveTab('upcoming')}
          className={`pb-3 whitespace-nowrap transition border-b-2 ${
            activeTab === 'upcoming'
              ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
              : 'border-transparent text-floral-muted hover:text-floral-navy dark:hover:text-white'
          }`}
        >
          Upcoming (Next 3 Days)
        </button>

        <button
          onClick={() => setActiveTab('overdue')}
          className={`pb-3 whitespace-nowrap transition border-b-2 ${
            activeTab === 'overdue'
              ? 'border-rose-600 text-rose-600 dark:border-rose-400 dark:text-rose-400'
              : 'border-transparent text-floral-muted hover:text-floral-navy dark:hover:text-white'
          }`}
        >
          Overdue Tasks
        </button>

        <button
          onClick={() => setActiveTab('completed')}
          className={`pb-3 whitespace-nowrap transition border-b-2 ${
            activeTab === 'completed'
              ? 'border-emerald-600 text-emerald-600 dark:border-emerald-400 dark:text-emerald-400'
              : 'border-transparent text-floral-muted hover:text-floral-navy dark:hover:text-white'
          }`}
        >
          Completed
        </button>
      </div>

      {/* Filter / Search Bar */}
      <div className="portal-card p-4 flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-floral-steel dark:text-floral-soft" />
          <input
            type="text"
            placeholder="Search follow-ups by SR ID, customer, issue, or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="portal-input pl-10 text-xs"
          />
        </div>

        {isOwnerOrAdmin && (
          <select
            value={technicianFilter}
            onChange={(e) => setTechnicianFilter(e.target.value)}
            className="portal-input sm:w-52 text-xs"
          >
            <option value="">All Technicians</option>
            {techniciansList.map((t) => (
              <option key={t.employeeId} value={t.employeeId}>
                {t.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Follow-ups List */}
      <div className="portal-card overflow-hidden">
        {loading ? (
          <LoadingSpinner size="md" message="Loading follow-up tasks..." />
        ) : followUps.length === 0 ? (
          <EmptyState
            title="No follow-up tasks found"
            description="All scheduled follow-ups are up to date in this view."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left portal-table">
              <thead>
                <tr>
                  <th>SR ID</th>
                  <th>Customer & Contact</th>
                  <th>Installed Hardware</th>
                  <th>Issue & Priority</th>
                  <th>Assigned Tech</th>
                  <th>Due Date</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {followUps.map((flw) => {
                  const sr = flw.serviceRequest;
                  return (
                    <tr key={flw.followUpId} className={flw.isOverdue ? 'bg-rose-50/40 dark:bg-rose-950/20' : ''}>
                      <td className="font-mono text-xs font-semibold text-floral-navy dark:text-white">
                        {sr?.serviceRequestId}
                      </td>
                      <td>
                        <div className="font-semibold text-floral-navy dark:text-white">{sr?.customer?.name}</div>
                        <div className="text-xs text-floral-steel">{sr?.customer?.phone} • {sr?.customer?.city}</div>
                      </td>
                      <td>
                        {sr?.installation ? (
                          <>
                            <div className="font-medium text-floral-navy dark:text-white">{sr.installation.product}</div>
                            <div className="text-[11px] font-mono text-floral-steel">SN: {sr.installation.serialNumber}</div>
                          </>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-floral-light text-floral-navy dark:bg-floral-darkbg dark:text-floral-powder border border-floral-border/60">
                            Service Only
                          </span>
                        )}
                      </td>
                      <td>
                        <p className="text-xs text-floral-navy dark:text-white line-clamp-2 max-w-xs">{sr?.issue}</p>
                        {sr?.completionReview && (
                          <p className="text-[11px] text-emerald-700 dark:text-emerald-400 line-clamp-1 max-w-xs mt-0.5">
                            Review: {sr.completionReview}
                          </p>
                        )}
                        <div className="mt-1">
                          <StatusBadge status={sr?.priority} />
                        </div>
                      </td>
                      <td className="text-xs font-semibold text-floral-navy dark:text-white">
                        {sr?.technician ? sr.technician.name : <span className="text-rose-500 font-normal">Unassigned</span>}
                      </td>
                      <td>
                        <div className={`text-xs font-medium ${flw.isOverdue ? 'text-rose-600 font-bold' : 'text-floral-navy dark:text-white'}`}>
                          {sr?.dueDate ? format(new Date(sr.dueDate), 'dd/MM/yyyy') : 'N/A'}
                        </div>
                        {flw.isOverdue && (
                          <span className="text-[10px] text-rose-600 font-bold block">OVERDUE</span>
                        )}
                        {flw.isUpcoming && (
                          <span className="text-[10px] text-blue-600 font-semibold block">UPCOMING</span>
                        )}
                      </td>
                      <td>
                        <StatusBadge status={flw.status} />
                      </td>
                      <td>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => setSelectedSRForView(sr)}
                            title="View Complete Details & Review"
                            className="rounded p-1 text-floral-steel hover:bg-floral-powder/20"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          {flw.status === 'PENDING' ? (
                            <button
                              onClick={() => handleUpdateStatus(flw, 'COMPLETED')}
                              disabled={actionLoadingId === flw.followUpId}
                              className="px-2.5 py-1 text-xs font-semibold rounded bg-emerald-600 text-white hover:bg-emerald-700 transition disabled:opacity-50"
                            >
                              {actionLoadingId === flw.followUpId ? '...' : 'Mark Done'}
                            </button>
                          ) : (
                            isOwnerOrAdmin && (
                              <button
                                onClick={() => handleUpdateStatus(flw, 'PENDING')}
                                disabled={actionLoadingId === flw.followUpId}
                                className="px-2.5 py-1 text-xs font-medium rounded btn-secondary hover:bg-amber-50"
                              >
                                {actionLoadingId === flw.followUpId ? '...' : 'Reopen'}
                              </button>
                            )
                          )}
                          <button
                            onClick={() => setNoteDialog({ isOpen: true, item: flw, note: '', submitting: false })}
                            title="Add Note"
                            className="rounded p-1 text-floral-steel hover:bg-floral-powder/20"
                          >
                            <MessageSquare className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          page={pagination.page}
          totalPages={pagination.totalPages}
          total={pagination.total}
          onPageChange={fetchFollowUps}
        />
      </div>

      {/* Add Follow-up Note Dialog */}
      {noteDialog.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="portal-card w-full max-w-md p-6 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-floral-border pb-4 dark:border-floral-darkborder">
              <div>
                <h3 className="text-lg font-bold text-floral-navy dark:text-white">Add Inspection Note</h3>
                <p className="text-xs text-floral-steel">
                  Follow-up: <span className="font-mono font-semibold">{noteDialog.item?.serviceRequest?.serviceRequestId}</span>
                </p>
              </div>
              <button
                onClick={() => setNoteDialog({ isOpen: false, item: null, note: '', submitting: false })}
                className="rounded-lg p-1 text-floral-steel hover:bg-floral-light dark:hover:bg-floral-darkbg"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAddNoteSubmit} className="space-y-4 pt-4">
              {noteDialog.item?.notes && (
                <div className="p-3 rounded-lg bg-floral-light dark:bg-floral-darkbg text-xs">
                  <span className="font-semibold text-floral-navy dark:text-white block mb-1">Previous Notes:</span>
                  <p className="text-floral-steel dark:text-floral-soft whitespace-pre-wrap">{noteDialog.item.notes}</p>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                  New Inspection Note *
                </label>
                <textarea
                  required
                  rows={3}
                  placeholder="Record visit observations, spare parts needed, or customer remarks..."
                  value={noteDialog.note}
                  onChange={(e) => setNoteDialog({ ...noteDialog, note: e.target.value })}
                  className="portal-input text-xs"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-floral-border dark:border-floral-darkborder">
                <button
                  type="button"
                  onClick={() => setNoteDialog({ isOpen: false, item: null, note: '', submitting: false })}
                  className="btn-secondary text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={noteDialog.submitting}
                  className="btn-primary text-xs disabled:opacity-50"
                >
                  {noteDialog.submitting ? 'Saving...' : 'Save Note'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Clear All Follow-ups Confirmation */}
      <ConfirmDialog
        isOpen={clearDialog.isOpen}
        title="Clear All Follow-up Tasks"
        message="Are you sure you want to clear all follow-up task records from Follow-up Management? Related customers, installations, employees, service requests, and completion history will remain safely preserved."
        confirmText="Confirm Clear"
        cancelText="Cancel"
        loading={clearDialog.loading}
        onConfirm={handleClearAll}
        onCancel={() => setClearDialog({ isOpen: false, loading: false })}
      />

      {/* Service Request Detail & Technician Review Modal */}
      <ServiceRequestDetailModal
        isOpen={!!selectedSRForView}
        onClose={() => setSelectedSRForView(null)}
        request={selectedSRForView}
      />

      {/* Complete Service Request Modal */}
      <CompleteServiceRequestModal
        isOpen={completeModal.isOpen}
        onClose={() => setCompleteModal({ isOpen: false, request: null, submitting: false })}
        request={completeModal.request}
        onSubmit={handleCompleteSubmit}
        submitting={completeModal.submitting}
      />
    </div>
  );
}

