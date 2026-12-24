import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { customerAPI } from '../api';
import Pagination from '../components/Pagination';
import ConfirmDialog from '../components/ConfirmDialog';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import { exportTableToExcel, exportTableToPDF } from '../utils/exportUtils';
import {
  Users,
  Search,
  Plus,
  Edit,
  Trash2,
  Eye,
  Phone,
  MapPin,
  ExternalLink,
  X,
  FileSpreadsheet,
  FileText
} from 'lucide-react';
import { toast } from 'sonner';

export default function Customers() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [search, setSearch] = useState('');
  const [cityFilter, setCityFilter] = useState('');

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('add'); // 'add' or 'edit'
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    city: '',
    address: '',
    pincode: ''
  });
  const [submitting, setSubmitting] = useState(false);

  // Delete dialog
  const [deleteDialog, setDeleteDialog] = useState({ isOpen: false, customer: null, loading: false });

  const fetchCustomers = async (page = 1) => {
    try {
      setLoading(true);
      const res = await customerAPI.getAll({
        page,
        limit: 15,
        search,
        city: cityFilter
      });
      if (res.data.success) {
        setCustomers(res.data.data);
        setPagination(res.data.pagination);
      }
    } catch (err) {
      toast.error('Failed to load customers.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers(1);
    if (searchParams.get('action') === 'add') {
      openAddModal();
    }
  }, [search, cityFilter]);

  const openAddModal = () => {
    setModalMode('add');
    setSelectedCustomer(null);
    setFormData({ name: '', phone: '', city: '', address: '', pincode: '' });
    setIsModalOpen(true);
  };

  const openEditModal = (customer) => {
    setModalMode('edit');
    setSelectedCustomer(customer);
    setFormData({
      name: customer.name,
      phone: customer.phone,
      city: customer.city,
      address: customer.address,
      pincode: customer.pincode
    });
    setIsModalOpen(true);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();

    if (!formData.name.trim() || !formData.phone || !formData.city.trim() || !formData.address.trim() || !formData.pincode) {
      toast.error('All fields are required.');
      return;
    }

    const cleanPhone = String(formData.phone).replace(/\D/g, '');
    if (cleanPhone.length !== 10) {
      toast.error('Phone number must be exactly 10 digits.');
      return;
    }

    const cleanPincode = String(formData.pincode).replace(/\D/g, '');
    if (cleanPincode.length !== 6) {
      toast.error('Pincode must be exactly 6 digits.');
      return;
    }

    try {
      setSubmitting(true);
      if (modalMode === 'add') {
        const res = await customerAPI.create({ ...formData, phone: cleanPhone, pincode: cleanPincode });
        if (res.data.success) {
          toast.success(`Customer ${res.data.data.name} registered successfully.`);
          setIsModalOpen(false);
          fetchCustomers(1);
        }
      } else {
        const res = await customerAPI.update(selectedCustomer.customerId, {
          ...formData,
          phone: cleanPhone,
          pincode: cleanPincode
        });
        if (res.data.success) {
          toast.success('Customer details updated.');
          setIsModalOpen(false);
          fetchCustomers(pagination.page);
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Operation failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteDialog.customer) return;
    try {
      setDeleteDialog(prev => ({ ...prev, loading: true }));
      const res = await customerAPI.delete(deleteDialog.customer.customerId);
      if (res.data.success) {
        toast.success(res.data.message);
        setDeleteDialog({ isOpen: false, customer: null, loading: false });
        fetchCustomers(pagination.page);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete customer.');
      setDeleteDialog(prev => ({ ...prev, loading: false }));
    }
  };

  const exportColumns = [
    { header: 'Customer ID', key: 'customerId' },
    { header: 'Name', key: 'name' },
    { header: 'Phone', key: 'phone' },
    { header: 'City', key: 'city' },
    { header: 'Address', key: 'address' },
    { header: 'Pincode', key: 'pincode' },
    { header: 'Installations', key: 'installations', format: (v, r) => r._count?.installations || 0 },
    { header: 'Service Requests', key: 'serviceRequests', format: (v, r) => r._count?.serviceRequests || 0 }
  ];

  const handleExportExcel = () => {
    try {
      if (customers.length === 0) {
        toast.error('No customer records to export.');
        return;
      }
      exportTableToExcel(customers, exportColumns, 'Customers');
      toast.success('Customer records exported to Excel.');
    } catch (err) {
      toast.error(err.message || 'Export failed.');
    }
  };

  const handleExportPDF = () => {
    try {
      if (customers.length === 0) {
        toast.error('No customer records to export.');
        return;
      }
      exportTableToPDF(customers, exportColumns, 'Customer Directory Report', 'Customers');
      toast.success('Customer records exported to PDF.');
    } catch (err) {
      toast.error(err.message || 'Export failed.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-floral-navy dark:text-white">Customer Management</h1>
          <p className="text-xs text-floral-steel dark:text-floral-soft mt-1">
            Maintain customer records, view installation histories, and track 360° service profiles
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
          <button
            onClick={openAddModal}
            className="btn-primary text-xs flex items-center gap-2"
          >
            <Plus className="h-4 w-4" />
            <span>Add New Customer</span>
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="portal-card p-4 flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-floral-steel dark:text-floral-soft" />
          <input
            type="text"
            placeholder="Search by ID, name, phone, address, city, pincode..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="portal-input pl-10 text-xs"
          />
        </div>
        <input
          type="text"
          placeholder="Filter by city..."
          value={cityFilter}
          onChange={(e) => setCityFilter(e.target.value)}
          className="portal-input sm:w-48 text-xs"
        />
      </div>

      {/* Customers Table Card */}
      <div className="portal-card overflow-hidden">
        {loading ? (
          <LoadingSpinner size="md" message="Loading customer records..." />
        ) : customers.length === 0 ? (
          <EmptyState
            title="No customers found"
            description="No customer records match your filter criteria. Click below to add a new customer."
            action={
              <button onClick={openAddModal} className="btn-primary text-xs flex items-center gap-1.5">
                <Plus className="h-4 w-4" />
                <span>Add Customer</span>
              </button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left portal-table">
              <thead>
                <tr>
                  <th>Customer ID</th>
                  <th>Customer Name</th>
                  <th>Phone Number</th>
                  <th>City & Pincode</th>
                  <th>Address</th>
                  <th>Installations</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c.customerId}>
                    <td className="font-mono text-xs font-semibold text-floral-navy dark:text-white">
                      {c.customerId}
                    </td>
                    <td>
                      <button
                        onClick={() => navigate(`/customers/${c.customerId}`)}
                        className="font-semibold text-floral-navy dark:text-white hover:text-floral-steel dark:hover:text-floral-powder flex items-center gap-1 group text-left"
                      >
                        <span>{c.name}</span>
                        <ExternalLink className="h-3 w-3 opacity-0 group-hover:opacity-100 transition" />
                      </button>
                    </td>
                    <td className="text-floral-steel dark:text-floral-soft text-xs">
                      <div className="flex items-center gap-1">
                        <Phone className="h-3 w-3" />
                        <span>{c.phone}</span>
                      </div>
                    </td>
                    <td className="text-xs">
                      <div className="font-medium text-floral-navy dark:text-white">{c.city}</div>
                      <div className="text-[11px] text-floral-steel">{c.pincode}</div>
                    </td>
                    <td className="text-xs text-floral-steel max-w-xs truncate" title={c.address}>
                      {c.address}
                    </td>
                    <td>
                      <span className="rounded-full bg-floral-powder/30 px-2 py-0.5 text-xs font-semibold text-floral-navy dark:text-floral-powder">
                        {c._count?.installations || 0} Units
                      </span>
                    </td>
                    <td>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => navigate(`/customers/${c.customerId}`)}
                          title="View 360° Profile"
                          className="rounded p-1 text-floral-steel hover:bg-floral-powder/20"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => openEditModal(c)}
                          title="Edit Customer"
                          className="rounded p-1 text-floral-steel hover:bg-floral-powder/20"
                        >
                          <Edit className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setDeleteDialog({ isOpen: true, customer: c, loading: false })}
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
          onPageChange={fetchCustomers}
        />
      </div>

      {/* Add / Edit Customer Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="portal-card w-full max-w-lg p-6 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-floral-border pb-4 dark:border-floral-darkborder">
              <h3 className="text-lg font-bold text-floral-navy dark:text-white">
                {modalMode === 'add' ? 'Register New Customer' : `Edit Customer (${selectedCustomer?.customerId})`}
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
                  Customer Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ramesh Patel or ABC Enterprises"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="portal-input text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                    City *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Pune"
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    className="portal-input text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                  Address *
                </label>
                <textarea
                  required
                  rows={2}
                  placeholder="Street, area, building or industrial estate..."
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  className="portal-input text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                  Pincode (6 digits) *
                </label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  placeholder="e.g. 411001"
                  value={formData.pincode}
                  onChange={(e) => setFormData({ ...formData, pincode: e.target.value.replace(/\D/g, '') })}
                  className="portal-input text-xs font-mono"
                />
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
                  {submitting ? 'Saving...' : modalMode === 'add' ? 'Save Customer' : 'Update Details'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete / Archive Confirmation Dialog */}
      <ConfirmDialog
        isOpen={deleteDialog.isOpen}
        title="Delete or Archive Customer"
        message={`Are you sure you want to remove customer ${deleteDialog.customer?.name} (${deleteDialog.customer?.customerId})? If this customer has existing installations, billing records or service requests, they will be safely archived to protect historical data integrity.`}
        confirmText="Confirm Deletion"
        loading={deleteDialog.loading}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteDialog({ isOpen: false, customer: null, loading: false })}
      />
    </div>
  );
}

