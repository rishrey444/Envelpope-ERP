import React, { useState, useMemo, useEffect } from 'react';
import { Product, Sale, Transfer, ProductionEntry, CuttingOrder } from '../types';
import { InventoryService } from '../services/inventoryService';
import InventoryIntelligence from './InventoryIntelligence';
import {
    Search, Package, Factory, Store, Scissors, Filter,
    TrendingUp, Flame, Zap, TrendingDown, Skull, Clock, Sparkles, BarChart3,
    AlertTriangle
} from 'lucide-react';

interface InventoryViewProps {
    products: Product[];
}

const normalizeCat = (cat?: string | null): string => {
    const c = (cat || '').toLowerCase().replace(/envelope/g, '').trim();
    if (c.includes('lamination') || c.includes('lami')) return 'lamination';
    if (c.includes('clothlined') || c.includes('cloth lined') || c.includes('cloth')) return 'clothlined';
    if (c.includes('polynet')) return 'polynet';
    if (c.includes('sticker')) return 'sticker';
    if (c.includes('readymade')) return 'clothlined';
    if (c.includes('white')) return 'white';
    if (c.includes('kraft')) return 'kraft';
    if (c.includes('brown')) return 'brown';
    if (c.includes('colour') || c.includes('color')) return 'colour';
    if (c.includes('window')) return 'window';
    return c;
};

const CATEGORIES = [
    "All",
    "White",
    "Kraft",
    "Brown",
    "Colour",
    "Window",
    "Lamination",
    "Clothlined",
    "Polynet",
    "Sticker"
];

const parseSafeDate = (dStr?: string | null): Date | null => {
    if (!dStr) return null;
    const d = new Date(dStr);
    return isNaN(d.getTime()) ? null : d;
};

const daysDiff = (d1: Date, d2: Date): number => {
    return Math.max(0, Math.floor(Math.abs(d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24)));
};

const InventoryView: React.FC<InventoryViewProps> = ({ products }) => {
    const [viewMode, setViewMode] = useState<'STOCK_TABLE' | 'INTELLIGENCE'>('STOCK_TABLE');
    const [selectedCategory, setSelectedCategory] = useState<string>("All");
    const [selectedSize, setSelectedSize] = useState<string>("All Sizes");
    const [stockFilter, setStockFilter] = useState<string>("All");
    const [search, setSearch] = useState("");

    // Movement & Aging context for quick inline display
    const [sales, setSales] = useState<Sale[]>([]);
    const [transfers, setTransfers] = useState<Transfer[]>([]);
    const [productionLog, setProductionLog] = useState<ProductionEntry[]>([]);
    const [cuttingOrders, setCuttingOrders] = useState<CuttingOrder[]>([]);

    useEffect(() => {
        const loadMovement = async () => {
            try {
                const [s, t, p, c] = await Promise.all([
                    InventoryService.getSales().catch(() => []),
                    InventoryService.getTransfers().catch(() => []),
                    InventoryService.getProductionLog().catch(() => []),
                    InventoryService.getCuttingOrders().catch(() => [])
                ]);
                setSales(s || []);
                setTransfers(t || []);
                setProductionLog(p || []);
                setCuttingOrders(c || []);
            } catch (e) {
                console.error(e);
            }
        };
        loadMovement();
        window.addEventListener('storage-update', loadMovement);
        return () => window.removeEventListener('storage-update', loadMovement);
    }, []);

    // Quick per-product velocity, sitting days & FIFO batch age map
    const productQuickIntel = useMemo(() => {
        const now = new Date();
        const cutoff30 = new Date(now);
        cutoff30.setDate(now.getDate() - 30);

        let earliestSystemDate: Date | null = null;
        const trackEarliest = (d: Date | null) => {
            if (d && (!earliestSystemDate || d < earliestSystemDate)) {
                earliestSystemDate = d;
            }
        };
        sales.forEach(s => trackEarliest(parseSafeDate(s.date)));
        transfers.forEach(t => trackEarliest(parseSafeDate(t.receivedAt || t.dispatchedAt || t.date)));
        productionLog.forEach(p => trackEarliest(parseSafeDate(p.date)));
        cuttingOrders.forEach(c => trackEarliest(parseSafeDate(c.dateCreated || c.date)));

        const map: Record<string, {
            sold30d: number;
            dailyRate: number;
            officeSittingDays: number;
            factorySittingDays: number;
            batchAgeDays: number | null;
            batchDateLabel: string | null;
            batchSourceNote: string;
            isStagnantOver60: boolean;
            tier: 'FAST' | 'STEADY' | 'SLOW' | 'DEAD' | 'IDLE';
        }> = {};

        products.forEach(p => {
            const officeStock = Number(p.current_stock_office) || 0;
            const factoryStock = Number(p.current_stock_factory) || 0;
            const cutStock = Number(p.current_stock_cut) || 0;
            const wipStock = Number(p.current_stock_wip) || 0;
            const totalStock = officeStock + factoryStock + cutStock + wipStock;

            let sold30d = 0;
            let lastOfficeSale: Date | null = null;
            let lastFactoryOut: Date | null = null;
            let lastAnySale: Date | null = null;

            sales.forEach(s => {
                const sd = parseSafeDate(s.date);
                (s.items || []).forEach(it => {
                    if (it.productId === p.id || it.productName === p.name) {
                        const q = Number(it.quantity) || 0;
                        if (!sd || sd >= cutoff30) sold30d += q;
                        if (sd && (!lastAnySale || sd > lastAnySale)) lastAnySale = sd;
                        if (s.sourceLocation === 'FACTORY') {
                            if (sd && (!lastFactoryOut || sd > lastFactoryOut)) lastFactoryOut = sd;
                        } else {
                            if (sd && (!lastOfficeSale || sd > lastOfficeSale)) lastOfficeSale = sd;
                        }
                    }
                });
            });

            const batchEvents: { date: Date; qty: number; source: string }[] = [];

            let transferred30d = 0;
            let lastInbound: Date | null = null;
            transfers.forEach(t => {
                const td = parseSafeDate(t.receivedAt || t.dispatchedAt || t.date);
                (t.items || []).forEach(it => {
                    if (it.productId === p.id || it.productName === p.name) {
                        const q = Number(it.quantity) || 0;
                        if (!td || td >= cutoff30) transferred30d += q;
                        if (td && (!lastInbound || td > lastInbound)) lastInbound = td;
                        if (td && (!lastFactoryOut || td > lastFactoryOut)) lastFactoryOut = td;
                        if (td && q > 0) {
                            batchEvents.push({ date: td, qty: q, source: 'Transfer Batch' });
                        }
                    }
                });
            });

            let lastProd: Date | null = null;
            productionLog.forEach(entry => {
                if (entry.productId === p.id || entry.productName === p.name) {
                    const ed = parseSafeDate(entry.date);
                    const q = Number(entry.quantity) || 0;
                    if (ed && (!lastProd || ed > lastProd)) lastProd = ed;
                    if (
                        ed &&
                        q > 0 &&
                        (entry.type === 'FINISHING' || entry.type === 'RECEIVING' || entry.type === 'MAKING' || entry.type === 'CUTTING')
                    ) {
                        batchEvents.push({
                            date: ed,
                            qty: q,
                            source: entry.type === 'CUTTING' ? 'Cutting Batch' : 'Production Batch'
                        });
                    }
                }
            });

            let lastCut: Date | null = null;
            cuttingOrders.forEach(order => {
                const od = parseSafeDate(order.dateCreated || order.date);
                const outs = order.outputs || (order.productId ? [{
                    productId: order.productId,
                    productName: order.productName || '',
                    plannedQuantity: order.plannedQuantity || 0,
                    completedQuantity: order.completedQuantity || 0
                }] : []);
                outs.forEach(out => {
                    if (out.productId === p.id || out.productName === p.name) {
                        const q = Number(out.completedQuantity || out.plannedQuantity) || 0;
                        if (od && (!lastCut || od > lastCut)) lastCut = od;
                        if (od && q > 0) {
                            batchEvents.push({ date: od, qty: q, source: 'Cutting Order' });
                        }
                    }
                });
            });

            const officeSittingDays = officeStock > 0
                ? (lastOfficeSale ? daysDiff(lastOfficeSale, now) : lastInbound ? daysDiff(lastInbound, now) : 45)
                : 0;
            const factorySittingDays = factoryStock > 0
                ? (lastFactoryOut ? daysDiff(lastFactoryOut, now) : lastProd ? daysDiff(lastProd, now) : 45)
                : 0;

            // Compute FIFO Batch Age Indicator (days this product batch has been in stock)
            let batchAgeDays: number | null = null;
            let batchDateLabel: string | null = null;
            let batchSourceNote = 'No stock';

            if (totalStock > 0) {
                batchEvents.sort((a, b) => b.date.getTime() - a.date.getTime());
                let remaining = totalStock;
                let oldestAllocated: { date: Date; qty: number; source: string } | null = null;

                for (const ev of batchEvents) {
                    oldestAllocated = ev;
                    remaining -= ev.qty;
                    if (remaining <= 0) break;
                }

                const movementDates = [lastAnySale, lastInbound, lastProd, lastCut].filter((d): d is Date => d !== null);
                const latestMovement = movementDates.length > 0
                    ? new Date(Math.max(...movementDates.map(d => d.getTime())))
                    : null;

                if (oldestAllocated && remaining <= 0) {
                    // Full current stock is accounted for by logged batches; age comes from the oldest remaining FIFO batch
                    batchAgeDays = daysDiff(oldestAllocated.date, now);
                    batchDateLabel = oldestAllocated.date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' });
                    batchSourceNote = oldestAllocated.source;
                } else if (latestMovement) {
                    const movementAge = daysDiff(latestMovement, now);
                    const batchAge = oldestAllocated ? daysDiff(oldestAllocated.date, now) : 0;
                    batchAgeDays = Math.max(movementAge, batchAge);
                    const refDate = (oldestAllocated && batchAge >= movementAge) ? oldestAllocated.date : latestMovement;
                    batchDateLabel = refDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' });
                    batchSourceNote = oldestAllocated ? `${oldestAllocated.source} / Opening` : 'Last activity';
                } else {
                    // Opening/unmoved stock with zero sales, transfers, or production batches recorded
                    batchAgeDays = earliestSystemDate ? Math.max(61, daysDiff(earliestSystemDate, now)) : 65;
                    batchDateLabel = null;
                    batchSourceNote = 'Unmoved opening stock';
                }
            }

            const isStagnantOver60 = batchAgeDays !== null && batchAgeDays > 60;
            const dailyRate = Number((Math.max(sold30d, transferred30d * 0.8) / 30).toFixed(1));

            let tier: 'FAST' | 'STEADY' | 'SLOW' | 'DEAD' | 'IDLE' = 'IDLE';
            if (sold30d >= 8000 || dailyRate >= 250) tier = 'FAST';
            else if (sold30d >= 2000 || dailyRate >= 70 || transferred30d >= 2000) tier = 'STEADY';
            else if (sold30d > 0 || transferred30d > 0) tier = 'SLOW';
            else if (totalStock > 0) tier = 'DEAD';

            map[p.id] = {
                sold30d,
                dailyRate,
                officeSittingDays,
                factorySittingDays,
                batchAgeDays,
                batchDateLabel,
                batchSourceNote,
                isStagnantOver60,
                tier
            };
        });

        return map;
    }, [products, sales, transfers, productionLog, cuttingOrders]);

    const isSticker = (p: Product) => (
        p.category === 'Sticker' ||
        p.category === 'Sticker Envelope' ||
        Boolean(p.isSpecialProduct) ||
        Boolean(p.name && p.name.toLowerCase().includes('sticker'))
    );

    const matchesCat = (p: Product, cat: string) => {
        if (cat === "All") return true;
        if (cat === "Sticker") return isSticker(p);
        if (isSticker(p)) return false;
        return normalizeCat(p.category) === normalizeCat(cat);
    };

    const availableSizes = useMemo(() => {
        let base = products;
        if (selectedCategory !== "All") {
            base = base.filter(p => matchesCat(p, selectedCategory));
        }
        const sizes = Array.from(new Set(base.map(p => p.size || 'Standard'))).filter(Boolean).sort();
        return ["All Sizes", ...sizes];
    }, [products, selectedCategory]);

    useEffect(() => {
        if (selectedSize !== "All Sizes" && !availableSizes.includes(selectedSize)) {
            setSelectedSize("All Sizes");
        }
    }, [availableSizes, selectedSize]);

    const filteredProducts = useMemo(() => {
        return products.filter(p => {
            const catMatch = matchesCat(p, selectedCategory);
            const matchesSize = selectedSize === "All Sizes" || p.size === selectedSize;
            const matchesSearch = !search.trim() || (p.name || '').toLowerCase().includes(search.toLowerCase());

            const intel = productQuickIntel[p.id];
            let matchesStock = true;
            if (stockFilter === "Office Stock Only") matchesStock = (p.current_stock_office > 0);
            else if (stockFilter === "Factory Stock Only") matchesStock = (p.current_stock_factory > 0);
            else if (stockFilter === "Cut Stock Only") matchesStock = (p.current_stock_cut > 0);
            else if (stockFilter === "Fast Moving") matchesStock = intel?.tier === 'FAST';
            else if (stockFilter === "Slow / Dead Stock") matchesStock = (intel?.tier === 'SLOW' || intel?.tier === 'DEAD') && (p.current_stock_office + p.current_stock_factory > 0);
            else if (stockFilter === "Stagnant (>60d)") matchesStock = Boolean(intel?.isStagnantOver60);

            return catMatch && matchesSize && matchesSearch && matchesStock;
        }).sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { numeric: true }));
    }, [products, selectedCategory, selectedSize, search, stockFilter, productQuickIntel]);

    return (
        <div className="flex flex-col h-full bg-gray-50/50 p-2 gap-4 animate-in fade-in duration-300">
            {/* Top Mode Switcher: Live Stock Table vs Full Velocity, Aging & Forecast Hub */}
            <div className="bg-white p-3.5 rounded-2xl shadow-sm border border-gray-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 shrink-0">
                <div className="flex items-center gap-2.5">
                    <div className="p-2.5 rounded-xl bg-emerald-100 text-emerald-800">
                        <Package size={20} />
                    </div>
                    <div>
                        <h2 className="text-lg font-black text-gray-900">Inventory Check & Floor Movement</h2>
                        <p className="text-xs font-semibold text-gray-500">
                            Check live Office & Factory stock, movement speed, floor sitting days, paper demand, and 30-day forecasts
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2 bg-gray-100 p-1.5 rounded-xl w-full sm:w-auto">
                    <button
                        type="button"
                        onClick={() => setViewMode('STOCK_TABLE')}
                        className={`flex-1 sm:flex-initial px-4 py-2 rounded-lg text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                            viewMode === 'STOCK_TABLE'
                                ? 'bg-white text-gray-900 shadow-sm'
                                : 'text-gray-600 hover:text-gray-900'
                        }`}
                    >
                        <Package size={15} />
                        <span>1. Live Stock & Floor Sitting Days</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setViewMode('INTELLIGENCE')}
                        className={`flex-1 sm:flex-initial px-4 py-2 rounded-lg text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                            viewMode === 'INTELLIGENCE'
                                ? 'bg-indigo-600 text-white shadow-sm'
                                : 'text-indigo-700 hover:bg-indigo-50'
                        }`}
                    >
                        <TrendingUp size={15} />
                        <span>2. Velocity, Paper Uncut Aging & Demand Forecast</span>
                    </button>
                </div>
            </div>

            {viewMode === 'INTELLIGENCE' ? (
                <div className="flex-1 overflow-y-auto">
                    <InventoryIntelligence products={products} />
                </div>
            ) : (
                <>
                    {/* Header Controls */}
                    <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-200 flex flex-col md:flex-row gap-4 justify-between items-center shrink-0">
                        <div className="relative w-full md:w-96">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                            <input
                                type="text"
                                placeholder="Search items by name, size..."
                                className="w-full pl-10 pr-4 py-2 bg-gray-100 border-none rounded-lg focus:ring-2 focus:ring-blue-500 font-medium"
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                            />
                        </div>

                        <div className="flex flex-col gap-3 w-full md:w-auto">
                            <div className="flex items-center gap-2 overflow-x-auto w-full pb-1 scrollbar-hide">
                                <Filter size={16} className="text-gray-400 mr-2 shrink-0" />
                                {CATEGORIES.map(cat => (
                                    <button
                                        key={cat}
                                        onClick={() => {
                                            setSelectedCategory(cat);
                                            setSelectedSize("All Sizes");
                                        }}
                                        className={`whitespace-nowrap px-4 py-2 rounded-lg text-sm font-bold transition-all ${selectedCategory === cat ? 'bg-blue-600 text-white shadow-md' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                                    >
                                        {cat === "All" ? "All Items" : cat}
                                    </button>
                                ))}
                            </div>

                            <div className="flex items-center gap-2 overflow-x-auto w-full pb-1 scrollbar-hide">
                                <Filter size={16} className="text-gray-400 mr-2 shrink-0" />
                                {availableSizes.map(sz => (
                                    <button
                                        key={sz}
                                        onClick={() => setSelectedSize(sz)}
                                        className={`whitespace-nowrap px-4 py-1 rounded-lg text-xs font-bold transition-all ${selectedSize === sz ? 'bg-gray-800 text-white shadow-sm' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                                    >
                                        {sz}
                                    </button>
                                ))}
                            </div>

                            <div className="flex items-center gap-2 overflow-x-auto w-full pb-1 scrollbar-hide">
                                <Filter size={16} className="text-gray-400 mr-2 shrink-0" />
                                {["All", "Office Stock Only", "Factory Stock Only", "Cut Stock Only", "Fast Moving", "Slow / Dead Stock", "Stagnant (>60d)"].map(sf => (
                                    <button
                                        key={sf}
                                        onClick={() => setStockFilter(sf)}
                                        className={`whitespace-nowrap px-4 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                            stockFilter === sf
                                                ? sf === "Stagnant (>60d)"
                                                    ? 'bg-amber-600 text-white shadow-sm'
                                                    : 'bg-indigo-600 text-white shadow-sm'
                                                : sf === "Stagnant (>60d)"
                                                    ? 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
                                                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                        }`}
                                    >
                                        {sf}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Compact Table View with Velocity & Floor Sitting Days */}
                    <div className="flex-1 bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden flex flex-col">
                        <div className="overflow-x-auto flex-1">
                            <table className="w-full text-sm text-left">
                                <thead className="bg-gray-100 text-xs uppercase text-gray-600 font-bold sticky top-0 z-10 shadow-sm">
                                    <tr>
                                        <th className="px-5 py-4 rounded-tl-xl">Item Name</th>
                                        <th className="px-4 py-4">Size</th>
                                        <th className="px-4 py-4 text-center">Movement Speed & Velocity</th>
                                        <th className="px-4 py-4 text-center text-amber-900 bg-amber-50/80">
                                            <Clock size={14} className="inline mr-1" /> Age Indicator
                                        </th>
                                        <th className="px-5 py-4 text-center text-blue-800 bg-blue-50">
                                            <Store size={14} className="inline mr-1" /> Office Stock & Sitting Days
                                        </th>
                                        <th className="px-5 py-4 text-center text-emerald-800 bg-emerald-50">
                                            <Factory size={14} className="inline mr-1" /> Factory Stock & Sitting Days
                                        </th>
                                        <th className="px-5 py-4 text-center text-orange-800 bg-orange-50">
                                            <Scissors size={14} className="inline mr-1" /> Cut Stock
                                        </th>
                                        <th className="px-5 py-4 text-center rounded-tr-xl text-indigo-800 bg-indigo-50">
                                            <Package size={14} className="inline mr-1" /> Total Stock
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {filteredProducts.length === 0 ? (
                                        <tr>
                                            <td colSpan={8} className="px-6 py-12 text-center text-gray-400 font-medium text-lg">
                                                No products found.
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredProducts.map(p => {
                                            const intel = productQuickIntel[p.id];
                                            const isStagnant60 = Boolean(intel?.isStagnantOver60);
                                            return (
                                                <tr
                                                    key={p.id}
                                                    className={`transition-colors group ${
                                                        isStagnant60
                                                            ? 'bg-amber-50/45 hover:bg-amber-100/50'
                                                            : 'hover:bg-gray-50'
                                                    }`}
                                                >
                                                    <td className="px-5 py-3 font-bold text-gray-900">
                                                        <div className="flex items-center gap-2 flex-wrap">
                                                            <span>{p.name}</span>
                                                            {isSticker(p) && (
                                                                <span className="bg-purple-700 text-white text-[10px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider shadow-xs">
                                                                    🏷️ STICKER
                                                                </span>
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td className="px-4 py-3 font-mono text-gray-500">{p.size}</td>

                                                    {/* Movement Speed & Daily Rate */}
                                                    <td className="px-4 py-3 text-center">
                                                        {intel?.tier === 'FAST' && (
                                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-black bg-emerald-100 text-emerald-900 border border-emerald-300">
                                                                <Flame size={12} className="text-emerald-600" /> FAST ({intel.dailyRate}/d)
                                                            </span>
                                                        )}
                                                        {intel?.tier === 'STEADY' && (
                                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-black bg-blue-100 text-blue-900 border border-blue-300">
                                                                <Zap size={12} className="text-blue-600" /> STEADY ({intel.dailyRate}/d)
                                                            </span>
                                                        )}
                                                        {intel?.tier === 'SLOW' && (
                                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-black bg-amber-100 text-amber-900 border border-amber-300">
                                                                <TrendingDown size={12} className="text-amber-600" /> LOW ({intel.dailyRate}/d)
                                                            </span>
                                                        )}
                                                        {intel?.tier === 'DEAD' && (
                                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-black bg-red-100 text-red-900 border border-red-300">
                                                                <Skull size={12} className="text-red-600" /> DEAD (0/d)
                                                            </span>
                                                        )}
                                                        {(!intel || intel.tier === 'IDLE') && (
                                                            <span className="text-xs text-gray-400 font-semibold">—</span>
                                                        )}
                                                    </td>

                                                    {/* Age Indicator (Batch Days in Stock; >60d Highlighted in Warning Color) */}
                                                    <td className={`px-4 py-3 text-center ${
                                                        isStagnant60
                                                            ? 'bg-amber-100/75 group-hover:bg-amber-100'
                                                            : 'bg-slate-50/40 group-hover:bg-slate-100/50'
                                                    }`}>
                                                        {intel && intel.batchAgeDays !== null ? (
                                                            <div className="flex flex-col items-center gap-0.5">
                                                                {isStagnant60 ? (
                                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono tabular-nums font-black bg-amber-200/90 text-amber-950 border border-amber-500">
                                                                        <AlertTriangle size={12} className="text-amber-800 shrink-0" />
                                                                        <span>{intel.batchAgeDays}d · Stagnant (&gt;60d)</span>
                                                                    </span>
                                                                ) : (
                                                                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono tabular-nums font-black ${
                                                                        intel.batchAgeDays <= 30
                                                                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                                                            : 'bg-slate-100 text-slate-800 border border-slate-200'
                                                                    }`}>
                                                                        <Clock size={11} className="shrink-0" />
                                                                        <span>{intel.batchAgeDays}d in stock</span>
                                                                    </span>
                                                                )}
                                                                <span className={`text-[10px] font-semibold ${isStagnant60 ? 'text-amber-900' : 'text-gray-500'}`}>
                                                                    {intel.batchDateLabel ? `${intel.batchSourceNote}: ${intel.batchDateLabel}` : intel.batchSourceNote}
                                                                </span>
                                                            </div>
                                                        ) : (
                                                            <span className="text-xs text-gray-300 font-mono">—</span>
                                                        )}
                                                    </td>

                                                    <td className="px-5 py-3 text-center bg-blue-50/30 group-hover:bg-blue-50/50">
                                                        <span className={`font-mono font-bold text-lg block ${p.current_stock_office > 0 ? 'text-blue-700' : 'text-gray-300'}`}>
                                                            {p.current_stock_office.toLocaleString()}
                                                        </span>
                                                        {p.current_stock_office > 0 && intel && (
                                                            <span className={`text-[10px] font-black px-1.5 py-0.2 rounded inline-block ${
                                                                intel.officeSittingDays >= 21 ? 'bg-red-100 text-red-800' : 'text-blue-700'
                                                            }`}>
                                                                Sitting: {intel.officeSittingDays}d
                                                            </span>
                                                        )}
                                                    </td>

                                                    <td className="px-5 py-3 text-center bg-emerald-50/30 group-hover:bg-emerald-50/50">
                                                        <span className={`font-mono font-bold text-lg block ${p.current_stock_factory > 0 ? 'text-emerald-700' : 'text-gray-300'}`}>
                                                            {p.current_stock_factory.toLocaleString()}
                                                        </span>
                                                        {p.current_stock_factory > 0 && intel && (
                                                            <span className={`text-[10px] font-black px-1.5 py-0.2 rounded inline-block ${
                                                                intel.factorySittingDays >= 21 ? 'bg-amber-100 text-amber-900' : 'text-emerald-700'
                                                            }`}>
                                                                Sitting: {intel.factorySittingDays}d
                                                            </span>
                                                        )}
                                                    </td>

                                                    <td className="px-5 py-3 text-center bg-orange-50/30 group-hover:bg-orange-50/50">
                                                        <span className={`font-mono font-bold text-lg ${p.current_stock_cut > 0 ? 'text-orange-700' : 'text-gray-300'}`}>
                                                            {p.current_stock_cut.toLocaleString()}
                                                        </span>
                                                    </td>

                                                    <td className="px-5 py-3 text-center bg-indigo-50/30 group-hover:bg-indigo-50/50">
                                                        <span className="font-mono font-black text-lg text-indigo-900">
                                                            {(p.current_stock_office + p.current_stock_factory + p.current_stock_cut + p.current_stock_wip).toLocaleString()}
                                                        </span>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
};

export default InventoryView;
