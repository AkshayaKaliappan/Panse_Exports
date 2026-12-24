import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { searchAPI } from '../api';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import StatusBadge from '../components/StatusBadge';
import {
  Search,
  Users,
  UserCheck,
  Cpu,
  Wrench,
  Receipt,
  ArrowRight,
  Clock,
  ShoppingBag,
  ExternalLink
} from 'lucide-react';
import { toast } from 'sonner';

export default function GlobalSearch() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [activeCategory, setActiveCategory] = useState('all');

  const executeSearch = async (searchTerm) => {
    if (!searchTerm.trim()) {
      setResults(null);
      return;
    }
    try {
      setLoading(true);
      const res = await searchAPI.globalSearch(searchTerm.trim());
      if (res.data.success) {
        setResults(res.data.data);
      }
    } catch (err) {
      toast.error('Search failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const q = searchParams.get('q');
    if (q) {
      setQuery(q);
      executeSearch(q);
    }
  }, [searchParams]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (query.trim()) {
      setSearchParams({ q: query.trim() });
      executeSearch(query.trim());
    }
  };

  const totalResults = results
    ? (results.customers?.length || 0) +
      (results.employees?.length || 0) +
      (results.installations?.length || 0) +
      (results.serviceRequests?.length || 0) +
      (results.followUps?.length || 0) +
      (results.billing?.length || 0) +
      (results.purchases?.length || 0)
    : 0;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-floral-navy dark:text-white">Global Search Portal</h1>
        <p className="text-xs text-floral-steel dark:text-floral-soft mt-1">
          Search across Customers, Employees, Installations, Service Requests, Follow-ups, Billing, and Purchase Details
        </p>
      </div>

      {/* Search Input Bar */}
      <form onSubmit={handleSearchSubmit} className="portal-card p-4">
        <div className="relative flex items-center gap-3">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-floral-steel dark:text-floral-soft" />
            <input
              type="text"
              autoFocus
              placeholder="Search by customer name, phone, serial number, product, shop, employee, or billing ID..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="portal-input pl-11 py-2.5 text-sm"
            />
          </div>
          <button type="submit" className="btn-primary text-xs py-2.5 px-5">
            Search
          </button>
        </div>
      </form>

      {/* Category Filter Pills (if results present) */}
      {results && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
          <button
            onClick={() => setActiveCategory('all')}
            className={`px-3 py-1.5 rounded-full font-semibold border transition ${
              activeCategory === 'all'
                ? 'bg-floral-steel text-white border-floral-steel'
                : 'btn-secondary text-floral-steel'
            }`}
          >
            All Categories ({totalResults})
          </button>

          {results.customers?.length > 0 && (
            <button
              onClick={() => setActiveCategory('customers')}
              className={`px-3 py-1.5 rounded-full font-semibold border transition ${
                activeCategory === 'customers'
                  ? 'bg-floral-steel text-white border-floral-steel'
                  : 'btn-secondary text-floral-steel'
              }`}
            >
              Customers ({results.customers.length})
            </button>
          )}

          {results.installations?.length > 0 && (
            <button
              onClick={() => setActiveCategory('installations')}
              className={`px-3 py-1.5 rounded-full font-semibold border transition ${
                activeCategory === 'installations'
                  ? 'bg-floral-steel text-white border-floral-steel'
                  : 'btn-secondary text-floral-steel'
              }`}
            >
              Installations ({results.installations.length})
            </button>
          )}

          {results.serviceRequests?.length > 0 && (
            <button
              onClick={() => setActiveCategory('serviceRequests')}
              className={`px-3 py-1.5 rounded-full font-semibold border transition ${
                activeCategory === 'serviceRequests'
                  ? 'bg-floral-steel text-white border-floral-steel'
                  : 'btn-secondary text-floral-steel'
              }`}
            >
              Service Requests ({results.serviceRequests.length})
            </button>
          )}

          {results.followUps?.length > 0 && (
            <button
              onClick={() => setActiveCategory('followUps')}
              className={`px-3 py-1.5 rounded-full font-semibold border transition ${
                activeCategory === 'followUps'
                  ? 'bg-floral-steel text-white border-floral-steel'
                  : 'btn-secondary text-floral-steel'
              }`}
            >
              Follow-ups ({results.followUps.length})
            </button>
          )}

          {results.purchases?.length > 0 && (
            <button
              onClick={() => setActiveCategory('purchases')}
              className={`px-3 py-1.5 rounded-full font-semibold border transition ${
                activeCategory === 'purchases'
                  ? 'bg-floral-steel text-white border-floral-steel'
                  : 'btn-secondary text-floral-steel'
              }`}
            >
              Purchase Details ({results.purchases.length})
            </button>
          )}

          {results.billing?.length > 0 && (
            <button
              onClick={() => setActiveCategory('billing')}
              className={`px-3 py-1.5 rounded-full font-semibold border transition ${
                activeCategory === 'billing'
                  ? 'bg-floral-steel text-white border-floral-steel'
                  : 'btn-secondary text-floral-steel'
              }`}
            >
              Billing ({results.billing.length})
            </button>
          )}

          {results.employees?.length > 0 && (
            <button
              onClick={() => setActiveCategory('employees')}
              className={`px-3 py-1.5 rounded-full font-semibold border transition ${
                activeCategory === 'employees'
                  ? 'bg-floral-steel text-white border-floral-steel'
                  : 'btn-secondary text-floral-steel'
              }`}
            >
              Employees ({results.employees.length})
            </button>
          )}
        </div>
      )}

      {/* Results View */}
      {loading ? (
        <LoadingSpinner size="md" message="Scanning database records across all modules..." />
      ) : !results ? (
        <div className="portal-card p-12 text-center text-xs text-floral-steel">
          Enter a search keyword above to scan across all business records.
        </div>
      ) : totalResults === 0 ? (
        <EmptyState
          title="No matching records found"
          description={`No results found matching "${query}". Try searching with a different phone number, serial number, or customer name.`}
        />
      ) : (
        <div className="space-y-6">
          {/* Customers Group */}
          {(activeCategory === 'all' || activeCategory === 'customers') && results.customers?.length > 0 && (
            <div className="portal-card p-5 space-y-3">
              <div className="flex items-center gap-2 border-b border-floral-border/60 pb-3 dark:border-floral-darkborder">
                <Users className="h-4 w-4 text-floral-steel" />
                <h3 className="text-sm font-bold text-floral-navy dark:text-white uppercase tracking-wider">
                  Customers ({results.customers.length})
                </h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {results.customers.map((c) => (
                  <div
                    key={c.id}
                    onClick={() => navigate(c.link)}
                    className="p-3.5 rounded-lg border border-floral-border/70 hover:border-floral-steel hover:bg-floral-powder/10 transition cursor-pointer dark:border-floral-darkborder flex items-start justify-between text-xs"
                  >
                    <div>
                      <span className="font-mono text-[10px] text-floral-steel">{c.id}</span>
                      <p className="font-bold text-floral-navy dark:text-white text-sm">{c.title}</p>
                      <p className="text-floral-steel dark:text-floral-soft mt-0.5">{c.subtitle}</p>
                      <p className="text-[11px] text-floral-muted mt-1">{c.extra}</p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-floral-steel shrink-0 mt-1" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Installations Group */}
          {(activeCategory === 'all' || activeCategory === 'installations') && results.installations?.length > 0 && (
            <div className="portal-card p-5 space-y-3">
              <div className="flex items-center gap-2 border-b border-floral-border/60 pb-3 dark:border-floral-darkborder">
                <Cpu className="h-4 w-4 text-floral-steel" />
                <h3 className="text-sm font-bold text-floral-navy dark:text-white uppercase tracking-wider">
                  Hardware Installations ({results.installations.length})
                </h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {results.installations.map((inst) => (
                  <div
                    key={inst.id}
                    onClick={() => navigate(inst.link)}
                    className="p-3.5 rounded-lg border border-floral-border/70 hover:border-floral-steel hover:bg-floral-powder/10 transition cursor-pointer dark:border-floral-darkborder flex items-start justify-between text-xs"
                  >
                    <div>
                      <span className="font-mono text-[10px] text-floral-steel">{inst.id}</span>
                      <p className="font-bold text-floral-navy dark:text-white text-sm">{inst.title}</p>
                      <p className="text-floral-steel dark:text-floral-soft mt-0.5">{inst.subtitle}</p>
                      <span className="mt-1.5 inline-block text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                        Warranty: {inst.warranty}
                      </span>
                    </div>
                    <ArrowRight className="h-4 w-4 text-floral-steel shrink-0 mt-1" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Service Requests Group */}
          {(activeCategory === 'all' || activeCategory === 'serviceRequests') && results.serviceRequests?.length > 0 && (
            <div className="portal-card p-5 space-y-3">
              <div className="flex items-center gap-2 border-b border-floral-border/60 pb-3 dark:border-floral-darkborder">
                <Wrench className="h-4 w-4 text-floral-steel" />
                <h3 className="text-sm font-bold text-floral-navy dark:text-white uppercase tracking-wider">
                  Service Requests ({results.serviceRequests.length})
                </h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {results.serviceRequests.map((sr) => (
                  <div
                    key={sr.id}
                    onClick={() => navigate(sr.link)}
                    className="p-3.5 rounded-lg border border-floral-border/70 hover:border-floral-steel hover:bg-floral-powder/10 transition cursor-pointer dark:border-floral-darkborder flex items-start justify-between text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] text-floral-steel">{sr.id}</span>
                        <StatusBadge status={sr.status} />
                        <StatusBadge status={sr.priority} />
                      </div>
                      <p className="font-bold text-floral-navy dark:text-white mt-1">{sr.title}</p>
                      <p className="text-floral-steel dark:text-floral-soft mt-0.5 line-clamp-1">{sr.subtitle}</p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-floral-steel shrink-0 mt-1" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Follow-ups Group */}
          {(activeCategory === 'all' || activeCategory === 'followUps') && results.followUps?.length > 0 && (
            <div className="portal-card p-5 space-y-3">
              <div className="flex items-center gap-2 border-b border-floral-border/60 pb-3 dark:border-floral-darkborder">
                <Clock className="h-4 w-4 text-floral-steel" />
                <h3 className="text-sm font-bold text-floral-navy dark:text-white uppercase tracking-wider">
                  Follow-ups ({results.followUps.length})
                </h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {results.followUps.map((flw) => (
                  <div
                    key={flw.id}
                    onClick={() => navigate(flw.link)}
                    className="p-3.5 rounded-lg border border-floral-border/70 hover:border-floral-steel hover:bg-floral-powder/10 transition cursor-pointer dark:border-floral-darkborder flex items-start justify-between text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] text-floral-steel">{flw.id}</span>
                        <StatusBadge status={flw.status} />
                      </div>
                      <p className="font-bold text-floral-navy dark:text-white mt-1">{flw.title}</p>
                      <p className="text-floral-steel dark:text-floral-soft mt-0.5 line-clamp-2">{flw.subtitle}</p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-floral-steel shrink-0 mt-1" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Purchase Details Group */}
          {(activeCategory === 'all' || activeCategory === 'purchases') && results.purchases?.length > 0 && (
            <div className="portal-card p-5 space-y-3">
              <div className="flex items-center gap-2 border-b border-floral-border/60 pb-3 dark:border-floral-darkborder">
                <ShoppingBag className="h-4 w-4 text-floral-steel" />
                <h3 className="text-sm font-bold text-floral-navy dark:text-white uppercase tracking-wider">
                  Purchase Details & Shops ({results.purchases.length})
                </h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {results.purchases.map((p) => (
                  <div
                    key={p.id}
                    onClick={() => navigate(p.link)}
                    className="p-3.5 rounded-lg border border-floral-border/70 hover:border-floral-steel hover:bg-floral-powder/10 transition cursor-pointer dark:border-floral-darkborder flex items-start justify-between text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] text-floral-steel">{p.id}</span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-floral-light text-floral-navy border border-floral-border/60">
                          {p.type}
                        </span>
                      </div>
                      <p className="font-bold text-floral-navy dark:text-white mt-1">{p.title}</p>
                      <p className="text-floral-steel dark:text-floral-soft mt-0.5">{p.subtitle}</p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-floral-steel shrink-0 mt-1" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Billing Group */}
          {(activeCategory === 'all' || activeCategory === 'billing') && results.billing?.length > 0 && (
            <div className="portal-card p-5 space-y-3">
              <div className="flex items-center gap-2 border-b border-floral-border/60 pb-3 dark:border-floral-darkborder">
                <Receipt className="h-4 w-4 text-floral-steel" />
                <h3 className="text-sm font-bold text-floral-navy dark:text-white uppercase tracking-wider">
                  Billing Ledgers ({results.billing.length})
                </h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {results.billing.map((b) => (
                  <div
                    key={b.id}
                    onClick={() => navigate(b.link)}
                    className="p-3.5 rounded-lg border border-floral-border/70 hover:border-floral-steel hover:bg-floral-powder/10 transition cursor-pointer dark:border-floral-darkborder flex items-start justify-between text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] text-floral-steel">{b.id}</span>
                        <StatusBadge status={b.status} />
                      </div>
                      <p className="font-bold text-floral-navy dark:text-white mt-1">{b.title}</p>
                      <p className="text-floral-steel dark:text-floral-soft mt-0.5">{b.subtitle}</p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-floral-steel shrink-0 mt-1" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Employees Group */}
          {(activeCategory === 'all' || activeCategory === 'employees') && results.employees?.length > 0 && (
            <div className="portal-card p-5 space-y-3">
              <div className="flex items-center gap-2 border-b border-floral-border/60 pb-3 dark:border-floral-darkborder">
                <UserCheck className="h-4 w-4 text-floral-steel" />
                <h3 className="text-sm font-bold text-floral-navy dark:text-white uppercase tracking-wider">
                  Employees ({results.employees.length})
                </h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {results.employees.map((emp) => (
                  <div
                    key={emp.id}
                    onClick={() => navigate(emp.link)}
                    className="p-3.5 rounded-lg border border-floral-border/70 hover:border-floral-steel hover:bg-floral-powder/10 transition cursor-pointer dark:border-floral-darkborder flex items-start justify-between text-xs"
                  >
                    <div>
                      <span className="font-mono text-[10px] text-floral-steel">{emp.id}</span>
                      <p className="font-bold text-floral-navy dark:text-white">{emp.title}</p>
                      <p className="text-floral-steel dark:text-floral-soft mt-0.5">{emp.subtitle}</p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-floral-steel shrink-0 mt-1" />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
