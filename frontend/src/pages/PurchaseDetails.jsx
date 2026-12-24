import React, { useState, useEffect } from 'react';
import { purchaseAPI } from '../api';
import ConfirmDialog from '../components/ConfirmDialog';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import { exportTableToExcel, exportTableToPDF } from '../utils/exportUtils';
import {
  ShoppingBag,
  Search,
  Plus,
  Edit,
  Trash2,
  ChevronDown,
  ChevronUp,
  Package,
  Store,
  Phone,
  MapPin,
  X,
  FileSpreadsheet,
  FileText,
  Boxes,
  Cpu
} from 'lucide-react';
import { toast } from 'sonner';

export default function PurchaseDetails() {
  const [shops, setShops] = useState([]);
  const [summary, setSummary] = useState({ totalShops: 0, totalProducts: 0, totalQuantity: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [expandedShops, setExpandedShops] = useState({});

  // Modals
  const [shopModal, setShopModal] = useState({ isOpen: false, mode: 'add', shop: null });
  const [shopForm, setShopForm] = useState({ name: '', phone: '', address: '' });

  const [itemModal, setItemModal] = useState({ isOpen: false, mode: 'add', shopId: '', item: null });
  const [itemForm, setItemForm] = useState({
    shopId: '',
    productName: '',
    brand: '',
    model: '',
    quantity: 1,
    unitPrice: '',
    notes: ''
  });

  const [submitting, setSubmitting] = useState(false);

  // Delete dialogs
  const [deleteShopDialog, setDeleteShopDialog] = useState({ isOpen: false, shop: null, loading: false });
  const [deleteItemDialog, setDeleteItemDialog] = useState({ isOpen: false, item: null, loading: false });

  const fetchPurchases = async () => {
    try {
      setLoading(true);
      const res = await purchaseAPI.getAll({ search });
      if (res.data.success) {
        setShops(res.data.data.shops);
        setSummary(res.data.data.summary);

        // Auto-expand all shops by default
        const exp = {};
        res.data.data.shops.forEach((s) => {
          exp[s.shopId] = true;
        });
        setExpandedShops(exp);
      }
    } catch (err) {
      toast.error('Failed to load purchase details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPurchases();
  }, [search]);

  const toggleShopExpand = (shopId) => {
    setExpandedShops((prev) => ({
      ...prev,
      [shopId]: !prev[shopId]
    }));
  };

  // Shop actions
  const openAddShop = () => {
    setShopForm({ name: '', phone: '', address: '' });
    setShopModal({ isOpen: true, mode: 'add', shop: null });
  };

  const openEditShop = (shop) => {
    setShopForm({
      name: shop.name || '',
      phone: shop.phone || '',
      address: shop.address || ''
    });
    setShopModal({ isOpen: true, mode: 'edit', shop });
  };

  const handleShopSubmit = async (e) => {
    e.preventDefault();
    if (!shopForm.name.trim()) {
      toast.error('Shop name is required.');
      return;
    }

    try {
      setSubmitting(true);
      if (shopModal.mode === 'add') {
        const res = await purchaseAPI.createShop(shopForm);
        if (res.data.success) {
          toast.success(`Shop "${res.data.data.name}" added successfully.`);
          setShopModal({ isOpen: false, mode: 'add', shop: null });
          fetchPurchases();
        }
      } else {
        const res = await purchaseAPI.updateShop(shopModal.shop.shopId, shopForm);
        if (res.data.success) {
          toast.success('Shop details updated.');
          setShopModal({ isOpen: false, mode: 'edit', shop: null });
          fetchPurchases();
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save shop.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteShopConfirm = async () => {
    if (!deleteShopDialog.shop) return;
    try {
      setDeleteShopDialog((prev) => ({ ...prev, loading: true }));
      const res = await purchaseAPI.deleteShop(deleteShopDialog.shop.shopId);
      if (res.data.success) {
        toast.success(res.data.message);
        setDeleteShopDialog({ isOpen: false, shop: null, loading: false });
        fetchPurchases();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete shop.');
      setDeleteShopDialog((prev) => ({ ...prev, loading: false }));
    }
  };

  // Product Item actions
  const openAddItem = (shopId = '') => {
    setItemForm({
      shopId: shopId || (shops[0]?.shopId || ''),
      productName: '',
      brand: '',
      model: '',
      quantity: 1,
      unitPrice: '',
      notes: ''
    });
    setItemModal({ isOpen: true, mode: 'add', shopId, item: null });
  };

  const openEditItem = (item) => {
    setItemForm({
      shopId: item.shopId,
      productName: item.productName || '',
      brand: item.brand || '',
      model: item.model || '',
      quantity: item.quantity || 1,
      unitPrice: item.unitPrice || '',
      notes: item.notes || ''
    });
    setItemModal({ isOpen: true, mode: 'edit', shopId: item.shopId, item });
  };

  const handleItemSubmit = async (e) => {
    e.preventDefault();
    if (!itemForm.shopId || !itemForm.productName.trim() || !itemForm.brand.trim() || !itemForm.model.trim()) {
      toast.error('Shop, product name, brand, and model are required.');
      return;
    }

    try {
      setSubmitting(true);
      if (itemModal.mode === 'add') {
        const res = await purchaseAPI.createItem(itemForm);
        if (res.data.success) {
          toast.success('Product saved to shop inventory.');
          setItemModal({ isOpen: false, mode: 'add', shopId: '', item: null });
          fetchPurchases();
        }
      } else {
        const res = await purchaseAPI.updateItem(itemModal.item.itemId, itemForm);
        if (res.data.success) {
          toast.success('Product details updated.');
          setItemModal({ isOpen: false, mode: 'edit', shopId: '', item: null });
          fetchPurchases();
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save product.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteItemConfirm = async () => {
    if (!deleteItemDialog.item) return;
    try {
      setDeleteItemDialog((prev) => ({ ...prev, loading: true }));
      const res = await purchaseAPI.deleteItem(deleteItemDialog.item.itemId);
      if (res.data.success) {
        toast.success(res.data.message);
        setDeleteItemDialog({ isOpen: false, item: null, loading: false });
        fetchPurchases();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete product.');
      setDeleteItemDialog((prev) => ({ ...prev, loading: false }));
    }
  };

  // Exports
  const flattenPurchasesForExport = () => {
    const rows = [];
    shops.forEach((shop) => {
      if (shop.items && shop.items.length > 0) {
        shop.items.forEach((item) => {
          rows.push({
            shopId: shop.shopId,
            shopName: shop.name,
            shopPhone: shop.phone || '',
            shopAddress: shop.address || '',
            itemId: item.itemId,
            productName: item.productName,
            brand: item.brand,
            model: item.model,
            quantity: item.quantity,
            unitPrice: item.unitPrice ? `₹${item.unitPrice}` : '-',
            installationsCount: item._count?.installations || 0
          });
        });
      } else {
        rows.push({
          shopId: shop.shopId,
          shopName: shop.name,
          shopPhone: shop.phone || '',
          shopAddress: shop.address || '',
          itemId: '-',
          productName: '(No products yet)',
          brand: '-',
          model: '-',
          quantity: 0,
          unitPrice: '-',
          installationsCount: 0
        });
      }
    });
    return rows;
  };

  const exportColumns = [
    { header: 'Shop Name', key: 'shopName' },
    { header: 'Shop Phone', key: 'shopPhone' },
    { header: 'Product Name', key: 'productName' },
    { header: 'Brand', key: 'brand' },
    { header: 'Model', key: 'model' },
    { header: 'Total Quantity', key: 'quantity' },
    { header: 'Unit Price', key: 'unitPrice' },
    { header: 'Linked Installations', key: 'installationsCount' }
  ];

  const handleExportExcel = () => {
    try {
      const rows = flattenPurchasesForExport();
      if (rows.length === 0) {
        toast.error('No purchase records to export.');
        return;
      }
      exportTableToExcel(rows, exportColumns, 'Purchase_Details');
      toast.success('Purchase details exported to Excel.');
    } catch (err) {
      toast.error(err.message || 'Export failed.');
    }
  };

  const handleExportPDF = () => {
    try {
      const rows = flattenPurchasesForExport();
      if (rows.length === 0) {
        toast.error('No purchase records to export.');
        return;
      }
      exportTableToPDF(rows, exportColumns, 'Shop Purchases & Inventory Grouping Report', 'Purchase_Details');
      toast.success('Purchase details exported to PDF.');
    } catch (err) {
      toast.error(err.message || 'Export failed.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-floral-navy dark:text-white flex items-center gap-2">
            <span>Purchase Details</span>
          </h1>
          <p className="text-xs text-floral-steel dark:text-floral-soft mt-1">
            Grouped record of products purchased from various shops, vendors, and inventory quantities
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
          <button onClick={openAddShop} className="btn-secondary text-xs flex items-center gap-1.5">
            <Store className="h-4 w-4 text-floral-steel" />
            <span>Add Shop</span>
          </button>
          <button onClick={() => openAddItem()} className="btn-primary text-xs flex items-center gap-1.5">
            <Plus className="h-4 w-4" />
            <span>Add Product</span>
          </button>
        </div>
      </div>

      {/* Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="portal-card p-4 flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-floral-light text-floral-navy dark:bg-floral-darkbg dark:text-floral-powder">
            <Store className="h-6 w-6" />
          </div>
          <div>
            <div className="text-2xl font-bold text-floral-navy dark:text-white">{summary.totalShops}</div>
            <div className="text-xs font-medium text-floral-steel dark:text-floral-soft">Vendor Shops</div>
          </div>
        </div>

        <div className="portal-card p-4 flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-floral-light text-floral-navy dark:bg-floral-darkbg dark:text-floral-powder">
            <Package className="h-6 w-6" />
          </div>
          <div>
            <div className="text-2xl font-bold text-floral-navy dark:text-white">{summary.totalProducts}</div>
            <div className="text-xs font-medium text-floral-steel dark:text-floral-soft">Unique Products</div>
          </div>
        </div>

        <div className="portal-card p-4 flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-floral-light text-floral-navy dark:bg-floral-darkbg dark:text-floral-powder">
            <Boxes className="h-6 w-6" />
          </div>
          <div>
            <div className="text-2xl font-bold text-floral-navy dark:text-white">{summary.totalQuantity}</div>
            <div className="text-xs font-medium text-floral-steel dark:text-floral-soft">Total Units Recorded</div>
          </div>
        </div>
      </div>

      {/* Search Bar */}
      <div className="portal-card p-4 flex items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-floral-steel dark:text-floral-soft" />
          <input
            type="text"
            placeholder="Search by shop name, product name, brand, model, phone, or address..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="portal-input pl-10 text-xs"
          />
        </div>
      </div>

      {/* Grouped Shops and Products Listing */}
      {loading ? (
        <LoadingSpinner size="md" message="Loading grouped purchase details..." />
      ) : shops.length === 0 ? (
        <div className="portal-card p-6">
          <EmptyState
            title="No purchase details found"
            description="No shops or products match your search. Add a shop or create an installation with 'Purchased From' to populate this module automatically."
            action={
              <button onClick={openAddShop} className="btn-primary text-xs flex items-center gap-1.5">
                <Plus className="h-4 w-4" />
                <span>Add First Shop</span>
              </button>
            }
          />
        </div>
      ) : (
        <div className="space-y-4">
          {shops.map((shop) => {
            const isExpanded = expandedShops[shop.shopId] ?? true;
            const shopTotalQty = (shop.items || []).reduce((acc, i) => acc + (i.quantity || 0), 0);

            return (
              <div
                key={shop.shopId}
                className="portal-card overflow-hidden transition-all duration-200 border border-floral-border/70 dark:border-floral-darkborder"
              >
                {/* Shop Group Header */}
                <div className="bg-floral-light/60 dark:bg-floral-darkbg/50 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-floral-border/50 dark:border-floral-darkborder">
                  <div
                    onClick={() => toggleShopExpand(shop.shopId)}
                    className="flex items-center gap-3 cursor-pointer select-none flex-1"
                  >
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-floral-steel/15 text-floral-navy dark:text-floral-powder shrink-0">
                      <Store className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-floral-navy dark:text-white">{shop.name}</span>
                        <span className="font-mono text-[11px] text-floral-steel dark:text-floral-soft">
                          ({shop.shopId})
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-[11px] text-floral-steel dark:text-floral-soft mt-0.5 flex-wrap">
                        {shop.phone && (
                          <span className="flex items-center gap-1">
                            <Phone className="h-3 w-3" />
                            {shop.phone}
                          </span>
                        )}
                        {shop.address && (
                          <span className="flex items-center gap-1">
                            <MapPin className="h-3 w-3" />
                            {shop.address}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Badges & Actions */}
                  <div className="flex items-center gap-2 self-end sm:self-auto flex-wrap">
                    <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-floral-powder/30 text-floral-navy dark:bg-floral-steel/30 dark:text-floral-powder">
                      {shop.items?.length || 0} Products ({shopTotalQty} Units)
                    </span>

                    <button
                      onClick={() => openAddItem(shop.shopId)}
                      title="Add product under this shop"
                      className="btn-secondary text-xs p-1.5 flex items-center gap-1"
                    >
                      <Plus className="h-3.5 w-3.5 text-floral-navy" />
                      <span className="hidden md:inline">Add Product</span>
                    </button>

                    <button
                      onClick={() => openEditShop(shop)}
                      title="Edit shop details"
                      className="rounded p-1.5 text-floral-steel hover:bg-floral-powder/20"
                    >
                      <Edit className="h-4 w-4" />
                    </button>

                    <button
                      onClick={() => setDeleteShopDialog({ isOpen: true, shop, loading: false })}
                      title="Delete shop"
                      className="rounded p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>

                    <button
                      onClick={() => toggleShopExpand(shop.shopId)}
                      className="rounded p-1 text-floral-steel hover:bg-floral-powder/20"
                    >
                      {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {/* Collapsible Products Table */}
                {isExpanded && (
                  <div>
                    {!shop.items || shop.items.length === 0 ? (
                      <div className="p-6 text-center text-xs text-floral-steel dark:text-floral-soft">
                        No products recorded under this shop yet. Click &quot;Add Product&quot; above to add inventory.
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left portal-table">
                          <thead>
                            <tr className="bg-floral-card">
                              <th>Product Name</th>
                              <th>Brand & Model</th>
                              <th>Quantity (Purchased)</th>
                              <th>Unit Price</th>
                              <th>Linked Installations</th>
                              <th>Notes</th>
                              <th className="text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {shop.items.map((item) => (
                              <tr key={item.itemId} className="hover:bg-floral-light/40">
                                <td>
                                  <div className="font-semibold text-floral-navy dark:text-white flex items-center gap-2">
                                    <Package className="h-3.5 w-3.5 text-floral-steel shrink-0" />
                                    <span>{item.productName}</span>
                                  </div>
                                  <span className="font-mono text-[10px] text-floral-steel">ID: {item.itemId}</span>
                                </td>
                                <td>
                                  <div className="text-xs font-medium text-floral-navy dark:text-white">
                                    {item.brand}
                                  </div>
                                  <div className="text-[11px] font-mono text-floral-steel">{item.model}</div>
                                </td>
                                <td>
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/40 dark:text-blue-300">
                                    <Boxes className="h-3 w-3" />
                                    <span>{item.quantity}</span>
                                  </span>
                                </td>
                                <td className="text-xs text-floral-navy dark:text-white font-medium">
                                  {item.unitPrice ? `₹${Number(item.unitPrice).toLocaleString('en-IN')}` : '-'}
                                </td>
                                <td>
                                  <span className="text-xs text-floral-steel dark:text-floral-soft flex items-center gap-1">
                                    <Cpu className="h-3 w-3" />
                                    <span>{item._count?.installations || 0} installed</span>
                                  </span>
                                </td>
                                <td className="text-xs text-floral-steel dark:text-floral-soft max-w-[180px] truncate">
                                  {item.notes || '-'}
                                </td>
                                <td className="text-right">
                                  <div className="flex items-center justify-end gap-1">
                                    <button
                                      onClick={() => openEditItem(item)}
                                      title="Edit product"
                                      className="rounded p-1 text-floral-steel hover:bg-floral-powder/20"
                                    >
                                      <Edit className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      onClick={() => setDeleteItemDialog({ isOpen: true, item, loading: false })}
                                      title="Delete product"
                                      className="rounded p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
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
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Shop Modal */}
      {shopModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="portal-card w-full max-w-md p-6 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-floral-border pb-3 dark:border-floral-darkborder">
              <h3 className="text-base font-bold text-floral-navy dark:text-white">
                {shopModal.mode === 'add' ? 'Add Vendor Shop' : `Edit Shop (${shopModal.shop?.name})`}
              </h3>
              <button
                onClick={() => setShopModal({ isOpen: false, mode: 'add', shop: null })}
                className="rounded p-1 text-floral-steel hover:bg-floral-light dark:hover:bg-floral-darkbg"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleShopSubmit} className="space-y-4 pt-4">
              <div>
                <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                  Shop Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Pune Electronics Mart"
                  value={shopForm.name}
                  onChange={(e) => setShopForm({ ...shopForm, name: e.target.value })}
                  className="portal-input text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                  Phone Number
                </label>
                <input
                  type="text"
                  placeholder="e.g. 9876543210"
                  value={shopForm.phone}
                  onChange={(e) => setShopForm({ ...shopForm, phone: e.target.value })}
                  className="portal-input text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                  Address / City
                </label>
                <textarea
                  rows={2}
                  placeholder="Shop address, market location..."
                  value={shopForm.address}
                  onChange={(e) => setShopForm({ ...shopForm, address: e.target.value })}
                  className="portal-input text-xs"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-floral-border dark:border-floral-darkborder">
                <button
                  type="button"
                  onClick={() => setShopModal({ isOpen: false, mode: 'add', shop: null })}
                  className="btn-secondary text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary text-xs flex items-center gap-1.5 disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : shopModal.mode === 'add' ? 'Create Shop' : 'Update Shop'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Product Item Modal */}
      {itemModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="portal-card w-full max-w-lg p-6 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-floral-border pb-3 dark:border-floral-darkborder">
              <h3 className="text-base font-bold text-floral-navy dark:text-white">
                {itemModal.mode === 'add' ? 'Add Purchased Product' : `Edit Product (${itemModal.item?.productName})`}
              </h3>
              <button
                onClick={() => setItemModal({ isOpen: false, mode: 'add', shopId: '', item: null })}
                className="rounded p-1 text-floral-steel hover:bg-floral-light dark:hover:bg-floral-darkbg"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleItemSubmit} className="space-y-4 pt-4">
              <div>
                <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                  Vendor Shop *
                </label>
                <select
                  required
                  value={itemForm.shopId}
                  onChange={(e) => setItemForm({ ...itemForm, shopId: e.target.value })}
                  disabled={itemModal.mode === 'edit'}
                  className="portal-input text-xs"
                >
                  <option value="">-- Select Shop --</option>
                  {shops.map((s) => (
                    <option key={s.shopId} value={s.shopId}>
                      {s.name} ({s.shopId})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                  Product Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 4K IP Dome Camera or Lithium Battery"
                  value={itemForm.productName}
                  onChange={(e) => setItemForm({ ...itemForm, productName: e.target.value })}
                  className="portal-input text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                    Brand *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Hikvision, Dahua, Exide"
                    value={itemForm.brand}
                    onChange={(e) => setItemForm({ ...itemForm, brand: e.target.value })}
                    className="portal-input text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                    Model Number *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. DS-2CD2143G2-I"
                    value={itemForm.model}
                    onChange={(e) => setItemForm({ ...itemForm, model: e.target.value })}
                    className="portal-input text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                    Quantity (Purchased Count) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={itemForm.quantity}
                    onChange={(e) => setItemForm({ ...itemForm, quantity: e.target.value })}
                    className="portal-input text-xs"
                  />
                  <p className="text-[10px] text-floral-steel mt-0.5">
                    Identical product purchases from the same shop increment this count.
                  </p>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                    Unit Price (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    placeholder="e.g. 4500"
                    value={itemForm.unitPrice}
                    onChange={(e) => setItemForm({ ...itemForm, unitPrice: e.target.value })}
                    className="portal-input text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                  Notes
                </label>
                <textarea
                  rows={2}
                  placeholder="Batch details, warranty terms from vendor, etc."
                  value={itemForm.notes}
                  onChange={(e) => setItemForm({ ...itemForm, notes: e.target.value })}
                  className="portal-input text-xs"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-floral-border dark:border-floral-darkborder">
                <button
                  type="button"
                  onClick={() => setItemModal({ isOpen: false, mode: 'add', shopId: '', item: null })}
                  className="btn-secondary text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary text-xs flex items-center gap-1.5 disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : itemModal.mode === 'add' ? 'Add Product' : 'Update Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Shop Dialog */}
      <ConfirmDialog
        isOpen={deleteShopDialog.isOpen}
        title="Remove Vendor Shop"
        message={`Are you sure you want to remove shop "${deleteShopDialog.shop?.name}"? All products under this shop will be removed from inventory. Existing installation records will be safely preserved.`}
        confirmText="Confirm Delete Shop"
        loading={deleteShopDialog.loading}
        onConfirm={handleDeleteShopConfirm}
        onCancel={() => setDeleteShopDialog({ isOpen: false, shop: null, loading: false })}
      />

      {/* Delete Product Dialog */}
      <ConfirmDialog
        isOpen={deleteItemDialog.isOpen}
        title="Remove Product Item"
        message={`Are you sure you want to remove "${deleteItemDialog.item?.productName}" (${deleteItemDialog.item?.brand} - ${deleteItemDialog.item?.model}) from this shop? Any linked installation records will be safely preserved.`}
        confirmText="Confirm Delete Product"
        loading={deleteItemDialog.loading}
        onConfirm={handleDeleteItemConfirm}
        onCancel={() => setDeleteItemDialog({ isOpen: false, item: null, loading: false })}
      />
    </div>
  );
}

