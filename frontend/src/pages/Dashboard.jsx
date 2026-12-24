import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { dashboardAPI, serviceRequestAPI } from '../api';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import ServiceRequestDetailModal from '../components/ServiceRequestDetailModal';
import CompleteServiceRequestModal from '../components/CompleteServiceRequestModal';
import {
  Users,
  Cpu,
  ShieldCheck,
  ShieldAlert,
  Wrench,
  Clock,
  AlertTriangle,
  IndianRupee,
  PlusCircle,
  CheckCircle2,
  Calendar,
  ArrowUpRight,
  TrendingUp,
  Activity,
  Eye,
  Phone,
  FileText
} from 'lucide-react';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend
} from 'recharts';
import { format } from 'date-fns';
import { toast } from 'sonner';

export default function Dashboard() {
  const { user, isTechnician } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [dashboardData, setDashboardData] = useState(null);
  const [selectedRequestForDetail, setSelectedRequestForDetail] = useState(null);
  const [completeModal, setCompleteModal] = useState({ isOpen: false, request: null, submitting: false });

  const fetchDashboard = async () => {
    try {
      setLoading(true);
      const res = await dashboardAPI.getData();
      if (res.data.success) {
        setDashboardData(res.data.data);
      }
    } catch (err) {
      toast.error('Failed to load dashboard metrics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();

    const handleBillingUpdated = () => {
      fetchDashboard();
    };

    window.addEventListener('panse:billing_deleted', handleBillingUpdated);
    window.addEventListener('focus', handleBillingUpdated);

    return () => {
      window.removeEventListener('panse:billing_deleted', handleBillingUpdated);
      window.removeEventListener('focus', handleBillingUpdated);
    };
  }, []);

  // Technician completion with review/comment dialog
  const handleOpenCompleteModal = (item) => {
    setCompleteModal({ isOpen: true, request: item, submitting: false });
  };

  const handleCompleteSubmit = async (review) => {
    if (!completeModal.request) return;
    try {
      setCompleteModal((prev) => ({ ...prev, submitting: true }));
      const res = await serviceRequestAPI.complete(completeModal.request.serviceRequestId, { review });
      if (res.data.success) {
        toast.success(res.data.message || 'Service request marked as Completed!');
        setCompleteModal({ isOpen: false, request: null, submitting: false });
        setSelectedRequestForDetail(null);
        window.dispatchEvent(new CustomEvent('panse:notifications_updated'));
        fetchDashboard();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to complete service request.');
      setCompleteModal((prev) => ({ ...prev, submitting: false }));
    }
  };

  if (loading) {
    return <LoadingSpinner size="lg" message="Loading your dashboard metrics..." />;
  }

  // -------------------------------------------------------------
  // TECHNICIAN DASHBOARD
  // -------------------------------------------------------------
  if (isTechnician) {
    const stats = dashboardData?.stats || { totalAssigned: 0, pending: 0, completed: 0, overdue: 0 };
    const followUps = dashboardData?.followUps || [];
    const assignedRequests = dashboardData?.assignedServiceRequests || [];

    return (
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-floral-navy dark:text-white">
              Technician Portal • {user?.fullName}
            </h1>
            <p className="text-xs text-floral-steel dark:text-floral-soft mt-1">
              Today is {format(new Date(), 'EEEE, dd MMMM yyyy')} • Full task details & direct dispatch status
            </p>
          </div>
          <button
            onClick={() => navigate('/service-requests')}
            className="btn-primary text-xs flex items-center gap-1.5 self-start"
          >
            <span>All Service Requests</span>
            <ArrowUpRight className="h-4 w-4" />
          </button>
        </div>

        {/* Overview metric cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="portal-card p-4 border-l-4 border-l-floral-steel">
            <p className="text-xs font-semibold text-floral-steel dark:text-floral-soft uppercase">Assigned Tasks</p>
            <p className="text-2xl font-bold text-floral-navy dark:text-white mt-1">{stats.totalAssigned}</p>
          </div>
          <div className="portal-card p-4 border-l-4 border-l-amber-500">
            <p className="text-xs font-semibold text-amber-600 dark:text-amber-400 uppercase">Pending Tasks</p>
            <p className="text-2xl font-bold text-floral-navy dark:text-white mt-1">{stats.pending}</p>
          </div>
          <div className="portal-card p-4 border-l-4 border-l-rose-500">
            <p className="text-xs font-semibold text-rose-600 dark:text-rose-400 uppercase">Overdue Tasks</p>
            <p className="text-2xl font-bold text-rose-600 dark:text-rose-400 mt-1">{stats.overdue}</p>
          </div>
          <div className="portal-card p-4 border-l-4 border-l-emerald-500">
            <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 uppercase">Completed Tasks</p>
            <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">{stats.completed}</p>
          </div>
        </div>

        {/* My Assigned Service Requests Table with Complete Issue Details */}
        <div className="portal-card overflow-hidden">
          <div className="border-b border-floral-border px-5 py-4 dark:border-floral-darkborder flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-floral-navy dark:text-white">Assigned Service Tasks & Issue Details</h2>
              <p className="text-xs text-floral-steel dark:text-floral-soft">
                Click any task row to view complete unabridged issue description, customer contact, and hardware specifications
              </p>
            </div>
            <span className="text-xs bg-floral-powder/30 px-2.5 py-1 rounded-full text-floral-navy dark:text-floral-powder font-semibold">
              {assignedRequests.length || followUps.length} Assigned Work Items
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left portal-table">
              <thead>
                <tr>
                  <th>SR ID</th>
                  <th>Customer & Contact</th>
                  <th>Hardware & Serial No.</th>
                  <th>Issue Details (Diagnostic)</th>
                  <th>Priority</th>
                  <th>Due Date</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {(assignedRequests.length > 0 ? assignedRequests : followUps).length === 0 ? (
                  <tr>
                    <td colSpan="8" className="text-center py-8 text-floral-steel text-sm">
                      No service tasks currently assigned to you.
                    </td>
                  </tr>
                ) : (
                  (assignedRequests.length > 0 ? assignedRequests : followUps).map((item) => {
                    const isItemOverdue =
                      (item.status === 'PENDING' || item.status === 'IN_PROGRESS') &&
                      item.dueDate &&
                      new Date(item.dueDate) < new Date();

                    return (
                      <tr
                        key={item.serviceRequestId || item.followUpId}
                        onClick={() => setSelectedRequestForDetail(item)}
                        className={`cursor-pointer hover:bg-floral-light/50 transition-colors ${
                          isItemOverdue ? 'bg-rose-50/40 dark:bg-rose-950/20' : ''
                        }`}
                      >
                        <td className="font-mono font-semibold text-floral-navy dark:text-white text-xs">
                          {item.serviceRequestId}
                        </td>
                        <td>
                          <div className="font-semibold text-floral-navy dark:text-white text-xs">
                            {item.customerName || item.customer?.name}
                          </div>
                          <div className="text-[11px] text-floral-steel dark:text-floral-soft flex items-center gap-1">
                            <Phone className="h-3 w-3" />
                            <span>{item.customerPhone || item.customer?.phone}</span>
                          </div>
                          <div className="text-[10px] text-floral-soft truncate max-w-xs">
                            {item.customerCity || item.customer?.city}
                          </div>
                        </td>
                        <td>
                          {item.product ? (
                            <>
                              <div className="font-medium text-floral-navy dark:text-floral-powder text-xs">
                                {item.product}
                              </div>
                              <div className="text-[11px] font-mono text-floral-steel">
                                SN: {item.serialNumber || 'N/A'}
                              </div>
                              {item.brand && (
                                <div className="text-[10px] text-floral-soft">
                                  {item.brand} {item.model ? `• ${item.model}` : ''}
                                </div>
                              )}
                            </>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-floral-light text-floral-navy dark:bg-floral-darkbg dark:text-floral-powder border border-floral-border/60">
                              Service Only
                            </span>
                          )}
                        </td>
                        <td>
                          <div className="text-xs text-floral-navy dark:text-white max-w-md line-clamp-2">
                            {item.issue}
                          </div>
                          <span className="text-[10px] text-blue-600 dark:text-blue-400 font-medium">
                            Click to expand full diagnostic notes
                          </span>
                        </td>
                        <td>
                          <StatusBadge status={item.priority} />
                        </td>
                        <td>
                          <div
                            className={`text-xs font-medium ${
                              isItemOverdue ? 'text-rose-600 font-bold' : 'text-floral-navy dark:text-white'
                            }`}
                          >
                            {item.dueDate ? format(new Date(item.dueDate), 'dd/MM/yyyy') : 'N/A'}
                          </div>
                          {isItemOverdue && (
                            <span className="text-[10px] text-rose-500 font-bold block">OVERDUE</span>
                          )}
                        </td>
                        <td>
                          <StatusBadge status={item.status} />
                        </td>
                        <td className="text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => setSelectedRequestForDetail(item)}
                              title="View Complete Details"
                              className="rounded p-1.5 text-floral-steel hover:bg-floral-powder/20"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            {item.status !== 'COMPLETED' && (
                              <button
                                onClick={() => handleOpenCompleteModal(item)}
                                className="px-2.5 py-1 text-xs font-semibold rounded bg-emerald-600 text-white hover:bg-emerald-700 transition whitespace-nowrap"
                              >
                                Mark as Done
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Detailed Service Request Modal */}
        <ServiceRequestDetailModal
          isOpen={!!selectedRequestForDetail}
          onClose={() => setSelectedRequestForDetail(null)}
          request={selectedRequestForDetail}
          onUpdateStatus={
            selectedRequestForDetail && selectedRequestForDetail.status !== 'COMPLETED'
              ? (req) => {
                  setSelectedRequestForDetail(null);
                  handleOpenCompleteModal(req);
                }
              : null
          }
        />

        {/* Complete Service Request Modal with Review/Comment */}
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

  // -------------------------------------------------------------
  // OWNER / ADMIN DASHBOARD
  // -------------------------------------------------------------
  const {
    overviewCards = {},
    serviceOverview = {},
    warrantyOverview = {},
    financialOverview = {},
    technicianOverview = [],
    recentActivities = []
  } = dashboardData || {};

  // Doughnut Chart data for Services
  const serviceChartData = [
    { name: 'Pending', value: serviceOverview.pending || 0, color: '#87B1C8' },
    { name: 'In Progress', value: serviceOverview.inProgress || 0, color: '#568094' },
    { name: 'Completed', value: serviceOverview.completed || 0, color: '#10B981' },
    { name: 'Overdue', value: serviceOverview.overdue || 0, color: '#E11D48' }
  ].filter(d => d.value > 0);

  return (
    <div className="space-y-6">
      {/* Top Banner / Welcome */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 portal-card p-5 bg-gradient-to-r from-white via-floral-light/60 to-floral-powder/20 dark:from-floral-darkcard dark:via-floral-darkcard dark:to-floral-navy/40">
        <div>
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <h1 className="text-xl sm:text-2xl font-bold text-floral-navy dark:text-white">
              Panse Exports Management Dashboard
            </h1>
          </div>
          <p className="text-xs text-floral-steel dark:text-floral-soft mt-1">
            Logged in as <span className="font-semibold text-floral-navy dark:text-white">{user?.fullName}</span> ({user?.role}) • {format(new Date(), 'EEEE, dd MMMM yyyy')}
          </p>
        </div>

        {/* Quick Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => navigate('/customers?action=add')}
            className="btn-primary text-xs flex items-center gap-1.5"
          >
            <PlusCircle className="h-3.5 w-3.5" />
            <span>Add Customer</span>
          </button>
          <button
            onClick={() => navigate('/installations?action=add')}
            className="btn-secondary text-xs flex items-center gap-1.5"
          >
            <PlusCircle className="h-3.5 w-3.5" />
            <span>Add Installation</span>
          </button>
          <button
            onClick={() => navigate('/service-requests?action=add')}
            className="btn-secondary text-xs flex items-center gap-1.5"
          >
            <PlusCircle className="h-3.5 w-3.5" />
            <span>New Service Request</span>
          </button>
        </div>
      </div>

      {/* 8 Overview Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        {/* Card 1: Total Customers */}
        <div
          onClick={() => navigate('/customers')}
          className="portal-card portal-card-hover p-4 cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-floral-steel dark:text-floral-soft uppercase">Total Customers</span>
            <div className="p-2 rounded-lg bg-floral-powder/20 text-floral-navy dark:bg-floral-steel/30 dark:text-floral-powder">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-floral-navy dark:text-white mt-2">
            {overviewCards.totalCustomers || 0}
          </p>
          <span className="text-[11px] text-floral-muted">Active client records</span>
        </div>

        {/* Card 2: Total Installations */}
        <div
          onClick={() => navigate('/installations')}
          className="portal-card portal-card-hover p-4 cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-floral-steel dark:text-floral-soft uppercase">Installations</span>
            <div className="p-2 rounded-lg bg-floral-powder/20 text-floral-navy dark:bg-floral-steel/30 dark:text-floral-powder">
              <Cpu className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-floral-navy dark:text-white mt-2">
            {overviewCards.totalInstallations || 0}
          </p>
          <span className="text-[11px] text-floral-muted">Cameras & Batteries</span>
        </div>

        {/* Card 3: Active Warranties */}
        <div
          onClick={() => navigate('/installations?warranty=active')}
          className="portal-card portal-card-hover p-4 cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 uppercase">Active Warranties</span>
            <div className="p-2 rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
              <ShieldCheck className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-2">
            {overviewCards.activeWarranties || 0}
          </p>
          <span className="text-[11px] text-emerald-600/80">Under coverage</span>
        </div>

        {/* Card 4: Expired Warranties */}
        <div
          onClick={() => navigate('/installations?warranty=inactive')}
          className="portal-card portal-card-hover p-4 cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase">Expired Warranties</span>
            <div className="p-2 rounded-lg bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300">
              <ShieldAlert className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-gray-700 dark:text-gray-300 mt-2">
            {overviewCards.expiredWarranties || 0}
          </p>
          <span className="text-[11px] text-floral-muted">Warranty lapsed</span>
        </div>

        {/* Card 5: Open Service Requests */}
        <div
          onClick={() => navigate('/service-requests')}
          className="portal-card portal-card-hover p-4 cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-floral-steel dark:text-floral-soft uppercase">Open Requests</span>
            <div className="p-2 rounded-lg bg-floral-powder/20 text-floral-steel dark:bg-floral-steel/30 dark:text-floral-powder">
              <Wrench className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-floral-navy dark:text-white mt-2">
            {overviewCards.openServiceRequests || 0}
          </p>
          <span className="text-[11px] text-floral-muted">Pending + In Progress</span>
        </div>

        {/* Card 6: Pending Follow-ups */}
        <div
          onClick={() => navigate('/follow-ups?status=PENDING')}
          className="portal-card portal-card-hover p-4 cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-amber-600 dark:text-amber-400 uppercase">Pending Follow-ups</span>
            <div className="p-2 rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
              <Clock className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-floral-navy dark:text-white mt-2">
            {overviewCards.pendingFollowUps || 0}
          </p>
          <span className="text-[11px] text-amber-600">Awaiting action</span>
        </div>

        {/* Card 7: Overdue Follow-ups */}
        <div
          onClick={() => navigate('/follow-ups?type=overdue')}
          className="portal-card portal-card-hover p-4 cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-rose-600 dark:text-rose-400 uppercase">Overdue Tasks</span>
            <div className="p-2 rounded-lg bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-rose-600 dark:text-rose-400 mt-2">
            {overviewCards.overdueFollowUps || 0}
          </p>
          <span className="text-[11px] text-rose-500 font-medium">Due date passed</span>
        </div>

        {/* Card 8: Pending Payments */}
        <div
          onClick={() => navigate('/billing?status=PENDING')}
          className="portal-card portal-card-hover p-4 cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-amber-600 dark:text-amber-400 uppercase">Outstanding ₹</span>
            <div className="p-2 rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
              <IndianRupee className="h-4 w-4" />
            </div>
          </div>
          <p className="text-xl sm:text-2xl font-bold text-amber-600 dark:text-amber-400 mt-2 truncate">
            ₹{(overviewCards.pendingPayments || 0).toLocaleString('en-IN')}
          </p>
          <span className="text-[11px] text-floral-muted">Uncollected balance</span>
        </div>
      </div>

      {/* Middle Grid: Service Overview Doughnut & Financial Overview Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Service Overview with Doughnut Chart */}
        <div className="portal-card p-5 lg:col-span-1">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-floral-navy dark:text-white uppercase tracking-wider">
              Service Requests Overview
            </h3>
            <span className="text-xs text-floral-steel dark:text-floral-soft">Status breakdown</span>
          </div>

          <div className="h-48">
            {serviceChartData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-floral-steel">
                No active service requests recorded.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={serviceChartData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={75}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {serviceChartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 mt-4 pt-3 border-t border-floral-border dark:border-floral-darkborder text-xs">
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-floral-soft" />
              <span>Pending: {serviceOverview.pending || 0}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-floral-steel" />
              <span>In Progress: {serviceOverview.inProgress || 0}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-emerald-500" />
              <span>Completed: {serviceOverview.completed || 0}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-rose-500" />
              <span className="font-semibold text-rose-600">Overdue: {serviceOverview.overdue || 0}</span>
            </div>
          </div>
        </div>

        {/* Financial Overview & Monthly Revenue Chart */}
        <div className="portal-card p-5 lg:col-span-2 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-floral-navy dark:text-white uppercase tracking-wider">
                  Financial Overview & Monthly Revenue
                </h3>
                <p className="text-xs text-floral-steel dark:text-floral-soft">
                  Collections from camera and battery installations
                </p>
              </div>
              <button
                onClick={() => navigate('/billing')}
                className="text-xs font-semibold text-floral-steel hover:text-floral-navy dark:text-floral-powder"
              >
                View Billing →
              </button>
            </div>

            {/* Financial metric cards */}
            <div className="grid grid-cols-3 gap-3 mb-5">
              <div className="p-3 rounded-lg bg-floral-powder/15 dark:bg-floral-steel/20 border border-floral-soft/30">
                <span className="text-[11px] text-floral-steel dark:text-floral-soft block">Total Billed</span>
                <span className="text-lg font-bold text-floral-navy dark:text-white">
                  ₹{(financialOverview.totalBilled || 0).toLocaleString('en-IN')}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
                <span className="text-[11px] text-emerald-700 dark:text-emerald-400 block">Total Received</span>
                <span className="text-lg font-bold text-emerald-700 dark:text-emerald-400">
                  ₹{(financialOverview.totalReceived || 0).toLocaleString('en-IN')}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800">
                <span className="text-[11px] text-amber-700 dark:text-amber-400 block">Outstanding</span>
                <span className="text-lg font-bold text-amber-700 dark:text-amber-400">
                  ₹{(financialOverview.totalOutstanding || 0).toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            {/* Monthly Revenue Bar Chart */}
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={financialOverview.monthlyRevenue || []}>
                  <XAxis dataKey="month" stroke="#568094" fontSize={11} />
                  <YAxis stroke="#568094" fontSize={11} tickFormatter={(val) => `₹${val / 1000}k`} />
                  <Tooltip formatter={(value) => [`₹${Number(value).toLocaleString('en-IN')}`, 'Revenue']} />
                  <Bar dataKey="revenue" fill="#568094" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Technician Overview Table */}
      <div className="portal-card overflow-hidden">
        <div className="border-b border-floral-border px-5 py-4 dark:border-floral-darkborder flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-floral-navy dark:text-white uppercase tracking-wider">
              Technician Workload & Performance
            </h3>
            <p className="text-xs text-floral-steel dark:text-floral-soft">
              Active assignments and completion metrics
            </p>
          </div>
          <button
            onClick={() => navigate('/employees?role=TECHNICIAN')}
            className="text-xs font-semibold text-floral-steel hover:text-floral-navy dark:text-floral-powder"
          >
            Manage Technicians →
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left portal-table">
            <thead>
              <tr>
                <th>Technician</th>
                <th>Phone Number</th>
                <th>Total Assigned</th>
                <th>Pending</th>
                <th>Completed</th>
                <th>Overdue</th>
              </tr>
            </thead>
            <tbody>
              {technicianOverview.length === 0 ? (
                <tr>
                  <td colSpan="6" className="text-center py-6 text-floral-steel text-sm">
                    No technicians registered.
                  </td>
                </tr>
              ) : (
                technicianOverview.map((tech) => (
                  <tr key={tech.employeeId}>
                    <td className="font-semibold text-floral-navy dark:text-white">
                      {tech.name} <span className="text-xs font-normal text-floral-steel">({tech.employeeId})</span>
                    </td>
                    <td className="text-floral-steel dark:text-floral-soft">{tech.phone}</td>
                    <td className="font-semibold">{tech.totalAssigned}</td>
                    <td>
                      <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 border border-amber-200">
                        {tech.pending}
                      </span>
                    </td>
                    <td>
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 border border-emerald-200">
                        {tech.completed}
                      </span>
                    </td>
                    <td>
                      {tech.overdue > 0 ? (
                        <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-bold text-rose-700 border border-rose-200">
                          {tech.overdue} Overdue
                        </span>
                      ) : (
                        <span className="text-xs text-emerald-600 font-medium">None</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Activities */}
      <div className="portal-card p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-floral-steel" />
            <h3 className="text-sm font-bold text-floral-navy dark:text-white uppercase tracking-wider">
              Recent Portal Activity
            </h3>
          </div>
          <button
            onClick={() => navigate('/activity')}
            className="text-xs font-semibold text-floral-steel hover:text-floral-navy dark:text-floral-powder"
          >
            Full Activity Log →
          </button>
        </div>

        <div className="space-y-3">
          {recentActivities.length === 0 ? (
            <p className="text-xs text-floral-steel py-4 text-center">No recent activity recorded.</p>
          ) : (
            recentActivities.map((log) => (
              <div key={log.id} className="flex items-start justify-between gap-3 text-xs border-b border-floral-border/40 pb-2.5 dark:border-floral-darkborder/40 last:border-none">
                <div>
                  <span className="font-semibold text-floral-navy dark:text-white mr-2">
                    {log.user ? log.user.fullName : 'System'}
                  </span>
                  <span className="text-floral-steel dark:text-floral-soft">{log.description}</span>
                </div>
                <span className="text-[11px] text-floral-muted shrink-0">
                  {format(new Date(log.createdAt), 'dd/MM HH:mm')}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

