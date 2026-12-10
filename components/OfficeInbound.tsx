import React, { useState, useMemo, useEffect } from 'react';
import { Transfer, TransferStatus, TransferItem, Product } from '../types';
import { 
  ArrowDownToLine, CheckCircle2, Clock, PackageOpen, AlertTriangle, 
  Edit2, Plus, Search, X, Check, Trash2, Truck, IndianRupee, Boxes, 
  Calendar, Eye, RefreshCw
} from 'lucide-react';
import { InventoryService } from '../services/inventoryService';

interface OfficeInboundProps {
  transfers: Transfer[];
  onTransferReceived: () => void;
}

// Separate component for the Reconciliation Modal
const ReconciliationModal: React.FC<{
  transfer: Transfer;
  products: Product[];
  onClose: () => void;
  onConfirm: (finalItems: TransferItem[]) => void;
}> = ({ transfer, products, onClose, onConfirm }) => {
  const [items, setItems] = useState<(TransferItem & { originalQty?: number; status?: 'pending' | 'passed' | 'failed'; discrepancy?: boolean })[]>(
    transfer.items.map(i => ({ ...i, originalQty: i.quantity, status: 'pending', discrepancy: false }))
  );
  const [isAddingItem, setIsAddingItem] = useState(false);
  const [productSearch, setProductSearch] = useState('');
  const [editingItemIndex, setEditingItemIndex] = useState<number | null>(null);

  const handleQuantityChange = (index: number, val: string) => {
    const newQty = parseInt(val) || 0;
    const newItems = [...items];
    newItems[index].quantity = newQty;
    
    if (newItems[index].originalQty !== undefined && newQty !== newItems[index].originalQty) {
      newItems[index].discrepancy = true;
      newItems[index].status = 'failed';
    } else {
      newItems[index].discrepancy = false;
      if (newItems[index].status === 'failed') newItems[index].status = 'pending';
    }
    setItems(newItems);
  };

  const handlePass = (index: number) => {
    const newItems = [...items];
    newItems[index].status = 'passed';
    setItems(newItems);
  };

  const handleProductChange = (index: number, newProductId: string) => {
    const product = products.find(p => p.id === newProductId);
    if (product) {
      const newItems = [...items];
      newItems[index].productId = product.id;
      newItems[index].productName = product.name;
      newItems[index].discrepancy = true;
      setItems(newItems);
    }
    setEditingItemIndex(null);
  };

  const handleAddNewItem = (productId: string) => {
    const product = products.find(p => p.id === productId);
    if (product) {
      setItems([...items, { 
        productId: product.id, 
        productName: product.name, 
        quantity: 1000, 
        status: 'pending',
        discrepancy: true
      }]); 
      setIsAddingItem(false);
    }
  };

  const removeItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const filteredProducts = useMemo(() => {
    if (!productSearch) return products.slice(0, 10);
    return products.filter(p => (p.name || '').toLowerCase().includes((productSearch || '').toLowerCase())).slice(0, 10);
  }, [products, productSearch]);

  const getRowStyle = (productId: string) => {
    const product = products.find(p => p.id === productId);
    if (!product) return "bg-white hover:bg-gray-50";

    if (product.category === 'Kraft Envelope') return "bg-[#d89f5b]/20 hover:bg-[#d89f5b]/30 text-amber-900";
    if (product.category === 'Lamination Envelope') return "bg-yellow-100 hover:bg-yellow-200 text-yellow-900";
    if (product.category === 'Clothlined Envelope') return "bg-emerald-100 hover:bg-emerald-200 text-emerald-900";
    if (product.category === 'Colour Envelope') {
      const color = product.variantColor?.toLowerCase();
      if (color === 'pink') return "bg-pink-100 hover:bg-pink-200 text-pink-900";
      if (color === 'green') return "bg-green-100 hover:bg-green-200 text-green-900";
      if (color === 'blue') return "bg-blue-100 hover:bg-blue-200 text-blue-900";
      if (color === 'yellow') return "bg-yellow-100 hover:bg-yellow-200 text-yellow-900";
    }
    return "bg-white hover:bg-gray-50 text-gray-900";
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl w-full max-w-7xl shadow-2xl animate-in zoom-in duration-200 flex flex-col h-[90vh]">
        
        {/* Header */}
        <div className="p-6 md:p-8 border-b border-gray-100 flex justify-between items-center bg-gray-900 rounded-t-3xl text-white">
          <div>
            <div className="flex items-center gap-3">
              <h3 className="font-black text-2xl md:text-3xl">Verify Shipment #{transfer.id.slice(-4)}</h3>
              <span className="px-3 py-1 bg-amber-500 text-gray-950 font-black text-xs rounded-full">
                {transfer.vanNumber || 'Van 1'}
              </span>
            </div>
            <p className="text-sm md:text-base text-gray-400 mt-1">
              Verify envelopes and counts before accepting into Office inventory. Verification timestamp will be logged.
            </p>
          </div>
          <button onClick={onClose} className="p-3 bg-gray-800 hover:bg-gray-700 rounded-2xl text-gray-400 hover:text-white"><X size={24}/></button>
        </div>
        
        {/* Content */}
        <div className="p-6 overflow-y-auto flex-1 bg-gray-50">
          <table className="w-full text-left border-separate border-spacing-y-4">
            <thead>
              <tr className="text-gray-500 text-sm md:text-base uppercase font-bold">
                <th className="pb-2 pl-4">Envelope Product</th>
                <th className="pb-2 w-48 text-center">Received Qty</th>
                <th className="pb-2 w-32 text-center">Verify</th>
                <th className="pb-2 w-32 text-right pr-4">Action</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, index) => (
                <tr key={index} className={`shadow-sm rounded-2xl overflow-hidden text-base ${getRowStyle(item.productId)} ${item.status === 'passed' ? 'ring-4 ring-emerald-500' : ''}`}>
                  
                  {/* Product Name */}
                  <td className="py-5 pl-6 rounded-l-2xl align-middle">
                    {editingItemIndex === index ? (
                      <select 
                        className="w-full h-12 border-2 border-blue-500 rounded-xl px-4 text-base font-bold text-gray-900 bg-white"
                        autoFocus
                        onChange={(e) => handleProductChange(index, e.target.value)}
                        value={item.productId}
                      >
                        {products.map(p => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                      </select>
                    ) : (
                      <div className="flex flex-col justify-center">
                        <div className="font-black text-lg md:text-xl leading-tight">{item.productName}</div>
                        {item.discrepancy && (
                          <div className="text-xs md:text-sm text-red-600 font-bold flex items-center mt-1.5 bg-red-100 w-fit px-2.5 py-0.5 rounded-full">
                            <AlertTriangle size={14} className="mr-1.5"/>
                            {item.originalQty ? `Expected from Factory: ${item.originalQty.toLocaleString()}` : 'New Item (Found in Van)'}
                          </div>
                        )}
                        <button 
                          onClick={() => setEditingItemIndex(editingItemIndex === index ? null : index)}
                          className="text-blue-700 hover:text-blue-900 text-xs font-bold underline mt-1 text-left"
                        >
                          Change Envelope Ref
                        </button>
                      </div>
                    )}
                  </td>

                  {/* Quantity Input */}
                  <td className="py-5 text-center align-middle">
                    <input 
                      type="number"
                      min="0"
                      className={`w-32 h-14 text-center text-xl border-2 rounded-xl focus:ring-4 focus:ring-blue-500 outline-none font-mono font-black bg-white text-gray-900 shadow-inner ${item.discrepancy ? 'border-red-500 ring-2 ring-red-500' : 'border-gray-300'}`}
                      value={item.quantity}
                      onChange={(e) => handleQuantityChange(index, e.target.value)}
                      onClick={(e) => (e.target as HTMLInputElement).select()}
                    />
                  </td>

                  {/* Pass Button */}
                  <td className="py-5 text-center align-middle">
                    <button 
                      onClick={() => handlePass(index)}
                      className={`w-14 h-14 mx-auto rounded-2xl flex items-center justify-center transition-all shadow-md ${item.status === 'passed' ? 'bg-emerald-500 text-white scale-105 shadow-lg' : 'bg-white border-2 border-emerald-200 text-emerald-600 hover:bg-emerald-50'}`}
                    >
                      <Check size={28} strokeWidth={3} />
                    </button>
                  </td>

                  {/* Remove Action */}
                  <td className="py-5 text-right pr-6 rounded-r-2xl align-middle">
                    <button 
                      onClick={() => removeItem(index)}
                      className="w-12 h-12 bg-white border border-red-100 text-red-400 rounded-2xl hover:bg-red-50 hover:text-red-600 transition-colors flex items-center justify-center ml-auto"
                    >
                      <Trash2 size={20} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Add New Item */}
          {!isAddingItem ? (
            <button 
              onClick={() => setIsAddingItem(true)}
              className="mt-6 w-full py-5 border-2 border-dashed border-gray-300 rounded-3xl text-gray-500 font-bold hover:border-blue-500 hover:text-blue-600 hover:bg-blue-50 transition-all flex items-center justify-center gap-2 text-base"
            >
              <Plus size={20} /> Add Missing Item (Found in Van)
            </button>
          ) : (
            <div className="mt-6 p-5 border-2 border-blue-200 rounded-3xl bg-white shadow-lg">
              <div className="flex justify-between mb-3 items-center">
                <label className="text-base font-bold text-blue-900">Search Product to Add</label>
                <button onClick={() => setIsAddingItem(false)} className="p-1.5 bg-gray-100 rounded-full"><X size={18}/></button>
              </div>
              <div className="relative">
                <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"/>
                <input 
                  type="text" 
                  autoFocus
                  placeholder="Type envelope name..." 
                  className="w-full pl-10 p-3 text-base rounded-xl border-2 border-blue-100 outline-none focus:border-blue-500"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                />
              </div>
              <div className="mt-3 max-h-48 overflow-y-auto bg-gray-50 rounded-xl border border-gray-200">
                {filteredProducts.map(p => (
                  <button 
                    key={p.id}
                    onClick={() => handleAddNewItem(p.id)}
                    className="w-full text-left px-4 py-2.5 text-sm font-bold text-gray-800 hover:bg-blue-100 border-b last:border-0"
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-gray-200 bg-white rounded-b-3xl flex justify-between items-center shadow-lg z-10">
          <span className="text-sm text-gray-500 font-bold">Please ensure physical count in the van matches.</span>
          <div className="flex gap-3">
            <button onClick={onClose} className="px-6 py-3 bg-gray-100 text-gray-700 font-bold text-base rounded-2xl hover:bg-gray-200">
              Cancel
            </button>
            <button 
              onClick={() => onConfirm(items)}
              className="px-8 py-3.5 bg-blue-600 hover:bg-blue-700 text-white font-black text-base rounded-2xl shadow-xl flex items-center gap-2"
            >
              <CheckCircle2 size={22} />
              Confirm & Add to Office Stock
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const OfficeInbound: React.FC<OfficeInboundProps> = ({ transfers, onTransferReceived }) => {
  const [activeTab, setActiveTab] = useState<'PENDING' | 'HISTORY'>('PENDING');
  const [activeReconcileId, setActiveReconcileId] = useState<string | null>(null);
  const [products, setProducts] = useState<Product[]>([]);

  // History Filter States
  const [historyDateFilter, setHistoryDateFilter] = useState<'TODAY' | 'YESTERDAY' | 'THIS_WEEK' | 'ALL' | 'CUSTOM'>('THIS_WEEK');
  const [historyCustomStartDate, setHistoryCustomStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d.toISOString().split('T')[0];
  });
  const [historyCustomEndDate, setHistoryCustomEndDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [historySearchQuery, setHistorySearchQuery] = useState('');

  const pendingTransfers = transfers.filter(t => t.status === TransferStatus.IN_TRANSIT);
  const receivedTransfers = transfers.filter(t => t.status === TransferStatus.RECEIVED);

  const fetchProducts = async () => {
    const p = await InventoryService.getProducts();
    setProducts(p);
  };

  const handleStartReconcile = async (id: string) => {
    await fetchProducts();
    setActiveReconcileId(id);
  };

  const handleConfirmReconcile = async (finalItems: TransferItem[]) => {
    if (!activeReconcileId) return;
    try {
      await InventoryService.receiveTransfer(activeReconcileId, finalItems);
      setActiveReconcileId(null);
      onTransferReceived();
      alert('✅ Shipment verified and successfully added into Office inventory! Arrival timestamp recorded.');
    } catch (e) {
      console.error(e);
      alert("Error receiving transfer");
    }
  };

  const handleCancelTransfer = async (transferId: string) => {
    if (!window.confirm("Are you sure you want to cancel and delete this transfer? All products will be automatically returned back to Factory Stock.")) return;
    try {
      await InventoryService.deleteTransfer(transferId);
      onTransferReceived();
    } catch (e: any) {
      alert(e.message || "Error cancelling transfer");
    }
  };

  // Filtered History
  const filteredHistoryTransfers = useMemo(() => {
    const now = new Date();
    return transfers.filter(t => {
      const tDate = new Date(t.date || t.dispatchedAt || '');
      
      // Date Filter
      if (historyDateFilter === 'TODAY') {
        if (tDate.toDateString() !== now.toDateString()) return false;
      } else if (historyDateFilter === 'YESTERDAY') {
        const y = new Date();
        y.setDate(y.getDate() - 1);
        if (tDate.toDateString() !== y.toDateString()) return false;
      } else if (historyDateFilter === 'THIS_WEEK') {
        const d = new Date(now);
        const day = d.getDay();
        const diff = d.getDate() - day + (day === 0 ? -6 : 1);
        const monday = new Date(d.setDate(diff));
        monday.setHours(0, 0, 0, 0);
        if (tDate < monday) return false;
      } else if (historyDateFilter === 'CUSTOM') {
        const start = new Date(historyCustomStartDate);
        start.setHours(0, 0, 0, 0);
        const end = new Date(historyCustomEndDate);
        end.setHours(23, 59, 59, 999);
        if (tDate < start || tDate > end) return false;
      }

      // Search Query
      if (historySearchQuery.trim()) {
        const q = historySearchQuery.toLowerCase().trim();
        const matchesVan = (t.vanNumber || '').toLowerCase().includes(q);
        const matchesDriver = (t.driverName || '').toLowerCase().includes(q);
        const matchesId = (t.id || '').toLowerCase().includes(q);
        const matchesProduct = t.items.some(i => i.productName.toLowerCase().includes(q));
        if (!matchesVan && !matchesDriver && !matchesId && !matchesProduct) return false;
      }

      return true;
    });
  }, [transfers, historyDateFilter, historyCustomStartDate, historyCustomEndDate, historySearchQuery]);

  // History KPIs
  const historyKPIs = useMemo(() => {
    let totalEnvelopes = 0;
    let totalFarePaid = 0;
    let totalTransitMinutes = 0;
    let completedTrips = 0;

    filteredHistoryTransfers.forEach(t => {
      const tripTotalQty = t.items.reduce((sum, i) => sum + (i.quantity || 0), 0);
      totalEnvelopes += tripTotalQty;
      totalFarePaid += (t.vanFare || 0);

      if (t.transitDurationMinutes && t.transitDurationMinutes > 0) {
        totalTransitMinutes += t.transitDurationMinutes;
        completedTrips++;
      } else if (t.dispatchedAt && t.receivedAt) {
        const mins = Math.max(1, Math.round((new Date(t.receivedAt).getTime() - new Date(t.dispatchedAt).getTime()) / (1000 * 60)));
        totalTransitMinutes += mins;
        completedTrips++;
      }
    });

    const avgTransitMinutes = completedTrips > 0 ? Math.round(totalTransitMinutes / completedTrips) : 0;

    return {
      totalTrips: filteredHistoryTransfers.length,
      totalEnvelopes,
      totalFarePaid,
      avgTransitMinutes
    };
  }, [filteredHistoryTransfers]);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-3xl border border-gray-200 shadow-sm">
        <div className="flex items-center gap-3.5">
          <div className="p-3 bg-blue-600 text-white rounded-2xl shadow-sm">
            <ArrowDownToLine size={28} />
          </div>
          <div>
            <h2 className="text-2xl font-black text-gray-900">Office Inbound & Van Reconciliation</h2>
            <p className="text-xs font-bold text-gray-500">
              Verify incoming shipments from factory, log office verification times, and track logistics history
            </p>
          </div>
        </div>

        {/* View Switcher Tabs */}
        <div className="flex bg-gray-100 p-1.5 rounded-2xl border border-gray-200">
          <button
            onClick={() => setActiveTab('PENDING')}
            className={`px-5 py-2.5 rounded-xl font-black text-sm transition-all flex items-center gap-2 ${
              activeTab === 'PENDING'
                ? 'bg-blue-600 text-white shadow-md'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Clock size={16} />
            <span>Pending Arrivals</span>
            {pendingTransfers.length > 0 && (
              <span className="bg-amber-400 text-amber-950 text-xs px-2 py-0.5 rounded-full font-mono">
                {pendingTransfers.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('HISTORY')}
            className={`px-5 py-2.5 rounded-xl font-black text-sm transition-all flex items-center gap-2 ${
              activeTab === 'HISTORY'
                ? 'bg-blue-600 text-white shadow-md'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Truck size={16} />
            <span>Van History & Transit Log</span>
            <span className="bg-gray-200 text-gray-800 text-xs px-2 py-0.5 rounded-full font-mono">
              {transfers.length}
            </span>
          </button>
        </div>
      </div>

      {/* TAB 1: PENDING ARRIVALS & RECONCILE */}
      {activeTab === 'PENDING' && (
        <div className="space-y-6">
          <h3 className="text-lg font-black text-gray-900 flex items-center gap-2">
            <Clock size={20} className="text-amber-500" />
            <span>Shipments Currently In Transit from Factory</span>
          </h3>

          {pendingTransfers.length === 0 ? (
            <div className="bg-white border-2 border-dashed border-gray-200 rounded-3xl p-12 text-center text-gray-400">
              <PackageOpen size={48} className="mx-auto mb-3 opacity-30" />
              <p className="text-lg font-bold">No shipments currently in transit.</p>
              <p className="text-xs text-gray-400 mt-1">When Factory Outbound dispatches a van, it will appear here for verification.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {pendingTransfers.map(transfer => {
                const totalQty = transfer.items.reduce((s, i) => s + (i.quantity || 0), 0);
                const dispatchTime = transfer.dispatchedAt ? new Date(transfer.dispatchedAt) : new Date(transfer.date);

                return (
                  <div key={transfer.id} className="bg-white border-2 border-amber-300 rounded-3xl p-6 shadow-md relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div className="absolute top-0 right-0 bg-amber-400 text-amber-950 text-xs px-4 py-1.5 rounded-bl-2xl font-black flex items-center gap-1.5">
                      <Truck size={14} /> IN TRANSIT
                    </div>

                    <div className="flex-1">
                      <div className="flex items-center gap-3">
                        <span className="text-xl font-black text-gray-900">{transfer.vanNumber || 'Van 1'}</span>
                        <span className="font-mono text-xs text-gray-400">#{transfer.id.slice(-6)}</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-4 text-xs text-gray-500 mt-2 font-bold">
                        <span>👤 Driver: <span className="text-gray-800">{transfer.driverName || 'Standard Driver'}</span></span>
                        {transfer.driverPhone && <span>📞 {transfer.driverPhone}</span>}
                        <span>⏱️ Dispatched: <span className="text-gray-800 font-mono">{dispatchTime.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}</span></span>
                        {transfer.vanFare ? <span>💰 Fare: <span className="text-purple-700 font-mono">₹{transfer.vanFare}</span></span> : null}
                      </div>

                      {/* Items Pills */}
                      <div className="mt-4 flex flex-wrap gap-2">
                        {transfer.items.map((item, idx) => (
                          <span key={idx} className="inline-flex items-center px-3 py-1.5 rounded-xl text-xs font-black bg-gray-100 text-gray-800 border border-gray-200">
                            {item.quantity.toLocaleString()} pcs • {item.productName}
                          </span>
                        ))}
                      </div>

                      <div className="mt-3 text-xs font-bold text-gray-500">
                        Total Quantity: <span className="font-mono font-black text-base text-gray-900">{totalQty.toLocaleString()}</span> envelopes
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <button
                        onClick={() => handleStartReconcile(transfer.id)}
                        className="px-6 py-3.5 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-black rounded-2xl shadow-lg transition flex items-center gap-2 text-base"
                      >
                        <CheckCircle2 size={20} />
                        Verify & Receive
                      </button>
                      <button
                        onClick={() => handleCancelTransfer(transfer.id)}
                        className="p-3.5 bg-red-50 text-red-600 border border-red-200 rounded-2xl hover:bg-red-100 transition"
                        title="Cancel Transfer"
                      >
                        <Trash2 size={20} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: VAN HISTORY & LOGISTICS TRACKER */}
      {activeTab === 'HISTORY' && (
        <div className="space-y-6">
          {/* KPI Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-3xl border border-gray-200 shadow-sm flex items-center justify-between">
              <div>
                <div className="text-xs font-black uppercase text-gray-400 tracking-wider">Total Envelopes Received</div>
                <div className="text-3xl font-black font-mono text-emerald-600 mt-1">
                  {historyKPIs.totalEnvelopes.toLocaleString()} <span className="text-xs font-bold text-gray-500">pcs</span>
                </div>
                <div className="text-[11px] font-bold text-gray-500 mt-0.5">Across {historyKPIs.totalTrips} van trips</div>
              </div>
              <div className="p-3 bg-emerald-50 text-emerald-600 rounded-2xl">
                <Boxes size={28} />
              </div>
            </div>

            <div className="bg-white p-5 rounded-3xl border border-gray-200 shadow-sm flex items-center justify-between">
              <div>
                <div className="text-xs font-black uppercase text-gray-400 tracking-wider">Total Van Trips</div>
                <div className="text-3xl font-black font-mono text-blue-600 mt-1">
                  {historyKPIs.totalTrips} <span className="text-xs font-bold text-gray-500">trips</span>
                </div>
                <div className="text-[11px] font-bold text-gray-500 mt-0.5">Dispatched to Office</div>
              </div>
              <div className="p-3 bg-blue-50 text-blue-600 rounded-2xl">
                <Truck size={28} />
              </div>
            </div>

            <div className="bg-white p-5 rounded-3xl border border-gray-200 shadow-sm flex items-center justify-between">
              <div>
                <div className="text-xs font-black uppercase text-gray-400 tracking-wider">Total Van Fare Paid</div>
                <div className="text-3xl font-black font-mono text-purple-600 mt-1">
                  ₹{historyKPIs.totalFarePaid.toLocaleString()}
                </div>
                <div className="text-[11px] font-bold text-gray-500 mt-0.5">Transportation charges</div>
              </div>
              <div className="p-3 bg-purple-50 text-purple-600 rounded-2xl">
                <IndianRupee size={28} />
              </div>
            </div>

            <div className="bg-white p-5 rounded-3xl border border-gray-200 shadow-sm flex items-center justify-between">
              <div>
                <div className="text-xs font-black uppercase text-gray-400 tracking-wider">Avg Transit Duration</div>
                <div className="text-3xl font-black font-mono text-amber-600 mt-1">
                  {historyKPIs.avgTransitMinutes > 0 ? `${historyKPIs.avgTransitMinutes} mins` : 'Recorded live'}
                </div>
                <div className="text-[11px] font-bold text-gray-500 mt-0.5">Factory ➔ Office arrival</div>
              </div>
              <div className="p-3 bg-amber-50 text-amber-600 rounded-2xl">
                <Clock size={28} />
              </div>
            </div>
          </div>

          {/* Date Filter & Search */}
          <div className="bg-white p-5 rounded-3xl border border-gray-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-black uppercase text-gray-400 tracking-wider mr-1">Date:</span>
              <button
                onClick={() => setHistoryDateFilter('TODAY')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${historyDateFilter === 'TODAY' ? 'bg-blue-600 text-white shadow-sm' : 'bg-gray-100 hover:bg-gray-200 text-gray-700'}`}
              >
                Today
              </button>
              <button
                onClick={() => setHistoryDateFilter('YESTERDAY')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${historyDateFilter === 'YESTERDAY' ? 'bg-blue-600 text-white shadow-sm' : 'bg-gray-100 hover:bg-gray-200 text-gray-700'}`}
              >
                Yesterday
              </button>
              <button
                onClick={() => setHistoryDateFilter('THIS_WEEK')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${historyDateFilter === 'THIS_WEEK' ? 'bg-blue-600 text-white shadow-sm' : 'bg-gray-100 hover:bg-gray-200 text-gray-700'}`}
              >
                This Week (Mon-Sat)
              </button>
              <button
                onClick={() => setHistoryDateFilter('ALL')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${historyDateFilter === 'ALL' ? 'bg-blue-600 text-white shadow-sm' : 'bg-gray-100 hover:bg-gray-200 text-gray-700'}`}
              >
                All Time
              </button>
              <button
                onClick={() => setHistoryDateFilter('CUSTOM')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${historyDateFilter === 'CUSTOM' ? 'bg-blue-600 text-white shadow-sm' : 'bg-gray-100 hover:bg-gray-200 text-gray-700'}`}
              >
                Custom Range 📅
              </button>

              {historyDateFilter === 'CUSTOM' && (
                <div className="flex items-center gap-2 pl-2 border-l border-gray-200">
                  <input
                    type="date"
                    value={historyCustomStartDate}
                    onChange={e => setHistoryCustomStartDate(e.target.value)}
                    className="p-1.5 border border-gray-300 rounded-xl text-xs font-bold outline-none"
                  />
                  <span className="text-xs text-gray-400 font-bold">to</span>
                  <input
                    type="date"
                    value={historyCustomEndDate}
                    onChange={e => setHistoryCustomEndDate(e.target.value)}
                    className="p-1.5 border border-gray-300 rounded-xl text-xs font-bold outline-none"
                  />
                </div>
              )}
            </div>

            <div className="relative w-full md:w-64">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search van, driver..."
                value={historySearchQuery}
                onChange={e => setHistorySearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold focus:border-blue-500 outline-none"
              />
            </div>
          </div>

          {/* Van History Table */}
          <div className="bg-white rounded-3xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-100/70 text-gray-600 font-black text-xs uppercase border-b border-gray-200">
                  <tr>
                    <th className="px-6 py-4">Transfer / Van</th>
                    <th className="px-6 py-4">Driver</th>
                    <th className="px-6 py-4">Factory Departure</th>
                    <th className="px-6 py-4">Office Arrival (Verified)</th>
                    <th className="px-6 py-4">Transit Time</th>
                    <th className="px-6 py-4 text-right">Envelopes</th>
                    <th className="px-6 py-4 text-right">Fare Paid</th>
                    <th className="px-6 py-4 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 font-medium text-gray-700">
                  {filteredHistoryTransfers.map(t => {
                    const totalPieces = t.items.reduce((acc, i) => acc + i.quantity, 0);
                    const isReceived = t.status === TransferStatus.RECEIVED;
                    const dispatchTime = t.dispatchedAt ? new Date(t.dispatchedAt) : new Date(t.date);
                    const receiveTime = t.receivedAt ? new Date(t.receivedAt) : null;

                    let durationText = 'In Transit...';
                    if (t.transitDurationMinutes) {
                      const mins = t.transitDurationMinutes;
                      const hours = Math.floor(mins / 60);
                      const remMins = mins % 60;
                      durationText = hours > 0 ? `${hours}h ${remMins}m` : `${mins} mins`;
                    } else if (receiveTime) {
                      const mins = Math.max(1, Math.round((receiveTime.getTime() - dispatchTime.getTime()) / (1000 * 60)));
                      const hours = Math.floor(mins / 60);
                      const remMins = mins % 60;
                      durationText = hours > 0 ? `${hours}h ${remMins}m` : `${mins} mins`;
                    }

                    return (
                      <tr key={t.id} className="hover:bg-gray-50/80 transition">
                        <td className="px-6 py-4">
                          <div className="font-black text-gray-900 text-base flex items-center gap-2">
                            <Truck size={16} className={isReceived ? 'text-emerald-600' : 'text-amber-500'} />
                            <span>{t.vanNumber || 'Van 1'}</span>
                          </div>
                          <div className="font-mono text-xs text-gray-400">#{t.id.slice(-6)}</div>
                        </td>

                        <td className="px-6 py-4 font-bold text-gray-900">
                          {t.driverName || 'Standard Driver'}
                          {t.driverPhone && <div className="text-xs text-gray-400 font-mono font-normal">📞 {t.driverPhone}</div>}
                        </td>

                        <td className="px-6 py-4 font-mono text-xs text-gray-700">
                          <div>{dispatchTime.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}</div>
                          <div className="text-gray-400">{dispatchTime.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}</div>
                        </td>

                        <td className="px-6 py-4 font-mono text-xs text-gray-700">
                          {receiveTime ? (
                            <>
                              <div className="text-emerald-700 font-bold">{receiveTime.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}</div>
                              <div className="text-emerald-600">✅ {receiveTime.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}</div>
                            </>
                          ) : (
                            <span className="text-amber-600 font-bold">In Transit</span>
                          )}
                        </td>

                        <td className="px-6 py-4">
                          <span className={`px-2.5 py-1 rounded-xl text-xs font-black font-mono inline-flex items-center gap-1 ${
                            isReceived ? 'bg-blue-50 text-blue-800' : 'bg-amber-50 text-amber-900'
                          }`}>
                            <Clock size={12} />
                            {durationText}
                          </span>
                        </td>

                        <td className="px-6 py-4 text-right font-black font-mono text-gray-900 text-base">
                          {totalPieces.toLocaleString()} pcs
                        </td>

                        <td className="px-6 py-4 text-right font-black font-mono text-purple-700 text-base">
                          {t.vanFare ? `₹${t.vanFare.toLocaleString()}` : '₹0'}
                        </td>

                        <td className="px-6 py-4 text-center">
                          <span className={`px-3 py-1 rounded-full text-xs font-black ${
                            isReceived ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'
                          }`}>
                            {isReceived ? 'Received' : 'In Transit'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Reconciliation Modal */}
      {activeReconcileId && (
        <ReconciliationModal 
          transfer={transfers.find(t => t.id === activeReconcileId)!}
          products={products}
          onClose={() => setActiveReconcileId(null)}
          onConfirm={handleConfirmReconcile}
        />
      )}
    </div>
  );
};

export default OfficeInbound;
