import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { customerAPI } from '../api';
import WarrantyBadge from '../components/WarrantyBadge';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import {
  ArrowLeft,
  User,
  Phone,
  MapPin,
  Cpu,
  Wrench,
  Receipt,
  Calendar,
  PlusCircle,
  Clock,
  Shield,
  CreditCard
} from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';

export default function CustomerDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [customer, setCustomer] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('installations'); // 'installations', 'service', 'billing'

  useEffect(() => {
    async function fetchCustomerProfile() {
      try {
        setLoading(true);
        const res = await customerAPI.getById(id);
        if (res.data.success) {
          setCustomer(res.data.data);
        }
      } catch (err) {
        toast.error('Failed to load customer profile.');
      } finally {
        setLoading(false);
      }
    }
    fetchCustomerProfile();
  }, [id]);

  if (loading) {
    return <LoadingSpinner size="lg" message="Loading Customer 360° Profile..." />;
  }

  if (!customer) {
    return (
      <div className="portal-card p-12 text-center">
        <p className="text-floral-steel">Customer not found.</p>
        <button onClick={() => navigate('/customers')} className="btn-primary mt-4 text-xs">
          Back to Customers
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Back button & Title */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/customers')}
            className="rounded-lg p-2 text-floral-steel hover:bg-white dark:hover:bg-floral-darkcard border border-floral-border/60 transition"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold text-floral-navy dark:text-white">
                {customer.name}
              </h1>
              <span className="font-mono text-xs font-semibold px-2.5 py-0.5 rounded-full bg-floral-powder/30 text-floral-navy dark:text-floral-powder">
                {customer.customerId}
              </span>
            </div>
            <p className="text-xs text-floral-steel dark:text-floral-soft mt-0.5">
              Customer 360° Profile & Complete Service History
            </p>
          </div>
        </div>

        {/* Quick actions for this customer */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => navigate(`/installations?action=add&customerId=${customer.customerId}`)}
            className="btn-primary text-xs flex items-center gap-1.5"
          >
            <PlusCircle className="h-3.5 w-3.5" />
            <span>Add Installation</span>
          </button>
          <button
            onClick={() => navigate(`/service-requests?action=add&customerId=${customer.customerId}`)}
            className="btn-secondary text-xs flex items-center gap-1.5"
          >
            <Wrench className="h-3.5 w-3.5" />
            <span>Create Service Request</span>
          </button>
        </div>
      </div>

      {/* Customer Info Card */}
      <div className="portal-card p-5 grid grid-cols-1 md:grid-cols-4 gap-4 divide-y md:divide-y-0 md:divide-x divide-floral-border dark:divide-floral-darkborder">
        <div className="pt-2 md:pt-0">
          <span className="text-[11px] font-semibold text-floral-steel dark:text-floral-soft uppercase tracking-wider block mb-1">
            Contact Number
          </span>
          <div className="flex items-center gap-2 font-semibold text-floral-navy dark:text-white text-sm">
            <Phone className="h-4 w-4 text-floral-steel" />
            <span>{customer.phone}</span>
          </div>
        </div>

        <div className="pt-3 md:pt-0 md:pl-4">
          <span className="text-[11px] font-semibold text-floral-steel dark:text-floral-soft uppercase tracking-wider block mb-1">
            Location
          </span>
          <div className="flex items-center gap-2 font-semibold text-floral-navy dark:text-white text-sm">
            <MapPin className="h-4 w-4 text-floral-steel" />
            <span>{customer.city} ({customer.pincode})</span>
          </div>
        </div>

        <div className="pt-3 md:pt-0 md:pl-4 md:col-span-2">
          <span className="text-[11px] font-semibold text-floral-steel dark:text-floral-soft uppercase tracking-wider block mb-1">
            Full Address
          </span>
          <p className="text-xs text-floral-navy dark:text-white leading-relaxed">
            {customer.address}
          </p>
        </div>
      </div>

      {/* Profile Navigation Tabs */}
      <div className="flex border-b border-floral-border dark:border-floral-darkborder gap-6 text-sm font-semibold">
        <button
          onClick={() => setActiveTab('installations')}
          className={`pb-3 flex items-center gap-2 transition border-b-2 ${
            activeTab === 'installations'
              ? 'border-floral-steel text-floral-steel dark:border-floral-soft dark:text-floral-soft'
              : 'border-transparent text-floral-muted hover:text-floral-navy dark:hover:text-white'
          }`}
        >
          <Cpu className="h-4 w-4" />
          <span>Installations ({customer.installations?.length || 0})</span>
        </button>

        <button
          onClick={() => setActiveTab('service')}
          className={`pb-3 flex items-center gap-2 transition border-b-2 ${
            activeTab === 'service'
              ? 'border-floral-steel text-floral-steel dark:border-floral-soft dark:text-floral-soft'
              : 'border-transparent text-floral-muted hover:text-floral-navy dark:hover:text-white'
          }`}
        >
          <Wrench className="h-4 w-4" />
          <span>Service Requests ({customer.serviceRequests?.length || 0})</span>
        </button>

        <button
          onClick={() => setActiveTab('billing')}
          className={`pb-3 flex items-center gap-2 transition border-b-2 ${
            activeTab === 'billing'
              ? 'border-floral-steel text-floral-steel dark:border-floral-soft dark:text-floral-soft'
              : 'border-transparent text-floral-muted hover:text-floral-navy dark:hover:text-white'
          }`}
        >
          <Receipt className="h-4 w-4" />
          <span>Billing & Payments ({customer.billingHistory?.length || 0})</span>
        </button>
      </div>

      {/* TAB 1: INSTALLATIONS */}
      {activeTab === 'installations' && (
        <div className="space-y-4">
          {(!customer.installations || customer.installations.length === 0) ? (
            <div className="portal-card p-8 text-center text-xs text-floral-steel">
              No installations recorded for this customer yet.
            </div>
          ) : (
            customer.installations.map((inst) => (
              <div key={inst.installationId} className="portal-card p-5 portal-card-hover">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-floral-border/60 pb-3 dark:border-floral-darkborder">
                  <div>
                    <span className="font-mono text-xs font-bold text-floral-navy dark:text-white mr-2">
                      {inst.installationId}
                    </span>
                    <span className="text-base font-bold text-floral-navy dark:text-white">
                      {inst.product}
                    </span>
                    <span className="text-xs text-floral-steel dark:text-floral-soft block mt-0.5">
                      Brand: {inst.brand} • Model: {inst.model}
                    </span>
                  </div>
                  <WarrantyBadge status={inst.warrantyStatus} isExpiringSoon={inst.isExpiringSoon} />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-3 text-xs">
                  <div>
                    <span className="text-floral-steel dark:text-floral-soft block">Serial Number:</span>
                    <span className="font-mono font-semibold text-floral-navy dark:text-white">{inst.serialNumber}</span>
                  </div>
                  <div>
                    <span className="text-floral-steel dark:text-floral-soft block">Installed Date:</span>
                    <span className="font-medium text-floral-navy dark:text-white">
                      {format(new Date(inst.installedDate), 'dd/MM/yyyy')}
                    </span>
                  </div>
                  <div>
                    <span className="text-floral-steel dark:text-floral-soft block">Warranty Period:</span>
                    <span className="font-medium text-floral-navy dark:text-white">{inst.warrantyYears} Years</span>
                  </div>
                  <div>
                    <span className="text-floral-steel dark:text-floral-soft block">Warranty Expiry Date:</span>
                    <span className="font-semibold text-floral-navy dark:text-white">
                      {format(new Date(inst.warrantyExpiryDate), 'dd/MM/yyyy')}
                    </span>
                  </div>
                </div>

                {inst.billing && (
                  <div className="mt-4 pt-3 border-t border-floral-border/40 dark:border-floral-darkborder flex items-center justify-between text-xs bg-floral-light/50 p-3 rounded-lg dark:bg-floral-darkbg/50">
                    <div>
                      <span className="text-floral-steel mr-2">Billing Ref:</span>
                      <span className="font-mono font-semibold text-floral-navy dark:text-white">{inst.billing.billingId}</span>
                      <span className="mx-2 text-floral-border">|</span>
                      <span>Total: ₹{Number(inst.billing.totalAmount).toLocaleString('en-IN')}</span>
                      <span className="mx-2 text-floral-border">|</span>
                      <span>Outstanding: ₹{Number(inst.billing.pendingAmount).toLocaleString('en-IN')}</span>
                    </div>
                    <StatusBadge status={inst.billing.status} />
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 2: SERVICE REQUESTS */}
      {activeTab === 'service' && (
        <div className="space-y-4">
          {(!customer.serviceRequests || customer.serviceRequests.length === 0) ? (
            <div className="portal-card p-8 text-center text-xs text-floral-steel">
              No service requests created for this customer yet.
            </div>
          ) : (
            customer.serviceRequests.map((sr) => (
              <div key={sr.serviceRequestId} className="portal-card p-5 portal-card-hover">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-floral-border/60 pb-3 dark:border-floral-darkborder">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs font-bold text-floral-navy dark:text-white">
                      {sr.serviceRequestId}
                    </span>
                    <StatusBadge status={sr.status} />
                    <StatusBadge status={sr.priority} />
                  </div>
                  <div className="text-xs text-floral-steel">
                    Complaint Date: <span className="font-semibold text-floral-navy dark:text-white">{format(new Date(sr.complaintDate), 'dd/MM/yyyy')}</span>
                  </div>
                </div>

                <div className="pt-3 text-xs space-y-2">
                  <p className="text-sm font-semibold text-floral-navy dark:text-white">
                    Issue: <span className="font-normal text-floral-steel dark:text-floral-soft">{sr.issue}</span>
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs pt-2">
                    <div>
                      <span className="text-floral-steel block">Product / Unit:</span>
                      <span className="font-medium text-floral-navy dark:text-white">{sr.installation?.product || 'Service Only'}</span>
                    </div>
                    <div>
                      <span className="text-floral-steel block">Assigned Technician:</span>
                      <span className="font-semibold text-floral-navy dark:text-white">
                        {sr.technician ? sr.technician.name : 'Unassigned'}
                      </span>
                    </div>
                    <div>
                      <span className="text-floral-steel block">Due Date:</span>
                      <span className="font-semibold text-floral-navy dark:text-white">
                        {format(new Date(sr.dueDate), 'dd/MM/yyyy')}
                      </span>
                    </div>
                    <div>
                      <span className="text-floral-steel block">Follow-ups:</span>
                      <span className="font-semibold">{sr.followUps?.length || 0} recorded</span>
                    </div>
                  </div>
                  {(sr.completionReview || sr.completedAt) && (
                    <div className="mt-2 p-2.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-900/40 text-xs">
                      <span className="font-semibold text-emerald-800 dark:text-emerald-300">
                        Technician Review ({sr.completedByName || sr.technician?.name || 'Technician'}
                        {sr.completedAt ? ` • ${format(new Date(sr.completedAt), 'dd/MM/yyyy HH:mm')}` : ''}):
                      </span>{' '}
                      <span className="text-floral-navy dark:text-white">
                        {sr.completionReview || 'Marked completed.'}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 3: BILLING & PARTIAL PAYMENTS */}
      {activeTab === 'billing' && (
        <div className="space-y-6">
          {(!customer.billingHistory || customer.billingHistory.length === 0) ? (
            <div className="portal-card p-8 text-center text-xs text-floral-steel">
              No billing records found for this customer.
            </div>
          ) : (
            customer.billingHistory.map((bill) => (
              <div key={bill.billingId} className="portal-card p-5">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-floral-border/60 pb-3 dark:border-floral-darkborder">
                  <div>
                    <span className="font-mono text-xs font-bold text-floral-navy dark:text-white mr-2">
                      {bill.billingId}
                    </span>
                    <span className="text-sm font-bold text-floral-navy dark:text-white">
                      Installation: {bill.installationId} ({bill.product})
                    </span>
                  </div>
                  <StatusBadge status={bill.status} />
                </div>

                <div className="grid grid-cols-3 gap-4 pt-3 text-xs mb-4">
                  <div className="p-3 rounded-lg bg-floral-light dark:bg-floral-darkbg">
                    <span className="text-floral-steel block">Total Amount:</span>
                    <span className="text-base font-bold text-floral-navy dark:text-white">
                      ₹{Number(bill.totalAmount).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40">
                    <span className="text-emerald-700 dark:text-emerald-400 block">Received Amount:</span>
                    <span className="text-base font-bold text-emerald-700 dark:text-emerald-400">
                      ₹{Number(bill.receivedAmount).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40">
                    <span className="text-amber-700 dark:text-amber-400 block">Pending Outstanding:</span>
                    <span className="text-base font-bold text-amber-700 dark:text-amber-400">
                      ₹{Number(bill.pendingAmount).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>

                {/* Payments Breakdown */}
                <div>
                  <h4 className="text-xs font-bold text-floral-navy dark:text-white uppercase tracking-wider mb-2">
                    Payment History
                  </h4>
                  {(!bill.payments || bill.payments.length === 0) ? (
                    <p className="text-xs text-floral-steel">No payments made yet.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left portal-table text-xs">
                        <thead>
                          <tr>
                            <th>Payment ID</th>
                            <th>Amount (INR)</th>
                            <th>Payment Date</th>
                            <th>Method</th>
                            <th>Transaction Ref</th>
                            <th>Notes</th>
                          </tr>
                        </thead>
                        <tbody>
                          {bill.payments.map((p) => (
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
            ))
          )}
        </div>
      )}
    </div>
  );
}

