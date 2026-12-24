import React, { useState, useEffect } from 'react';
import { reportAPI } from '../api';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import StatusBadge from '../components/StatusBadge';
import {
  FileBarChart,
  Calendar,
  Search,
  Download,
  FileSpreadsheet,
  FileText,
  Filter,
  CheckCircle2
} from 'lucide-react';
import { format } from 'date-fns';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { toast } from 'sonner';

export default function Reports() {
  const [reportType, setReportType] = useState('customers');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [search, setSearch] = useState('');

  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(true);

  const reportOptions = [
    { id: 'customers', label: '1. Customer Report' },
    { id: 'installations', label: '2. Installation Report' },
    { id: 'active-warranty', label: '3. Active Warranty Report' },
    { id: 'expired-warranty', label: '4. Expired Warranty Report' },
    { id: 'service-requests', label: '5. Service Request Report' },
    { id: 'technician-performance', label: '6. Technician Performance Report' },
    { id: 'pending-service', label: '7. Pending Service Report' },
    { id: 'overdue-service', label: '8. Overdue Service Report' },
    { id: 'billing', label: '9. Billing Report' },
    { id: 'payment-collection', label: '10. Payment Collection Report' },
    { id: 'outstanding-balance', label: '11. Outstanding Balance Report' },
  ];

  const fetchReport = async () => {
    try {
      setLoading(true);
      const res = await reportAPI.getData({
        type: reportType,
        startDate,
        endDate,
        search
      });
      if (res.data.success) {
        setReportData(res.data);
      }
    } catch (err) {
      toast.error('Failed to load report data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, [reportType]);

  const handleApplyFilter = (e) => {
    e.preventDefault();
    fetchReport();
  };

  const handleExportExcel = () => {
    const token = localStorage.getItem('panse_auth_token') || '';
    const url = reportAPI.exportExcelUrl({
      type: reportType,
      startDate,
      endDate,
      token
    });
    window.open(url, '_blank');
    toast.success('Excel export started.');
  };

  const handleExportPDF = () => {
    if (!reportData || !reportData.data || reportData.data.length === 0) {
      toast.error('No data available to export.');
      return;
    }

    try {
      const doc = new jsPDF();
      const title = `Panse Exports - ${reportData.title || 'Report'}`;
      doc.setFontSize(16);
      doc.setTextColor(21, 58, 80);
      doc.text(title, 14, 20);

      doc.setFontSize(10);
      doc.setTextColor(86, 128, 148);
      doc.text(`Generated on: ${format(new Date(), 'dd/MM/yyyy HH:mm')} | Total records: ${reportData.count}`, 14, 28);

      // Construct columns & rows based on report type
      let headers = [];
      let rows = [];

      if (reportType === 'customers') {
        headers = ['ID', 'Customer Name', 'Phone', 'City', 'Pincode'];
        rows = reportData.data.map(c => [c.customerId, c.name, c.phone, c.city, c.pincode]);
      } else if (reportType === 'installations' || reportType === 'active-warranty' || reportType === 'expired-warranty') {
        headers = ['ID', 'Customer', 'Product', 'Serial No', 'Installed Date', 'Warranty'];
        rows = reportData.data.map(i => [
          i.installationId,
          i.customer?.name || 'N/A',
          i.product,
          i.serialNumber,
          format(new Date(i.installedDate), 'dd/MM/yyyy'),
          i.warrantyStatus || `${i.warrantyYears}y`
        ]);
      } else if (reportType === 'billing' || reportType === 'outstanding-balance') {
        headers = ['Bill ID', 'Customer', 'Product', 'Total (INR)', 'Received (INR)', 'Pending (INR)', 'Status'];
        rows = reportData.data.map(b => [
          b.billingId,
          b.installation?.customer?.name || 'N/A',
          b.installation?.product || 'N/A',
          `Rs.${Number(b.totalAmount)}`,
          `Rs.${Number(b.receivedAmount)}`,
          `Rs.${Number(b.pendingAmount)}`,
          b.status
        ]);
      } else if (reportType === 'technician-performance') {
        headers = ['Tech ID', 'Name', 'Phone', 'Assigned', 'Completed', 'Pending', 'Overdue', 'Rate'];
        rows = reportData.data.map(t => [
          t.employeeId,
          t.name,
          t.phone,
          t.totalAssigned,
          t.completed,
          t.pending,
          t.overdue,
          t.completionRate
        ]);
      } else {
        headers = ['SR ID', 'Customer', 'Product', 'Issue', 'Due Date', 'Status'];
        rows = reportData.data.map(sr => [
          sr.serviceRequestId,
          sr.customer?.name || 'N/A',
          sr.installation?.product || 'Service Only',
          (sr.issue || '').slice(0, 30),
          format(new Date(sr.dueDate), 'dd/MM/yyyy'),
          sr.status
        ]);
      }

      autoTable(doc, {
        startY: 34,
        head: [headers],
        body: rows,
        theme: 'striped',
        headStyles: { fillColor: [21, 58, 80], textColor: [255, 255, 255], fontStyle: 'bold' },
        styles: { fontSize: 8, cellPadding: 3 }
      });

      doc.save(`${reportType}-report-${Date.now()}.pdf`);
      toast.success('PDF document generated successfully.');
    } catch (err) {
      console.error(err);
      toast.error('Failed to generate PDF document.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-floral-navy dark:text-white">Business Reports & Analytics</h1>
          <p className="text-xs text-floral-steel dark:text-floral-soft mt-1">
            Generate operational, warranty, technician performance, and financial collection reports with Excel and PDF exports
          </p>
        </div>

        {/* Export Buttons */}
        <div className="flex items-center gap-2 self-start">
          <button
            onClick={handleExportExcel}
            className="btn-secondary text-xs flex items-center gap-1.5"
            title="Download Excel Spreadsheet"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            <span>Export Excel</span>
          </button>
          <button
            onClick={handleExportPDF}
            className="btn-primary text-xs flex items-center gap-1.5"
            title="Download PDF Document"
          >
            <FileText className="h-4 w-4" />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      {/* Filter and Report Selection Card */}
      <div className="portal-card p-5 space-y-4">
        <form onSubmit={handleApplyFilter} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block font-semibold text-floral-navy dark:text-floral-powder mb-1">
              Select Report Type
            </label>
            <select
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
              className="portal-input text-xs"
            >
              {reportOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-floral-navy dark:text-floral-powder mb-1">
              From Date
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="portal-input text-xs"
            />
          </div>

          <div>
            <label className="block font-semibold text-floral-navy dark:text-floral-powder mb-1">
              To Date
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="portal-input text-xs"
            />
          </div>

          <div className="flex items-end gap-2">
            <button
              type="submit"
              className="btn-primary w-full text-xs py-2 flex items-center justify-center gap-1.5"
            >
              <Filter className="h-3.5 w-3.5" />
              <span>Apply Filters</span>
            </button>
          </div>
        </form>
      </div>

      {/* Report Data Preview Table */}
      <div className="portal-card overflow-hidden">
        <div className="border-b border-floral-border px-5 py-4 dark:border-floral-darkborder flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-floral-navy dark:text-white uppercase tracking-wider">
              {reportData?.title || 'Report Output'}
            </h3>
            <p className="text-xs text-floral-steel dark:text-floral-soft">
              {reportData?.count || 0} Records loaded from database
            </p>
          </div>
        </div>

        {loading ? (
          <LoadingSpinner size="md" message="Compiling report data..." />
        ) : (!reportData?.data || reportData.data.length === 0) ? (
          <EmptyState
            title="No records found for this period"
            description="Adjust your date filters or select a different report type."
          />
        ) : (
          <div className="overflow-x-auto">
            {/* Dynamic Table based on reportType */}
            {reportType === 'customers' && (
              <table className="w-full text-left portal-table text-xs">
                <thead>
                  <tr>
                    <th>Customer ID</th>
                    <th>Name</th>
                    <th>Phone</th>
                    <th>City</th>
                    <th>Address</th>
                    <th>Pincode</th>
                    <th>Created</th>
                  </tr>
                </thead>
                <tbody>
                  {reportData.data.map(c => (
                    <tr key={c.customerId}>
                      <td className="font-mono font-semibold">{c.customerId}</td>
                      <td className="font-semibold">{c.name}</td>
                      <td>{c.phone}</td>
                      <td>{c.city}</td>
                      <td className="max-w-xs truncate">{c.address}</td>
                      <td>{c.pincode}</td>
                      <td>{format(new Date(c.createdAt), 'dd/MM/yyyy')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {(reportType === 'installations' || reportType === 'active-warranty' || reportType === 'expired-warranty') && (
              <table className="w-full text-left portal-table text-xs">
                <thead>
                  <tr>
                    <th>Installation ID</th>
                    <th>Customer</th>
                    <th>Product</th>
                    <th>Brand & Model</th>
                    <th>Serial Number</th>
                    <th>Installed Date</th>
                    <th>Warranty Expiry</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {reportData.data.map(inst => (
                    <tr key={inst.installationId}>
                      <td className="font-mono font-semibold">{inst.installationId}</td>
                      <td className="font-semibold">{inst.customer?.name}</td>
                      <td>{inst.product}</td>
                      <td>{inst.brand} ({inst.model})</td>
                      <td className="font-mono font-semibold">{inst.serialNumber}</td>
                      <td>{format(new Date(inst.installedDate), 'dd/MM/yyyy')}</td>
                      <td>{format(new Date(inst.warrantyExpiryDate), 'dd/MM/yyyy')}</td>
                      <td>
                        <StatusBadge status={inst.warrantyStatus} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {(reportType === 'billing' || reportType === 'outstanding-balance') && (
              <table className="w-full text-left portal-table text-xs">
                <thead>
                  <tr>
                    <th>Billing ID</th>
                    <th>Installation ID</th>
                    <th>Customer</th>
                    <th>Product</th>
                    <th>Total Billed</th>
                    <th>Received Amount</th>
                    <th>Pending Due</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {reportData.data.map(b => (
                    <tr key={b.billingId}>
                      <td className="font-mono font-semibold">{b.billingId}</td>
                      <td className="font-mono">{b.installationId}</td>
                      <td className="font-semibold">{b.installation?.customer?.name}</td>
                      <td>{b.installation?.product}</td>
                      <td className="font-semibold">₹{Number(b.totalAmount).toLocaleString('en-IN')}</td>
                      <td className="font-semibold text-emerald-600">₹{Number(b.receivedAmount).toLocaleString('en-IN')}</td>
                      <td className="font-semibold text-amber-600">₹{Number(b.pendingAmount).toLocaleString('en-IN')}</td>
                      <td><StatusBadge status={b.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {reportType === 'technician-performance' && (
              <table className="w-full text-left portal-table text-xs">
                <thead>
                  <tr>
                    <th>Technician ID</th>
                    <th>Technician Name</th>
                    <th>Phone</th>
                    <th>Total Assigned</th>
                    <th>Completed</th>
                    <th>Pending</th>
                    <th>Overdue</th>
                    <th>Completion Rate</th>
                  </tr>
                </thead>
                <tbody>
                  {reportData.data.map(t => (
                    <tr key={t.employeeId}>
                      <td className="font-mono font-semibold">{t.employeeId}</td>
                      <td className="font-semibold">{t.name}</td>
                      <td>{t.phone}</td>
                      <td>{t.totalAssigned}</td>
                      <td className="text-emerald-600 font-semibold">{t.completed}</td>
                      <td className="text-amber-600 font-semibold">{t.pending}</td>
                      <td className="text-rose-600 font-semibold">{t.overdue}</td>
                      <td className="font-bold">{t.completionRate}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {reportType === 'payment-collection' && (
              <table className="w-full text-left portal-table text-xs">
                <thead>
                  <tr>
                    <th>Payment ID</th>
                    <th>Billing ID</th>
                    <th>Customer</th>
                    <th>Amount Collected</th>
                    <th>Payment Date</th>
                    <th>Method</th>
                    <th>Transaction Ref</th>
                  </tr>
                </thead>
                <tbody>
                  {reportData.data.map(p => (
                    <tr key={p.paymentId}>
                      <td className="font-mono font-semibold">{p.paymentId}</td>
                      <td className="font-mono">{p.billingId}</td>
                      <td className="font-semibold">{p.billing?.installation?.customer?.name}</td>
                      <td className="font-bold text-emerald-600">₹{Number(p.amount).toLocaleString('en-IN')}</td>
                      <td>{format(new Date(p.paymentDate), 'dd/MM/yyyy')}</td>
                      <td>{p.paymentMethod}</td>
                      <td>{p.transactionRef || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {(reportType === 'service-requests' || reportType === 'pending-service' || reportType === 'overdue-service') && (
              <table className="w-full text-left portal-table text-xs">
                <thead>
                  <tr>
                    <th>SR ID</th>
                    <th>Customer</th>
                    <th>Product</th>
                    <th>Issue</th>
                    <th>Technician</th>
                    <th>Due Date</th>
                    <th>Priority</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {reportData.data.map(sr => (
                    <tr key={sr.serviceRequestId}>
                      <td className="font-mono font-semibold">{sr.serviceRequestId}</td>
                      <td className="font-semibold">{sr.customer?.name}</td>
                      <td>{sr.installation?.product || 'Service Only'}</td>
                      <td className="max-w-xs truncate">{sr.issue}</td>
                      <td>{sr.technician ? sr.technician.name : 'Unassigned'}</td>
                      <td>{format(new Date(sr.dueDate), 'dd/MM/yyyy')}</td>
                      <td><StatusBadge status={sr.priority} /></td>
                      <td><StatusBadge status={sr.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

