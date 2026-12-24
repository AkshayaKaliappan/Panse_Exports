import React, { useState, useEffect } from 'react';
import { userAPI, employeeAPI } from '../api';
import Pagination from '../components/Pagination';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import ConfirmDialog from '../components/ConfirmDialog';
import {
  Shield,
  Search,
  Plus,
  Edit,
  Lock,
  CheckCircle2,
  XCircle,
  X,
  Phone,
  Mail,
  User,
  Trash2
} from 'lucide-react';
import { toast } from 'sonner';

export default function UserManagement() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  // Dropdown employees
  const [unlinkedEmployees, setUnlinkedEmployees] = useState([]);

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('add');
  const [selectedUser, setSelectedUser] = useState(null);
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    fullName: '',
    phone: '',
    role: 'ADMIN',
    password: '',
    employeeId: '',
    isActive: true
  });
  const [submitting, setSubmitting] = useState(false);
  const [deactivateDialog, setDeactivateDialog] = useState({ isOpen: false, user: null, loading: false });

  const fetchUsers = async (page = 1) => {
    try {
      setLoading(true);
      const res = await userAPI.getAll({
        page,
        limit: 15,
        search,
        role: roleFilter
      });
      if (res.data.success) {
        setUsers(res.data.data);
        setPagination(res.data.pagination);
      }
    } catch (err) {
      toast.error('Failed to load user accounts.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers(1);
  }, [search, roleFilter]);

  // Load employees for optional link
  useEffect(() => {
    async function loadEmployees() {
      try {
        const res = await employeeAPI.getAll({ limit: 100 });
        if (res.data.success) {
          setUnlinkedEmployees(res.data.data);
        }
      } catch (err) {
        console.error(err);
      }
    }
    loadEmployees();
  }, []);

  const openAddModal = () => {
    setModalMode('add');
    setSelectedUser(null);
    setFormData({
      username: '',
      email: '',
      fullName: '',
      phone: '',
      role: 'ADMIN',
      password: '',
      employeeId: '',
      isActive: true
    });
    setIsModalOpen(true);
  };

  const openEditModal = (u) => {
    setModalMode('edit');
    setSelectedUser(u);
    setFormData({
      username: u.username,
      email: u.email,
      fullName: u.fullName,
      phone: u.phone,
      role: u.role,
      password: '',
      employeeId: u.employeeId || '',
      isActive: u.isActive
    });
    setIsModalOpen(true);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();

    if (modalMode === 'add') {
      if (!formData.username.trim() || !formData.email.trim() || !formData.fullName.trim() || !formData.password) {
        toast.error('Username, email, full name, and password are required.');
        return;
      }
      if (formData.password.length < 6) {
        toast.error('Password must be at least 6 characters.');
        return;
      }
    }

    try {
      setSubmitting(true);
      if (modalMode === 'add') {
        const res = await userAPI.create(formData);
        if (res.data.success) {
          toast.success(`User account ${res.data.data.username} created.`);
          setIsModalOpen(false);
          fetchUsers(1);
        }
      } else {
        const res = await userAPI.update(selectedUser.userId, formData);
        if (res.data.success) {
          toast.success('User updated successfully.');
          setIsModalOpen(false);
          fetchUsers(pagination.page);
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Operation failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (u) => {
    if (u.isActive) {
      setDeactivateDialog({ isOpen: true, user: u, loading: false });
      return;
    }
    try {
      const res = await userAPI.update(u.userId, { isActive: true });
      if (res.data.success) {
        toast.success(`Account ${u.username} activated.`);
        fetchUsers(pagination.page);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to activate account.');
    }
  };

  const handleConfirmDeactivateDelete = async () => {
    if (!deactivateDialog.user) return;
    try {
      setDeactivateDialog((prev) => ({ ...prev, loading: true }));
      const res = await userAPI.deactivateAndDelete(deactivateDialog.user.userId);
      if (res.data.success) {
        toast.success(res.data.message || `Account @${deactivateDialog.user.username} deactivated and removed.`);
        setDeactivateDialog({ isOpen: false, user: null, loading: false });
        fetchUsers(pagination.page);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to deactivate and delete account.');
      setDeactivateDialog((prev) => ({ ...prev, loading: false }));
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-floral-navy dark:text-white">User Management</h1>
          <p className="text-xs text-floral-steel dark:text-floral-soft mt-1">
            Provision Owner, Admin, and Technician login credentials and manage access permissions
          </p>
        </div>
        <button onClick={openAddModal} className="btn-primary text-xs flex items-center gap-2 self-start">
          <Plus className="h-4 w-4" />
          <span>Create New User</span>
        </button>
      </div>

      {/* Filter / Search Bar */}
      <div className="portal-card p-4 flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-floral-steel dark:text-floral-soft" />
          <input
            type="text"
            placeholder="Search users by ID, username, name, or email..."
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

      {/* Users Table */}
      <div className="portal-card overflow-hidden">
        {loading ? (
          <LoadingSpinner size="md" message="Loading system users..." />
        ) : users.length === 0 ? (
          <EmptyState
            title="No users found"
            description="No user accounts matched your search."
            action={
              <button onClick={openAddModal} className="btn-primary text-xs flex items-center gap-1.5">
                <Plus className="h-4 w-4" />
                <span>Create User</span>
              </button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left portal-table">
              <thead>
                <tr>
                  <th>User ID</th>
                  <th>Full Name & Username</th>
                  <th>Email Address</th>
                  <th>Role</th>
                  <th>Linked Employee</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.userId}>
                    <td className="font-mono text-xs font-semibold text-floral-navy dark:text-white">
                      {u.userId}
                    </td>
                    <td>
                      <div className="font-semibold text-floral-navy dark:text-white">{u.fullName}</div>
                      <div className="text-xs text-floral-steel font-mono">@{u.username}</div>
                    </td>
                    <td className="text-xs text-floral-steel dark:text-floral-soft">
                      <div className="flex items-center gap-1.5">
                        <Mail className="h-3 w-3" />
                        <span>{u.email}</span>
                      </div>
                    </td>
                    <td>
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                        u.role === 'OWNER'
                          ? 'bg-purple-100 text-purple-800 dark:bg-purple-950/50 dark:text-purple-300'
                          : u.role === 'ADMIN'
                          ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/50 dark:text-blue-300'
                          : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                      }`}>
                        {u.role}
                      </span>
                    </td>
                    <td className="text-xs">
                      {u.employee ? (
                        <span className="font-medium text-floral-navy dark:text-white">
                          {u.employee.name} ({u.employee.employeeId})
                        </span>
                      ) : (
                        <span className="text-floral-muted">Direct Portal User</span>
                      )}
                    </td>
                    <td>
                      {u.isActive ? (
                        <span className="inline-flex items-center gap-1 text-xs text-emerald-600 font-semibold">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Active</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs text-rose-500 font-semibold">
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Deactivated</span>
                        </span>
                      )}
                    </td>
                    <td>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => openEditModal(u)}
                          title="Edit User"
                          className="rounded p-1 text-floral-steel hover:bg-floral-powder/20"
                        >
                          <Edit className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleToggleActive(u)}
                          title={u.isActive ? 'Deactivate & Delete Account' : 'Activate Account'}
                          className={`text-xs px-2 py-0.5 rounded font-medium border inline-flex items-center gap-1 ${
                            u.isActive
                              ? 'text-rose-600 border-rose-200 hover:bg-rose-50 dark:border-rose-900/50 dark:text-rose-400 dark:hover:bg-rose-950/40'
                              : 'text-emerald-600 border-emerald-200 hover:bg-emerald-50'
                          }`}
                        >
                          {u.isActive ? (
                            <>
                              <Trash2 className="h-3 w-3" />
                              <span>Deactivate & Delete</span>
                            </>
                          ) : (
                            'Activate'
                          )}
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
          onPageChange={fetchUsers}
        />
      </div>

      {/* Add / Edit User Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="portal-card w-full max-w-md p-6 animate-in fade-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-floral-border pb-4 dark:border-floral-darkborder">
              <h3 className="text-lg font-bold text-floral-navy dark:text-white">
                {modalMode === 'add' ? 'Create User Account' : `Edit Account (${selectedUser?.username})`}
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
                  placeholder="e.g. Rahul Patil"
                  value={formData.fullName}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                  className="portal-input text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                    Username *
                  </label>
                  <input
                    type="text"
                    required
                    disabled={modalMode === 'edit'}
                    placeholder="e.g. rahul_tech"
                    value={formData.username}
                    onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                    className="portal-input text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="e.g. rahul@panseexports.com"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="portal-input text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                <div>
                  <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    maxLength={10}
                    placeholder="10 digits"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="portal-input text-xs font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                  Link to Employee Profile (Optional)
                </label>
                <select
                  value={formData.employeeId}
                  onChange={(e) => setFormData({ ...formData, employeeId: e.target.value })}
                  className="portal-input text-xs"
                >
                  <option value="">-- No Direct Link --</option>
                  {unlinkedEmployees.map((emp) => (
                    <option key={emp.employeeId} value={emp.employeeId}>
                      {emp.name} ({emp.employeeId} - {emp.role})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                  {modalMode === 'add' ? 'Account Password *' : 'Change Password (Leave blank to keep current)'}
                </label>
                <input
                  type="password"
                  placeholder={modalMode === 'add' ? 'Minimum 6 characters' : 'Enter new password'}
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="portal-input text-xs"
                />
              </div>

              {modalMode === 'edit' && (
                <div className="flex items-center gap-2 pt-1">
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={formData.isActive}
                      onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                      className="rounded border-floral-border text-floral-steel"
                    />
                    <span>Account is Active</span>
                  </label>
                </div>
              )}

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
                  {submitting ? 'Saving...' : modalMode === 'add' ? 'Create User' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Deactivate & Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={deactivateDialog.isOpen}
        title="Deactivate & Delete User Account"
        message={`Are you sure you want to deactivate and remove @${deactivateDialog.user?.username} (${deactivateDialog.user?.fullName}) from the active user list? Active sessions will be immediately invalidated, further login will be blocked, and the username will become available for reuse while preserving historical logs and records.`}
        confirmText="Deactivate & Delete"
        cancelText="Cancel"
        loading={deactivateDialog.loading}
        onConfirm={handleConfirmDeactivateDelete}
        onCancel={() => setDeactivateDialog({ isOpen: false, user: null, loading: false })}
      />
    </div>
  );
}

