import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { installationAPI, customerAPI } from '../api';
import Pagination from '../components/Pagination';
import ConfirmDialog from '../components/ConfirmDialog';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import WarrantyBadge from '../components/WarrantyBadge';
import { exportTableToExcel, exportTableToPDF } from '../utils/exportUtils';
import {
  Cpu,
  Search,
  Plus,
  Edit,
  Trash2,
  Calendar,
  ShieldCheck,
  AlertTriangle,
  Receipt,
  X,
  ArrowRight,
  FileSpreadsheet,
  FileText,
  ShoppingBag
} from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';

export default function Installations() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [installations, setInstallations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [search, setSearch] = useState('');
  const [warrantyFilter, setWarrantyFilter] = useState(searchParams.get('warranty') || '');
  const [expiringSoonFilter, setExpiringSoonFilter] = useState(false);

  // Customers list for dropdown
  const [customersList, setCustomersList] = useState([]);

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('add');
  const [selectedInst, setSelectedInst] = useState(null);
  const [formData, setFormData] = useState({
    customerId: searchParams.get('customerId') || '',
    product: '',
    model: '',
    brand: '',
    serialNumber: '',
    installedDate: format(new Date(), 'yyyy-MM-dd'),
    warrantyMonths: 12,
    purchasedFrom: ''
  });
  const [calculatedExpiry, setCalculatedExpiry] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Delete dialog
  const [deleteDialog, setDeleteDialog] = useState({ isOpen: false, installation: null, loading: false });

  // Load customer dropdown
  useEffect(() => {
    async function loadCustomers() {
      try {
        const res = await customerAPI.getAll({ limit: 100 });
        if (res.data.success) {
          setCustomersList(res.data.data);
        }
      } catch (err) {
        console.error(err);
      }
    }
    loadCustomers();
  }, []);

  // Compute live warranty expiry preview in the form (months)
  useEffect(() => {
    if (formData.installedDate && formData.warrantyMonths !== undefined) {
      const d = new Date(formData.installedDate);
      if (!isNaN(d.getTime())) {
        const months = parseInt(formData.warrantyMonths, 10) || 0;
        d.setMonth(d.getMonth() + months);
        setCalculatedExpiry(format(d, 'dd/MM/yyyy'));
      }
    }
  }, [formData.installedDate, formData.warrantyMonths]);

  const fetchInstallations = async (page = 1) => {
    try {
      setLoading(true);
      const res = await installationAPI.getAll({
        page,
        limit: 15,
        search,
        warrantyStatus: warrantyFilter,
        expiringSoon: expiringSoonFilter ? 'true' : ''
      });
      if (res.data.success) {
        setInstallations(res.data.data);
        setPagination(res.data.pagination);
      }
    } catch (err) {
      toast.error('Failed to load installation records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInstallations(1);
    if (searchParams.get('action') === 'add') {
      openAddModal();
    }
  }, [search, warrantyFilter, expiringSoonFilter]);

  const openAddModal = () => {
    setModalMode('add');
    setSelectedInst(null);
    setFormData({
      customerId: searchParams.get('customerId') || (customersList[0]?.customerId || ''),
      product: '',
      model: '',
      brand: '',
      serialNumber: '',
      installedDate: format(new Date(), 'yyyy-MM-dd'),
      warrantyMonths: 12,
      purchasedFrom: ''
    });
    setIsModalOpen(true);
  };

  const openEditModal = (inst) => {
    setModalMode('edit');
    setSelectedInst(inst);
    setFormData({
      customerId: inst.customerId,
      product: inst.product,
      model: inst.model,
      brand: inst.brand,
      serialNumber: inst.serialNumber,
      installedDate: format(new Date(inst.installedDate), 'yyyy-MM-dd'),
      warrantyMonths: inst.warrantyMonths ?? (inst.warrantyYears ? inst.warrantyYears * 12 : 12),
      purchasedFrom: inst.purchasedFrom || ''
    });
    setIsModalOpen(true);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();

    if (
      !formData.customerId ||
      !formData.product.trim() ||
      !formData.model.trim() ||
      !formData.brand.trim() ||
      !formData.serialNumber.trim() ||
      !formData.installedDate ||
      !formData.purchasedFrom.trim()
    ) {
      toast.error('All fields including Purchased From are required.');
      return;
    }

    try {
      setSubmitting(true);
      if (modalMode === 'add') {
        const res = await installationAPI.create(formData);
        if (res.data.success) {
          const savedInst = res.data.data;
          toast.success(`Installation ${savedInst.installationId} saved! Redirecting to Billing...`);
          setIsModalOpen(false);

          // CRITICAL AUTOMATION: Immediately redirect to Billing with prefilled parameters
          setTimeout(() => {
            navigate(`/billing?action=create&installationId=${savedInst.installationId}`);
          }, 800);
        }
      } else {
        const res = await installationAPI.update(selectedInst.installationId, formData);
        if (res.data.success) {
          toast.success('Installation details updated.');
          setIsModalOpen(false);
          fetchInstallations(pagination.page);
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save installation.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteDialog.installation) return;
    try {
      setDeleteDialog((prev) => ({ ...prev, loading: true }));
      const res = await installationAPI.delete(deleteDialog.installation.installationId);
      if (res.data.success) {
        toast.success(res.data.message);
        setDeleteDialog({ isOpen: false, installation: null, loading: false });
        fetchInstallations(pagination.page);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete installation.');
      setDeleteDialog((prev) => ({ ...prev, loading: false }));
    }
  };

  // Export handlers
  const exportColumns = [
    { header: 'Installation ID', key: 'installationId' },
    { header: 'Customer', key: 'customer', format: (v, r) => r.customer?.name || 'N/A' },
    { header: 'Product', key: 'product' },
    { header: 'Brand', key: 'brand' },
    { header: 'Model', key: 'model' },
    { header: 'Serial Number', key: 'serialNumber' },
    { header: 'Purchased From', key: 'purchasedFrom' },
    { header: 'Installed Date', key: 'installedDate', format: (v) => v ? format(new Date(v), 'dd/MM/yyyy') : '' },
    { header: 'Warranty (Months)', key: 'warrantyMonths', format: (v, r) => `${r.warrantyMonths || 12}m` },
    { header: 'Warranty Expiry', key: 'warrantyExpiryDate', format: (v) => v ? format(new Date(v), 'dd/MM/yyyy') : '' },
    { header: 'Warranty Status', key: 'warrantyStatus' }
  ];

  const handleExportExcel = () => {
    try {
      if (installations.length === 0) {
        toast.error('No installation records to export.');
        return;
      }
      exportTableToExcel(installations, exportColumns, 'Installations');
      toast.success('Installation records exported to Excel.');
    } catch (err) {
      toast.error(err.message || 'Export failed.');
    }
  };

  const handleExportPDF = () => {
    try {
      if (installations.length === 0) {
        toast.error('No installation records to export.');
        return;
      }
      exportTableToPDF(installations, exportColumns, 'Hardware Installations & Warranties Report', 'Installations');
      toast.success('Installation records exported to PDF.');
    } catch (err) {
      toast.error(err.message || 'Export failed.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-floral-navy dark:text-white">Installations & Warranties</h1>
          <p className="text-xs text-floral-steel dark:text-floral-soft mt-1">
            Track installed camera and battery hardware, vendor purchase source, unique serial numbers, automatic warranties, and billing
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
          <button onClick={openAddModal} className="btn-primary text-xs flex items-center gap-2">
            <Plus className="h-4 w-4" />
            <span>New Installation</span>
          </button>
        </div>
      </div>

      {/* Filter / Search Bar */}
      <div className="portal-card p-4 flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-floral-steel dark:text-floral-soft" />
          <input
            type="text"
            placeholder="Search by ID, product, model, brand, serial number, purchased from shop, customer..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="portal-input pl-10 text-xs"
          />
        </div>

        <select
          value={warrantyFilter}
          onChange={(e) => setWarrantyFilter(e.target.value)}
          className="portal-input sm:w-44 text-xs"
        >
          <option value="">All Warranties</option>
          <option value="active">Active Only</option>
          <option value="inactive">Expired / Inactive</option>
        </select>

        <button
          onClick={() => setExpiringSoonFilter((prev) => !prev)}
          className={`px-3 py-2 rounded-lg text-xs font-semibold border transition shrink-0 flex items-center gap-1.5 ${
            expiringSoonFilter
              ? 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300'
              : 'btn-secondary text-floral-steel hover:text-floral-navy'
          }`}
        >
          <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
          <span>Expiring in 30 Days</span>
        </button>
      </div>

      {/* Installations Table Card */}
      <div className="portal-card overflow-hidden">
        {loading ? (
          <LoadingSpinner size="md" message="Loading installation records..." />
        ) : installations.length === 0 ? (
          <EmptyState
            title="No installations found"
            description="No installation records matched your query. Click below to add an installation."
            action={
              <button onClick={openAddModal} className="btn-primary text-xs flex items-center gap-1.5">
                <Plus className="h-4 w-4" />
                <span>Add Installation</span>
              </button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left portal-table">
              <thead>
                <tr>
                  <th>Installation ID</th>
                  <th>Customer</th>
                  <th>Product & Brand</th>
                  <th>Purchased From</th>
                  <th>Serial Number</th>
                  <th>Installed Date</th>
                  <th>Warranty (Months)</th>
                  <th>Billing Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {installations.map((inst) => (
                  <tr key={inst.installationId}>
                    <td className="font-mono text-xs font-semibold text-floral-navy dark:text-white">
                      {inst.installationId}
                    </td>
                    <td>
                      <div className="font-semibold text-floral-navy dark:text-white">{inst.customer?.name}</div>
                      <div className="text-[11px] text-floral-steel">{inst.customer?.phone} • {inst.customer?.city}</div>
                    </td>
                    <td>
                      <div className="font-semibold text-floral-navy dark:text-white">{inst.product}</div>
                      <div className="text-xs text-floral-steel dark:text-floral-soft">
                        {inst.brand} • <span className="font-mono">{inst.model}</span>
                      </div>
                    </td>
                    <td>
                      {inst.purchasedFrom ? (
                        <div className="inline-flex items-center gap-1 text-xs text-floral-navy dark:text-floral-powder">
                          <ShoppingBag className="h-3 w-3 text-floral-steel shrink-0" />
                          <span className="font-medium">{inst.purchasedFrom}</span>
                        </div>
                      ) : (
                        <span className="text-xs text-floral-soft italic">Not specified</span>
                      )}
                    </td>
                    <td>
                      <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-floral-light text-floral-navy dark:bg-floral-darkbg dark:text-floral-powder border border-floral-border/60">
                        {inst.serialNumber}
                      </span>
                    </td>
                    <td className="text-xs text-floral-navy dark:text-white">
                      {format(new Date(inst.installedDate), 'dd/MM/yyyy')}
                    </td>
                    <td>
                      <div className="space-y-1">
                        <WarrantyBadge status={inst.warrantyStatus} isExpiringSoon={inst.isExpiringSoon} />
                        <span className="text-[11px] text-floral-steel block">
                          Expires: {format(new Date(inst.warrantyExpiryDate), 'dd/MM/yyyy')} ({inst.warrantyMonths ?? (inst.warrantyYears ? inst.warrantyYears * 12 : 12)}m)
                        </span>
                      </div>
                    </td>
                    <td>
                      {inst.billing ? (
                        <button
                          onClick={() => navigate(`/billing?id=${inst.billing.billingId}`)}
                          className="text-xs font-medium flex items-center gap-1 text-floral-steel hover:text-floral-navy dark:text-floral-powder"
                        >
                          <Receipt className="h-3.5 w-3.5" />
                          <span>{inst.billing.status === 'COMPLETED' ? 'Paid Full' : `₹${Number(inst.billing.pendingAmount).toLocaleString('en-IN')} Due`}</span>
                        </button>
                      ) : (
                        <button
                          onClick={() => navigate(`/billing?action=create&installationId=${inst.installationId}`)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 hover:bg-amber-100"
                        >
                          <span>Generate Bill</span>
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      )}
                    </td>
                    <td>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => openEditModal(inst)}
                          title="Edit Installation"
                          className="rounded p-1 text-floral-steel hover:bg-floral-powder/20"
                        >
                          <Edit className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setDeleteDialog({ isOpen: true, installation: inst, loading: false })}
                          title="Delete / Archive"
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
          onPageChange={fetchInstallations}
        />
      </div>

      {/* Add / Edit Installation Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="portal-card w-full max-w-lg p-6 animate-in fade-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-floral-border pb-4 dark:border-floral-darkborder">
              <div>
                <h3 className="text-lg font-bold text-floral-navy dark:text-white">
                  {modalMode === 'add' ? 'Record New Hardware Installation' : `Edit Installation (${selectedInst?.installationId})`}
                </h3>
                <p className="text-xs text-floral-steel dark:text-floral-soft">
                  {modalMode === 'add' ? 'Saves hardware details, links to Purchase Details, and redirects to Billing' : 'Update hardware specs and purchase details'}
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
                  Customer *
                </label>
                <select
                  required
                  value={formData.customerId}
                  onChange={(e) => setFormData({ ...formData, customerId: e.target.value })}
                  className="portal-input text-xs"
                >
                  <option value="">-- Select Customer --</option>
                  {customersList.map((c) => (
                    <option key={c.customerId} value={c.customerId}>
                      {c.name} ({c.customerId} - {c.phone})
                    </option>
                  ))}
                </select>
              </div>

              {/* Product and Brand */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                    Product Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 4K IP Dome Camera or Solar Battery"
                    value={formData.product}
                    onChange={(e) => setFormData({ ...formData, product: e.target.value })}
                    className="portal-input text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                    Brand *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Hikvision, Dahua, Exide"
                    value={formData.brand}
                    onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                    className="portal-input text-xs"
                  />
                </div>
              </div>

              {/* Model and Unique Serial Number */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                    Model Number *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. DS-2CD2143G2-I"
                    value={formData.model}
                    onChange={(e) => setFormData({ ...formData, model: e.target.value })}
                    className="portal-input text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                    Serial Number (Unique) *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. SN-HKV-987261"
                    value={formData.serialNumber}
                    onChange={(e) => setFormData({ ...formData, serialNumber: e.target.value })}
                    className="portal-input text-xs font-mono"
                  />
                </div>
              </div>

              {/* Purchased From Field (Shop / Vendor) */}
              <div>
                <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                  Purchased From (Shop / Vendor Name) *
                </label>
                <div className="relative">
                  <ShoppingBag className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-floral-steel" />
                  <input
                    type="text"
                    required
                    placeholder="e.g. Pune Electronics Mart, Shree Sai Agencies"
                    value={formData.purchasedFrom}
                    onChange={(e) => setFormData({ ...formData, purchasedFrom: e.target.value })}
                    className="portal-input pl-10 text-xs"
                  />
                </div>
                <p className="text-[11px] text-floral-steel mt-1">
                  Records vendor source and automatically groups under Purchase Details
                </p>
              </div>

              {/* Installed Date and Warranty Months */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                    Installed Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.installedDate}
                    onChange={(e) => setFormData({ ...formData, installedDate: e.target.value })}
                    className="portal-input text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                    Warranty (Months) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={240}
                    required
                    placeholder="e.g. 12, 24, 36"
                    value={formData.warrantyMonths}
                    onChange={(e) => setFormData({ ...formData, warrantyMonths: e.target.value })}
                    className="portal-input text-xs"
                  />
                </div>
              </div>

              {/* Automatic Calculation Preview */}
              <div className="p-3 rounded-lg bg-floral-powder/20 border border-floral-soft/40 text-xs">
                <span className="text-floral-steel font-medium">Automatic Warranty Calculation (Installation Date + Warranty Months):</span>
                <div className="mt-1 flex items-center justify-between font-semibold text-floral-navy dark:text-white">
                  <span>Calculated Expiry Date:</span>
                  <span className="font-mono text-floral-steel dark:text-floral-powder">{calculatedExpiry || 'N/A'}</span>
                </div>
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
                  className="btn-primary text-xs flex items-center gap-1.5 disabled:opacity-50"
                >
                  {submitting ? (
                    'Saving...'
                  ) : modalMode === 'add' ? (
                    <>
                      <span>Save & Continue to Billing</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </>
                  ) : (
                    'Update Installation'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete / Archive Confirmation */}
      <ConfirmDialog
        isOpen={deleteDialog.isOpen}
        title="Remove Installation Record"
        message={`Are you sure you want to remove installation ${deleteDialog.installation?.installationId} (${deleteDialog.installation?.product})? If this installation has linked billing or service history, it will be safely archived to protect audit logs.`}
        confirmText="Confirm Removal"
        loading={deleteDialog.loading}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteDialog({ isOpen: false, installation: null, loading: false })}
      />
    </div>
  );
}
