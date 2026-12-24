import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { billingAPI } from '../api';
import Pagination from '../components/Pagination';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import ConfirmDialog from '../components/ConfirmDialog';
import { exportTableToExcel, exportTableToPDF } from '../utils/exportUtils';
import {
  Receipt,
  Search,
  Plus,
  IndianRupee,
  Calendar,
  CreditCard,
  Eye,
  CheckCircle2,
  Clock,
  X,
  PlusCircle,
  FileText,
  FileSpreadsheet,
  Trash2
} from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';

export default function Billing() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [billings, setBillings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || '');

  // Detail Modal
  const [selectedBilling, setSelectedBilling] = useState(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  // Create Billing Modal (automated from Installation or manual)
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createData, setCreateData] = useState({
    installationId: '',
    customerId: '',
    customerName: '',
    product: '',
    totalAmount: '',
    initialReceivedAmount: '',
    paymentMethod: 'Cash',
    transactionRef: '',
    notes: ''
  });
  const [createSubmitting, setCreateSubmitting] = useState(false);

  // Add Partial Payment Modal
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [paymentData, setPaymentData] = useState({
    amount: '',
    paymentDate: format(new Date(), 'yyyy-MM-dd'),
    paymentMethod: 'Cash',
    transactionRef: '',
    notes: ''
  });
  const [paymentSubmitting, setPaymentSubmitting] = useState(false);

  // Delete dialog
  const [deleteDialog, setDeleteDialog] = useState({ isOpen: false, billing: null, loading: false });

  const fetchBillings = async (page = 1) => {
    try {
      setLoading(true);
      const res = await billingAPI.getAll({
        page,
        limit: 15,
        search,
        status: statusFilter
      });
      if (res.data.success) {
        setBillings(res.data.data);
        setPagination(res.data.pagination);
      }
    } catch (err) {
      toast.error('Failed to load billing records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBillings(1);
  }, [search, statusFilter]);

  // Handle automatic prefill redirection from Installation module
  useEffect(() => {
    const action = searchParams.get('action');
    const installationId = searchParams.get('installationId');
    const targetBillingId = searchParams.get('id');

    if (action === 'create' && installationId) {
      handleOpenCreateFromInstallation(installationId);
    } else if (targetBillingId) {
      handleOpenDetailsById(targetBillingId);
    }
  }, [searchParams]);

  const handleOpenCreateFromInstallation = async (installationId) => {
    try {
      const res = await billingAPI.getByInstallationId(installationId);
      if (res.data.success) {
        if (res.data.exists) {
          toast.info('Billing record already exists for this installation. Opening record.');
          setSelectedBilling(res.data.data);
          setIsDetailOpen(true);
        } else {
          const prefill = res.data.prefill;
          setCreateData({
            installationId: prefill.installationId,
            customerId: prefill.customerId,
            customerName: prefill.customerName,
            product: `${prefill.product} (${prefill.brand} - ${prefill.model})`,
            totalAmount: '',
            initialReceivedAmount: '0',
            paymentMethod: 'Cash',
            transactionRef: '',
            notes: ''
          });
          setIsCreateOpen(true);
        }
      }
    } catch (err) {
      toast.error('Failed to load installation details for billing.');
    }
  };

  const handleOpenDetailsById = async (id) => {
    try {
      const res = await billingAPI.getById(id);
      if (res.data.success) {
        setSelectedBilling(res.data.data);
        setIsDetailOpen(true);
      }
    } catch (err) {
      toast.error('Failed to load billing details.');
    }
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();

    const total = parseFloat(createData.totalAmount);
    const initialReceived = parseFloat(createData.initialReceivedAmount || 0);

    if (isNaN(total) || total <= 0) {
      toast.error('Total amount must be greater than zero.');
      return;
    }

    if (isNaN(initialReceived) || initialReceived < 0) {
      toast.error('Initial received amount cannot be negative.');
      return;
    }

    if (initialReceived > total) {
      toast.error('Initial received amount cannot exceed total amount.');
      return;
    }

    try {
      setCreateSubmitting(true);
      const res = await billingAPI.create({
        installationId: createData.installationId,
        totalAmount: total,
        initialReceivedAmount: initialReceived,
        paymentMethod: createData.paymentMethod,
        transactionRef: createData.transactionRef,
        notes: createData.notes
      });

      if (res.data.success) {
        toast.success(`Billing record ${res.data.data.billingId} created!`);
        setIsCreateOpen(false);
        setSearchParams({});
        fetchBillings(1);
        setSelectedBilling(res.data.data);
        setIsDetailOpen(true);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create billing record.');
    } finally {
      setCreateSubmitting(false);
    }
  };

  const handleAddPaymentSubmit = async (e) => {
    e.preventDefault();

    const amount = parseFloat(paymentData.amount);
    if (isNaN(amount) || amount <= 0) {
      toast.error('Payment amount must be greater than zero.');
      return;
    }

    const outstanding = parseFloat(selectedBilling?.pendingAmount || 0);
    if (amount > outstanding) {
      toast.error(`Payment cannot exceed outstanding balance of ₹${outstanding.toFixed(2)}.`);
      return;
    }

    try {
      setPaymentSubmitting(true);
      const res = await billingAPI.addPayment(selectedBilling.billingId, {
        amount,
        paymentDate: paymentData.paymentDate,
        paymentMethod: paymentData.paymentMethod,
        transactionRef: paymentData.transactionRef,
        notes: paymentData.notes
      });

      if (res.data.success) {
        toast.success(`Payment of ₹${amount.toLocaleString('en-IN')} recorded successfully.`);
        setIsPaymentOpen(false);
        setSelectedBilling(res.data.data);
        fetchBillings(pagination.page);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to record payment.');
    } finally {
      setPaymentSubmitting(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteDialog.billing) return;
    try {
      setDeleteDialog(prev => ({ ...prev, loading: true }));
      const res = await billingAPI.delete(deleteDialog.billing.billingId);
      if (res.data.success) {
        toast.success(res.data.message);
        const deletedBillingId = deleteDialog.billing.billingId;
        setDeleteDialog({ isOpen: false, billing: null, loading: false });
        if (selectedBilling?.billingId === deletedBillingId) {
          setIsDetailOpen(false);
          setSelectedBilling(null);
        }
        fetchBillings(pagination.page);

        // Refresh dashboard financial totals immediately
        window.dispatchEvent(new CustomEvent('panse:billing_deleted', {
          detail: { billingId: deletedBillingId }
        }));
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete billing record.');
      setDeleteDialog(prev => ({ ...prev, loading: false }));
    }
  };

  const exportColumns = [
    { header: 'Billing ID', key: 'billingId' },
    { header: 'Installation ID', key: 'installationId' },
    { header: 'Customer', key: 'customer', format: (v, r) => r.installation?.customer?.name || 'N/A' },
    { header: 'Product', key: 'product', format: (v, r) => r.installation?.product || 'N/A' },
    { header: 'Total Amount (INR)', key: 'totalAmount', format: (v) => Number(v) },
    { header: 'Received Amount (INR)', key: 'receivedAmount', format: (v) => Number(v) },
    { header: 'Pending Amount (INR)', key: 'pendingAmount', format: (v) => Number(v) },
    { header: 'Payment Status', key: 'status' },
    { header: 'Created Date', key: 'createdAt', format: (v) => v ? format(new Date(v), 'dd/MM/yyyy') : '' }
  ];

  const handleExportExcel = () => {
    try {
      if (billings.length === 0) {
        toast.error('No billing records to export.');
        return;
      }
      exportTableToExcel(billings, exportColumns, 'Billing_Ledger');
      toast.success('Billing records exported to Excel.');
    } catch (err) {
      toast.error(err.message || 'Export failed.');
    }
  };

  const handleExportPDF = () => {
    try {
      if (billings.length === 0) {
        toast.error('No billing records to export.');
        return;
      }
      exportTableToPDF(billings, exportColumns, 'Billing Ledgers & Financial Summary', 'Billing_Ledger');
      toast.success('Billing records exported to PDF.');
    } catch (err) {
      toast.error(err.message || 'Export failed.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-floral-navy dark:text-white">Billing & Payments</h1>
          <p className="text-xs text-floral-steel dark:text-floral-soft mt-1">
            Strict 1:1 Installation to Billing records, multi-step partial payments, and ledger tracking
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
        </div>
      </div>

      {/* Filter / Search Bar */}
      <div className="portal-card p-4 flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full flex items-center">
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 flex items-center justify-center text-floral-steel dark:text-floral-soft z-10">
            <Search className="h-4 w-4" />
          </span>
          <input
            type="text"
            placeholder="Search by Billing ID, Installation ID, Customer Name, Product..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="portal-input !pl-10 pr-4 text-xs h-9"
            style={{ paddingLeft: '2.5rem' }}
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="portal-input sm:w-44 text-xs"
        >
          <option value="">All Payment Statuses</option>
          <option value="PENDING">Payment Pending</option>
          <option value="COMPLETED">Payment Completed</option>
        </select>
      </div>

      {/* Billing Records Table */}
      <div className="portal-card overflow-hidden">
        {loading ? (
          <LoadingSpinner size="md" message="Loading billing ledgers..." />
        ) : billings.length === 0 ? (
          <EmptyState
            title="No billing records found"
            description="Billing records are generated automatically following an installation. Navigate to Installations to record hardware and generate a bill."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left portal-table">
              <thead>
                <tr>
                  <th>Billing ID</th>
                  <th>Installation & Unit</th>
                  <th>Customer</th>
                  <th>Total Billed</th>
                  <th>Received</th>
                  <th>Outstanding</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {billings.map((bill) => (
                  <tr key={bill.billingId}>
                    <td className="font-mono text-xs font-semibold text-floral-navy dark:text-white">
                      {bill.billingId}
                    </td>
                    <td>
                      <div className="font-semibold text-floral-navy dark:text-white">
                        {bill.installation?.product}
                      </div>
                      <div className="text-[11px] font-mono text-floral-steel">
                        {bill.installationId} • SN: {bill.installation?.serialNumber}
                      </div>
                    </td>
                    <td>
                      <div className="font-medium text-floral-navy dark:text-white">
                        {bill.installation?.customer?.name}
                      </div>
                      <div className="text-xs text-floral-steel">{bill.installation?.customer?.phone}</div>
                    </td>
                    <td className="font-semibold text-floral-navy dark:text-white">
                      ₹{Number(bill.totalAmount).toLocaleString('en-IN')}
                    </td>
                    <td className="font-semibold text-emerald-600">
                      ₹{Number(bill.receivedAmount).toLocaleString('en-IN')}
                    </td>
                    <td className="font-semibold text-amber-600">
                      ₹{Number(bill.pendingAmount).toLocaleString('en-IN')}
                    </td>
                    <td>
                      <StatusBadge status={bill.status} />
                    </td>
                    <td>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => {
                            setSelectedBilling(bill);
                            setIsDetailOpen(true);
                          }}
                          title="View Ledger & Payments"
                          className="btn-secondary text-xs py-1 px-2.5 flex items-center gap-1"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Ledger</span>
                        </button>
                        {bill.status === 'PENDING' && (
                          <button
                            onClick={() => {
                              setSelectedBilling(bill);
                              setPaymentData({
                                amount: '',
                                paymentDate: format(new Date(), 'yyyy-MM-dd'),
                                paymentMethod: 'Cash',
                                transactionRef: '',
                                notes: ''
                              });
                              setIsPaymentOpen(true);
                            }}
                            title="Add Partial Payment"
                            className="btn-primary text-xs py-1 px-2 flex items-center gap-1"
                          >
                            <Plus className="h-3 w-3" />
                            <span>Pay</span>
                          </button>
                        )}
                        <button
                          onClick={() => setDeleteDialog({ isOpen: true, billing: bill, loading: false })}
                          title="Delete Billing Record"
                          className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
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
          onPageChange={fetchBillings}
        />
      </div>

      {/* CREATE BILLING MODAL (Prefilled from Installation) */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="portal-card w-full max-w-lg p-6 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-floral-border pb-4 dark:border-floral-darkborder">
              <div>
                <h3 className="text-lg font-bold text-floral-navy dark:text-white">Generate Installation Bill</h3>
                <p className="text-xs text-floral-steel dark:text-floral-soft">
                  Prefilled from Installation ID: <span className="font-mono font-bold">{createData.installationId}</span>
                </p>
              </div>
              <button
                onClick={() => setIsCreateOpen(false)}
                className="rounded-lg p-1 text-floral-steel hover:bg-floral-light dark:hover:bg-floral-darkbg"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-4 pt-4">
              {/* Prefilled readonly info */}
              <div className="p-3.5 rounded-lg bg-floral-light dark:bg-floral-darkbg border border-floral-border/60 text-xs space-y-1">
                <div>
                  <span className="text-floral-steel">Customer:</span>{' '}
                  <span className="font-semibold text-floral-navy dark:text-white">{createData.customerName}</span> ({createData.customerId})
                </div>
                <div>
                  <span className="text-floral-steel">Product:</span>{' '}
                  <span className="font-semibold text-floral-navy dark:text-white">{createData.product}</span>
                </div>
              </div>

              {/* Total Amount */}
              <div>
                <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                  Total Billed Amount (INR ₹) *
                </label>
                <div className="relative">
                  <IndianRupee className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-floral-steel" />
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    placeholder="e.g. 45000"
                    value={createData.totalAmount}
                    onChange={(e) => setCreateData({ ...createData, totalAmount: e.target.value })}
                    className="portal-input pl-10 text-xs font-bold"
                  />
                </div>
              </div>

              {/* Initial Received Amount */}
              <div>
                <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                  Initial Received Amount (Advance / Down payment)
                </label>
                <div className="relative">
                  <IndianRupee className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-floral-steel" />
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="e.g. 20000 (0 for full pending)"
                    value={createData.initialReceivedAmount}
                    onChange={(e) => setCreateData({ ...createData, initialReceivedAmount: e.target.value })}
                    className="portal-input pl-10 text-xs"
                  />
                </div>
              </div>

              {/* Payment Method & Transaction Reference */}
              {parseFloat(createData.initialReceivedAmount || 0) > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 animate-in fade-in">
                  <div>
                    <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                      Payment Method
                    </label>
                    <select
                      value={createData.paymentMethod}
                      onChange={(e) => setCreateData({ ...createData, paymentMethod: e.target.value })}
                      className="portal-input text-xs"
                    >
                      <option value="Cash">Cash</option>
                      <option value="UPI">UPI</option>
                      <option value="Bank Transfer">Bank Transfer (NEFT/RTGS)</option>
                      <option value="Cheque">Cheque</option>
                      <option value="Card">Debit / Credit Card</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                      Transaction / Cheque Ref
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. UTR-8829102"
                      value={createData.transactionRef}
                      onChange={(e) => setCreateData({ ...createData, transactionRef: e.target.value })}
                      className="portal-input text-xs"
                    />
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-3 pt-4 border-t border-floral-border dark:border-floral-darkborder">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="btn-secondary text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createSubmitting}
                  className="btn-primary text-xs disabled:opacity-50"
                >
                  {createSubmitting ? 'Creating Bill...' : 'Confirm & Save Bill'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* BILLING LEDGER & PAYMENT DETAILS DRAWER */}
      {isDetailOpen && selectedBilling && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="portal-card w-full max-w-2xl max-h-[90vh] flex flex-col p-6 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-floral-border pb-4 dark:border-floral-darkborder">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-bold text-floral-navy dark:text-white">
                    Billing Ledger • {selectedBilling.billingId}
                  </h3>
                  <StatusBadge status={selectedBilling.status} />
                </div>
                <p className="text-xs text-floral-steel dark:text-floral-soft mt-0.5">
                  Installation: <span className="font-mono">{selectedBilling.installationId}</span> • Customer: {selectedBilling.installation?.customer?.name}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setDeleteDialog({ isOpen: true, billing: selectedBilling, loading: false })}
                  title="Delete Billing Record"
                  className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition flex items-center gap-1 text-xs"
                >
                  <Trash2 className="h-4 w-4" />
                  <span className="hidden sm:inline">Delete</span>
                </button>
                <button
                  onClick={() => setIsDetailOpen(false)}
                  className="rounded-lg p-1 text-floral-steel hover:bg-floral-light dark:hover:bg-floral-darkbg"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="overflow-y-auto pt-4 space-y-5 flex-1">
              {/* Financial Status Summary */}
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3.5 rounded-lg bg-floral-light dark:bg-floral-darkbg border border-floral-border/60">
                  <span className="text-[11px] text-floral-steel uppercase font-semibold">Total Amount</span>
                  <span className="text-lg font-bold text-floral-navy dark:text-white block mt-0.5">
                    ₹{Number(selectedBilling.totalAmount).toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200">
                  <span className="text-[11px] text-emerald-700 uppercase font-semibold">Total Received</span>
                  <span className="text-lg font-bold text-emerald-700 block mt-0.5">
                    ₹{Number(selectedBilling.receivedAmount).toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="p-3.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200">
                  <span className="text-[11px] text-amber-700 uppercase font-semibold">Outstanding Due</span>
                  <span className="text-lg font-bold text-amber-700 block mt-0.5">
                    ₹{Number(selectedBilling.pendingAmount).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              {/* Action bar for adding partial payment */}
              {selectedBilling.status === 'PENDING' && (
                <div className="p-3.5 rounded-lg bg-amber-50/60 border border-amber-200 flex items-center justify-between dark:bg-amber-950/30">
                  <div>
                    <span className="text-xs font-semibold text-amber-900 dark:text-amber-200">
                      Balance Due: ₹{Number(selectedBilling.pendingAmount).toLocaleString('en-IN')}
                    </span>
                    <p className="text-[11px] text-amber-700 dark:text-amber-300">
                      Record another partial or final payment installment
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      setPaymentData({
                        amount: '',
                        paymentDate: format(new Date(), 'yyyy-MM-dd'),
                        paymentMethod: 'Cash',
                        transactionRef: '',
                        notes: ''
                      });
                      setIsPaymentOpen(true);
                    }}
                    className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Add Partial Payment</span>
                  </button>
                </div>
              )}

              {/* Partial Payments Table */}
              <div>
                <h4 className="text-xs font-bold text-floral-navy dark:text-white uppercase tracking-wider mb-2">
                  Payment History ({selectedBilling.payments?.length || 0} Transactions)
                </h4>

                {(!selectedBilling.payments || selectedBilling.payments.length === 0) ? (
                  <p className="text-xs text-floral-steel py-4 text-center">No payment entries found.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left portal-table text-xs">
                      <thead>
                        <tr>
                          <th>Payment ID</th>
                          <th>Amount</th>
                          <th>Date</th>
                          <th>Method</th>
                          <th>Reference</th>
                          <th>Notes</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedBilling.payments.map((p) => (
                          <tr key={p.paymentId}>
                            <td className="font-mono font-semibold">{p.paymentId}</td>
                            <td className="font-bold text-emerald-600">
                              ₹{Number(p.amount).toLocaleString('en-IN')}
                            </td>
                            <td>{format(new Date(p.paymentDate), 'dd/MM/yyyy')}</td>
                            <td>{p.paymentMethod}</td>
                            <td>{p.transactionRef || 'N/A'}</td>
                            <td className="text-floral-steel">{p.notes || '-'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ADD PARTIAL PAYMENT MODAL */}
      {isPaymentOpen && selectedBilling && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="portal-card w-full max-w-md p-6 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-floral-border pb-4 dark:border-floral-darkborder">
              <div>
                <h3 className="text-lg font-bold text-floral-navy dark:text-white">Record Partial Payment</h3>
                <p className="text-xs text-floral-steel">
                  Billing: <span className="font-mono font-semibold">{selectedBilling.billingId}</span>
                </p>
              </div>
              <button
                onClick={() => setIsPaymentOpen(false)}
                className="rounded-lg p-1 text-floral-steel hover:bg-floral-light dark:hover:bg-floral-darkbg"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAddPaymentSubmit} className="space-y-4 pt-4">
              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-xs">
                <span className="text-amber-800 dark:text-amber-300 font-semibold">
                  Outstanding Balance: ₹{Number(selectedBilling.pendingAmount).toLocaleString('en-IN')}
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                  Payment Amount (INR ₹) *
                </label>
                <div className="relative">
                  <IndianRupee className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-floral-steel" />
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    max={Number(selectedBilling.pendingAmount)}
                    required
                    placeholder="Enter amount"
                    value={paymentData.amount}
                    onChange={(e) => setPaymentData({ ...paymentData, amount: e.target.value })}
                    className="portal-input pl-10 text-xs font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                    Payment Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={paymentData.paymentDate}
                    onChange={(e) => setPaymentData({ ...paymentData, paymentDate: e.target.value })}
                    className="portal-input text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                    Method *
                  </label>
                  <select
                    value={paymentData.paymentMethod}
                    onChange={(e) => setPaymentData({ ...paymentData, paymentMethod: e.target.value })}
                    className="portal-input text-xs"
                  >
                    <option value="Cash">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Cheque">Cheque</option>
                    <option value="Card">Card</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                  Transaction / Cheque Reference (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. UPI-9988123 or Chq #4401"
                  value={paymentData.transactionRef}
                  onChange={(e) => setPaymentData({ ...paymentData, transactionRef: e.target.value })}
                  className="portal-input text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                  Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Additional payment notes..."
                  value={paymentData.notes}
                  onChange={(e) => setPaymentData({ ...paymentData, notes: e.target.value })}
                  className="portal-input text-xs"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-floral-border dark:border-floral-darkborder">
                <button
                  type="button"
                  onClick={() => setIsPaymentOpen(false)}
                  className="btn-secondary text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={paymentSubmitting}
                  className="btn-primary text-xs disabled:opacity-50"
                >
                  {paymentSubmitting ? 'Recording...' : 'Confirm Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete / Archive Confirmation */}
      <ConfirmDialog
        isOpen={deleteDialog.isOpen}
        title="Delete Billing Record"
        message={`Are you sure you want to delete billing record ${deleteDialog.billing?.billingId}? Associated payment history and financial records will be handled safely in accordance with accounting rules.`}
        confirmText="Confirm Delete"
        isDestructive={true}
        loading={deleteDialog.loading}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteDialog({ isOpen: false, billing: null, loading: false })}
      />
    </div>
  );
}

