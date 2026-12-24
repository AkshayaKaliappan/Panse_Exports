import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  serviceRequestAPI,
  customerAPI,
  employeeAPI
} from '../api';
import Pagination from '../components/Pagination';
import StatusBadge from '../components/StatusBadge';
import WarrantyBadge from '../components/WarrantyBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import ConfirmDialog from '../components/ConfirmDialog';
import ServiceRequestDetailModal from '../components/ServiceRequestDetailModal';
import CompleteServiceRequestModal from '../components/CompleteServiceRequestModal';
import { exportTableToExcel, exportTableToPDF } from '../utils/exportUtils';
import {
  Wrench,
  Search,
  Plus,
  Edit,
  Trash2,
  Calendar,
  User,
  ShieldCheck,
  RotateCcw,
  Clock,
  X,
  Phone,
  CheckCircle2,
  Eye,
  FileSpreadsheet,
  FileText
} from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';

export default function ServiceRequests() {
  const { isTechnician, isOwnerOrAdmin } = useAuth();
  const [searchParams] = useSearchParams();

  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');

  // Dropdown data
  const [customersList, setCustomersList] = useState([]);
  const [techniciansList, setTechniciansList] = useState([]);
  const [selectedCustomerInstallations, setSelectedCustomerInstallations] = useState([]);

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('add');
  const [selectedSR, setSelectedSR] = useState(null);
  const [selectedSRForView, setSelectedSRForView] = useState(null);
  const [formData, setFormData] = useState({
    customerId: searchParams.get('customerId') || '',
    installationId: '',
    issue: '',
    priority: 'MEDIUM',
    technicianId: '',
    complaintDate: format(new Date(), 'yyyy-MM-dd'),
    dueDate: format(new Date(Date.now() + 86400000 * 2), 'yyyy-MM-dd'),
    status: 'PENDING'
  });
  const [activeUnitDetails, setActiveUnitDetails] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Delete dialog & Complete dialog
  const [deleteDialog, setDeleteDialog] = useState({ isOpen: false, sr: null, loading: false });
  const [completeModal, setCompleteModal] = useState({ isOpen: false, request: null, submitting: false });

  const fetchServiceRequests = async (page = 1) => {
    try {
      setLoading(true);
      const res = await serviceRequestAPI.getAll({
        page,
        limit: 15,
        search,
        status: statusFilter,
        priority: priorityFilter
      });
      if (res.data.success) {
        setRequests(res.data.data);
        setPagination(res.data.pagination);
      }
    } catch (err) {
      toast.error('Failed to load service requests.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchServiceRequests(1);
  }, [search, statusFilter, priorityFilter]);

  // Load dropdown resources (customers and technicians)
  useEffect(() => {
    async function loadMeta() {
      try {
        const [cRes, eRes] = await Promise.all([
          customerAPI.getAll({ limit: 100 }),
          employeeAPI.getAll({ role: 'TECHNICIAN', limit: 100 })
        ]);
        if (cRes.data.success) setCustomersList(cRes.data.data);
        if (eRes.data.success) setTechniciansList(eRes.data.data);
      } catch (err) {
        console.error(err);
      }
    }
    if (isOwnerOrAdmin) {
      loadMeta();
    }
  }, [isOwnerOrAdmin]);

  // When customer changes in the modal, load customer's installations (keeping Service Only as default)
  const handleCustomerChange = async (custId) => {
    setFormData(prev => ({ ...prev, customerId: custId, installationId: '' }));
    setActiveUnitDetails(null);

    if (!custId) {
      setSelectedCustomerInstallations([]);
      return;
    }

    try {
      const res = await customerAPI.getById(custId);
      if (res.data.success) {
        const insts = res.data.data.installations || [];
        setSelectedCustomerInstallations(insts);
      }
    } catch (err) {
      toast.error('Failed to load installations for customer.');
    }
  };

  const handleInstallationChange = (instId, customList = null) => {
    if (!instId) {
      setFormData(prev => ({ ...prev, installationId: '' }));
      setActiveUnitDetails(null);
      return;
    }
    const list = customList || selectedCustomerInstallations;
    const found = list.find(i => i.installationId === instId);
    setFormData(prev => ({ ...prev, installationId: instId }));
    setActiveUnitDetails(found || null);
  };

  const openAddModal = () => {
    setModalMode('add');
    setSelectedSR(null);
    setActiveUnitDetails(null);
    setSelectedCustomerInstallations([]);
    setFormData({
      customerId: '',
      installationId: '',
      issue: '',
      priority: 'MEDIUM',
      technicianId: techniciansList[0]?.employeeId || '',
      complaintDate: format(new Date(), 'yyyy-MM-dd'),
      dueDate: format(new Date(Date.now() + 86400000 * 2), 'yyyy-MM-dd'),
      status: 'PENDING'
    });

    const initCustId = searchParams.get('customerId') || (customersList[0]?.customerId || '');
    if (initCustId) {
      handleCustomerChange(initCustId);
    }

    setIsModalOpen(true);
  };

  const openEditModal = async (sr) => {
    setModalMode('edit');
    setSelectedSR(sr);
    setFormData({
      customerId: sr.customerId,
      installationId: sr.installationId || '',
      issue: sr.issue,
      priority: sr.priority,
      technicianId: sr.technicianId || '',
      complaintDate: format(new Date(sr.complaintDate), 'yyyy-MM-dd'),
      dueDate: format(new Date(sr.dueDate), 'yyyy-MM-dd'),
      status: sr.status
    });
    setActiveUnitDetails(sr.installation || null);
    setIsModalOpen(true);

    if (sr.customerId) {
      try {
        const res = await customerAPI.getById(sr.customerId);
        if (res.data.success) {
          setSelectedCustomerInstallations(res.data.data.installations || []);
        }
      } catch (e) {
        console.error(e);
      }
    }
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();

    if (!formData.customerId || !formData.issue.trim() || !formData.complaintDate || !formData.dueDate) {
      toast.error('Customer, Issue description, and Dates are required.');
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        ...formData,
        installationId: formData.installationId || null
      };
      if (modalMode === 'add') {
        const res = await serviceRequestAPI.create(payload);
        if (res.data.success) {
          toast.success(`Service Request ${res.data.data.serviceRequestId} registered & Follow-up assigned!`);
          setIsModalOpen(false);
          fetchServiceRequests(1);
        }
      } else {
        const res = await serviceRequestAPI.update(selectedSR.serviceRequestId, payload);
        if (res.data.success) {
          toast.success('Service Request updated successfully.');
          setIsModalOpen(false);
          fetchServiceRequests(pagination.page);
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Operation failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteSubmit = async (review) => {
    if (!completeModal.request) return;
    try {
      setCompleteModal(prev => ({ ...prev, submitting: true }));
      const res = await serviceRequestAPI.complete(completeModal.request.serviceRequestId, { review });
      if (res.data.success) {
        toast.success(res.data.message || 'Service Request completed.');
        setCompleteModal({ isOpen: false, request: null, submitting: false });
        setSelectedSRForView(null);
        window.dispatchEvent(new CustomEvent('panse:notifications_updated'));
        fetchServiceRequests(pagination.page);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to complete service request.');
      setCompleteModal(prev => ({ ...prev, submitting: false }));
    }
  };

  const handleReopen = async (sr) => {
    try {
      const res = await serviceRequestAPI.reopen(sr.serviceRequestId);
      if (res.data.success) {
        toast.success(`Service Request ${sr.serviceRequestId} reopened.`);
        fetchServiceRequests(pagination.page);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to reopen request.');
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteDialog.sr) return;
    try {
      setDeleteDialog(prev => ({ ...prev, loading: true }));
      const res = await serviceRequestAPI.delete(deleteDialog.sr.serviceRequestId);
      if (res.data.success) {
        toast.success(res.data.message);
        setDeleteDialog({ isOpen: false, sr: null, loading: false });
        fetchServiceRequests(pagination.page);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to archive request.');
      setDeleteDialog(prev => ({ ...prev, loading: false }));
    }
  };

  const exportColumns = [
    { header: 'SR ID', key: 'serviceRequestId' },
    { header: 'Customer', key: 'customer', format: (v, r) => r.customer?.name || 'N/A' },
    { header: 'Customer Phone', key: 'customerPhone', format: (v, r) => r.customer?.phone || 'N/A' },
    { header: 'Product', key: 'product', format: (v, r) => r.installation?.product || 'Service Only' },
    { header: 'Serial No', key: 'serialNumber', format: (v, r) => r.installation?.serialNumber || 'N/A' },
    { header: 'Purchased From', key: 'purchasedFrom', format: (v, r) => r.installation?.purchasedFrom || 'N/A' },
    { header: 'Issue Description', key: 'issue' },
    { header: 'Priority', key: 'priority' },
    { header: 'Technician', key: 'technician', format: (v, r) => r.technician?.name || 'Unassigned' },
    { header: 'Complaint Date', key: 'complaintDate', format: (v) => v ? format(new Date(v), 'dd/MM/yyyy') : '' },
    { header: 'Due Date', key: 'dueDate', format: (v) => v ? format(new Date(v), 'dd/MM/yyyy') : '' },
    { header: 'Status', key: 'status' }
  ];

  const handleExportExcel = () => {
    try {
      if (requests.length === 0) {
        toast.error('No service requests to export.');
        return;
      }
      exportTableToExcel(requests, exportColumns, 'Service_Requests');
      toast.success('Service requests exported to Excel.');
    } catch (err) {
      toast.error(err.message || 'Export failed.');
    }
  };

  const handleExportPDF = () => {
    try {
      if (requests.length === 0) {
        toast.error('No service requests to export.');
        return;
      }
      exportTableToPDF(requests, exportColumns, 'Service Complaints & Maintenance Report', 'Service_Requests');
      toast.success('Service requests exported to PDF.');
    } catch (err) {
      toast.error(err.message || 'Export failed.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-floral-navy dark:text-white">Service Requests</h1>
          <p className="text-xs text-floral-steel dark:text-floral-soft mt-1">
            Log maintenance complaints, check live warranty coverage, assign field technicians, and track SLAs
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
          <button
            onClick={handleExportExcel}
            className="btn-secondary text-xs flex items-center gap-1.5"
            title="Export to Excel (.xlsx)"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            <span className="hidden sm:inline">Excel</span>
          </button>
          <button
            onClick={handleExportPDF}
            className="btn-secondary text-xs flex items-center gap-1.5"
            title="Export to PDF (.pdf)"
          >
            <FileText className="h-4 w-4 text-rose-600" />
            <span className="hidden sm:inline">PDF</span>
          </button>
          {isOwnerOrAdmin && (
            <button onClick={openAddModal} className="btn-primary text-xs flex items-center gap-2">
              <Plus className="h-4 w-4" />
              <span>New Service Request</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter / Search Bar */}
      <div className="portal-card p-4 flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-floral-steel dark:text-floral-soft" />
          <input
            type="text"
            placeholder="Search by ID, issue description, customer name, technician..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="portal-input pl-10 text-xs"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="portal-input sm:w-44 text-xs"
        >
          <option value="">All Statuses</option>
          <option value="PENDING">Pending</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="COMPLETED">Completed</option>
        </select>

        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="portal-input sm:w-36 text-xs"
        >
          <option value="">All Priorities</option>
          <option value="LOW">Low</option>
          <option value="MEDIUM">Medium</option>
          <option value="HIGH">High</option>
          <option value="URGENT">Urgent</option>
        </select>
      </div>

      {/* Requests Table */}
      <div className="portal-card overflow-hidden">
        {loading ? (
          <LoadingSpinner size="md" message="Loading service requests..." />
        ) : requests.length === 0 ? (
          <EmptyState
            title="No service requests found"
            description="No requests match your search criteria."
            action={
              isOwnerOrAdmin ? (
                <button onClick={openAddModal} className="btn-primary text-xs flex items-center gap-1.5">
                  <Plus className="h-4 w-4" />
                  <span>Create Service Request</span>
                </button>
              ) : null
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left portal-table">
              <thead>
                <tr>
                  <th>SR ID</th>
                  <th>Customer & Contact</th>
                  <th>Installed Unit & Warranty</th>
                  <th>Issue & Priority</th>
                  <th>Technician</th>
                  <th>Due Date</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((sr) => (
                  <tr
                    key={sr.serviceRequestId}
                    onClick={() => setSelectedSRForView(sr)}
                    className={`cursor-pointer hover:bg-floral-light/50 transition-colors ${
                      sr.isOverdue ? 'bg-rose-50/30 dark:bg-rose-950/20' : ''
                    }`}
                  >
                    <td className="font-mono text-xs font-semibold text-floral-navy dark:text-white">
                      {sr.serviceRequestId}
                    </td>
                    <td>
                      <div className="font-semibold text-floral-navy dark:text-white">{sr.customer?.name}</div>
                      <div className="text-[11px] text-floral-steel">{sr.customer?.phone} • {sr.customer?.city}</div>
                    </td>
                    <td>
                      {sr.installation ? (
                        <>
                          <div className="font-medium text-floral-navy dark:text-white">{sr.installation.product}</div>
                          <div className="text-[11px] font-mono text-floral-steel">SN: {sr.installation.serialNumber}</div>
                          <div className="mt-1">
                            <WarrantyBadge status={sr.warrantyStatus} />
                          </div>
                        </>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-floral-light text-floral-navy dark:bg-floral-darkbg dark:text-floral-powder border border-floral-border/60">
                          Service Only
                        </span>
                      )}
                    </td>
                    <td>
                      <p className="text-xs text-floral-navy dark:text-white line-clamp-2 max-w-xs">{sr.issue}</p>
                      {sr.completionReview && (
                        <p className="text-[11px] text-emerald-700 dark:text-emerald-400 line-clamp-1 max-w-xs mt-0.5">
                          Review: {sr.completionReview}
                        </p>
                      )}
                      <div className="mt-1">
                        <StatusBadge status={sr.priority} />
                      </div>
                    </td>
                    <td className="text-xs">
                      {sr.technician ? (
                        <div className="font-semibold text-floral-navy dark:text-white">
                          {sr.technician.name}
                        </div>
                      ) : (
                        <span className="text-rose-500 font-medium">Unassigned</span>
                      )}
                    </td>
                    <td>
                      <div className={`text-xs font-medium ${sr.isOverdue ? 'text-rose-600 font-bold' : 'text-floral-navy dark:text-white'}`}>
                        {format(new Date(sr.dueDate), 'dd/MM/yyyy')}
                      </div>
                      {sr.isOverdue && (
                        <span className="text-[10px] text-rose-600 font-bold block">OVERDUE</span>
                      )}
                    </td>
                    <td>
                      <StatusBadge status={sr.status} />
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => setSelectedSRForView(sr)}
                          title="View Complete Issue Details"
                          className="rounded p-1 text-floral-steel hover:bg-floral-powder/20"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        {isTechnician && sr.status !== 'COMPLETED' && (
                          <button
                            onClick={() => setCompleteModal({ isOpen: true, request: sr, submitting: false })}
                            className="px-2 py-1 text-[11px] font-semibold rounded bg-emerald-600 text-white hover:bg-emerald-700 transition whitespace-nowrap"
                          >
                            Mark as Done
                          </button>
                        )}
                        {isOwnerOrAdmin && (
                          <>
                            <button
                              onClick={() => openEditModal(sr)}
                              title="Edit Request"
                              className="rounded p-1 text-floral-steel hover:bg-floral-powder/20"
                            >
                              <Edit className="h-4 w-4" />
                            </button>
                            {sr.status === 'COMPLETED' && (
                              <button
                                onClick={() => handleReopen(sr)}
                                title="Reopen Request"
                                className="rounded p-1 text-amber-600 hover:bg-amber-50"
                              >
                                <RotateCcw className="h-4 w-4" />
                              </button>
                            )}
                            <button
                              onClick={() => setDeleteDialog({ isOpen: true, sr, loading: false })}
                              title="Archive Request"
                              className="rounded p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </>
                        )}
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
          onPageChange={fetchServiceRequests}
        />
      </div>

      {/* Add / Edit Service Request Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="portal-card w-full max-w-lg p-6 animate-in fade-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-floral-border pb-4 dark:border-floral-darkborder">
              <div>
                <h3 className="text-lg font-bold text-floral-navy dark:text-white">
                  {modalMode === 'add' ? 'Create New Service Request' : `Edit Request (${selectedSR?.serviceRequestId})`}
                </h3>
                <p className="text-xs text-floral-steel dark:text-floral-soft">
                  Select customer hardware unit, inspect warranty status, and dispatch a technician
                </p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="rounded-lg p-1 text-floral-steel hover:bg-floral-light dark:hover:bg-floral-darkbg"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-4 pt-4">
              {/* Customer selection */}
              <div>
                <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                  1. Select Customer *
                </label>
                <select
                  required
                  disabled={modalMode === 'edit'}
                  value={formData.customerId}
                  onChange={(e) => handleCustomerChange(e.target.value)}
                  className="portal-input text-xs"
                >
                  <option value="">-- Choose Customer --</option>
                  {customersList.map((c) => (
                    <option key={c.customerId} value={c.customerId}>
                      {c.name} ({c.customerId} - {c.phone})
                    </option>
                  ))}
                </select>
              </div>

              {/* Installation unit selection */}
              <div>
                <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                  2. Select Installed Product Unit (Serial Number)
                </label>
                <select
                  disabled={modalMode === 'edit'}
                  value={formData.installationId}
                  onChange={(e) => handleInstallationChange(e.target.value)}
                  className="portal-input text-xs font-mono"
                >
                  <option value="">Service Only</option>
                  {selectedCustomerInstallations.map((i) => (
                    <option key={i.installationId} value={i.installationId}>
                      {i.product} (SN: {i.serialNumber} • {i.installationId})
                    </option>
                  ))}
                </select>
              </div>

              {/* Automatic Live Warranty Check */}
              {activeUnitDetails && (
                <div className="p-3.5 rounded-lg bg-floral-light dark:bg-floral-darkbg border border-floral-border/70 text-xs space-y-1.5 animate-in fade-in">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-floral-navy dark:text-white">
                      Unit: {activeUnitDetails.product} ({activeUnitDetails.brand})
                    </span>
                    <WarrantyBadge status={activeUnitDetails.warrantyStatus} isExpiringSoon={activeUnitDetails.isExpiringSoon} />
                  </div>
                  <div className="text-[11px] text-floral-steel">
                    Serial Number: <span className="font-mono font-semibold">{activeUnitDetails.serialNumber}</span> • Warranty Expiry:{' '}
                    <span className="font-semibold">{format(new Date(activeUnitDetails.warrantyExpiryDate), 'dd/MM/yyyy')}</span>
                  </div>
                </div>
              )}

              {/* Issue Description */}
              <div>
                <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                  3. Complaint / Issue Description *
                </label>
                <textarea
                  required
                  rows={3}
                  placeholder="Describe the malfunction, error, camera feed issue, or battery fault..."
                  value={formData.issue}
                  onChange={(e) => setFormData({ ...formData, issue: e.target.value })}
                  className="portal-input text-xs"
                />
              </div>

              {/* Priority & Assign Technician */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                    Priority Level *
                  </label>
                  <select
                    value={formData.priority}
                    onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                    className="portal-input text-xs"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="URGENT">Urgent</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                    Assign Technician
                  </label>
                  <select
                    value={formData.technicianId}
                    onChange={(e) => setFormData({ ...formData, technicianId: e.target.value })}
                    className="portal-input text-xs"
                  >
                    <option value="">-- Unassigned --</option>
                    {techniciansList.map((t) => (
                      <option key={t.employeeId} value={t.employeeId}>
                        {t.name} ({t.phone})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Complaint Date & Due Date */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                    Date of Complaint *
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.complaintDate}
                    onChange={(e) => setFormData({ ...formData, complaintDate: e.target.value })}
                    className="portal-input text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                    Due Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.dueDate}
                    onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                    className="portal-input text-xs"
                  />
                </div>
              </div>

              {modalMode === 'edit' && (
                <div>
                  <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                    Status
                  </label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="portal-input text-xs"
                  >
                    <option value="PENDING">Pending</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="COMPLETED">Completed</option>
                  </select>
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
                  {submitting ? 'Saving...' : modalMode === 'add' ? 'Dispatch Service Request' : 'Update Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete / Archive Confirmation */}
      <ConfirmDialog
        isOpen={deleteDialog.isOpen}
        title="Archive Service Request"
        message={`Are you sure you want to archive service request ${deleteDialog.sr?.serviceRequestId}? The full service history and linked follow-ups will be safely retained in the database.`}
        confirmText="Confirm Archive"
        loading={deleteDialog.loading}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteDialog({ isOpen: false, sr: null, loading: false })}
      />

      {/* Service Request Detail Modal */}
      <ServiceRequestDetailModal
        isOpen={!!selectedSRForView}
        onClose={() => setSelectedSRForView(null)}
        request={selectedSRForView}
        onUpdateStatus={
          isTechnician && selectedSRForView && selectedSRForView.status !== 'COMPLETED'
            ? (req) => {
                setSelectedSRForView(null);
                setCompleteModal({ isOpen: true, request: req, submitting: false });
              }
            : null
        }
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

