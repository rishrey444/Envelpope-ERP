import React, { useState, useMemo, useEffect } from 'react';
import { getProductColorClass, normalizeCategory, getCategoryDisplayName, getDisplaySize } from '../utils';
import { Product, Transfer, TransferItem, TransferStatus } from '../types';
import { 
  Truck, Trash2, Search, Plus, Save, X, RotateCcw, ArrowRight, 
  AlertTriangle, Pencil, CheckCircle2, Clock, Calendar, IndianRupee, 
  Filter, Check, Boxes, ChevronRight, Eye, RefreshCw
} from 'lucide-react';
import { InventoryService } from '../services/inventoryService';

interface FactoryOutboundProps {
  products: Product[];
  onTransferCreated: () => void;
}

export const FactoryOutbound: React.FC<FactoryOutboundProps> = ({ products: initialProducts, onTransferCreated }) => {
  const [activeTab, setActiveTab] = useState<'DISPATCH' | 'HISTORY'>('DISPATCH');
  const [liveProducts, setLiveProducts] = useState<Product[]>(initialProducts);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [isLoadingTransfers, setIsLoadingTransfers] = useState(false);

  // Staged Van Manifest State
  const [items, setItems] = useState<(TransferItem & { category?: string; size?: string; variantColor?: string; availableStock?: number })[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Van Details State
  const [vanNumber, setVanNumber] = useState('Van 1');
  const [driverName, setDriverName] = useState('');
  const [driverPhone, setDriverPhone] = useState('');
  const [vanFare, setVanFare] = useState('');
  const [farePaid, setFarePaid] = useState(true);
  const [transferNotes, setTransferNotes] = useState('');

  // Catalog Filters & Quick Add State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [sourceFilter, setSourceFilter] = useState<'ALL' | 'INHOUSE' | 'OUTSIDE'>('ALL');
  const [customQtyModalProduct, setCustomQtyModalProduct] = useState<Product | null>(null);
  const [customQtyInput, setCustomQtyInput] = useState('');
  const [customSourceType, setCustomSourceType] = useState<'INHOUSE' | 'OUTSIDE'>('INHOUSE');

  // Manifest Edit Modal
  const [editingVanItem, setEditingVanItem] = useState<{ productId: string; productName: string; quantity: number } | null>(null);
  const [editVanQty, setEditVanQty] = useState('');

  // History Tab Filters
  const [historyDateFilter, setHistoryDateFilter] = useState<'TODAY' | 'YESTERDAY' | 'THIS_WEEK' | 'ALL' | 'CUSTOM'>('THIS_WEEK');
  const [historyCustomStartDate, setHistoryCustomStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d.toISOString().split('T')[0];
  });
  const [historyCustomEndDate, setHistoryCustomEndDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [historyStatusFilter, setHistoryStatusFilter] = useState<'ALL' | 'IN_TRANSIT' | 'RECEIVED'>('ALL');
  const [historySearchQuery, setHistorySearchQuery] = useState('');
  const [viewingTransferDetails, setViewingTransferDetails] = useState<Transfer | null>(null);

  // Load transfers and products
  const refreshAllData = async () => {
    try {
      const p = await InventoryService.getProducts();
      setLiveProducts(p);
      const t = await InventoryService.getTransfers();
      setTransfers(t);
    } catch (e) {
      console.error('Error refreshing outbound data', e);
    }
  };

  useEffect(() => {
    setLiveProducts(initialProducts);
    refreshAllData();
  }, [initialProducts]);

  useEffect(() => {
    const handleSync = () => {
      refreshAllData();
    };
    window.addEventListener('storage-update', handleSync);
    return () => window.removeEventListener('storage-update', handleSync);
  }, []);

  // Stock calculation for a product taking current van staging cart into account
  const getProductStockBreakdown = (p: Product) => {
    const stagedInVan = items
      .filter(i => i.productId === p.id)
      .reduce((sum, i) => sum + (i.quantity || 0), 0);

    const rawInhouse = p.current_stock_factory_inhouse || 0;
    const rawOutside = p.current_stock_factory_outside || 0;
    const rawTotal = p.current_stock_factory || (rawInhouse + rawOutside);

    const totalAvailable = Math.max(0, Math.max(rawTotal, rawInhouse + rawOutside) - stagedInVan);
    return {
      totalAvailable,
      rawInhouse,
      rawOutside,
      stagedInVan
    };
  };

  // Available Products with positive stock in Factory
  const availableProducts = useMemo(() => {
    return liveProducts.filter(p => {
      // Filter out non-envelope special products if not in factory
      const breakdown = getProductStockBreakdown(p);
      if (breakdown.totalAvailable <= 0 && breakdown.stagedInVan <= 0) return false;

      // Category filter
      if (selectedCategory !== 'ALL') {
        const normCat = normalizeCategory(p.category);
        const normSel = normalizeCategory(selectedCategory);
        if (normCat !== normSel && !normCat.includes(normSel) && !normSel.includes(normCat)) {
          return false;
        }
      }

      // Source Filter
      if (sourceFilter === 'INHOUSE' && (p.current_stock_factory_inhouse || 0) <= 0 && (p.current_stock_factory || 0) <= 0) return false;
      if (sourceFilter === 'OUTSIDE' && (p.current_stock_factory_outside || 0) <= 0) return false;

      // Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesName = (p.name || '').toLowerCase().includes(q);
        const matchesSize = (p.size || '').toLowerCase().includes(q);
        const matchesCat = (p.category || '').toLowerCase().includes(q);
        const matchesColor = (p.variantColor || '').toLowerCase().includes(q);
        if (!matchesName && !matchesSize && !matchesCat && !matchesColor) return false;
      }

      return true;
    });
  }, [liveProducts, items, selectedCategory, sourceFilter, searchQuery]);

  // Categories list
  const categoryList = useMemo(() => {
    const cats = new Set<string>();
    liveProducts.forEach(p => {
      const stock = Math.max(p.current_stock_factory || 0, (p.current_stock_factory_inhouse || 0) + (p.current_stock_factory_outside || 0));
      if (stock > 0 && p.category) {
        cats.add(normalizeCategory(p.category));
      }
    });
    return ['ALL', ...Array.from(cats)];
  }, [liveProducts]);

  // Add Item to Van Manifest
  const handleAddItemToVan = (product: Product, quantityToAdd: number, preferredSource: 'INHOUSE' | 'OUTSIDE' = 'INHOUSE') => {
    if (quantityToAdd <= 0) return;
    const { totalAvailable } = getProductStockBreakdown(product);
    
    if (quantityToAdd > totalAvailable) {
      alert(`Cannot add ${quantityToAdd.toLocaleString()} pieces. Only ${totalAvailable.toLocaleString()} available in factory stock!`);
      return;
    }

    setItems(prev => {
      const existingIdx = prev.findIndex(i => i.productId === product.id);
      if (existingIdx >= 0) {
        const updated = [...prev];
        updated[existingIdx] = {
          ...updated[existingIdx],
          quantity: updated[existingIdx].quantity + quantityToAdd
        };
        return updated;
      }
      return [
        ...prev,
        {
          productId: product.id,
          productName: product.name,
          quantity: quantityToAdd,
          category: product.category,
          size: product.size,
          variantColor: product.variantColor,
          sourceType: preferredSource
        }
      ];
    });
  };

  const handleOpenCustomQty = (product: Product) => {
    const { totalAvailable, rawOutside } = getProductStockBreakdown(product);
    setCustomQtyModalProduct(product);
    setCustomQtyInput(String(totalAvailable > 0 ? (totalAvailable > 5000 ? 5000 : totalAvailable) : ''));
    setCustomSourceType(rawOutside > 0 ? 'OUTSIDE' : 'INHOUSE');
  };

  const handleConfirmCustomQty = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customQtyModalProduct) return;
    const q = parseInt(customQtyInput);
    if (isNaN(q) || q <= 0) {
      alert('Please enter a valid piece count.');
      return;
    }
    handleAddItemToVan(customQtyModalProduct, q, customSourceType);
    setCustomQtyModalProduct(null);
    setCustomQtyInput('');
  };

  const handleRemoveFromVan = (productId: string) => {
    setItems(prev => prev.filter(i => i.productId !== productId));
  };

  // Submit & Dispatch Van
  const handleDispatchVan = async () => {
    if (items.length === 0) {
      alert('Please add at least one envelope item to the van manifest before dispatching.');
      return;
    }
    setIsSubmitting(true);
    try {
      await InventoryService.createTransfer(
        items.map(i => ({
          productId: i.productId,
          productName: i.productName,
          quantity: i.quantity,
          sourceType: i.sourceType || 'INHOUSE'
        })),
        {
          vanNumber: vanNumber || 'Van 1',
          driverName: driverName || '',
          driverPhone: driverPhone || '',
          vanFare: parseFloat(vanFare) || 0,
          farePaid: farePaid,
          notes: transferNotes || ''
        }
      );

      const totalQty = items.reduce((s, i) => s + i.quantity, 0);
      setItems([]);
      setTransferNotes('');
      setVanFare('');
      await refreshAllData();
      if (onTransferCreated) {
        onTransferCreated();
      }
      alert(`🚀 Van Dispatched Successfully!\n\n${totalQty.toLocaleString()} envelopes loaded onto ${vanNumber} en route to Office.`);
      setActiveTab('HISTORY');
    } catch (e: any) {
      console.error(e);
      alert(e?.message || 'Error creating transfer manifest');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Envelope Color Visual Card Styles
  const getEnvelopeCardTheme = (cat?: string, colorVariant?: string) => {
    const c = (cat || '').toLowerCase();
    const v = (colorVariant || '').toLowerCase();

    if (c.includes('kraft') || c.includes('brown')) {
      return {
        bg: 'bg-[#C26510]',
        badgeBg: 'bg-[#9A4604]',
        textColor: 'text-amber-50',
        border: 'border-[#873c03]',
        accent: 'bg-[#9A4604] text-white',
        colorDot: '#C26510',
        colorName: 'Kraft Brown'
      };
    }
    if (c.includes('lamination') || c.includes('yellow')) {
      return {
        bg: 'bg-[#FBBF24]',
        badgeBg: 'bg-amber-600',
        textColor: 'text-amber-950',
        border: 'border-amber-500',
        accent: 'bg-amber-500 text-amber-950',
        colorDot: '#FBBF24',
        colorName: 'Lamination Golden'
      };
    }
    if (c.includes('clothlined') || c.includes('green') || c.includes('cloth')) {
      return {
        bg: 'bg-[#059669]',
        badgeBg: 'bg-[#047857]',
        textColor: 'text-emerald-50',
        border: 'border-emerald-700',
        accent: 'bg-[#047857] text-white',
        colorDot: '#059669',
        colorName: 'Green Clothlined'
      };
    }
    if (c.includes('colour') || c.includes('color')) {
      if (v.includes('pink')) return { bg: 'bg-pink-600', badgeBg: 'bg-pink-700', textColor: 'text-white', border: 'border-pink-800', accent: 'bg-pink-700 text-white', colorDot: '#db2777', colorName: 'Pink' };
      if (v.includes('blue')) return { bg: 'bg-blue-600', badgeBg: 'bg-blue-700', textColor: 'text-white', border: 'border-blue-800', accent: 'bg-blue-700 text-white', colorDot: '#2563eb', colorName: 'Blue' };
      if (v.includes('green')) return { bg: 'bg-emerald-600', badgeBg: 'bg-emerald-700', textColor: 'text-white', border: 'border-emerald-800', accent: 'bg-emerald-700 text-white', colorDot: '#059669', colorName: 'Green' };
      if (v.includes('yellow')) return { bg: 'bg-amber-500', badgeBg: 'bg-amber-600', textColor: 'text-amber-950', border: 'border-amber-700', accent: 'bg-amber-600 text-amber-950', colorDot: '#f59e0b', colorName: 'Yellow' };
      return { bg: 'bg-purple-700', badgeBg: 'bg-purple-800', textColor: 'text-white', border: 'border-purple-900', accent: 'bg-purple-800 text-white', colorDot: '#7e22ce', colorName: 'Colour' };
    }
    if (c.includes('sticker')) {
      return {
        bg: 'bg-purple-800',
        badgeBg: 'bg-purple-900',
        textColor: 'text-white',
        border: 'border-purple-950',
        accent: 'bg-purple-900 text-white',
        colorDot: '#6b21a8',
        colorName: 'Sticker'
      };
    }
    // Default White
    return {
      bg: 'bg-white',
      badgeBg: 'bg-gray-100',
      textColor: 'text-gray-900',
      border: 'border-gray-300',
      accent: 'bg-gray-200 text-gray-800',
      colorDot: '#ffffff',
      colorName: 'White'
    };
  };

  // Filtered Van History
  const filteredHistoryTransfers = useMemo(() => {
    const now = new Date();
    return transfers.filter(t => {
      const tDate = new Date(t.date || t.dispatchedAt || '');
      
      // Status Filter
      if (historyStatusFilter === 'IN_TRANSIT' && t.status !== TransferStatus.IN_TRANSIT) return false;
      if (historyStatusFilter === 'RECEIVED' && t.status !== TransferStatus.RECEIVED) return false;

      // Date Filter
      if (historyDateFilter === 'TODAY') {
        if (tDate.toDateString() !== now.toDateString()) return false;
      } else if (historyDateFilter === 'YESTERDAY') {
        const y = new Date();
        y.setDate(y.getDate() - 1);
        if (tDate.toDateString() !== y.toDateString()) return false;
      } else if (historyDateFilter === 'THIS_WEEK') {
        // Monday to Saturday current week
        const d = new Date(now);
        const day = d.getDay();
        const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Monday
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
  }, [transfers, historyDateFilter, historyCustomStartDate, historyCustomEndDate, historyStatusFilter, historySearchQuery]);

  // History KPIs
  const historyKPIs = useMemo(() => {
    let totalEnvelopes = 0;
    let totalFarePaid = 0;
    let totalTransitMinutes = 0;
    let completedTripsWithDuration = 0;

    filteredHistoryTransfers.forEach(t => {
      const tripTotalQty = t.items.reduce((sum, i) => sum + (i.quantity || 0), 0);
      totalEnvelopes += tripTotalQty;
      totalFarePaid += (t.vanFare || 0);

      if (t.transitDurationMinutes && t.transitDurationMinutes > 0) {
        totalTransitMinutes += t.transitDurationMinutes;
        completedTripsWithDuration++;
      } else if (t.dispatchedAt && t.receivedAt) {
        const mins = Math.max(1, Math.round((new Date(t.receivedAt).getTime() - new Date(t.dispatchedAt).getTime()) / (1000 * 60)));
        totalTransitMinutes += mins;
        completedTripsWithDuration++;
      }
    });

    const avgTransitMinutes = completedTripsWithDuration > 0 ? Math.round(totalTransitMinutes / completedTripsWithDuration) : 0;

    return {
      totalTrips: filteredHistoryTransfers.length,
      totalEnvelopes,
      totalFarePaid,
      avgTransitMinutes
    };
  }, [filteredHistoryTransfers]);

  // Total loaded in cart
  const cartTotalQty = useMemo(() => items.reduce((s, i) => s + (i.quantity || 0), 0), [items]);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      
      {/* Top Header & Tabs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-3xl border border-gray-200 shadow-sm">
        <div className="flex items-center gap-3.5">
          <div className="p-3 bg-amber-500 text-white rounded-2xl shadow-sm">
            <Truck size={28} />
          </div>
          <div>
            <h2 className="text-2xl font-black text-gray-900">Factory Outbound & Van Logistics</h2>
            <p className="text-xs font-bold text-gray-500">
              Load finished envelope batches into transport vans and track trips & delivery times to office
            </p>
          </div>
        </div>

        {/* View Switcher Tabs */}
        <div className="flex bg-gray-100 p-1.5 rounded-2xl border border-gray-200 self-start md:self-auto">
          <button
            onClick={() => setActiveTab('DISPATCH')}
            className={`px-5 py-2.5 rounded-xl font-black text-sm transition-all flex items-center gap-2 ${
              activeTab === 'DISPATCH'
                ? 'bg-amber-500 text-gray-950 shadow-md scale-[1.02]'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Truck size={16} />
            <span>Van Dispatch & Loading</span>
            {items.length > 0 && (
              <span className="bg-gray-900 text-amber-300 text-xs px-2 py-0.5 rounded-full font-mono">
                {items.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('HISTORY')}
            className={`px-5 py-2.5 rounded-xl font-black text-sm transition-all flex items-center gap-2 ${
              activeTab === 'HISTORY'
                ? 'bg-blue-600 text-white shadow-md scale-[1.02]'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Clock size={16} />
            <span>Van History & Transit Log</span>
            <span className="bg-blue-800 text-white text-xs px-2 py-0.5 rounded-full font-mono">
              {transfers.length}
            </span>
          </button>
        </div>
      </div>

      {/* TAB 1: VAN DISPATCH & LOADING */}
      {activeTab === 'DISPATCH' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* LEFT: Available Stock Catalog for Fast Loading */}
          <div className="lg:col-span-7 bg-white rounded-3xl p-6 border border-gray-200 shadow-sm flex flex-col space-y-4">
            
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-100">
              <div>
                <h3 className="text-xl font-black text-gray-900 flex items-center gap-2">
                  <Boxes size={22} className="text-emerald-600" />
                  <span>Select Stock to Load into Van</span>
                </h3>
                <p className="text-xs font-bold text-gray-400">
                  Showing available envelopes in factory storage
                </p>
              </div>

              {/* Source Filter */}
              <div className="flex bg-gray-100 p-1 rounded-xl text-xs font-bold">
                <button
                  onClick={() => setSourceFilter('ALL')}
                  className={`px-3 py-1.5 rounded-lg transition ${sourceFilter === 'ALL' ? 'bg-white shadow text-gray-900' : 'text-gray-500'}`}
                >
                  All Sources
                </button>
                <button
                  onClick={() => setSourceFilter('INHOUSE')}
                  className={`px-3 py-1.5 rounded-lg transition ${sourceFilter === 'INHOUSE' ? 'bg-emerald-600 text-white shadow' : 'text-gray-500'}`}
                >
                  🏢 In-House
                </button>
                <button
                  onClick={() => setSourceFilter('OUTSIDE')}
                  className={`px-3 py-1.5 rounded-lg transition ${sourceFilter === 'OUTSIDE' ? 'bg-orange-600 text-white shadow' : 'text-gray-500'}`}
                >
                  🏬 Outside
                </button>
              </div>
            </div>

            {/* Search & Category Pills */}
            <div className="space-y-2.5">
              <div className="relative">
                <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search envelopes by size, name, quality or color..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border-2 border-gray-200 rounded-2xl text-sm font-bold focus:border-amber-500 outline-none transition"
                />
                {searchQuery && (
                  <button onClick={() => setSearchQuery('')} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                    <X size={16} />
                  </button>
                )}
              </div>

              {/* Category Pills */}
              <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                {categoryList.map(cat => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black whitespace-nowrap transition-all ${
                      selectedCategory === cat
                        ? 'bg-amber-500 text-gray-950 shadow-sm'
                        : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                    }`}
                  >
                    {cat === 'ALL' ? 'All Envelopes' : cat.replace(' Envelope', '')}
                  </button>
                ))}
              </div>
            </div>

            {/* Catalog Grid */}
            <div className="max-h-[620px] overflow-y-auto space-y-3 pr-1">
              {availableProducts.length === 0 ? (
                <div className="flex flex-col items-center justify-center p-12 text-center text-gray-400 bg-gray-50 rounded-2xl border-2 border-dashed border-gray-200">
                  <Boxes size={40} className="mb-2 opacity-30" />
                  <p className="font-bold text-base">No available factory stock found</p>
                  <p className="text-xs text-gray-400 mt-1">Try clearing filters or search terms</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {availableProducts.map(prod => {
                    const breakdown = getProductStockBreakdown(prod);
                    const theme = getEnvelopeCardTheme(prod.category, prod.variantColor);
                    const isFullyStaged = breakdown.totalAvailable === 0 && breakdown.stagedInVan > 0;

                    return (
                      <div
                        key={prod.id}
                        className={`rounded-2xl p-4 border-2 transition-all shadow-sm hover:shadow-md flex flex-col justify-between ${
                          theme.bg === 'bg-white' ? 'bg-white border-gray-200 hover:border-amber-400' : `${theme.bg} ${theme.border} text-white`
                        } ${isFullyStaged ? 'opacity-60 ring-2 ring-amber-400' : ''}`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2 mb-2">
                            <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md ${theme.badgeBg} ${theme.textColor || 'text-white'} flex items-center gap-1 shadow-xs`}>
                              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: theme.colorDot }}></span>
                              {prod.category?.replace(' Envelope', '') || 'Envelope'}
                            </span>

                            <span className="text-[11px] font-mono font-black px-2 py-0.5 bg-black/20 rounded-md">
                              Size: {prod.size || 'Standard'}
                            </span>
                          </div>

                          <div className={`font-black text-base leading-snug line-clamp-2 ${theme.textColor || 'text-gray-900'}`}>
                            {prod.name}
                          </div>

                          {/* Stock Breakdown */}
                          <div className="mt-3 pt-2 border-t border-black/10 flex items-center justify-between text-xs">
                            <span className="opacity-80 font-bold">Avail in Factory:</span>
                            <span className="font-mono font-black text-lg">
                              {breakdown.totalAvailable.toLocaleString()} <span className="text-[11px] font-normal opacity-80">pcs</span>
                            </span>
                          </div>

                          {breakdown.stagedInVan > 0 && (
                            <div className="mt-1 flex items-center justify-between text-[11px] font-bold bg-black/20 px-2 py-0.5 rounded text-amber-200">
                              <span>In Current Van:</span>
                              <span className="font-mono font-black">+{breakdown.stagedInVan.toLocaleString()} pcs</span>
                            </div>
                          )}
                        </div>

                        {/* Quick Add Presets */}
                        <div className="mt-4 pt-3 border-t border-black/10 flex flex-col gap-1.5">
                          <div className="flex items-center gap-1.5">
                            {[1000, 2000, 5000].filter(q => q <= breakdown.totalAvailable).map(preset => (
                              <button
                                key={preset}
                                onClick={() => handleAddItemToVan(prod, preset, prod.current_stock_factory_outside ? 'OUTSIDE' : 'INHOUSE')}
                                className="flex-1 py-1 px-1.5 bg-white/20 hover:bg-white/30 backdrop-blur-xs rounded-lg text-[11px] font-black tracking-tight transition active:scale-95 text-center"
                              >
                                +{(preset / 1000)}k
                              </button>
                            ))}
                            {breakdown.totalAvailable > 0 && (
                              <button
                                onClick={() => handleAddItemToVan(prod, breakdown.totalAvailable, prod.current_stock_factory_outside ? 'OUTSIDE' : 'INHOUSE')}
                                className="flex-1 py-1 px-1.5 bg-white/25 hover:bg-white/40 rounded-lg text-[11px] font-black transition active:scale-95 text-center"
                              >
                                All ({(breakdown.totalAvailable).toLocaleString()})
                              </button>
                            )}
                          </div>

                          <button
                            onClick={() => handleOpenCustomQty(prod)}
                            disabled={breakdown.totalAvailable <= 0}
                            className={`w-full py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition ${
                              theme.bg === 'bg-white'
                                ? 'bg-amber-500 hover:bg-amber-400 text-gray-950 shadow-sm'
                                : 'bg-white text-gray-950 hover:bg-amber-100 shadow-sm'
                            } disabled:opacity-40 disabled:cursor-not-allowed`}
                          >
                            <Plus size={14} strokeWidth={3} />
                            <span>Load Custom Qty</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT: Staged Van Manifest with Envelope Color Visual List */}
          <div className="lg:col-span-5 bg-gray-900 rounded-3xl p-6 text-white shadow-2xl border border-gray-800 flex flex-col space-y-5 sticky top-4">
            
            {/* Van Header */}
            <div className="flex items-center justify-between pb-4 border-b border-gray-800">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-amber-500 text-gray-950 rounded-2xl">
                  <Truck size={24} />
                </div>
                <div>
                  <h3 className="text-xl font-black text-amber-400">VAN MANIFEST</h3>
                  <p className="text-xs text-gray-400">Envelopes staged for dispatch</p>
                </div>
              </div>

              {items.length > 0 && (
                <button
                  onClick={() => setItems([])}
                  className="text-xs text-red-400 hover:text-red-300 font-bold flex items-center gap-1"
                >
                  <RotateCcw size={12} /> Clear All
                </button>
              )}
            </div>

            {/* Visual Loaded Envelope Cards List */}
            <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
              {items.length === 0 ? (
                <div className="py-12 flex flex-col items-center justify-center text-center text-gray-600">
                  <Truck size={56} strokeWidth={1.5} className="opacity-40 mb-3" />
                  <p className="text-base font-bold text-gray-400">Van is currently empty</p>
                  <p className="text-xs text-gray-500 mt-1">Select envelope items from the catalog on the left to stage for dispatch</p>
                </div>
              ) : (
                items.map(item => {
                  const prod = liveProducts.find(p => p.id === item.productId);
                  const theme = getEnvelopeCardTheme(item.category, item.variantColor);

                  return (
                    <div
                      key={item.productId}
                      className={`p-3.5 rounded-2xl border-2 transition-all flex items-center justify-between gap-3 shadow-md ${
                        theme.bg === 'bg-white' ? 'bg-gray-800 border-gray-700 text-white' : `${theme.bg} ${theme.border} text-white`
                      }`}
                    >
                      {/* Left: Swatch & Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className={`w-3 h-3 rounded-full border border-black/20 shadow-xs`} style={{ backgroundColor: theme.colorDot }}></span>
                          <span className="text-[10px] font-black uppercase tracking-wider opacity-90">
                            {item.category?.replace(' Envelope', '') || 'Envelope'} • {item.size || 'Std'}
                          </span>
                          <span className="text-[9px] px-1.5 py-0.2 bg-black/30 rounded font-mono font-bold">
                            {item.sourceType === 'OUTSIDE' ? 'OUTSIDE' : 'IN-HOUSE'}
                          </span>
                        </div>
                        <div className="font-black text-sm leading-tight truncate">
                          {item.productName}
                        </div>
                        <div className="mt-1 text-xs font-mono font-black text-amber-300">
                          Qty: {item.quantity.toLocaleString()} pcs
                        </div>
                      </div>

                      {/* Right Actions */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() => {
                            setEditingVanItem(item);
                            setEditVanQty(String(item.quantity));
                          }}
                          className="p-2 bg-black/30 hover:bg-black/50 text-white rounded-xl transition"
                          title="Edit pieces"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          onClick={() => handleRemoveFromVan(item.productId)}
                          className="p-2 bg-red-600/80 hover:bg-red-600 text-white rounded-xl transition"
                          title="Remove from van"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Van Logistics Inputs */}
            <div className="bg-gray-800/80 p-4 rounded-2xl border border-gray-700 space-y-3">
              <div className="text-xs font-black uppercase text-amber-400 tracking-wider flex items-center gap-1.5">
                <Truck size={14} /> Van & Driver Details
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-gray-400 mb-1 uppercase">Van / Vehicle ID</label>
                  <input
                    type="text"
                    value={vanNumber}
                    onChange={e => setVanNumber(e.target.value)}
                    placeholder="e.g. Van 1 (MH-04)"
                    className="w-full bg-gray-900 border border-gray-700 rounded-xl p-2.5 text-xs font-bold text-white focus:border-amber-400 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-400 mb-1 uppercase">Driver Name</label>
                  <input
                    type="text"
                    value={driverName}
                    onChange={e => setDriverName(e.target.value)}
                    placeholder="e.g. Ramesh"
                    className="w-full bg-gray-900 border border-gray-700 rounded-xl p-2.5 text-xs font-bold text-white focus:border-amber-400 outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-gray-400 mb-1 uppercase">Driver Phone</label>
                  <input
                    type="tel"
                    value={driverPhone}
                    onChange={e => setDriverPhone(e.target.value)}
                    placeholder="e.g. 9876543210"
                    className="w-full bg-gray-900 border border-gray-700 rounded-xl p-2.5 text-xs font-bold text-white focus:border-amber-400 outline-none font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-400 mb-1 uppercase">Van Fare Paid (₹)</label>
                  <input
                    type="number"
                    value={vanFare}
                    onChange={e => setVanFare(e.target.value)}
                    placeholder="e.g. 350"
                    className="w-full bg-gray-900 border border-gray-700 rounded-xl p-2.5 text-xs font-bold text-amber-400 focus:border-amber-400 outline-none font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Total Summary & Dispatch Action */}
            <div className="pt-2 border-t border-gray-800 space-y-4">
              <div className="flex items-baseline justify-between">
                <div>
                  <div className="text-xs font-bold text-gray-400 uppercase">Total Envelopes in Van</div>
                  <div className="text-xs text-gray-500">{items.length} product item{items.length !== 1 ? 's' : ''}</div>
                </div>
                <div className="text-3xl font-black font-mono text-amber-400">
                  {cartTotalQty.toLocaleString()} <span className="text-sm font-bold text-gray-400">pcs</span>
                </div>
              </div>

              <button
                onClick={handleDispatchVan}
                disabled={items.length === 0 || isSubmitting}
                className="w-full py-4 bg-amber-500 hover:bg-amber-400 active:scale-[0.99] disabled:bg-gray-800 disabled:text-gray-600 disabled:cursor-not-allowed text-gray-950 rounded-2xl font-black text-lg uppercase tracking-wider shadow-xl transition flex items-center justify-center gap-3 cursor-pointer"
              >
                <Truck size={22} />
                <span>{isSubmitting ? 'Dispatching Van...' : 'DISPATCH VAN TO OFFICE'}</span>
                <ArrowRight size={20} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: VAN HISTORY & LOGISTICS TRACKER */}
      {activeTab === 'HISTORY' && (
        <div className="space-y-6">
          
          {/* KPI Summary Banner */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            
            <div className="bg-white p-5 rounded-3xl border border-gray-200 shadow-sm flex items-center justify-between">
              <div>
                <div className="text-xs font-black uppercase text-gray-400 tracking-wider">Total Envelopes Moved</div>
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
                <div className="text-[11px] font-bold text-gray-500 mt-0.5">Factory ➔ Office Transfers</div>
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
                <div className="text-[11px] font-bold text-gray-500 mt-0.5">Driver & transport fare</div>
              </div>
              <div className="p-3 bg-purple-50 text-purple-600 rounded-2xl">
                <IndianRupee size={28} />
              </div>
            </div>

            <div className="bg-white p-5 rounded-3xl border border-gray-200 shadow-sm flex items-center justify-between">
              <div>
                <div className="text-xs font-black uppercase text-gray-400 tracking-wider">Avg Office Transit Time</div>
                <div className="text-3xl font-black font-mono text-amber-600 mt-1">
                  {historyKPIs.avgTransitMinutes > 0 ? `${historyKPIs.avgTransitMinutes} mins` : 'Recorded live'}
                </div>
                <div className="text-[11px] font-bold text-gray-500 mt-0.5">From dispatch to office verify</div>
              </div>
              <div className="p-3 bg-amber-50 text-amber-600 rounded-2xl">
                <Clock size={28} />
              </div>
            </div>
          </div>

          {/* Filters Bar */}
          <div className="bg-white p-5 rounded-3xl border border-gray-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
            
            {/* Date Range Selector */}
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
                <div className="flex items-center gap-2 mt-2 sm:mt-0 pl-2 border-l border-gray-200">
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

            {/* Status & Search */}
            <div className="flex items-center gap-3">
              <div className="flex bg-gray-100 p-1 rounded-xl text-xs font-bold">
                <button
                  onClick={() => setHistoryStatusFilter('ALL')}
                  className={`px-3 py-1.5 rounded-lg transition ${historyStatusFilter === 'ALL' ? 'bg-white shadow text-gray-900' : 'text-gray-500'}`}
                >
                  All Status
                </button>
                <button
                  onClick={() => setHistoryStatusFilter('IN_TRANSIT')}
                  className={`px-3 py-1.5 rounded-lg transition ${historyStatusFilter === 'IN_TRANSIT' ? 'bg-amber-500 text-gray-950 shadow' : 'text-gray-500'}`}
                >
                  🚚 In Transit
                </button>
                <button
                  onClick={() => setHistoryStatusFilter('RECEIVED')}
                  className={`px-3 py-1.5 rounded-lg transition ${historyStatusFilter === 'RECEIVED' ? 'bg-emerald-600 text-white shadow' : 'text-gray-500'}`}
                >
                  ✅ Received
                </button>
              </div>

              <div className="relative w-48 sm:w-60">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search van, driver..."
                  value={historySearchQuery}
                  onChange={e => setHistorySearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold focus:border-blue-500 outline-none"
                />
              </div>
            </div>
          </div>

          {/* Transfers Table / List */}
          <div className="bg-white rounded-3xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="p-5 bg-gray-50/80 border-b border-gray-200 flex justify-between items-center">
              <div>
                <h4 className="font-black text-gray-900 text-lg">Van Trips & Transfer Records</h4>
                <p className="text-xs text-gray-500 font-bold">Logistics history with departure, arrival, envelope totals & fare breakdown</p>
              </div>
              <button
                onClick={refreshAllData}
                className="p-2 hover:bg-gray-200 rounded-xl text-gray-600 transition"
                title="Refresh"
              >
                <RefreshCw size={16} />
              </button>
            </div>

            {filteredHistoryTransfers.length === 0 ? (
              <div className="p-12 text-center text-gray-400 font-bold flex flex-col items-center justify-center">
                <Truck size={48} className="opacity-20 mb-2" />
                <p className="text-lg">No van transfer records found for the selected filter.</p>
                <p className="text-xs text-gray-400 mt-1">Dispatched vans from the first tab will appear here.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-gray-100/70 text-gray-600 font-black text-xs uppercase border-b border-gray-200">
                    <tr>
                      <th className="px-6 py-4">Transfer / Van</th>
                      <th className="px-6 py-4">Driver & Contact</th>
                      <th className="px-6 py-4">Factory Departure</th>
                      <th className="px-6 py-4">Office Arrival (Verified)</th>
                      <th className="px-6 py-4">Transit Duration</th>
                      <th className="px-6 py-4 text-right">Total Envelopes</th>
                      <th className="px-6 py-4 text-right">Fare Paid</th>
                      <th className="px-6 py-4 text-center">Status</th>
                      <th className="px-6 py-4 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 font-medium text-gray-700">
                    {filteredHistoryTransfers.map(transfer => {
                      const tripTotalQty = transfer.items.reduce((s, i) => s + (i.quantity || 0), 0);
                      const isReceived = transfer.status === TransferStatus.RECEIVED;
                      const dispatchTime = transfer.dispatchedAt ? new Date(transfer.dispatchedAt) : new Date(transfer.date);
                      const receiveTime = transfer.receivedAt ? new Date(transfer.receivedAt) : null;

                      // Duration calculation
                      let durationText = 'In Transit...';
                      if (transfer.transitDurationMinutes) {
                        const mins = transfer.transitDurationMinutes;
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
                        <tr key={transfer.id} className="hover:bg-gray-50/80 transition">
                          
                          {/* Van & ID */}
                          <td className="px-6 py-4">
                            <div className="font-black text-gray-900 text-base flex items-center gap-2">
                              <Truck size={16} className={isReceived ? 'text-emerald-600' : 'text-amber-500'} />
                              <span>{transfer.vanNumber || 'Van 1'}</span>
                            </div>
                            <div className="font-mono text-xs text-gray-400 mt-0.5">
                              #{transfer.id.slice(-6)}
                            </div>
                          </td>

                          {/* Driver Info */}
                          <td className="px-6 py-4">
                            <div className="font-bold text-gray-900">
                              {transfer.driverName || 'Standard Driver'}
                            </div>
                            {transfer.driverPhone && (
                              <div className="font-mono text-xs text-gray-500 mt-0.5">
                                📞 {transfer.driverPhone}
                              </div>
                            )}
                          </td>

                          {/* Departure Time */}
                          <td className="px-6 py-4 font-mono text-xs text-gray-700">
                            <div className="font-bold text-gray-900">
                              {dispatchTime.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                            </div>
                            <div className="text-gray-500 text-[11px] mt-0.5">
                              ⏱️ {dispatchTime.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}
                            </div>
                          </td>

                          {/* Arrival / Verify Time */}
                          <td className="px-6 py-4 font-mono text-xs text-gray-700">
                            {receiveTime ? (
                              <>
                                <div className="font-bold text-emerald-800">
                                  {receiveTime.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                                </div>
                                <div className="text-emerald-600 text-[11px] mt-0.5">
                                  ✅ {receiveTime.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}
                                </div>
                              </>
                            ) : (
                              <span className="text-amber-600 font-bold flex items-center gap-1">
                                <Clock size={12} className="animate-spin" /> En Route
                              </span>
                            )}
                          </td>

                          {/* Transit Duration */}
                          <td className="px-6 py-4">
                            <span className={`px-2.5 py-1 rounded-xl text-xs font-black font-mono inline-flex items-center gap-1 ${
                              isReceived ? 'bg-blue-50 text-blue-800 border border-blue-200' : 'bg-amber-50 text-amber-900 border border-amber-200'
                            }`}>
                              <Clock size={12} />
                              {durationText}
                            </span>
                          </td>

                          {/* Envelopes Total */}
                          <td className="px-6 py-4 text-right">
                            <div className="font-black font-mono text-gray-900 text-base">
                              {tripTotalQty.toLocaleString()} <span className="text-xs font-normal text-gray-500">pcs</span>
                            </div>
                            <div className="text-[11px] text-gray-400 font-bold">
                              {transfer.items.length} item{transfer.items.length !== 1 ? 's' : ''}
                            </div>
                          </td>

                          {/* Van Fare */}
                          <td className="px-6 py-4 text-right font-black font-mono text-purple-700 text-base">
                            {transfer.vanFare ? `₹${transfer.vanFare.toLocaleString()}` : '₹0'}
                          </td>

                          {/* Status */}
                          <td className="px-6 py-4 text-center">
                            <span className={`px-3 py-1 rounded-full text-xs font-black inline-flex items-center gap-1 ${
                              isReceived
                                ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                                : 'bg-amber-100 text-amber-900 border border-amber-300'
                            }`}>
                              {isReceived ? (
                                <>
                                  <CheckCircle2 size={12} /> Office Received
                                </>
                              ) : (
                                <>
                                  <Truck size={12} /> In Transit
                                </>
                              )}
                            </span>
                          </td>

                          {/* Action */}
                          <td className="px-6 py-4 text-center">
                            <button
                              onClick={() => setViewingTransferDetails(transfer)}
                              className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold transition flex items-center gap-1 mx-auto"
                            >
                              <Eye size={13} /> View Batch
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal: Custom Quantity Input */}
      {customQtyModalProduct && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl p-6 overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <div>
                <h4 className="font-black text-xl text-gray-900">Load Envelopes into Van</h4>
                <p className="text-xs text-gray-500 font-bold mt-0.5">{customQtyModalProduct.name}</p>
              </div>
              <button onClick={() => setCustomQtyModalProduct(null)} className="p-2 hover:bg-gray-100 rounded-full text-gray-400 hover:text-gray-700">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleConfirmCustomQty} className="space-y-4 pt-4">
              {/* Envelope Info */}
              <div className="bg-gray-50 p-3.5 rounded-2xl border border-gray-200 flex justify-between items-center text-xs">
                <span className="font-bold text-gray-600">Available Factory Stock:</span>
                <span className="font-mono font-black text-emerald-700 text-base">
                  {getProductStockBreakdown(customQtyModalProduct).totalAvailable.toLocaleString()} pcs
                </span>
              </div>

              <div>
                <label className="block text-xs font-black uppercase text-gray-700 mb-1">Source Maker Type</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setCustomSourceType('INHOUSE')}
                    className={`py-2 px-3 rounded-xl text-xs font-black border transition ${
                      customSourceType === 'INHOUSE' ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm' : 'bg-gray-50 text-gray-700 border-gray-200'
                    }`}
                  >
                    🏢 In-House Maker
                  </button>
                  <button
                    type="button"
                    onClick={() => setCustomSourceType('OUTSIDE')}
                    className={`py-2 px-3 rounded-xl text-xs font-black border transition ${
                      customSourceType === 'OUTSIDE' ? 'bg-orange-600 text-white border-orange-600 shadow-sm' : 'bg-gray-50 text-gray-700 border-gray-200'
                    }`}
                  >
                    🏬 Outside Maker
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-black uppercase text-gray-700 mb-1">Quantity to Load (Pieces)</label>
                <input
                  type="number"
                  autoFocus
                  min="1"
                  max={getProductStockBreakdown(customQtyModalProduct).totalAvailable}
                  value={customQtyInput}
                  onChange={e => setCustomQtyInput(e.target.value)}
                  placeholder="e.g. 5000"
                  className="w-full text-2xl font-mono font-black p-3.5 border-2 border-amber-300 rounded-2xl focus:border-amber-500 outline-none text-gray-900 bg-amber-50/30"
                  required
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setCustomQtyModalProduct(null)}
                  className="flex-1 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 bg-amber-500 hover:bg-amber-400 text-gray-950 font-black rounded-xl text-sm shadow-md flex items-center justify-center gap-1.5"
                >
                  <Plus size={16} strokeWidth={3} />
                  <span>Add to Van</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Edit Staged Van Quantity */}
      {editingVanItem && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-gray-900 border border-gray-700 text-white rounded-3xl w-full max-w-md shadow-2xl p-6 flex flex-col gap-4">
            <div className="flex justify-between items-center border-b border-gray-800 pb-3">
              <div>
                <h4 className="font-black text-xl text-white">Edit Van Quantity</h4>
                <p className="text-sm text-gray-400 font-medium">{editingVanItem.productName}</p>
              </div>
              <button onClick={() => setEditingVanItem(null)} className="p-2 hover:bg-gray-800 rounded-full text-gray-400 hover:text-white">
                <X size={20} />
              </button>
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-400 uppercase mb-2">Quantity (Pieces)</label>
              <input
                type="number"
                autoFocus
                value={editVanQty}
                onChange={e => setEditVanQty(e.target.value)}
                className="w-full bg-gray-800 border-2 border-gray-700 rounded-xl p-4 text-center font-mono font-black text-3xl text-amber-400 outline-none focus:border-amber-500"
              />
            </div>
            <div className="flex gap-3 mt-2">
              <button
                onClick={() => setEditingVanItem(null)}
                className="flex-1 py-3 bg-gray-800 text-gray-300 font-bold rounded-xl hover:bg-gray-700"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  const newQ = parseInt(editVanQty);
                  if (isNaN(newQ) || newQ <= 0) {
                    alert('Please enter a valid quantity');
                    return;
                  }
                  setItems(prev => prev.map(i => i.productId === editingVanItem.productId ? { ...i, quantity: newQ } : i));
                  setEditingVanItem(null);
                }}
                className="flex-1 py-3 bg-amber-500 text-gray-900 font-black rounded-xl hover:bg-amber-400 shadow-md"
              >
                Update
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: View Transfer Details */}
      {viewingTransferDetails && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl w-full max-w-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-6 bg-gray-900 text-white flex justify-between items-center">
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="font-black text-2xl text-amber-400">{viewingTransferDetails.vanNumber || 'Van 1'}</h4>
                  <span className={`text-xs font-black px-2.5 py-0.5 rounded-full ${
                    viewingTransferDetails.status === TransferStatus.RECEIVED ? 'bg-emerald-500 text-white' : 'bg-amber-500 text-gray-950'
                  }`}>
                    {viewingTransferDetails.status}
                  </span>
                </div>
                <p className="text-xs text-gray-400 mt-0.5">Transfer ID: #{viewingTransferDetails.id}</p>
              </div>
              <button onClick={() => setViewingTransferDetails(null)} className="p-2 hover:bg-gray-800 rounded-full text-gray-400 hover:text-white">
                <X size={20} />
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
              {/* Trip Logistics Info */}
              <div className="grid grid-cols-2 gap-3 bg-gray-50 p-4 rounded-2xl border border-gray-200 text-xs">
                <div>
                  <span className="font-bold text-gray-400 uppercase">Driver:</span>
                  <div className="font-black text-gray-900 text-sm mt-0.5">{viewingTransferDetails.driverName || 'Standard Driver'}</div>
                  {viewingTransferDetails.driverPhone && <div className="text-gray-500 font-mono">{viewingTransferDetails.driverPhone}</div>}
                </div>
                <div>
                  <span className="font-bold text-gray-400 uppercase">Van Fare Paid:</span>
                  <div className="font-black text-purple-700 text-base font-mono mt-0.5">
                    ₹{(viewingTransferDetails.vanFare || 0).toLocaleString()}
                  </div>
                </div>
                <div>
                  <span className="font-bold text-gray-400 uppercase">Factory Departure:</span>
                  <div className="font-mono text-gray-800 font-bold mt-0.5">
                    {new Date(viewingTransferDetails.dispatchedAt || viewingTransferDetails.date).toLocaleString('en-IN')}
                  </div>
                </div>
                <div>
                  <span className="font-bold text-gray-400 uppercase">Office Verification:</span>
                  <div className="font-mono text-gray-800 font-bold mt-0.5">
                    {viewingTransferDetails.receivedAt ? new Date(viewingTransferDetails.receivedAt).toLocaleString('en-IN') : 'En Route'}
                  </div>
                </div>
              </div>

              {/* Items List */}
              <div>
                <h5 className="font-black text-gray-900 text-sm uppercase tracking-wider mb-2">Transported Envelope Items</h5>
                <div className="space-y-2">
                  {viewingTransferDetails.items.map((item, idx) => {
                    const prod = liveProducts.find(p => p.id === item.productId);
                    const theme = getEnvelopeCardTheme(prod?.category, prod?.variantColor);

                    return (
                      <div
                        key={idx}
                        className={`p-3 rounded-xl border flex items-center justify-between ${
                          theme.bg === 'bg-white' ? 'bg-gray-50 border-gray-200 text-gray-900' : `${theme.bg} ${theme.border} text-white`
                        }`}
                      >
                        <div>
                          <div className="font-black text-sm">{item.productName}</div>
                          <div className="text-[11px] opacity-80 font-bold">
                            {item.sourceType === 'OUTSIDE' ? '🏬 Outside Maker' : '🏢 In-House Maker'}
                          </div>
                        </div>
                        <div className="font-mono font-black text-base">
                          {item.quantity.toLocaleString()} <span className="text-xs font-normal opacity-80">pcs</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-end">
              <button
                onClick={() => setViewingTransferDetails(null)}
                className="px-6 py-2.5 bg-gray-900 text-white font-bold rounded-xl text-sm hover:bg-black"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FactoryOutbound;
