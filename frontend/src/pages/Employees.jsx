import React, { useState, useEffect } from 'react';
import { employeeAPI } from '../api';
import Pagination from '../components/Pagination';
import ConfirmDialog from '../components/ConfirmDialog';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import StatusBadge from '../components/StatusBadge';
import {
  UserCheck,
  Search,
  Plus,
  Edit,
  Trash2,
  Phone,
  Shield,
  Briefcase,
  X,
  CheckCircle2,
  Clock,
  AlertTriangle,
  MessageSquare
} from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';

export default function Employees() {
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('add');
  const [selectedEmp, setSelectedEmp] = useState(null);
  const [formData, setFormData] = useState({ name: '', phone: '', role: 'TECHNICIAN' });
  const [submitting, setSubmitting] = useState(false);

  // Technician Profile Drawer
  const [profileDrawer, setProfileDrawer] = useState({ isOpen: false, employee: null, loading: false });

  // Delete dialog
  const [deleteDialog, setDeleteDialog] = useState({ isOpen: false, employee: null, loading: false });

  const fetchEmployees = async (page = 1) => {
    try {
      setLoading(true);
      const res = await employeeAPI.getAll({
        page,
        limit: 15,
        search,
        role: roleFilter
      });
      if (res.data.success) {
        setEmployees(res.data.data);
        setPagination(res.data.pagination);
      }
    } catch (err) {
      toast.error('Failed to load employees.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployees(1);
  }, [search, roleFilter]);

  const openAddModal = () => {
    setModalMode('add');
    setSelectedEmp(null);
    setFormData({ name: '', phone: '', role: 'TECHNICIAN' });
    setIsModalOpen(true);
  };

  const openEditModal = (emp) => {
    setModalMode('edit');
    setSelectedEmp(emp);
    setFormData({ name: emp.name, phone: emp.phone, role: emp.role });
    setIsModalOpen(true);
  };

  const openTechnicianProfile = async (emp) => {
    try {
      setProfileDrawer({ isOpen: true, employee: null, loading: true });
      const res = await employeeAPI.getById(emp.employeeId);
      if (res.data.success) {
        setProfileDrawer({ isOpen: true, employee: res.data.data, loading: false });
      }
    } catch (err) {
      toast.error('Failed to load technician profile details.');
      setProfileDrawer({ isOpen: false, employee: null, loading: false });
    }
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();

    if (!formData.name.trim() || !formData.phone || !formData.role) {
      toast.error('Name, phone, and role are required.');
      return;
    }

    const cleanPhone = String(formData.phone).replace(/\D/g, '');
    if (cleanPhone.length !== 10) {
      toast.error('Phone number must be exactly 10 digits.');
      return;
    }

    try {
      setSubmitting(true);
      if (modalMode === 'add') {
        const res = await employeeAPI.create({ ...formData, phone: cleanPhone });
        if (res.data.success) {
          toast.success(`Employee ${res.data.data.name} added.`);
          setIsModalOpen(false);
          fetchEmployees(1);
        }
      } else {
        const res = await employeeAPI.update(selectedEmp.employeeId, { ...formData, phone: cleanPhone });
        if (res.data.success) {
          toast.success('Employee updated successfully.');
          setIsModalOpen(false);
          fetchEmployees(pagination.page);
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Operation failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteDialog.employee) return;
    try {
      setDeleteDialog(prev => ({ ...prev, loading: true }));
      const res = await employeeAPI.delete(deleteDialog.employee.employeeId);
      if (res.data.success) {
        toast.success(res.data.message);
        setDeleteDialog({ isOpen: false, employee: null, loading: false });
        fetchEmployees(pagination.page);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to remove employee.');
      setDeleteDialog(prev => ({ ...prev, loading: false }));
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-floral-navy dark:text-white">Employees & Staff</h1>
          <p className="text-xs text-floral-steel dark:text-floral-soft mt-1">
            Manage staff members, technician assignments, performance profiles, and access accounts
          </p>
        </div>
        <button onClick={openAddModal} className="btn-primary text-xs flex items-center gap-2 self-start">
          <Plus className="h-4 w-4" />
          <span>Add Employee</span>
        </button>
      </div>

      {/* Filter / Search Bar */}
      <div className="portal-card p-4 flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-floral-steel dark:text-floral-soft" />
          <input
            type="text"
            placeholder="Search by ID, name, phone, or role..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="portal-input pl-10 text-xs"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="portal-input sm:w-48 text-xs"
        >
          <option value="">All Roles</option>
          <option value="OWNER">Owner</option>
          <option value="ADMIN">Admin</option>
          <option value="TECHNICIAN">Technician</option>
        </select>
      </div>

      {/* Employees Table Card */}
      <div className="portal-card overflow-hidden">
        {loading ? (
          <LoadingSpinner size="md" message="Loading employees..." />
        ) : employees.length === 0 ? (
          <EmptyState
            title="No employees found"
            description="No staff records match your criteria. Click below to add an employee."
            action={
              <button onClick={openAddModal} className="btn-primary text-xs flex items-center gap-1.5">
                <Plus className="h-4 w-4" />
                <span>Add Employee</span>
              </button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left portal-table">
              <thead>
                <tr>
                  <th>Employee ID</th>
                  <th>Name</th>
                  <th>Phone Number</th>
                  <th>Role</th>
                  <th>Assigned Tasks</th>
                  <th>Login Account</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {employees.map((emp) => (
                  <tr key={emp.employeeId}>
                    <td className="font-mono text-xs font-semibold text-floral-navy dark:text-white">
                      {emp.employeeId}
                    </td>
                    <td>
                      <div className="font-semibold text-floral-navy dark:text-white">{emp.name}</div>
                    </td>
                    <td className="text-floral-steel dark:text-floral-soft text-xs">
                      <div className="flex items-center gap-1.5">
                        <Phone className="h-3 w-3" />
                        <span>{emp.phone}</span>
                      </div>
                    </td>
                    <td>
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                        emp.role === 'OWNER'
                          ? 'bg-purple-100 text-purple-800 dark:bg-purple-950/50 dark:text-purple-300'
                          : emp.role === 'ADMIN'
                          ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/50 dark:text-blue-300'
                          : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                      }`}>
                        {emp.role}
                      </span>
                    </td>
                    <td>
                      {emp.role === 'TECHNICIAN' ? (
                        <button
                          onClick={() => openTechnicianProfile(emp)}
                          className="text-xs font-semibold text-floral-steel hover:text-floral-navy dark:text-floral-powder underline cursor-pointer"
                        >
                          {emp._count?.serviceRequests || 0} Service Requests
                        </button>
                      ) : (
                        <span className="text-xs text-floral-muted">N/A</span>
                      )}
                    </td>
                    <td>
                      {emp.user ? (
                        <span className="inline-flex items-center gap-1 text-xs text-emerald-600 font-medium">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>{emp.user.username}</span>
                        </span>
                      ) : (
                        <span className="text-xs text-floral-muted">No login account</span>
                      )}
                    </td>
                    <td>
                      <div className="flex items-center gap-1">
                        {emp.role === 'TECHNICIAN' && (
                          <button
                            onClick={() => openTechnicianProfile(emp)}
                            title="Technician Profile"
                            className="rounded p-1 text-floral-steel hover:bg-floral-powder/20"
                          >
                            <Briefcase className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          onClick={() => openEditModal(emp)}
                          title="Edit Employee"
                          className="rounded p-1 text-floral-steel hover:bg-floral-powder/20"
                        >
                          <Edit className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setDeleteDialog({ isOpen: true, employee: emp, loading: false })}
                          title="Archive / Remove"
                          className="rounded p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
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
          onPageChange={fetchEmployees}
        />
      </div>

      {/* Add / Edit Employee Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="portal-card w-full max-w-md p-6 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-floral-border pb-4 dark:border-floral-darkborder">
              <h3 className="text-lg font-bold text-floral-navy dark:text-white">
                {modalMode === 'add' ? 'Add New Employee' : `Edit Employee (${selectedEmp?.employeeId})`}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="rounded-lg p-1 text-floral-steel hover:bg-floral-light dark:hover:bg-floral-darkbg"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-4 pt-4">
              <div>
                <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Suresh Patil"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="portal-input text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                  Phone Number (10 digits) *
                </label>
                <input
                  type="tel"
                  required
                  maxLength={10}
                  placeholder="e.g. 9822011223"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value.replace(/\D/g, '') })}
                  className="portal-input text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                  Role *
                </label>
                <select
                  value={formData.role}
                  onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                  className="portal-input text-xs"
                >
                  <option value="TECHNICIAN">Technician</option>
                  <option value="ADMIN">Admin</option>
                  <option value="OWNER">Owner</option>
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-floral-border dark:border-floral-darkborder">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="btn-secondary text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary text-xs disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : modalMode === 'add' ? 'Save Employee' : 'Update Details'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Technician Profile Modal / Drawer */}
      {profileDrawer.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="portal-card w-full max-w-2xl max-h-[85vh] flex flex-col p-6 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-floral-border pb-4 dark:border-floral-darkborder">
              <div>
                <h3 className="text-lg font-bold text-floral-navy dark:text-white">
                  Technician Profile • {profileDrawer.employee?.name}
                </h3>
                <p className="text-xs text-floral-steel dark:text-floral-soft">
                  ID: {profileDrawer.employee?.employeeId} • Phone: {profileDrawer.employee?.phone}
                </p>
              </div>
              <button
                onClick={() => setProfileDrawer({ isOpen: false, employee: null, loading: false })}
                className="rounded-lg p-1 text-floral-steel hover:bg-floral-light dark:hover:bg-floral-darkbg"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {profileDrawer.loading ? (
              <LoadingSpinner size="md" message="Loading technician work history..." />
            ) : (
              <div className="overflow-y-auto pt-4 space-y-4 flex-1">
                {/* Metric Summary */}
                <div className="grid grid-cols-4 gap-3 text-center">
                  <div className="p-3 rounded-lg bg-floral-light dark:bg-floral-darkbg">
                    <span className="text-[10px] text-floral-steel uppercase font-semibold">Total Tasks</span>
                    <span className="text-lg font-bold text-floral-navy dark:text-white block">
                      {profileDrawer.employee?.technicianProfile?.totalAssigned || 0}
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30">
                    <span className="text-[10px] text-amber-700 uppercase font-semibold">Pending</span>
                    <span className="text-lg font-bold text-amber-700 block">
                      {profileDrawer.employee?.technicianProfile?.pendingCount || 0}
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30">
                    <span className="text-[10px] text-emerald-700 uppercase font-semibold">Completed</span>
                    <span className="text-lg font-bold text-emerald-700 block">
                      {profileDrawer.employee?.technicianProfile?.completedCount || 0}
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/30">
                    <span className="text-[10px] text-rose-700 uppercase font-semibold">Overdue</span>
                    <span className="text-lg font-bold text-rose-700 block">
                      {profileDrawer.employee?.technicianProfile?.overdueCount || 0}
                    </span>
                  </div>
                </div>

                {/* Assigned Tasks list */}
                <div>
                  <h4 className="text-xs font-bold text-floral-navy dark:text-white uppercase tracking-wider mb-2">
                    Work History & Service Tasks
                  </h4>
                  {(!profileDrawer.employee?.technicianProfile?.tasks || profileDrawer.employee.technicianProfile.tasks.length === 0) ? (
                    <p className="text-xs text-floral-steel py-4 text-center">No tasks assigned to this technician.</p>
                  ) : (
                    <div className="space-y-2">
                      {profileDrawer.employee.technicianProfile.tasks.map((task) => {
                        const completedTimestamp = task.completedAt || (task.status === 'COMPLETED' ? task.updatedAt : null);
                        const hasCompletionInfo = task.status === 'COMPLETED' || Boolean(task.completionReview) || Boolean(task.completedAt);

                        return (
                          <div key={task.serviceRequestId} className="p-3 rounded-lg border border-floral-border/60 dark:border-floral-darkborder text-xs space-y-2">
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-mono font-bold text-floral-navy dark:text-white">{task.serviceRequestId}</span>
                                  <StatusBadge status={task.status} />
                                  <StatusBadge status={task.priority} />
                                </div>
                                <p className="font-semibold text-floral-navy dark:text-white mt-1">
                                  {task.customerName} ({task.customerCity})
                                </p>
                                <p className="text-floral-steel dark:text-floral-soft">
                                  Unit: {task.product} • Issue: {task.issue}
                                </p>
                              </div>
                              <div className="text-right shrink-0">
                                <span className={`block font-medium ${task.isOverdue ? 'text-rose-600 font-bold' : 'text-floral-steel'}`}>
                                  Due: {new Date(task.dueDate).toLocaleDateString()}
                                </span>
                                {task.isOverdue && <span className="text-[10px] text-rose-600 font-bold">OVERDUE</span>}
                              </div>
                            </div>

                            {hasCompletionInfo && (
                              <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/60 p-2.5 dark:border-emerald-900/40 dark:bg-emerald-950/20 space-y-1.5">
                                <div className="flex items-center justify-between gap-2 flex-wrap text-[11px]">
                                  <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800 dark:text-emerald-300">
                                    <MessageSquare className="h-3.5 w-3.5" />
                                    <span>
                                      Completed by {task.completedByName || profileDrawer.employee?.name || 'Technician'}
                                    </span>
                                  </span>
                                  {completedTimestamp && (
                                    <span className="text-emerald-700/90 dark:text-emerald-400/90 font-medium">
                                      {format(new Date(completedTimestamp), 'dd MMM yyyy, HH:mm')}
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs leading-relaxed text-floral-navy dark:text-white whitespace-pre-wrap bg-white/80 dark:bg-floral-card px-2.5 py-2 rounded border border-emerald-200/60 dark:border-emerald-900/40">
                                  {task.completionReview || 'Completed with no additional remarks entered.'}
                                </p>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={deleteDialog.isOpen}
        title="Remove Staff Record"
        message={`Are you sure you want to remove employee ${deleteDialog.employee?.name} (${deleteDialog.employee?.employeeId})? If this staff member has associated historical work records or user login credentials, they will be safely archived and deactivated to maintain audit integrity.`}
        confirmText="Confirm Removal"
        loading={deleteDialog.loading}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteDialog({ isOpen: false, employee: null, loading: false })}
      />
    </div>
  );
}

