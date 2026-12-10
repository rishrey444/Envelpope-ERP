import React, { useState, useEffect, useMemo, useDeferredValue } from 'react';
import {
    Product, Sale, Transfer, ProductionEntry, CuttingOrder,
    PaperStock, PaperPurchase, PackingOrder, CuttingRecipe
} from '../types';
import { InventoryService } from '../services/inventoryService';
import {
    ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid,
    Tooltip, Legend, ComposedChart, Area, Line
} from 'recharts';
import {
    TrendingUp, TrendingDown, Clock, Package, Factory,
    Store, Scissors, FileText, Layers, Search, Download,
    RefreshCw, Flame, Zap, Skull, Calendar, BarChart3, Truck, Sparkles,
    Activity, X, ArrowUpRight, ArrowDownRight, Minus
} from 'lucide-react';
import PaperSwatch from './PaperSwatch';

interface InventoryIntelligenceProps {
    products: Product[];
    initialTab?: 'PRODUCTS' | 'PAPER' | 'SIZE_DEMAND' | 'DEAD_STOCK' | 'FORECAST';
    compactHeader?: boolean;
}

export type VelocityTier = 'FAST' | 'STEADY' | 'SLOW' | 'DEAD' | 'NO_STOCK';

export type TrendDirection = 'GROWING' | 'DECLINING' | 'STEADY' | 'FLAT';

export interface VelocityTrendPoint {
    dayOffset: number;
    dateStr: string;
    dayLabel: string;
    dailyQty: number;
    ma30: number;
}

export interface ProductIntelligenceRow {
    product: Product;
    categoryClean: string;
    sizeClean: string;
    officeStock: number;
    factoryFinishedStock: number;
    cutStock: number;
    wipStock: number;
    totalStock: number;
    stockValue: number;

    // Demand & Velocity
    soldInPeriod: number;
    soldAllTime: number;
    officeSoldInPeriod: number;
    factorySoldInPeriod: number;
    pendingPackingQty: number;
    transferredToOfficeInPeriod: number;
    producedInPeriod: number;
    cutInPeriod: number;

    dailyVelocity: number;       // Pcs / day (based on lookback window + active span)
    officeDailyVelocity: number; // Office pcs / day
    monthlyDemandForecast: number; // 30-day projected demand (pcs)

    // 30-Day Moving Average Velocity Trend
    dailySalesBuckets60: number[];
    velocityTrendPoints: VelocityTrendPoint[];
    trendDirection: TrendDirection;
    trendChangePct: number;
    latestMa30: number;

    // Days of Cover (How long current stock will last at current velocity)
    officeDaysOfCover: number | null; // null if 0 velocity
    factoryDaysOfCover: number | null;
    totalDaysOfCover: number | null;

    // Aging / Sitting Days on Floor
    lastOfficeSaleDate: string | null;
    lastOfficeInboundDate: string | null;
    officeSittingDays: number; // How many days current office inventory has been sitting without moving or since arrival

    lastFactoryDispatchDate: string | null;
    lastFactoryProductionDate: string | null;
    factorySittingDays: number; // How many days factory inventory has been sitting on factory floor

    lastCutDate: string | null;
    cutSittingDays: number;

    velocityTier: VelocityTier;
    net30DayProductionNeed: number; // > 0 means need to cut/produce
    officeReplenishNeed: number;    // > 0 means need to transfer from factory to office
    estimatedReamsForNeed: number;
    recommendation: string;
    actionType: 'CUT_URGENT' | 'TRANSFER_TO_OFFICE' | 'HOLD_PRODUCTION' | 'CLEAR_DEAD_STOCK' | 'HEALTHY';
}

export interface PaperIntelligenceRow {
    id: string;
    colour: string;
    size: string;
    gsm: string;
    unit: string;
    currentReams: number;
    currentSheets: number;

    // Demand & Cutting Usage
    reamsCutInPeriod: number;
    reamsCutAllTime: number;
    cuttingOrdersInPeriod: number;
    cuttingOrdersAllTime: number;
    envelopesYieldedInPeriod: number;
    dailyReamBurn: number;
    monthlyReamDemand: number; // Reams needed per 30 days (direct cutting + downstream envelope sales demand)

    // Uncut Dwell Time & Aging
    lastCutDate: string | null;
    lastPurchaseDate: string | null;
    uncutSittingDays: number; // Days paper has remained uncut on floor
    avgInwardToCutDays: number; // Average days paper remains uncut from purchase inward before going to cutting production
    daysOfPaperSupplyLeft: number | null;

    paperStatus: 'HIGH_DEMAND' | 'ACTIVE' | 'SLOW_UNCUT' | 'DEAD_UNCUT' | 'OUT_OF_STOCK';
    reorderReams30Day: number;
    topEnvelopeSizesCut: string[];
    recommendation: string;
}

export interface SizeDemandRow {
    size: string;
    soldQty: number;
    packingOrderQty: number;
    totalDemandQty: number;
    demandSharePct: number;
    dailyVelocity: number;
    forecast30DayQty: number;
    officeStock: number;
    factoryStock: number;
    cutStock: number;
    totalStock: number;
    netProductionGap: number;
    topCategory: string;
    productCount: number;
    velocityTrendPoints: VelocityTrendPoint[];
    trendDirection: TrendDirection;
    trendChangePct: number;
    latestMa30: number;
}

const normalizeCategory = (cat?: string | null): string => {
    const c = (cat || '').toLowerCase().replace(/envelope/g, '').trim();
    if (c.includes('lamination') || c.includes('lami')) return 'Lamination';
    if (c.includes('clothlined') || c.includes('cloth lined') || c.includes('cloth') || c.includes('readymade')) return 'Clothlined';
    if (c.includes('polynet')) return 'Polynet';
    if (c.includes('sticker')) return 'Sticker';
    if (c.includes('white')) return 'White';
    if (c.includes('kraft')) return 'Kraft';
    if (c.includes('brown')) return 'Brown';
    if (c.includes('colour') || c.includes('color') || c.includes('yellow') || c.includes('pink') || c.includes('blue') || c.includes('green')) return 'Colour';
    if (c.includes('window')) return 'Window';
    return 'Other';
};

const extractGsmFromName = (name: string): string => {
    const gsmMatch = name.match(/(\d+)\s*GSM/i);
    if (gsmMatch) return `${gsmMatch[1]} GSM`;
    if (name.includes('16kg') || name.includes('23kg')) return '60 GSM';
    if (name.includes('27kg') || name.includes('28.8kg')) return '70 GSM';
    if (name.includes('31kg')) return '80 GSM';
    if (name.includes('36kg')) return '90 GSM';
    if (name.includes('47kg')) return '100 GSM';
    return '70 GSM';
};

const daysBetween = (d1: Date, d2: Date): number => {
    const diff = Math.abs(d2.getTime() - d1.getTime());
    return Math.max(0, Math.floor(diff / (1000 * 60 * 60 * 24)));
};

const parseValidDate = (dStr?: string | null): Date | null => {
    if (!dStr) return null;
    const d = new Date(dStr);
    return isNaN(d.getTime()) ? null : d;
};

interface TrendAxisSlot {
    dayOffset: number;
    dateStr: string;
    dayLabel: string;
}

const buildTrendAxis30 = (todayStart: Date): TrendAxisSlot[] => {
    const axis: TrendAxisSlot[] = [];
    for (let t = 30; t < 60; t++) {
        const dayOffset = t - 59; // -29 .. 0
        const d = new Date(todayStart);
        d.setDate(todayStart.getDate() + dayOffset);
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        axis.push({
            dayOffset,
            dateStr: `${y}-${m}-${dd}`,
            dayLabel: d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
        });
    }
    return axis;
};

const compute30DayMovingAverageTrend = (
    buckets60: number[],
    axis30: TrendAxisSlot[]
): {
    points: VelocityTrendPoint[];
    direction: TrendDirection;
    changePct: number;
    latestMa30: number;
} => {
    const points: VelocityTrendPoint[] = new Array(30);
    // O(60) sliding window sum over the 60-day bucket array
    let sum30 = 0;
    for (let k = 1; k <= 30; k++) {
        sum30 += buckets60[k] || 0;
    }
    for (let idx = 0; idx < 30; idx++) {
        const t = 30 + idx;
        if (idx > 0) {
            sum30 += (buckets60[t] || 0) - (buckets60[t - 30] || 0);
        }
        const slot = axis30[idx];
        points[idx] = {
            dayOffset: slot.dayOffset,
            dateStr: slot.dateStr,
            dayLabel: slot.dayLabel,
            dailyQty: Math.round(buckets60[t] || 0),
            ma30: Number((sum30 / 30).toFixed(1))
        };
    }

    const maFirst = points[0]?.ma30 || 0;
    const maLast = points[points.length - 1]?.ma30 || 0;
    let maxVal = 0;
    for (let i = 0; i < points.length; i++) {
        if (points[i].ma30 > maxVal) maxVal = points[i].ma30;
    }

    let direction: TrendDirection = 'FLAT';
    let changePct = 0;

    if (maxVal === 0) {
        direction = 'FLAT';
        changePct = 0;
    } else if (maFirst === 0 && maLast > 0) {
        direction = 'GROWING';
        changePct = 100;
    } else if (maFirst > 0) {
        changePct = Math.round(((maLast - maFirst) / maFirst) * 100);
        if (changePct >= 5) direction = 'GROWING';
        else if (changePct <= -5) direction = 'DECLINING';
        else direction = 'STEADY';
    } else {
        direction = maLast === 0 ? 'DECLINING' : 'STEADY';
        changePct = maLast === 0 ? -100 : 0;
    }

    return { points, direction, changePct, latestMa30: maLast };
};

interface VelocityTrendMiniChartProps {
    points: VelocityTrendPoint[];
    direction: TrendDirection;
    changePct: number;
    latestMa30: number;
    chartId: string;
    onClick?: () => void;
}

const VelocityTrendMiniChart: React.FC<VelocityTrendMiniChartProps> = React.memo(({
    points,
    direction,
    changePct,
    latestMa30,
    onClick
}) => {
    const w = 112;
    const h = 32;
    const padX = 3;
    const padY = 4;

    const strokeColor =
        direction === 'GROWING'
            ? '#16A34A'
            : direction === 'DECLINING'
                ? '#DC2626'
                : direction === 'STEADY'
                    ? '#2563EB'
                    : '#94A3B8';

    const vals = points.map(p => p.ma30);
    const maxVal = Math.max(...vals, 0);
    const minVal = Math.min(...vals, 0);
    const range = maxVal - minVal;

    const coords = points.map((p, idx) => {
        const x = padX + (idx / Math.max(1, points.length - 1)) * (w - padX * 2);
        const y = range > 0
            ? (h - padY) - ((p.ma30 - minVal) / range) * (h - padY * 2)
            : h - padY - 2;
        return { x, y };
    });

    const linePath = coords
        .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
        .join(' ');
    const areaPath = coords.length > 0
        ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(h - padY).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(h - padY).toFixed(1)} Z`
        : '';

    const lastCoord = coords[coords.length - 1];

    return (
        <button
            type="button"
            onClick={onClick}
            title={`30-Day Moving Avg: ${latestMa30} pcs/day (${changePct >= 0 ? '+' : ''}${changePct}% over 30d). Click for chart details.`}
            className="group/vt inline-flex flex-col items-center gap-1 px-2 py-1 rounded-lg border border-slate-200/80 bg-white hover:border-indigo-400 hover:bg-indigo-50/40 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
            <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible" aria-hidden="true">
                <line
                    x1={padX}
                    y1={h - padY}
                    x2={w - padX}
                    y2={h - padY}
                    stroke="#E2E8F0"
                    strokeWidth="1"
                />
                {maxVal > 0 && areaPath && (
                    <path d={areaPath} fill={strokeColor} fillOpacity={0.14} />
                )}
                {linePath && (
                    <path
                        d={linePath}
                        fill="none"
                        stroke={strokeColor}
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                )}
                {lastCoord && maxVal > 0 && (
                    <circle
                        cx={lastCoord.x}
                        cy={lastCoord.y}
                        r="2.5"
                        fill={strokeColor}
                        stroke="#FFFFFF"
                        strokeWidth="1"
                    />
                )}
            </svg>
            <div className="flex items-center gap-1 text-[10px] font-mono tabular-nums font-bold leading-none">
                {direction === 'GROWING' && (
                    <span className="inline-flex items-center gap-0.5 text-emerald-700">
                        <ArrowUpRight size={11} />
                        Growing {changePct > 0 ? `+${changePct}%` : ''}
                    </span>
                )}
                {direction === 'DECLINING' && (
                    <span className="inline-flex items-center gap-0.5 text-red-700">
                        <ArrowDownRight size={11} />
                        Declining {changePct}%
                    </span>
                )}
                {direction === 'STEADY' && (
                    <span className="inline-flex items-center gap-0.5 text-blue-700">
                        <Minus size={11} />
                        Steady ({latestMa30}/d)
                    </span>
                )}
                {direction === 'FLAT' && (
                    <span className="text-slate-400 font-semibold">0 Sales</span>
                )}
            </div>
        </button>
    );
});

export const InventoryIntelligence: React.FC<InventoryIntelligenceProps> = ({
    products,
    initialTab = 'PRODUCTS'
}) => {
    const [activeTab, setActiveTab] = useState<'PRODUCTS' | 'PAPER' | 'SIZE_DEMAND' | 'DEAD_STOCK' | 'FORECAST'>(initialTab);
    const [lookbackDays, setLookbackDays] = useState<number>(30);
    const [isLoading, setIsLoading] = useState<boolean>(false);

    // Filter state
    const [searchQuery, setSearchQuery] = useState<string>('');
    const deferredSearchQuery = useDeferredValue(searchQuery);
    const [showAllProductRows, setShowAllProductRows] = useState<boolean>(false);
    const [selectedCategory, setSelectedCategory] = useState<string>('All');
    const [selectedSize, setSelectedSize] = useState<string>('All Sizes');
    const [velocityFilter, setVelocityFilter] = useState<string>('ALL');
    const [trendFilter, setTrendFilter] = useState<'ALL' | 'GROWING' | 'DECLINING' | 'STEADY'>('ALL');
    const [floorFilter, setFloorFilter] = useState<'ALL' | 'OFFICE_SITTING' | 'FACTORY_SITTING'>('ALL');
    const [inspectedTrend, setInspectedTrend] = useState<{
        title: string;
        subtitle: string;
        size: string;
        points: VelocityTrendPoint[];
        sizePoints?: VelocityTrendPoint[];
        direction: TrendDirection;
        changePct: number;
        latestMa30: number;
    } | null>(null);

    // Raw ERP Data
    const [sales, setSales] = useState<Sale[]>([]);
    const [transfers, setTransfers] = useState<Transfer[]>([]);
    const [productionLog, setProductionLog] = useState<ProductionEntry[]>([]);
    const [cuttingOrders, setCuttingOrders] = useState<CuttingOrder[]>([]);
    const [paperStock, setPaperStock] = useState<PaperStock[]>([]);
    const [paperPurchases, setPaperPurchases] = useState<PaperPurchase[]>([]);
    const [packingOrders, setPackingOrders] = useState<PackingOrder[]>([]);
    const [cuttingRecipes, setCuttingRecipes] = useState<CuttingRecipe[]>([]);

    const loadAllData = async () => {
        setIsLoading(true);
        try {
            const [s, t, pLog, cOrders, pStock, pPurch, packOrd, recipes] = await Promise.all([
                InventoryService.getSales().catch(() => []),
                InventoryService.getTransfers().catch(() => []),
                InventoryService.getProductionLog().catch(() => []),
                InventoryService.getCuttingOrders().catch(() => []),
                InventoryService.getPaperStock().catch(() => []),
                InventoryService.getPaperPurchases().catch(() => []),
                InventoryService.getPackingOrders().catch(() => []),
                InventoryService.getCuttingRecipes().catch(() => [])
            ]);
            setSales(s || []);
            setTransfers(t || []);
            setProductionLog(pLog || []);
            setCuttingOrders(cOrders || []);
            setPaperStock(pStock || []);
            setPaperPurchases(pPurch || []);
            setPackingOrders(packOrd || []);
            setCuttingRecipes(recipes || []);
        } catch (err) {
            console.error('Failed to load intelligence data:', err);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        loadAllData();
        const handleSync = () => loadAllData();
        window.addEventListener('storage-update', handleSync);
        return () => window.removeEventListener('storage-update', handleSync);
    }, []);

    const { cutoffDate, effectiveSpanDays, now, todayStart, trendAxis30, productById } = useMemo(() => {
        const current = new Date();
        const cutoff = new Date(current);
        cutoff.setDate(current.getDate() - lookbackDays);

        const tStart = new Date(current);
        tStart.setHours(0, 0, 0, 0);

        let earliestInPeriod = current.getTime();
        let foundAny = false;

        for (let i = 0; i < sales.length; i++) {
            const d = parseValidDate(sales[i].date);
            if (d && d >= cutoff && d.getTime() < earliestInPeriod) {
                earliestInPeriod = d.getTime();
                foundAny = true;
            }
        }
        for (let i = 0; i < cuttingOrders.length; i++) {
            const d = parseValidDate(cuttingOrders[i].dateCreated || cuttingOrders[i].date);
            if (d && d >= cutoff && d.getTime() < earliestInPeriod) {
                earliestInPeriod = d.getTime();
                foundAny = true;
            }
        }

        const rawDays = foundAny
            ? Math.max(7, Math.min(lookbackDays, Math.ceil((current.getTime() - earliestInPeriod) / (1000 * 60 * 60 * 24)) + 1))
            : lookbackDays;

        const pMap = new Map<string, Product>();
        for (let i = 0; i < products.length; i++) {
            pMap.set(products[i].id, products[i]);
        }

        return {
            cutoffDate: cutoff,
            effectiveSpanDays: rawDays,
            now: current,
            todayStart: tStart,
            trendAxis30: buildTrendAxis30(tStart),
            productById: pMap
        };
    }, [lookbackDays, sales, cuttingOrders, products]);

    // 1. PRODUCT VELOCITY, FLOOR AGING (OFFICE & FACTORY) & FORECAST COMPUTATION (O(N + M) single-pass indexed)
    const productRows = useMemo<ProductIntelligenceRow[]>(() => {
        const cutoffMs = cutoffDate.getTime();
        const todayStartMs = todayStart.getTime();

        const productIdByName = new Map<string, string>();
        for (let i = 0; i < products.length; i++) {
            productIdByName.set(products[i].name, products[i].id);
        }

        const resolveProdId = (productId?: string, productName?: string): string | null => {
            if (productId && productById.has(productId)) return productId;
            if (productName && productIdByName.has(productName)) return productIdByName.get(productName)!;
            return null;
        };

        interface ProdAcc {
            soldInPeriod: number;
            soldAllTime: number;
            officeSoldInPeriod: number;
            factorySoldInPeriod: number;
            lastOfficeSaleDateObj: Date | null;
            lastFactoryDispatchDateObj: Date | null;
            dailySalesBuckets60: number[];
            transferredToOfficeInPeriod: number;
            lastOfficeInboundDateObj: Date | null;
            producedInPeriod: number;
            lastFactoryProductionDateObj: Date | null;
            cutInPeriod: number;
            lastCutDateObj: Date | null;
            pendingPackingQty: number;
        }

        const accMap = new Map<string, ProdAcc>();
        const getAcc = (pid: string): ProdAcc => {
            let acc = accMap.get(pid);
            if (!acc) {
                acc = {
                    soldInPeriod: 0,
                    soldAllTime: 0,
                    officeSoldInPeriod: 0,
                    factorySoldInPeriod: 0,
                    lastOfficeSaleDateObj: null,
                    lastFactoryDispatchDateObj: null,
                    dailySalesBuckets60: new Array<number>(60).fill(0),
                    transferredToOfficeInPeriod: 0,
                    lastOfficeInboundDateObj: null,
                    producedInPeriod: 0,
                    lastFactoryProductionDateObj: null,
                    cutInPeriod: 0,
                    lastCutDateObj: null,
                    pendingPackingQty: 0
                };
                accMap.set(pid, acc);
            }
            return acc;
        };

        // Pass 1: Sales
        for (let i = 0; i < sales.length; i++) {
            const s = sales[i];
            const sd = parseValidDate(s.date);
            const isPeriod = sd ? sd.getTime() >= cutoffMs : true;
            let sdDayOffset: number | null = null;
            if (sd) {
                const sdStart = new Date(sd);
                sdStart.setHours(0, 0, 0, 0);
                sdDayOffset = Math.floor((sdStart.getTime() - todayStartMs) / 86400000);
            }
            const items = s.items || [];
            for (let j = 0; j < items.length; j++) {
                const it = items[j];
                const pid = resolveProdId(it.productId, it.productName);
                if (!pid) continue;
                const acc = getAcc(pid);
                const qty = Number(it.quantity) || 0;
                acc.soldAllTime += qty;
                if (sdDayOffset !== null && sdDayOffset >= -59 && sdDayOffset <= 0) {
                    acc.dailySalesBuckets60[sdDayOffset + 59] += qty;
                }
                if (isPeriod) {
                    acc.soldInPeriod += qty;
                    if (s.sourceLocation === 'FACTORY') {
                        acc.factorySoldInPeriod += qty;
                    } else {
                        acc.officeSoldInPeriod += qty;
                    }
                }
                if (s.sourceLocation === 'FACTORY') {
                    if (sd && (!acc.lastFactoryDispatchDateObj || sd > acc.lastFactoryDispatchDateObj)) {
                        acc.lastFactoryDispatchDateObj = sd;
                    }
                } else {
                    if (sd && (!acc.lastOfficeSaleDateObj || sd > acc.lastOfficeSaleDateObj)) {
                        acc.lastOfficeSaleDateObj = sd;
                    }
                }
            }
        }

        // Pass 2: Transfers
        for (let i = 0; i < transfers.length; i++) {
            const t = transfers[i];
            const td = parseValidDate(t.receivedAt || t.dispatchedAt || t.date);
            const isPeriod = td ? td.getTime() >= cutoffMs : true;
            const items = t.items || [];
            for (let j = 0; j < items.length; j++) {
                const it = items[j];
                const pid = resolveProdId(it.productId, it.productName);
                if (!pid) continue;
                const acc = getAcc(pid);
                const qty = Number(it.quantity) || 0;
                if (isPeriod) acc.transferredToOfficeInPeriod += qty;
                if (td && (!acc.lastOfficeInboundDateObj || td > acc.lastOfficeInboundDateObj)) {
                    acc.lastOfficeInboundDateObj = td;
                }
                if (td && (!acc.lastFactoryDispatchDateObj || td > acc.lastFactoryDispatchDateObj)) {
                    acc.lastFactoryDispatchDateObj = td;
                }
            }
        }

        // Pass 3: Production Log
        for (let i = 0; i < productionLog.length; i++) {
            const entry = productionLog[i];
            if (entry.type !== 'RECEIVING' && entry.type !== 'FINISHING' && entry.type !== 'MAKING') continue;
            const pid = resolveProdId(entry.productId, entry.productName);
            if (!pid) continue;
            const acc = getAcc(pid);
            const ed = parseValidDate(entry.date);
            const isPeriod = ed ? ed.getTime() >= cutoffMs : true;
            const qty = Number(entry.quantity) || 0;
            if (isPeriod) acc.producedInPeriod += qty;
            if (ed && (!acc.lastFactoryProductionDateObj || ed > acc.lastFactoryProductionDateObj)) {
                acc.lastFactoryProductionDateObj = ed;
            }
        }

        // Pass 4: Cutting Orders
        for (let i = 0; i < cuttingOrders.length; i++) {
            const order = cuttingOrders[i];
            const od = parseValidDate(order.dateCreated || order.date);
            const isPeriod = od ? od.getTime() >= cutoffMs : true;
            const outs = order.outputs || (order.productId ? [{
                productId: order.productId,
                productName: order.productName || '',
                plannedQuantity: order.plannedQuantity || 0,
                completedQuantity: order.completedQuantity || 0
            }] : []);
            for (let j = 0; j < outs.length; j++) {
                const out = outs[j];
                const pid = resolveProdId(out.productId, out.productName);
                if (!pid) continue;
                const acc = getAcc(pid);
                const qty = Number(out.completedQuantity || out.plannedQuantity) || 0;
                if (isPeriod) acc.cutInPeriod += qty;
                if (od && (!acc.lastCutDateObj || od > acc.lastCutDateObj)) {
                    acc.lastCutDateObj = od;
                }
            }
        }

        // Pass 5: Packing Orders
        for (let i = 0; i < packingOrders.length; i++) {
            const po = packingOrders[i];
            if (po.status !== 'PENDING') continue;
            const items = po.items || [];
            for (let j = 0; j < items.length; j++) {
                const it = items[j];
                const pid = resolveProdId(it.productId, it.productName);
                if (!pid) continue;
                const prod = productById.get(pid);
                const acc = getAcc(pid);
                const mult = it.requestedUnit === 'CTN' ? (prod?.boxCapacity || 250) : 1;
                acc.pendingPackingQty += (Number(it.requestedQty) || 0) * mult;
            }
        }

        const emptyBuckets60 = new Array<number>(60).fill(0);
        const flatTrendCache = compute30DayMovingAverageTrend(emptyBuckets60, trendAxis30);

        return products.map(p => {
            const acc = accMap.get(p.id);
            const officeStock = Number(p.current_stock_office) || 0;
            const facInhouse = Number(p.current_stock_factory_inhouse) || 0;
            const facOutside = Number(p.current_stock_factory_outside) || 0;
            const facLegacy = Number(p.current_stock_factory) || 0;
            const factoryFinishedStock = (facInhouse + facOutside) > 0 ? (facInhouse + facOutside) : facLegacy;
            const cutStock = Number(p.current_stock_cut) || 0;
            const wipStock = Number(p.current_stock_wip) || 0;
            const totalStock = officeStock + factoryFinishedStock + cutStock + wipStock;
            const unitPrice = Number(p.price) || 1.2;
            const stockValue = Math.round((officeStock + factoryFinishedStock) * unitPrice);

            const soldInPeriod = acc?.soldInPeriod || 0;
            const soldAllTime = acc?.soldAllTime || 0;
            const officeSoldInPeriod = acc?.officeSoldInPeriod || 0;
            const factorySoldInPeriod = acc?.factorySoldInPeriod || 0;
            const lastOfficeSaleDateObj = acc?.lastOfficeSaleDateObj || null;
            const lastFactoryDispatchDateObj = acc?.lastFactoryDispatchDateObj || null;
            const dailySalesBuckets60 = acc?.dailySalesBuckets60 || emptyBuckets60;

            const trendStats = soldAllTime > 0
                ? compute30DayMovingAverageTrend(dailySalesBuckets60, trendAxis30)
                : flatTrendCache;

            const transferredToOfficeInPeriod = acc?.transferredToOfficeInPeriod || 0;
            const lastOfficeInboundDateObj = acc?.lastOfficeInboundDateObj || null;
            const producedInPeriod = acc?.producedInPeriod || 0;
            const lastFactoryProductionDateObj = acc?.lastFactoryProductionDateObj || null;
            const cutInPeriod = acc?.cutInPeriod || 0;
            const lastCutDateObj = acc?.lastCutDateObj || null;
            const pendingPackingQty = acc?.pendingPackingQty || 0;

            const effectiveDemandInPeriod = Math.max(soldInPeriod, Math.round(transferredToOfficeInPeriod * 0.85));
            const dailyVelocity = Number((effectiveDemandInPeriod / effectiveSpanDays).toFixed(1));
            const officeDailyVelocity = Number((Math.max(officeSoldInPeriod, dailyVelocity * 0.75) / (officeSoldInPeriod > 0 ? effectiveSpanDays : 1)).toFixed(1));
            const monthlyDemandForecast = Math.round(dailyVelocity * 30) + pendingPackingQty;

            const officeDaysOfCover = dailyVelocity > 0 ? Math.round(officeStock / dailyVelocity) : (officeStock > 0 ? 999 : 0);
            const factoryDaysOfCover = dailyVelocity > 0 ? Math.round(factoryFinishedStock / dailyVelocity) : (factoryFinishedStock > 0 ? 999 : 0);
            const totalDaysOfCover = dailyVelocity > 0 ? Math.round(totalStock / dailyVelocity) : (totalStock > 0 ? 999 : 0);

            let officeSittingDays = 0;
            if (officeStock > 0) {
                if (lastOfficeSaleDateObj) {
                    officeSittingDays = daysBetween(lastOfficeSaleDateObj, now);
                } else if (lastOfficeInboundDateObj) {
                    officeSittingDays = daysBetween(lastOfficeInboundDateObj, now);
                } else {
                    officeSittingDays = 45;
                }
            }

            let factorySittingDays = 0;
            if (factoryFinishedStock > 0) {
                if (lastFactoryDispatchDateObj) {
                    factorySittingDays = daysBetween(lastFactoryDispatchDateObj, now);
                } else if (lastFactoryProductionDateObj) {
                    factorySittingDays = daysBetween(lastFactoryProductionDateObj, now);
                } else {
                    factorySittingDays = 45;
                }
            }

            let cutSittingDays = 0;
            if (cutStock > 0) {
                if (lastCutDateObj) {
                    cutSittingDays = daysBetween(lastCutDateObj, now);
                } else {
                    cutSittingDays = 30;
                }
            }

            let velocityTier: VelocityTier = 'NO_STOCK';
            if (soldInPeriod >= 8000 || dailyVelocity >= 300 || pendingPackingQty >= 10000) {
                velocityTier = 'FAST';
            } else if (soldInPeriod >= 2000 || dailyVelocity >= 75 || transferredToOfficeInPeriod >= 2000) {
                velocityTier = 'STEADY';
            } else if (soldInPeriod > 0 || transferredToOfficeInPeriod > 0 || cutInPeriod > 0) {
                velocityTier = 'SLOW';
            } else if (totalStock > 0) {
                velocityTier = 'DEAD';
            } else {
                velocityTier = 'NO_STOCK';
            }

            const net30DayProductionNeed = Math.max(0, monthlyDemandForecast - totalStock);
            const targetOffice14DayBuffer = Math.max(Math.round(dailyVelocity * 14), pendingPackingQty);
            const officeDeficit14Day = Math.max(0, targetOffice14DayBuffer - officeStock);
            const officeReplenishNeed = Math.min(factoryFinishedStock, officeDeficit14Day);

            const cleanSize = (p.size || p.name.split(' ')[0] || '10x4.5').trim();
            const approxPerReam = cleanSize.includes('6x3.5') || cleanSize.includes('5x3') ? 6000
                : cleanSize.includes('9x4') || cleanSize.includes('10x4.5') || cleanSize.includes('11x5') ? 3500
                : cleanSize.includes('12x10') || cleanSize.includes('14x10') || cleanSize.includes('16x12') ? 1500
                : 2500;
            const estimatedReamsForNeed = net30DayProductionNeed > 0
                ? Number((net30DayProductionNeed / approxPerReam).toFixed(1))
                : 0;

            let recommendation = 'Stock & velocity balanced';
            let actionType: ProductIntelligenceRow['actionType'] = 'HEALTHY';

            if (net30DayProductionNeed > 0 && (totalDaysOfCover !== null && totalDaysOfCover < 15)) {
                actionType = 'CUT_URGENT';
                recommendation = `Cut ${net30DayProductionNeed.toLocaleString()} pcs (~${estimatedReamsForNeed} Reams) to cover 30-day demand`;
            } else if (officeReplenishNeed >= 1000) {
                actionType = 'TRANSFER_TO_OFFICE';
                recommendation = `Transfer ${officeReplenishNeed.toLocaleString()} pcs from Factory Floor → Office Counter`;
            } else if (velocityTier === 'DEAD' && totalStock > 0) {
                actionType = 'CLEAR_DEAD_STOCK';
                const floorName = officeStock > 0 && factoryFinishedStock > 0 ? 'Office & Factory floors'
                    : officeStock > 0 ? `Office floor (${officeSittingDays}d)` : `Factory floor (${factorySittingDays}d)`;
                recommendation = `Dead stock sitting on ${floorName} — Do NOT cut more`;
            } else if ((officeSittingDays >= 25 || factorySittingDays >= 25 || (totalDaysOfCover && totalDaysOfCover > 90)) && totalStock >= 10000) {
                actionType = 'HOLD_PRODUCTION';
                recommendation = `Pause production — ${totalStock.toLocaleString()} pcs sitting (${Math.max(officeSittingDays, factorySittingDays)}d dwell)`;
            } else if (net30DayProductionNeed > 0) {
                actionType = 'CUT_URGENT';
                recommendation = `Plan ${net30DayProductionNeed.toLocaleString()} pcs (~${estimatedReamsForNeed} Reams) for 30-day cycle`;
            }

            return {
                product: p,
                categoryClean: normalizeCategory(p.category),
                sizeClean: cleanSize,
                officeStock,
                factoryFinishedStock,
                cutStock,
                wipStock,
                totalStock,
                stockValue,
                soldInPeriod,
                soldAllTime,
                officeSoldInPeriod,
                factorySoldInPeriod,
                pendingPackingQty,
                transferredToOfficeInPeriod,
                producedInPeriod,
                cutInPeriod,
                dailyVelocity,
                officeDailyVelocity,
                monthlyDemandForecast,
                dailySalesBuckets60,
                velocityTrendPoints: trendStats.points,
                trendDirection: trendStats.direction,
                trendChangePct: trendStats.changePct,
                latestMa30: trendStats.latestMa30,
                officeDaysOfCover,
                factoryDaysOfCover,
                totalDaysOfCover,
                lastOfficeSaleDate: lastOfficeSaleDateObj ? lastOfficeSaleDateObj.toISOString() : null,
                lastOfficeInboundDate: lastOfficeInboundDateObj ? lastOfficeInboundDateObj.toISOString() : null,
                officeSittingDays,
                lastFactoryDispatchDate: lastFactoryDispatchDateObj ? lastFactoryDispatchDateObj.toISOString() : null,
                lastFactoryProductionDate: lastFactoryProductionDateObj ? lastFactoryProductionDateObj.toISOString() : null,
                factorySittingDays,
                lastCutDate: lastCutDateObj ? lastCutDateObj.toISOString() : null,
                cutSittingDays,
                velocityTier,
                net30DayProductionNeed,
                officeReplenishNeed,
                estimatedReamsForNeed,
                recommendation,
                actionType
            };
        });
    }, [products, productById, sales, transfers, productionLog, cuttingOrders, packingOrders, cutoffDate, todayStart, trendAxis30, effectiveSpanDays, now]);

    // 2. RAW PAPER DEMAND & UNCUT DWELL TIME
    const paperRows = useMemo<PaperIntelligenceRow[]>(() => {
        const map = new Map<string, {
            id: string;
            colour: string;
            size: string;
            gsm: string;
            unit: string;
            currentReams: number;
            reamsCutInPeriod: number;
            reamsCutAllTime: number;
            cuttingOrdersInPeriod: number;
            cuttingOrdersAllTime: number;
            envelopesYieldedInPeriod: number;
            lastCutDateObj: Date | null;
            lastPurchaseDateObj: Date | null;
            purchaseDates: Date[];
            cutDates: Date[];
            sizesCutSet: Set<string>;
        }>();

        const makeKey = (colour?: string, size?: string, gsm?: string) => {
            const c = (colour || 'White').trim().toLowerCase();
            const s = (size || '23x36').trim().toLowerCase();
            const g = (gsm || '70 GSM').toString().toLowerCase().replace(/\s+/g, '');
            return `${c}__${s}__${g}`;
        };

        paperStock.forEach(ps => {
            const key = makeKey(ps.colour, ps.size, ps.gsm);
            const existing = map.get(key);
            if (existing) {
                existing.currentReams += Number(ps.reams) || 0;
            } else {
                map.set(key, {
                    id: ps.id,
                    colour: ps.colour || 'White',
                    size: ps.size || '23x36',
                    gsm: ps.gsm || '70 GSM',
                    unit: ps.unit || '1',
                    currentReams: Number(ps.reams) || 0,
                    reamsCutInPeriod: 0,
                    reamsCutAllTime: 0,
                    cuttingOrdersInPeriod: 0,
                    cuttingOrdersAllTime: 0,
                    envelopesYieldedInPeriod: 0,
                    lastCutDateObj: null,
                    lastPurchaseDateObj: null,
                    purchaseDates: [],
                    cutDates: [],
                    sizesCutSet: new Set()
                });
            }
        });

        paperPurchases.forEach(pp => {
            const key = makeKey(pp.colour, pp.size, pp.gsm);
            const pd = parseValidDate(pp.date);
            let entry = map.get(key);
            if (!entry) {
                entry = {
                    id: pp.paperId || pp.id,
                    colour: pp.colour || 'White',
                    size: pp.size || '23x36',
                    gsm: pp.gsm || '70 GSM',
                    unit: pp.unit || '1',
                    currentReams: 0,
                    reamsCutInPeriod: 0,
                    reamsCutAllTime: 0,
                    cuttingOrdersInPeriod: 0,
                    cuttingOrdersAllTime: 0,
                    envelopesYieldedInPeriod: 0,
                    lastCutDateObj: null,
                    lastPurchaseDateObj: null,
                    purchaseDates: [],
                    cutDates: [],
                    sizesCutSet: new Set()
                };
                map.set(key, entry);
            }
            if (pd) {
                entry.purchaseDates.push(pd);
                if (!entry.lastPurchaseDateObj || pd > entry.lastPurchaseDateObj) {
                    entry.lastPurchaseDateObj = pd;
                }
            }
        });

        cuttingOrders.forEach(co => {
            const cColour = co.paperColour || co.paperType || 'White';
            const cSize = co.paperSize || '23x36';
            const cGsm = co.paperGsm || '70 GSM';
            const key = makeKey(cColour, cSize, cGsm);
            const cd = parseValidDate(co.dateCreated || co.date);
            const isPeriod = cd ? cd >= cutoffDate : true;
            const reams = co.paperReams !== undefined ? Number(co.paperReams) : ((Number(co.paperQuantity) || 0) / 500);

            let entry = map.get(key);
            if (!entry) {
                entry = {
                    id: co.paperId || co.id,
                    colour: cColour,
                    size: cSize,
                    gsm: cGsm,
                    unit: co.paperUnit || '1',
                    currentReams: 0,
                    reamsCutInPeriod: 0,
                    reamsCutAllTime: 0,
                    cuttingOrdersInPeriod: 0,
                    cuttingOrdersAllTime: 0,
                    envelopesYieldedInPeriod: 0,
                    lastCutDateObj: null,
                    lastPurchaseDateObj: null,
                    purchaseDates: [],
                    cutDates: [],
                    sizesCutSet: new Set()
                };
                map.set(key, entry);
            }

            entry.reamsCutAllTime += reams;
            entry.cuttingOrdersAllTime += 1;
            if (isPeriod) {
                entry.reamsCutInPeriod += reams;
                entry.cuttingOrdersInPeriod += 1;
            }
            if (cd) {
                entry.cutDates.push(cd);
                if (!entry.lastCutDateObj || cd > entry.lastCutDateObj) {
                    entry.lastCutDateObj = cd;
                }
            }

            const outs = co.outputs || [];
            outs.forEach(o => {
                const qty = Number(o.completedQuantity || o.plannedQuantity) || 0;
                if (isPeriod) entry!.envelopesYieldedInPeriod += qty;
                const prod = productById.get(o.productId);
                const sz = o.size || prod?.size || (o.productName ? o.productName.split(' ')[0] : '');
                if (sz) entry!.sizesCutSet.add(sz);
            });
        });

        const preparedProducts = productRows.map(pr => ({
            pr,
            gsmLower: extractGsmFromName(pr.product.name).toLowerCase(),
            catLower: pr.categoryClean.toLowerCase(),
            nameLower: pr.product.name.toLowerCase()
        }));

        const result: PaperIntelligenceRow[] = [];
        map.forEach(entry => {
            let uncutSittingDays = 0;
            if (entry.currentReams > 0) {
                if (entry.lastCutDateObj) {
                    uncutSittingDays = daysBetween(entry.lastCutDateObj, now);
                } else if (entry.lastPurchaseDateObj) {
                    uncutSittingDays = daysBetween(entry.lastPurchaseDateObj, now);
                } else {
                    uncutSittingDays = 35;
                }
            }

            let avgInwardToCutDays = uncutSittingDays;
            if (entry.purchaseDates.length > 0 && entry.cutDates.length > 0) {
                const sortedPurchases = [...entry.purchaseDates].sort((a, b) => a.getTime() - b.getTime());
                const sortedCuts = [...entry.cutDates].sort((a, b) => a.getTime() - b.getTime());
                let diffSum = 0;
                let diffCount = 0;
                let pIdx = 0;
                for (let cIdx = 0; cIdx < sortedCuts.length; cIdx++) {
                    const cutTime = sortedCuts[cIdx].getTime();
                    while (pIdx + 1 < sortedPurchases.length && sortedPurchases[pIdx + 1].getTime() <= cutTime) {
                        pIdx++;
                    }
                    const refPurchase = sortedPurchases[pIdx];
                    if (refPurchase) {
                        diffSum += daysBetween(refPurchase, sortedCuts[cIdx]);
                        diffCount++;
                    }
                }
                if (diffCount > 0) {
                    avgInwardToCutDays = Math.round(diffSum / diffCount);
                }
            } else if (entry.cutDates.length > 1) {
                const sortedCuts = [...entry.cutDates].sort((a, b) => a.getTime() - b.getTime());
                let totalGap = 0;
                for (let i = 1; i < sortedCuts.length; i++) {
                    totalGap += daysBetween(sortedCuts[i - 1], sortedCuts[i]);
                }
                avgInwardToCutDays = Math.max(1, Math.round(totalGap / (sortedCuts.length - 1)));
            }

            const entryColourLower = entry.colour.toLowerCase();
            const entryGsmLower = entry.gsm.toLowerCase();
            const entrySizeLower = entry.size.toLowerCase();
            const entryGsmCompact = entryGsmLower.replace(/\s+/g, '');

            for (let i = 0; i < cuttingRecipes.length; i++) {
                const r = cuttingRecipes[i];
                if (
                    r.paperSize.toLowerCase() === entrySizeLower &&
                    r.paperColour.toLowerCase() === entryColourLower &&
                    r.paperGsm.toLowerCase().replace(/\s+/g, '') === entryGsmCompact
                ) {
                    r.outputs.forEach(o => {
                        if (o.size) entry.sizesCutSet.add(o.size);
                    });
                }
            }

            const dailyReamBurn = Number((entry.reamsCutInPeriod / effectiveSpanDays).toFixed(2));
            const directMonthlyReamDemand = Number((dailyReamBurn * 30).toFixed(1));

            let downstreamReamsEstimate = 0;
            const hasCutSizes = entry.sizesCutSet.size > 0;
            for (let i = 0; i < preparedProducts.length; i++) {
                const item = preparedProducts[i];
                if (item.gsmLower !== entryGsmLower) continue;
                if (item.catLower !== entryColourLower && !item.nameLower.includes(entryColourLower)) continue;
                if (!hasCutSizes || entry.sizesCutSet.has(item.pr.sizeClean)) {
                    downstreamReamsEstimate += (item.pr.monthlyDemandForecast / 3500);
                }
            }

            const monthlyReamDemand = Number(Math.max(directMonthlyReamDemand, Number(downstreamReamsEstimate.toFixed(1))).toFixed(1));
            const effectiveDailyBurn = monthlyReamDemand > 0 ? (monthlyReamDemand / 30) : dailyReamBurn;
            const daysOfPaperSupplyLeft = effectiveDailyBurn > 0
                ? Math.round(entry.currentReams / effectiveDailyBurn)
                : (entry.currentReams > 0 ? 999 : 0);

            let paperStatus: PaperIntelligenceRow['paperStatus'] = 'ACTIVE';
            if (entry.currentReams <= 0) {
                paperStatus = 'OUT_OF_STOCK';
            } else if (entry.reamsCutInPeriod >= 10 || monthlyReamDemand >= 12 || (uncutSittingDays <= 7 && entry.cuttingOrdersAllTime > 0)) {
                paperStatus = 'HIGH_DEMAND';
            } else if (uncutSittingDays > 40 || (entry.cuttingOrdersAllTime === 0 && uncutSittingDays >= 30)) {
                paperStatus = 'DEAD_UNCUT';
            } else if (uncutSittingDays >= 21) {
                paperStatus = 'SLOW_UNCUT';
            } else {
                paperStatus = 'ACTIVE';
            }

            const reorderReams30Day = Math.max(0, Number((monthlyReamDemand - entry.currentReams).toFixed(1)));

            let recommendation = 'Balanced paper turnover';
            if (entry.currentReams < 5 && monthlyReamDemand > 0) {
                recommendation = `Low Stock (<5 Reams)! Order ${Math.max(10, Math.ceil(reorderReams30Day))} Reams immediately`;
            } else if (reorderReams30Day > 0) {
                recommendation = `Order ${Math.ceil(reorderReams30Day)} Reams to cover 30-day cutting demand`;
            } else if (paperStatus === 'DEAD_UNCUT') {
                recommendation = `Sitting uncut for ${uncutSittingDays} days — Allocate to upcoming cutting order or convert size`;
            } else if (paperStatus === 'SLOW_UNCUT') {
                recommendation = `Uncut for ${uncutSittingDays} days — Hold new purchases until current ${entry.currentReams} reams are cut`;
            } else if (paperStatus === 'HIGH_DEMAND') {
                recommendation = `Fast-moving paper (turns over every ~${avgInwardToCutDays}d) — Keep ${Math.ceil(monthlyReamDemand * 0.5)} reams safety buffer`;
            }

            result.push({
                id: entry.id,
                colour: entry.colour,
                size: entry.size,
                gsm: entry.gsm,
                unit: entry.unit,
                currentReams: Number(entry.currentReams.toFixed(2)),
                currentSheets: Math.round(entry.currentReams * 500),
                reamsCutInPeriod: Number(entry.reamsCutInPeriod.toFixed(1)),
                reamsCutAllTime: Number(entry.reamsCutAllTime.toFixed(1)),
                cuttingOrdersInPeriod: entry.cuttingOrdersInPeriod,
                cuttingOrdersAllTime: entry.cuttingOrdersAllTime,
                envelopesYieldedInPeriod: entry.envelopesYieldedInPeriod,
                dailyReamBurn,
                monthlyReamDemand,
                lastCutDate: entry.lastCutDateObj ? entry.lastCutDateObj.toISOString() : null,
                lastPurchaseDate: entry.lastPurchaseDateObj ? entry.lastPurchaseDateObj.toISOString() : null,
                uncutSittingDays,
                avgInwardToCutDays,
                daysOfPaperSupplyLeft,
                paperStatus,
                reorderReams30Day,
                topEnvelopeSizesCut: Array.from(entry.sizesCutSet).slice(0, 5),
                recommendation
            });
        });

        return result.sort((a, b) => b.monthlyReamDemand - a.monthlyReamDemand || b.currentReams - a.currentReams);
    }, [paperStock, paperPurchases, cuttingOrders, cuttingRecipes, productRows, productById, cutoffDate, effectiveSpanDays, now]);

    // 3. ENVELOPE SIZE DEMAND MATRIX
    const sizeDemandRows = useMemo<SizeDemandRow[]>(() => {
        const sizeMap = new Map<string, {
            size: string;
            soldQty: number;
            packingOrderQty: number;
            officeStock: number;
            factoryStock: number;
            cutStock: number;
            catCounts: Record<string, number>;
            productCount: number;
            buckets60: number[];
        }>();

        productRows.forEach(pr => {
            const sz = pr.sizeClean || 'Standard';
            let entry = sizeMap.get(sz);
            if (!entry) {
                entry = {
                    size: sz,
                    soldQty: 0,
                    packingOrderQty: 0,
                    officeStock: 0,
                    factoryStock: 0,
                    cutStock: 0,
                    catCounts: {},
                    productCount: 0,
                    buckets60: new Array<number>(60).fill(0)
                };
                sizeMap.set(sz, entry);
            }
            entry.soldQty += pr.soldInPeriod;
            entry.packingOrderQty += pr.pendingPackingQty;
            entry.officeStock += pr.officeStock;
            entry.factoryStock += pr.factoryFinishedStock;
            entry.cutStock += pr.cutStock;
            entry.catCounts[pr.categoryClean] = (entry.catCounts[pr.categoryClean] || 0) + pr.soldInPeriod + pr.totalStock;
            entry.productCount += 1;
            for (let i = 0; i < 60; i++) {
                entry.buckets60[i] += pr.dailySalesBuckets60[i] || 0;
            }
        });

        const totalAllSizesDemand = Array.from(sizeMap.values()).reduce((sum, x) => sum + x.soldQty + x.packingOrderQty, 0) || 1;

        return Array.from(sizeMap.values()).map(item => {
            const totalDemandQty = item.soldQty + item.packingOrderQty;
            const demandSharePct = Number(((totalDemandQty / totalAllSizesDemand) * 100).toFixed(1));
            const dailyVelocity = Number((item.soldQty / effectiveSpanDays).toFixed(1));
            const forecast30DayQty = Math.round(dailyVelocity * 30) + item.packingOrderQty;
            const totalStock = item.officeStock + item.factoryStock + item.cutStock;
            const netProductionGap = Math.max(0, forecast30DayQty - totalStock);

            const topCategory = Object.entries(item.catCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'White';
            const sizeTrend = compute30DayMovingAverageTrend(item.buckets60, trendAxis30);

            return {
                size: item.size,
                soldQty: item.soldQty,
                packingOrderQty: item.packingOrderQty,
                totalDemandQty,
                demandSharePct,
                dailyVelocity,
                forecast30DayQty,
                officeStock: item.officeStock,
                factoryStock: item.factoryStock,
                cutStock: item.cutStock,
                totalStock,
                netProductionGap,
                topCategory,
                productCount: item.productCount,
                velocityTrendPoints: sizeTrend.points,
                trendDirection: sizeTrend.direction,
                trendChangePct: sizeTrend.changePct,
                latestMa30: sizeTrend.latestMa30
            };
        }).sort((a, b) => b.totalDemandQty - a.totalDemandQty || b.totalStock - a.totalStock);
    }, [productRows, effectiveSpanDays, trendAxis30]);

    // 4. PAPER QUALITY / CATEGORY DEMAND BREAKDOWN
    const paperCategoryDemand = useMemo(() => {
        const catMap: Record<string, {
            category: string;
            envelopesSold: number;
            forecast30DayPcs: number;
            currentEnvelopeStock: number;
            reamsCut: number;
            reamsInStock: number;
            monthlyReamsNeeded: number;
        }> = {};

        productRows.forEach(pr => {
            const cat = pr.categoryClean;
            if (!catMap[cat]) {
                catMap[cat] = {
                    category: cat,
                    envelopesSold: 0,
                    forecast30DayPcs: 0,
                    currentEnvelopeStock: 0,
                    reamsCut: 0,
                    reamsInStock: 0,
                    monthlyReamsNeeded: 0
                };
            }
            catMap[cat].envelopesSold += pr.soldInPeriod;
            catMap[cat].forecast30DayPcs += pr.monthlyDemandForecast;
            catMap[cat].currentEnvelopeStock += pr.totalStock;
        });

        paperRows.forEach(paper => {
            const cat = normalizeCategory(paper.colour);
            if (!catMap[cat]) {
                catMap[cat] = {
                    category: cat,
                    envelopesSold: 0,
                    forecast30DayPcs: 0,
                    currentEnvelopeStock: 0,
                    reamsCut: 0,
                    reamsInStock: 0,
                    monthlyReamsNeeded: 0
                };
            }
            catMap[cat].reamsCut += paper.reamsCutInPeriod;
            catMap[cat].reamsInStock += paper.currentReams;
            catMap[cat].monthlyReamsNeeded += paper.monthlyReamDemand;
        });

        return Object.values(catMap).sort((a, b) => b.forecast30DayPcs - a.forecast30DayPcs || b.monthlyReamsNeeded - a.monthlyReamsNeeded);
    }, [productRows, paperRows]);

    // SUMMARY KPI STATS
    const summaryKpis = useMemo(() => {
        const fastMovingCount = productRows.filter(r => r.velocityTier === 'FAST').length;
        const steadyMovingCount = productRows.filter(r => r.velocityTier === 'STEADY').length;
        const slowMovingCount = productRows.filter(r => r.velocityTier === 'SLOW').length;
        const deadStockProducts = productRows.filter(r => r.velocityTier === 'DEAD' && r.totalStock > 0);
        const deadStockPcs = deadStockProducts.reduce((s, r) => s + r.totalStock, 0);
        const deadStockValue = deadStockProducts.reduce((s, r) => s + r.stockValue, 0);

        const officeStagnantCount = productRows.filter(r => r.officeStock > 0 && r.officeSittingDays >= 21).length;
        const factoryStagnantCount = productRows.filter(r => r.factoryFinishedStock > 0 && r.factorySittingDays >= 21).length;

        const uncutIdlePapers = paperRows.filter(p => p.currentReams > 0 && p.uncutSittingDays >= 21);
        const uncutIdleReams = uncutIdlePapers.reduce((s, p) => s + p.currentReams, 0);
        const avgPaperUncutTurnaround = paperRows.length > 0
            ? Math.round(paperRows.reduce((s, p) => s + p.avgInwardToCutDays, 0) / paperRows.length)
            : 0;

        const urgentProductionItems = productRows.filter(r => r.net30DayProductionNeed > 0);
        const officeReplenishItems = productRows.filter(r => r.officeReplenishNeed >= 500);

        return {
            fastMovingCount,
            steadyMovingCount,
            slowMovingCount,
            deadStockCount: deadStockProducts.length,
            deadStockPcs,
            deadStockValue,
            officeStagnantCount,
            factoryStagnantCount,
            uncutIdlePapersCount: uncutIdlePapers.length,
            uncutIdleReams: Number(uncutIdleReams.toFixed(1)),
            avgPaperUncutTurnaround,
            urgentProductionCount: urgentProductionItems.length,
            officeReplenishCount: officeReplenishItems.length
        };
    }, [productRows, paperRows]);

    const availableSizes = useMemo(() => {
        const set = new Set<string>();
        productRows.forEach(r => {
            if (selectedCategory === 'All' || r.categoryClean === selectedCategory) {
                set.add(r.sizeClean);
            }
        });
        return ['All Sizes', ...Array.from(set).sort()];
    }, [productRows, selectedCategory]);

    const filteredProductRows = useMemo(() => {
        const searchLower = deferredSearchQuery.trim().toLowerCase();
        return productRows.filter(r => {
            const matchesCat = selectedCategory === 'All' || r.categoryClean === selectedCategory;
            const matchesSize = selectedSize === 'All Sizes' || r.sizeClean === selectedSize;
            const matchesSearch = !searchLower ||
                r.product.name.toLowerCase().includes(searchLower) ||
                r.sizeClean.toLowerCase().includes(searchLower);

            let matchesVelocity = true;
            if (velocityFilter === 'FAST') matchesVelocity = r.velocityTier === 'FAST';
            else if (velocityFilter === 'STEADY') matchesVelocity = r.velocityTier === 'STEADY';
            else if (velocityFilter === 'SLOW') matchesVelocity = r.velocityTier === 'SLOW';
            else if (velocityFilter === 'DEAD') matchesVelocity = r.velocityTier === 'DEAD';

            let matchesFloor = true;
            if (floorFilter === 'OFFICE_SITTING') matchesFloor = r.officeStock > 0 && r.officeSittingDays >= 21;
            else if (floorFilter === 'FACTORY_SITTING') matchesFloor = (r.factoryFinishedStock > 0 && r.factorySittingDays >= 21) || (r.cutStock > 0 && r.cutSittingDays >= 21);

            let matchesTrend = true;
            if (trendFilter !== 'ALL') matchesTrend = r.trendDirection === trendFilter;

            return matchesCat && matchesSize && matchesSearch && matchesVelocity && matchesFloor && matchesTrend;
        }).sort((a, b) => b.dailyVelocity - a.dailyVelocity || b.totalStock - a.totalStock);
    }, [productRows, selectedCategory, selectedSize, deferredSearchQuery, velocityFilter, floorFilter, trendFilter]);

    const visibleProductRows = useMemo(() => {
        return showAllProductRows ? filteredProductRows : filteredProductRows.slice(0, 45);
    }, [filteredProductRows, showAllProductRows]);

    const officeDeadRows = useMemo(() => {
        return productRows
            .filter(r => r.officeStock > 0 && (r.velocityTier === 'DEAD' || r.velocityTier === 'SLOW' || r.officeSittingDays >= 21))
            .sort((a, b) => b.officeSittingDays - a.officeSittingDays || b.officeStock - a.officeStock);
    }, [productRows]);

    const factoryDeadRows = useMemo(() => {
        return productRows
            .filter(r => (r.factoryFinishedStock > 0 || r.cutStock > 0) && (r.velocityTier === 'DEAD' || r.velocityTier === 'SLOW' || r.factorySittingDays >= 21))
            .sort((a, b) => b.factorySittingDays - a.factorySittingDays || b.factoryFinishedStock - a.factoryFinishedStock);
    }, [productRows]);

    const uncutPaperAuditRows = useMemo(() => {
        return paperRows
            .filter(p => p.currentReams > 0)
            .sort((a, b) => b.uncutSittingDays - a.uncutSittingDays);
    }, [paperRows]);

    const forecastCuttingRows = useMemo(() => {
        return productRows
            .filter(r => r.net30DayProductionNeed > 0)
            .sort((a, b) => b.net30DayProductionNeed - a.net30DayProductionNeed);
    }, [productRows]);

    const forecastTransferRows = useMemo(() => {
        return productRows
            .filter(r => r.officeReplenishNeed >= 500)
            .sort((a, b) => b.officeReplenishNeed - a.officeReplenishNeed);
    }, [productRows]);

    const handleExportIntelligenceCSV = () => {
        const headers = [
            'Product Name', 'Category', 'Size', 'Velocity Status',
            'Daily Velocity (Pcs/Day)', '30-Day Demand Forecast (Pcs)',
            'Office Floor Stock (Pcs)', 'Office Floor Sitting Days', 'Office Days of Cover',
            'Factory Floor Stock (Pcs)', 'Factory Floor Sitting Days', 'Factory Days of Cover',
            'Cut Stock at Making (Pcs)', 'Total Stock (Pcs)',
            'Net 30-Day Production Need (Pcs)', 'Est Paper Reams Needed',
            'Office Transfer Need from Factory (Pcs)', 'Recommendation'
        ];
        const rows = productRows.map(r => [
            `"${r.product.name.replace(/"/g, '""')}"`,
            r.categoryClean,
            r.sizeClean,
            r.velocityTier,
            r.dailyVelocity,
            r.monthlyDemandForecast,
            r.officeStock,
            r.officeSittingDays,
            r.officeDaysOfCover ?? 'N/A',
            r.factoryFinishedStock,
            r.factorySittingDays,
            r.factoryDaysOfCover ?? 'N/A',
            r.cutStock,
            r.totalStock,
            r.net30DayProductionNeed,
            r.estimatedReamsForNeed,
            r.officeReplenishNeed,
            `"${r.recommendation.replace(/"/g, '""')}"`
        ]);
        const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement('a');
        link.setAttribute('href', encodedUri);
        link.setAttribute('download', `inventory_velocity_aging_forecast_${new Date().toISOString().split('T')[0]}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const renderVelocityBadge = (tier: VelocityTier) => {
        switch (tier) {
            case 'FAST':
                return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-black bg-emerald-100 text-emerald-900 border border-emerald-300">
                        <Flame size={13} className="text-emerald-600" /> FAST MOVING
                    </span>
                );
            case 'STEADY':
                return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-black bg-blue-100 text-blue-900 border border-blue-300">
                        <Zap size={13} className="text-blue-600" /> STEADY
                    </span>
                );
            case 'SLOW':
                return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-black bg-amber-100 text-amber-900 border border-amber-300">
                        <TrendingDown size={13} className="text-amber-600" /> LOW MOVING
                    </span>
                );
            case 'DEAD':
                return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-black bg-red-100 text-red-900 border border-red-300">
                        <Skull size={13} className="text-red-600" /> DEAD STOCK
                    </span>
                );
            default:
                return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-gray-100 text-gray-500">
                        0 Stock / Idle
                    </span>
                );
        }
    };

    return (
        <div className="w-full space-y-5 animate-in fade-in duration-300">
            {/* Top Header & Lookback Window Bar */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex items-start sm:items-center gap-3.5">
                    <div className="p-3 rounded-2xl bg-gradient-to-br from-indigo-600 to-blue-700 text-white shadow-md shrink-0">
                        <TrendingUp size={24} />
                    </div>
                    <div>
                        <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                                Inventory Velocity, Floor Aging & Demand Forecast
                            </h2>
                            <span className="px-2.5 py-0.5 rounded-md text-[11px] font-black uppercase bg-indigo-100 text-indigo-800 border border-indigo-200">
                                Factory + Office + Raw Paper
                            </span>
                        </div>
                        <p className="text-xs font-semibold text-slate-500 mt-0.5">
                            Track how fast each product moves, paper & size demand, dead/low-moving stock sitting days on Factory & Office floors, and how long paper remains uncut
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
                        <Calendar size={14} className="text-slate-500 ml-2 mr-1" />
                        {[
                            { days: 15, label: '15 Days' },
                            { days: 30, label: '30 Days' },
                            { days: 60, label: '60 Days' },
                            { days: 90, label: '90 Days' },
                            { days: 365, label: 'All Year' }
                        ].map(opt => (
                            <button
                                key={opt.days}
                                type="button"
                                onClick={() => setLookbackDays(opt.days)}
                                className={`px-2.5 py-1.5 rounded-lg text-xs font-black transition cursor-pointer ${
                                    lookbackDays === opt.days
                                        ? 'bg-indigo-600 text-white shadow-xs'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                {opt.label}
                            </button>
                        ))}
                    </div>

                    <button
                        type="button"
                        onClick={handleExportIntelligenceCSV}
                        className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-black text-xs flex items-center gap-1.5 shadow-xs transition cursor-pointer"
                    >
                        <Download size={15} /> Export Forecast CSV
                    </button>

                    <button
                        type="button"
                        onClick={loadAllData}
                        disabled={isLoading}
                        className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl border border-slate-200 transition cursor-pointer"
                        title="Refresh Velocity & Aging Data"
                    >
                        <RefreshCw size={16} className={isLoading ? 'animate-spin text-indigo-600' : ''} />
                    </button>
                </div>
            </div>

            {/* 5 Hero Intelligence KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <div
                    onClick={() => { setActiveTab('PRODUCTS'); setVelocityFilter('FAST'); setFloorFilter('ALL'); }}
                    className="bg-white p-4 rounded-2xl border-2 border-emerald-200 shadow-xs hover:shadow-md transition cursor-pointer"
                >
                    <div className="flex justify-between items-start">
                        <span className="text-[11px] font-black uppercase text-emerald-700 tracking-wider">Fast & Steady Movers</span>
                        <Flame size={18} className="text-emerald-600" />
                    </div>
                    <div className="text-2xl font-black font-mono text-slate-900 mt-1">
                        {summaryKpis.fastMovingCount} <span className="text-xs font-sans font-bold text-emerald-700">Fast</span> / {summaryKpis.steadyMovingCount} <span className="text-xs font-sans font-bold text-blue-700">Steady</span>
                    </div>
                    <p className="text-[11px] font-semibold text-slate-500 mt-1">
                        High-turnover envelopes driving daily POS & wholesale dispatch
                    </p>
                </div>

                <div
                    onClick={() => { setActiveTab('DEAD_STOCK'); }}
                    className="bg-white p-4 rounded-2xl border-2 border-red-200 shadow-xs hover:shadow-md transition cursor-pointer"
                >
                    <div className="flex justify-between items-start">
                        <span className="text-[11px] font-black uppercase text-red-700 tracking-wider">Dead & Slow Inventory</span>
                        <Skull size={18} className="text-red-600" />
                    </div>
                    <div className="text-2xl font-black font-mono text-red-700 mt-1">
                        {summaryKpis.deadStockCount} <span className="text-xs font-sans font-bold text-red-600">Dead</span> • {summaryKpis.slowMovingCount} <span className="text-xs font-sans font-bold text-amber-700">Slow</span>
                    </div>
                    <p className="text-[11px] font-semibold text-slate-500 mt-1">
                        {summaryKpis.deadStockPcs.toLocaleString()} pcs (~₹{summaryKpis.deadStockValue.toLocaleString()}) sitting idle
                    </p>
                </div>

                <div
                    onClick={() => { setActiveTab('PRODUCTS'); setFloorFilter('OFFICE_SITTING'); setVelocityFilter('ALL'); }}
                    className="bg-white p-4 rounded-2xl border-2 border-blue-200 shadow-xs hover:shadow-md transition cursor-pointer"
                >
                    <div className="flex justify-between items-start">
                        <span className="text-[11px] font-black uppercase text-blue-700 tracking-wider">Floor Dwell (&gt;21 Days)</span>
                        <Clock size={18} className="text-blue-600" />
                    </div>
                    <div className="text-2xl font-black font-mono text-slate-900 mt-1">
                        {summaryKpis.officeStagnantCount} <span className="text-xs font-sans font-bold text-blue-700">Office</span> • {summaryKpis.factoryStagnantCount} <span className="text-xs font-sans font-bold text-emerald-700">Factory</span>
                    </div>
                    <p className="text-[11px] font-semibold text-slate-500 mt-1">
                        Items sitting on Office or Factory floor over 21 days without sale/dispatch
                    </p>
                </div>

                <div
                    onClick={() => setActiveTab('PAPER')}
                    className="bg-white p-4 rounded-2xl border-2 border-amber-200 shadow-xs hover:shadow-md transition cursor-pointer"
                >
                    <div className="flex justify-between items-start">
                        <span className="text-[11px] font-black uppercase text-amber-800 tracking-wider">Paper Uncut Dwell Time</span>
                        <Layers size={18} className="text-amber-600" />
                    </div>
                    <div className="text-2xl font-black font-mono text-amber-900 mt-1">
                        ~{summaryKpis.avgPaperUncutTurnaround}d <span className="text-xs font-sans font-bold text-amber-700">Avg to Cut</span>
                    </div>
                    <p className="text-[11px] font-semibold text-slate-500 mt-1">
                        {summaryKpis.uncutIdlePapersCount} papers ({summaryKpis.uncutIdleReams} Reams) sitting uncut 21+ days
                    </p>
                </div>

                <div
                    onClick={() => setActiveTab('FORECAST')}
                    className="bg-white p-4 rounded-2xl border-2 border-indigo-200 shadow-xs hover:shadow-md transition cursor-pointer"
                >
                    <div className="flex justify-between items-start">
                        <span className="text-[11px] font-black uppercase text-indigo-700 tracking-wider">30-Day Planning Queue</span>
                        <Sparkles size={18} className="text-indigo-600" />
                    </div>
                    <div className="text-2xl font-black font-mono text-indigo-900 mt-1">
                        {summaryKpis.urgentProductionCount} <span className="text-xs font-sans font-bold text-indigo-700">To Cut</span> • {summaryKpis.officeReplenishCount} <span className="text-xs font-sans font-bold text-sky-700">Transfer</span>
                    </div>
                    <p className="text-[11px] font-semibold text-slate-500 mt-1">
                        Auto-calculated production & Factory-to-Office replenishment forecast
                    </p>
                </div>
            </div>

            {/* 5-Tab Navigation Bar */}
            <div className="bg-white p-2 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap gap-2">
                {[
                    { id: 'PRODUCTS', label: '1. Product Velocity & Floor Sitting Days', icon: Package },
                    { id: 'PAPER', label: '2. Paper Demand & Uncut Dwell Days', icon: FileText },
                    { id: 'SIZE_DEMAND', label: '3. Size & Paper Quality Demand', icon: BarChart3 },
                    { id: 'DEAD_STOCK', label: '4. Dead & Low-Moving Inventory Audit', icon: Skull },
                    { id: 'FORECAST', label: '5. 30-Day Production & Transfer Forecast', icon: Sparkles }
                ].map(tab => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.id;
                    return (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => setActiveTab(tab.id as any)}
                            className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer ${
                                isActive
                                    ? 'bg-indigo-600 text-white shadow-sm'
                                    : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200/70'
                            }`}
                        >
                            <Icon size={15} />
                            <span>{tab.label}</span>
                        </button>
                    );
                })}
            </div>

            {/* TAB 1: PRODUCT VELOCITY & FLOOR SITTING DAYS */}
            {activeTab === 'PRODUCTS' && (
                <div className="space-y-4">
                    <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
                        <div className="flex flex-col md:flex-row justify-between items-center gap-3">
                            <div className="relative w-full md:w-96">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={e => setSearchQuery(e.target.value)}
                                    placeholder="Search product name or size (e.g. 10x4.5, Kraft)..."
                                    className="w-full pl-9 pr-4 py-2 bg-slate-100 rounded-xl text-sm font-bold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-500"
                                />
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 w-full md:w-auto">
                                {[
                                    { id: 'ALL', label: 'All Speeds' },
                                    { id: 'FAST', label: '🔥 Fast Moving' },
                                    { id: 'STEADY', label: '⚡ Steady' },
                                    { id: 'SLOW', label: '📉 Low Moving' },
                                    { id: 'DEAD', label: '💀 Dead Stock' }
                                ].map(vf => (
                                    <button
                                        key={vf.id}
                                        type="button"
                                        onClick={() => setVelocityFilter(vf.id)}
                                        className={`px-3 py-1.5 rounded-xl text-xs font-black border transition cursor-pointer ${
                                            velocityFilter === vf.id
                                                ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                                        }`}
                                    >
                                        {vf.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                                <span className="text-[11px] font-black uppercase text-slate-400 mr-1">Category:</span>
                                {['All', 'White', 'Kraft', 'Brown', 'Colour', 'Window', 'Lamination', 'Clothlined', 'Sticker'].map(cat => (
                                    <button
                                        key={cat}
                                        type="button"
                                        onClick={() => { setSelectedCategory(cat); setSelectedSize('All Sizes'); }}
                                        className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                                            selectedCategory === cat
                                                ? 'bg-indigo-600 text-white'
                                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                        }`}
                                    >
                                        {cat}
                                    </button>
                                ))}
                            </div>

                            <div className="flex items-center gap-1.5">
                                <span className="text-[11px] font-black uppercase text-slate-400 mr-1">Floor Dwell Filter:</span>
                                {[
                                    { id: 'ALL', label: 'All Floors' },
                                    { id: 'OFFICE_SITTING', label: '🏢 Sitting on Office Floor (21+ Days)' },
                                    { id: 'FACTORY_SITTING', label: '🏭 Sitting on Factory Floor (21+ Days)' }
                                ].map(ff => (
                                    <button
                                        key={ff.id}
                                        type="button"
                                        onClick={() => setFloorFilter(ff.id as any)}
                                        className={`px-3 py-1 rounded-lg text-xs font-black border transition cursor-pointer ${
                                            floorFilter === ff.id
                                                ? 'bg-amber-600 text-white border-amber-700'
                                                : 'bg-amber-50/60 text-amber-900 border-amber-200 hover:bg-amber-100'
                                        }`}
                                    >
                                        {ff.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                                <span className="text-[11px] font-black uppercase text-slate-400 mr-1">Size:</span>
                                {availableSizes.map(sz => (
                                    <button
                                        key={sz}
                                        type="button"
                                        onClick={() => setSelectedSize(sz)}
                                        className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition cursor-pointer whitespace-nowrap ${
                                            selectedSize === sz
                                                ? 'bg-slate-800 text-white'
                                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                        }`}
                                    >
                                        {sz}
                                    </button>
                                ))}
                            </div>

                            <div className="flex items-center gap-1.5">
                                <span className="text-[11px] font-black uppercase text-slate-400 mr-1">30d MA Trend:</span>
                                {[
                                    { id: 'ALL', label: 'All Trends' },
                                    { id: 'GROWING', label: 'Growing' },
                                    { id: 'DECLINING', label: 'Declining' },
                                    { id: 'STEADY', label: 'Steady' }
                                ].map(tf => (
                                    <button
                                        key={tf.id}
                                        type="button"
                                        onClick={() => setTrendFilter(tf.id as any)}
                                        className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition cursor-pointer whitespace-nowrap ${
                                            trendFilter === tf.id
                                                ? 'bg-indigo-600 text-white border-indigo-700'
                                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                                        }`}
                                    >
                                        {tf.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-slate-100 text-slate-600 font-black uppercase border-b border-slate-200">
                                    <tr>
                                        <th className="p-3.5">Product & Size</th>
                                        <th className="p-3.5 text-center">Movement Speed</th>
                                        <th className="p-3.5 text-center">
                                            <Activity size={13} className="inline mr-1 text-indigo-600" />
                                            Velocity Trend (30d MA)
                                        </th>
                                        <th className="p-3.5 text-right">Sold ({lookbackDays}d) / Daily Rate</th>
                                        <th className="p-3.5 text-center bg-blue-50/70 text-blue-900">
                                            <Store size={13} className="inline mr-1" /> Office Floor Stock & Sitting Days
                                        </th>
                                        <th className="p-3.5 text-center bg-emerald-50/70 text-emerald-900">
                                            <Factory size={13} className="inline mr-1" /> Factory Floor Stock & Sitting Days
                                        </th>
                                        <th className="p-3.5 text-center bg-orange-50/70 text-orange-900">
                                            <Scissors size={13} className="inline mr-1" /> Cut Stock Waiting
                                        </th>
                                        <th className="p-3.5 text-right">30-Day Demand Forecast</th>
                                        <th className="p-3.5">Planning Recommendation</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 font-semibold">
                                    {visibleProductRows.length === 0 ? (
                                        <tr>
                                            <td colSpan={9} className="p-10 text-center text-slate-400 font-bold text-sm">
                                                No products match the current velocity / floor filter.
                                            </td>
                                        </tr>
                                    ) : (
                                        visibleProductRows.map(row => {
                                            const officeLongSit = row.officeStock > 0 && row.officeSittingDays >= 21;
                                            const factoryLongSit = row.factoryFinishedStock > 0 && row.factorySittingDays >= 21;
                                            return (
                                                <tr key={row.product.id} className="hover:bg-slate-50/90 transition-colors">
                                                    <td className="p-3.5">
                                                        <div className="font-black text-slate-900 text-sm">{row.product.name}</div>
                                                        <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-500">
                                                            <span className="font-mono font-bold text-indigo-700 bg-indigo-50 px-1.5 py-0.2 rounded">
                                                                {row.sizeClean}
                                                            </span>
                                                            <span>{row.categoryClean}</span>
                                                            {row.pendingPackingQty > 0 && (
                                                                <span className="bg-purple-100 text-purple-800 px-1.5 py-0.2 rounded font-black">
                                                                    +{row.pendingPackingQty.toLocaleString()} Packing Order
                                                                </span>
                                                            )}
                                                        </div>
                                                    </td>

                                                    <td className="p-3.5 text-center">
                                                        {renderVelocityBadge(row.velocityTier)}
                                                    </td>

                                                    <td className="p-3.5 text-center">
                                                        <VelocityTrendMiniChart
                                                            points={row.velocityTrendPoints}
                                                            direction={row.trendDirection}
                                                            changePct={row.trendChangePct}
                                                            latestMa30={row.latestMa30}
                                                            chartId={`prod_${row.product.id}`}
                                                            onClick={() => {
                                                                const sizeMatch = sizeDemandRows.find(s => s.size === row.sizeClean);
                                                                setInspectedTrend({
                                                                    title: row.product.name,
                                                                    subtitle: `${row.sizeClean} · ${row.categoryClean} · 30-Day Moving Average Sales Velocity`,
                                                                    size: row.sizeClean,
                                                                    points: row.velocityTrendPoints,
                                                                    sizePoints: sizeMatch?.velocityTrendPoints,
                                                                    direction: row.trendDirection,
                                                                    changePct: row.trendChangePct,
                                                                    latestMa30: row.latestMa30
                                                                });
                                                            }}
                                                        />
                                                    </td>

                                                    <td className="p-3.5 text-right">
                                                        <div className="font-mono font-black text-slate-900 text-sm">
                                                            {row.soldInPeriod.toLocaleString()} <span className="text-[10px] text-slate-400 font-sans">pcs</span>
                                                        </div>
                                                        <div className="text-[11px] font-mono font-bold text-indigo-600">
                                                            {row.dailyVelocity.toLocaleString()} pcs/day
                                                        </div>
                                                    </td>

                                                    <td className="p-3.5 text-center bg-blue-50/25">
                                                        <div className={`font-mono font-black text-base ${row.officeStock > 0 ? 'text-blue-800' : 'text-slate-300'}`}>
                                                            {row.officeStock.toLocaleString()} <span className="text-[10px] font-sans">pcs</span>
                                                        </div>
                                                        {row.officeStock > 0 ? (
                                                            <div className="flex flex-col items-center gap-0.5 mt-1">
                                                                <span className={`px-2 py-0.5 rounded-md text-[10px] font-black ${
                                                                    officeLongSit
                                                                        ? 'bg-red-100 text-red-800 border border-red-300'
                                                                        : 'bg-blue-100/80 text-blue-800'
                                                                }`}>
                                                                    Sitting: {row.officeSittingDays}d on Office Floor
                                                                </span>
                                                                <span className="text-[10px] text-slate-500 font-mono">
                                                                    Cover: {row.officeDaysOfCover === 999 ? '90+ days' : `${row.officeDaysOfCover}d supply`}
                                                                </span>
                                                            </div>
                                                        ) : (
                                                            <span className="text-[10px] text-slate-400">Empty on Office Floor</span>
                                                        )}
                                                    </td>

                                                    <td className="p-3.5 text-center bg-emerald-50/25">
                                                        <div className={`font-mono font-black text-base ${row.factoryFinishedStock > 0 ? 'text-emerald-800' : 'text-slate-300'}`}>
                                                            {row.factoryFinishedStock.toLocaleString()} <span className="text-[10px] font-sans">pcs</span>
                                                        </div>
                                                        {row.factoryFinishedStock > 0 ? (
                                                            <div className="flex flex-col items-center gap-0.5 mt-1">
                                                                <span className={`px-2 py-0.5 rounded-md text-[10px] font-black ${
                                                                    factoryLongSit
                                                                        ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                                                        : 'bg-emerald-100/80 text-emerald-800'
                                                                }`}>
                                                                    Sitting: {row.factorySittingDays}d on Factory Floor
                                                                </span>
                                                                <span className="text-[10px] text-slate-500 font-mono">
                                                                    Cover: {row.factoryDaysOfCover === 999 ? '90+ days' : `${row.factoryDaysOfCover}d supply`}
                                                                </span>
                                                            </div>
                                                        ) : (
                                                            <span className="text-[10px] text-slate-400">0 Ready on Factory Floor</span>
                                                        )}
                                                    </td>

                                                    <td className="p-3.5 text-center bg-orange-50/25">
                                                        <div className={`font-mono font-black text-sm ${row.cutStock > 0 ? 'text-orange-800' : 'text-slate-300'}`}>
                                                            {row.cutStock.toLocaleString()}
                                                        </div>
                                                        {row.cutStock > 0 && (
                                                            <span className="text-[10px] font-bold text-orange-700 block mt-0.5">
                                                                Cut {row.cutSittingDays}d ago
                                                            </span>
                                                        )}
                                                    </td>

                                                    <td className="p-3.5 text-right">
                                                        <div className="font-mono font-black text-indigo-900 text-sm">
                                                            {row.monthlyDemandForecast.toLocaleString()} <span className="text-[10px] font-sans text-slate-400">pcs</span>
                                                        </div>
                                                        {row.net30DayProductionNeed > 0 ? (
                                                            <span className="text-[10px] font-black text-rose-600 block">
                                                                Shortage: {row.net30DayProductionNeed.toLocaleString()} pcs
                                                            </span>
                                                        ) : (
                                                            <span className="text-[10px] font-bold text-emerald-600 block">
                                                                Covered ({row.totalStock.toLocaleString()} total)
                                                            </span>
                                                        )}
                                                    </td>

                                                    <td className="p-3.5">
                                                        <div className={`p-2 rounded-xl text-[11px] font-bold border ${
                                                            row.actionType === 'CUT_URGENT'
                                                                ? 'bg-rose-50 text-rose-900 border-rose-200'
                                                                : row.actionType === 'TRANSFER_TO_OFFICE'
                                                                    ? 'bg-sky-50 text-sky-900 border-sky-200'
                                                                    : row.actionType === 'CLEAR_DEAD_STOCK'
                                                                        ? 'bg-red-50 text-red-900 border-red-200'
                                                                        : row.actionType === 'HOLD_PRODUCTION'
                                                                            ? 'bg-amber-50 text-amber-900 border-amber-200'
                                                                            : 'bg-emerald-50/70 text-emerald-900 border-emerald-200'
                                                        }`}>
                                                            {row.recommendation}
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                        {filteredProductRows.length > 45 && (
                            <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                                <span className="font-bold text-slate-600">
                                    Showing <span className="font-black text-slate-900">{visibleProductRows.length}</span> of{' '}
                                    <span className="font-black text-slate-900">{filteredProductRows.length}</span> products
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setShowAllProductRows(prev => !prev)}
                                    className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-black transition cursor-pointer shadow-xs"
                                >
                                    {showAllProductRows ? 'Show Top 45 (Faster Scroll)' : `Show All ${filteredProductRows.length} Products`}
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* TAB 2: RAW PAPER DEMAND & UNCUT DWELL TIME */}
            {activeTab === 'PAPER' && (
                <div className="space-y-4">
                    <div className="bg-amber-50/80 border-2 border-amber-200 p-4 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                        <div>
                            <h3 className="text-base font-black text-amber-950 flex items-center gap-2">
                                <Layers size={18} className="text-amber-700" />
                                Raw Paper Demand & Uncut Dwell Time Intelligence
                            </h3>
                            <p className="text-xs font-semibold text-amber-800 mt-0.5">
                                Tracks how many days each paper specification remains uncut in the warehouse before going to production for cutting, monthly ream burn rate, and 30-day reorder forecast.
                            </p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                            <div className="bg-white px-3.5 py-2 rounded-xl border border-amber-300 text-center">
                                <span className="text-[10px] font-black uppercase text-amber-700 block">Avg Uncut Lead Time</span>
                                <span className="text-lg font-mono font-black text-amber-950">~{summaryKpis.avgPaperUncutTurnaround} Days</span>
                            </div>
                            <div className="bg-white px-3.5 py-2 rounded-xl border border-red-300 text-center">
                                <span className="text-[10px] font-black uppercase text-red-700 block">Uncut 21+ Days</span>
                                <span className="text-lg font-mono font-black text-red-700">{summaryKpis.uncutIdleReams} Reams</span>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-slate-100 text-slate-600 font-black uppercase border-b border-slate-200">
                                    <tr>
                                        <th className="p-3.5">Paper Spec (Colour • Size • GSM)</th>
                                        <th className="p-3.5 text-center">Unit</th>
                                        <th className="p-3.5 text-right">Uncut Stock Available</th>
                                        <th className="p-3.5 text-center bg-amber-50 text-amber-950">
                                            <Clock size={13} className="inline mr-1" /> Days Paper Remains Uncut
                                        </th>
                                        <th className="p-3.5 text-center bg-indigo-50 text-indigo-950">
                                            Avg Inward → Cut Turnaround
                                        </th>
                                        <th className="p-3.5 text-right">Reams Cut ({lookbackDays}d)</th>
                                        <th className="p-3.5 text-right">30-Day Paper Demand</th>
                                        <th className="p-3.5 text-center">Demand Status</th>
                                        <th className="p-3.5">Envelope Sizes & Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 font-semibold">
                                    {paperRows.length === 0 ? (
                                        <tr>
                                            <td colSpan={9} className="p-10 text-center text-slate-400 font-bold">
                                                No paper specifications found.
                                            </td>
                                        </tr>
                                    ) : (
                                        paperRows.map((pr, idx) => {
                                            const isLongUncut = pr.currentReams > 0 && pr.uncutSittingDays >= 21;
                                            const isLowPaper = pr.currentReams < 5;
                                            return (
                                                <tr key={`${pr.id}_${idx}`} className="hover:bg-slate-50/90 transition-colors">
                                                    <td className="p-3.5">
                                                        <div className="flex items-center gap-2.5">
                                                            <PaperSwatch colour={pr.colour} size="sm" />
                                                            <div>
                                                                <div className="font-black text-slate-900 text-sm">
                                                                    {pr.size} • {pr.colour} • <span className="text-indigo-700 font-mono">{pr.gsm}</span>
                                                                </div>
                                                                <div className="text-[11px] text-slate-400 font-bold">
                                                                    {pr.cuttingOrdersAllTime} historical cutting batches ({pr.reamsCutAllTime} reams total)
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </td>

                                                    <td className="p-3.5 text-center">
                                                        <span className="px-2.5 py-1 rounded-lg bg-purple-900 text-white font-black text-xs">
                                                            Unit {pr.unit}
                                                        </span>
                                                    </td>

                                                    <td className="p-3.5 text-right">
                                                        <div className={`font-mono font-black text-base ${isLowPaper ? 'text-red-600' : 'text-slate-900'}`}>
                                                            {pr.currentReams} <span className="text-xs font-sans">Reams</span>
                                                        </div>
                                                        <div className="text-[10px] font-mono text-slate-400">
                                                            ({pr.currentSheets.toLocaleString()} sheets)
                                                        </div>
                                                    </td>

                                                    <td className="p-3.5 text-center bg-amber-50/35">
                                                        {pr.currentReams > 0 ? (
                                                            <div className="flex flex-col items-center">
                                                                <span className={`px-2.5 py-1 rounded-lg font-mono font-black text-xs ${
                                                                    pr.uncutSittingDays >= 35
                                                                        ? 'bg-red-100 text-red-800 border border-red-300'
                                                                        : isLongUncut
                                                                            ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                                                            : 'bg-emerald-100 text-emerald-900'
                                                                }`}>
                                                                    {pr.uncutSittingDays} Days Uncut
                                                                </span>
                                                                <span className="text-[10px] text-slate-500 mt-0.5">
                                                                    {pr.lastCutDate
                                                                        ? `Last cut: ${new Date(pr.lastCutDate).toLocaleDateString()}`
                                                                        : pr.lastPurchaseDate
                                                                            ? `Inward: ${new Date(pr.lastPurchaseDate).toLocaleDateString()}`
                                                                            : 'No recent cut logged'}
                                                                </span>
                                                            </div>
                                                        ) : (
                                                            <span className="text-xs text-slate-400 font-bold">0 Uncut Reams</span>
                                                        )}
                                                    </td>

                                                    <td className="p-3.5 text-center bg-indigo-50/30">
                                                        <span className="font-mono font-black text-sm text-indigo-900">
                                                            ~{pr.avgInwardToCutDays} Days
                                                        </span>
                                                        <span className="block text-[10px] text-slate-500">
                                                            Inward → Cutting Table
                                                        </span>
                                                    </td>

                                                    <td className="p-3.5 text-right font-mono">
                                                        <div className="font-black text-slate-900 text-sm">{pr.reamsCutInPeriod} Reams</div>
                                                        <div className="text-[10px] text-slate-500">{pr.cuttingOrdersInPeriod} jobs ({pr.dailyReamBurn}/day)</div>
                                                    </td>

                                                    <td className="p-3.5 text-right font-mono">
                                                        <div className="font-black text-indigo-800 text-sm">{pr.monthlyReamDemand} Reams/mo</div>
                                                        <div className="text-[10px] text-slate-500">
                                                            Cover: {pr.daysOfPaperSupplyLeft === 999 ? '90+ days' : `${pr.daysOfPaperSupplyLeft}d left`}
                                                        </div>
                                                    </td>

                                                    <td className="p-3.5 text-center">
                                                        {pr.paperStatus === 'HIGH_DEMAND' && (
                                                            <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-900 border border-emerald-300 font-black text-[11px]">
                                                                🔥 HIGH DEMAND
                                                            </span>
                                                        )}
                                                        {pr.paperStatus === 'ACTIVE' && (
                                                            <span className="px-2.5 py-1 rounded-lg bg-blue-100 text-blue-900 border border-blue-300 font-black text-[11px]">
                                                                ⚡ ACTIVE PAPER
                                                            </span>
                                                        )}
                                                        {pr.paperStatus === 'SLOW_UNCUT' && (
                                                            <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 border border-amber-300 font-black text-[11px]">
                                                                📉 SLOW UNCUT
                                                            </span>
                                                        )}
                                                        {pr.paperStatus === 'DEAD_UNCUT' && (
                                                            <span className="px-2.5 py-1 rounded-lg bg-red-100 text-red-900 border border-red-300 font-black text-[11px]">
                                                                💀 LONG UNCUT
                                                            </span>
                                                        )}
                                                        {pr.paperStatus === 'OUT_OF_STOCK' && (
                                                            <span className="px-2.5 py-1 rounded-lg bg-gray-200 text-gray-700 font-black text-[11px]">
                                                                0 STOCK
                                                            </span>
                                                        )}
                                                    </td>

                                                    <td className="p-3.5">
                                                        {pr.topEnvelopeSizesCut.length > 0 && (
                                                            <div className="flex flex-wrap gap-1 mb-1">
                                                                {pr.topEnvelopeSizesCut.map(sz => (
                                                                    <span key={sz} className="px-1.5 py-0.2 bg-slate-100 text-slate-700 rounded font-mono text-[10px] font-bold">
                                                                        {sz}
                                                                    </span>
                                                                ))}
                                                            </div>
                                                        )}
                                                        <div className="text-[11px] font-bold text-slate-700">
                                                            {pr.recommendation}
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
                </div>
            )}

            {/* TAB 3: SIZE & PAPER QUALITY DEMAND MATRIX */}
            {activeTab === 'SIZE_DEMAND' && (
                <div className="space-y-6">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
                            <h3 className="text-base font-black text-slate-900 mb-1">
                                Top Demanded Envelope Sizes (30-Day Forecast vs Current Stock)
                            </h3>
                            <p className="text-xs text-slate-500 mb-4">
                                Compare 30-day forecasted demand against ready stock across Office & Factory floors
                            </p>
                            <div className="h-72">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={sizeDemandRows.slice(0, 10)}>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                                        <XAxis dataKey="size" fontSize={11} fontWeight={700} stroke="#475569" />
                                        <YAxis fontSize={11} fontWeight={700} stroke="#475569" tickFormatter={v => v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v} />
                                        <Tooltip
                                            formatter={(val: number, name: string) => [`${val.toLocaleString()} Pcs`, name]}
                                            contentStyle={{ borderRadius: 12, border: '1px solid #CBD5E1', fontWeight: 700 }}
                                        />
                                        <Legend />
                                        <Bar dataKey="forecast30DayQty" name="30-Day Forecast Demand" fill="#4F46E5" radius={[6, 6, 0, 0]} />
                                        <Bar dataKey="totalStock" name="Current Total Stock" fill="#10B981" radius={[6, 6, 0, 0]} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
                            <h3 className="text-base font-black text-slate-900 mb-1">
                                Paper Category & Colour Demand (Monthly Reams & Envelope Demand)
                            </h3>
                            <p className="text-xs text-slate-500 mb-4">
                                Which paper categories experience the highest pull from cutting & sales
                            </p>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-slate-100 text-slate-600 font-black uppercase">
                                        <tr>
                                            <th className="p-3">Paper Category</th>
                                            <th className="p-3 text-right">Sold ({lookbackDays}d)</th>
                                            <th className="p-3 text-right">30-Day Env Forecast</th>
                                            <th className="p-3 text-right">Reams in Stock</th>
                                            <th className="p-3 text-right">Monthly Reams Needed</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 font-bold">
                                        {paperCategoryDemand.map(cd => (
                                            <tr key={cd.category} className="hover:bg-slate-50">
                                                <td className="p-3 font-black text-slate-900">{cd.category}</td>
                                                <td className="p-3 text-right font-mono text-blue-700">{cd.envelopesSold.toLocaleString()} pcs</td>
                                                <td className="p-3 text-right font-mono text-indigo-800">{cd.forecast30DayPcs.toLocaleString()} pcs</td>
                                                <td className="p-3 text-right font-mono text-emerald-700">{cd.reamsInStock.toFixed(1)} Reams</td>
                                                <td className="p-3 text-right font-mono font-black text-amber-800">{cd.monthlyReamsNeeded.toFixed(1)} Reams/mo</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                        <div className="p-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
                            <div>
                                <h3 className="text-base font-black text-slate-900">Envelope Size Demand & Stock Balance Sheet</h3>
                                <p className="text-xs text-slate-500">Complete demand ranking by envelope size across POS sales, packing orders, and floor inventory</p>
                            </div>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-slate-100 text-slate-600 font-black uppercase border-b border-slate-200">
                                    <tr>
                                        <th className="p-3.5">Rank & Envelope Size</th>
                                        <th className="p-3.5 text-center">Velocity Trend (30d MA)</th>
                                        <th className="p-3.5 text-right">Sold ({lookbackDays}d)</th>
                                        <th className="p-3.5 text-right">Pending Packing Orders</th>
                                        <th className="p-3.5 text-center">% Share of Demand</th>
                                        <th className="p-3.5 text-right">Daily Velocity</th>
                                        <th className="p-3.5 text-right bg-indigo-50 text-indigo-900">30-Day Forecast Demand</th>
                                        <th className="p-3.5 text-right bg-blue-50 text-blue-900">Office Stock</th>
                                        <th className="p-3.5 text-right bg-emerald-50 text-emerald-900">Factory Stock</th>
                                        <th className="p-3.5 text-right bg-orange-50 text-orange-900">Cut Stock</th>
                                        <th className="p-3.5 text-right">Net 30-Day Production Gap</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 font-bold">
                                    {sizeDemandRows.map((sr, idx) => (
                                        <tr key={sr.size} className="hover:bg-slate-50">
                                            <td className="p-3.5">
                                                <div className="flex items-center gap-2">
                                                    <span className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-800 font-mono font-black text-xs flex items-center justify-center">
                                                        #{idx + 1}
                                                    </span>
                                                    <span className="font-mono font-black text-base text-slate-900">{sr.size}</span>
                                                    <span className="text-[10px] text-slate-400">({sr.productCount} variants)</span>
                                                </div>
                                            </td>
                                            <td className="p-3.5 text-center">
                                                <VelocityTrendMiniChart
                                                    points={sr.velocityTrendPoints}
                                                    direction={sr.trendDirection}
                                                    changePct={sr.trendChangePct}
                                                    latestMa30={sr.latestMa30}
                                                    chartId={`size_${sr.size}`}
                                                    onClick={() =>
                                                        setInspectedTrend({
                                                            title: `Paper Size ${sr.size} Demand Trend`,
                                                            subtitle: `Combined 30-Day Moving Average across ${sr.productCount} ${sr.size} products`,
                                                            size: sr.size,
                                                            points: sr.velocityTrendPoints,
                                                            direction: sr.trendDirection,
                                                            changePct: sr.trendChangePct,
                                                            latestMa30: sr.latestMa30
                                                        })
                                                    }
                                                />
                                            </td>
                                            <td className="p-3.5 text-right font-mono text-slate-900">{sr.soldQty.toLocaleString()} pcs</td>
                                            <td className="p-3.5 text-right font-mono text-purple-700">{sr.packingOrderQty.toLocaleString()} pcs</td>
                                            <td className="p-3.5 text-center">
                                                <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-800 font-mono font-black">
                                                    {sr.demandSharePct}%
                                                </span>
                                            </td>
                                            <td className="p-3.5 text-right font-mono text-blue-700">{sr.dailyVelocity.toLocaleString()} /day</td>
                                            <td className="p-3.5 text-right font-mono font-black text-indigo-900 bg-indigo-50/40">{sr.forecast30DayQty.toLocaleString()} pcs</td>
                                            <td className="p-3.5 text-right font-mono text-blue-800 bg-blue-50/30">{sr.officeStock.toLocaleString()}</td>
                                            <td className="p-3.5 text-right font-mono text-emerald-800 bg-emerald-50/30">{sr.factoryStock.toLocaleString()}</td>
                                            <td className="p-3.5 text-right font-mono text-orange-800 bg-orange-50/30">{sr.cutStock.toLocaleString()}</td>
                                            <td className="p-3.5 text-right font-mono">
                                                {sr.netProductionGap > 0 ? (
                                                    <span className="px-2.5 py-1 rounded-lg bg-rose-100 text-rose-800 font-black">
                                                        Produce +{sr.netProductionGap.toLocaleString()} pcs
                                                    </span>
                                                ) : (
                                                    <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 font-black">
                                                        Surplus ({(sr.totalStock - sr.forecast30DayQty).toLocaleString()} pcs)
                                                    </span>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* TAB 4: DEAD & LOW-MOVING INVENTORY AUDIT */}
            {activeTab === 'DEAD_STOCK' && (
                <div className="space-y-6">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <div className="bg-white rounded-2xl border-2 border-blue-200 shadow-xs overflow-hidden flex flex-col">
                            <div className="p-4 bg-blue-600 text-white flex justify-between items-center">
                                <div className="flex items-center gap-2">
                                    <Store size={20} />
                                    <div>
                                        <h3 className="text-base font-black uppercase">Office Floor Dead & Low-Moving Stock</h3>
                                        <p className="text-[11px] text-blue-100 font-semibold">Finished envelopes sitting on the Office counter with low/zero sales velocity</p>
                                    </div>
                                </div>
                            </div>
                            <div className="overflow-x-auto flex-1">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-blue-50 text-blue-900 font-black uppercase border-b border-blue-200">
                                        <tr>
                                            <th className="p-3">Product</th>
                                            <th className="p-3 text-right">Office Stock</th>
                                            <th className="p-3 text-center">Sitting Days</th>
                                            <th className="p-3 text-right">Sold ({lookbackDays}d)</th>
                                            <th className="p-3">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 font-bold">
                                        {officeDeadRows.map(r => (
                                                <tr key={r.product.id} className="hover:bg-blue-50/30">
                                                    <td className="p-3">
                                                        <div className="font-black text-slate-900">{r.product.name}</div>
                                                        <div className="text-[10px] text-slate-500">Est. Value: ₹{Math.round(r.officeStock * (r.product.price || 1.2)).toLocaleString()}</div>
                                                    </td>
                                                    <td className="p-3 text-right font-mono font-black text-blue-800">{r.officeStock.toLocaleString()} pcs</td>
                                                    <td className="p-3 text-center">
                                                        <span className="px-2 py-0.5 rounded bg-red-100 text-red-800 font-mono font-black">
                                                            {r.officeSittingDays} Days
                                                        </span>
                                                    </td>
                                                    <td className="p-3 text-right font-mono text-slate-600">{r.officeSoldInPeriod.toLocaleString()} pcs</td>
                                                    <td className="p-3">{renderVelocityBadge(r.velocityTier)}</td>
                                                </tr>
                                            ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        <div className="bg-white rounded-2xl border-2 border-emerald-200 shadow-xs overflow-hidden flex flex-col">
                            <div className="p-4 bg-emerald-700 text-white flex justify-between items-center">
                                <div className="flex items-center gap-2">
                                    <Factory size={20} />
                                    <div>
                                        <h3 className="text-base font-black uppercase">Factory Floor Dead & Low-Moving Stock</h3>
                                        <p className="text-[11px] text-emerald-100 font-semibold">Ready-made & cut stock sitting on the Factory floor without moving out</p>
                                    </div>
                                </div>
                            </div>
                            <div className="overflow-x-auto flex-1">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-emerald-50 text-emerald-900 font-black uppercase border-b border-emerald-200">
                                        <tr>
                                            <th className="p-3">Product</th>
                                            <th className="p-3 text-right">Factory Stock</th>
                                            <th className="p-3 text-right">Cut WIP</th>
                                            <th className="p-3 text-center">Sitting Days</th>
                                            <th className="p-3">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 font-bold">
                                        {factoryDeadRows.map(r => (
                                                <tr key={r.product.id} className="hover:bg-emerald-50/30">
                                                    <td className="p-3">
                                                        <div className="font-black text-slate-900">{r.product.name}</div>
                                                        <div className="text-[10px] text-slate-500">Stop cutting until cleared</div>
                                                    </td>
                                                    <td className="p-3 text-right font-mono font-black text-emerald-800">{r.factoryFinishedStock.toLocaleString()} pcs</td>
                                                    <td className="p-3 text-right font-mono text-orange-700">{r.cutStock.toLocaleString()} cuts</td>
                                                    <td className="p-3 text-center">
                                                        <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-mono font-black">
                                                            {Math.max(r.factorySittingDays, r.cutSittingDays)} Days
                                                        </span>
                                                    </td>
                                                    <td className="p-3">{renderVelocityBadge(r.velocityTier)}</td>
                                                </tr>
                                            ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white rounded-2xl border-2 border-amber-200 shadow-xs overflow-hidden">
                        <div className="p-4 bg-amber-600 text-white flex justify-between items-center">
                            <div className="flex items-center gap-2">
                                <Layers size={20} />
                                <div>
                                    <h3 className="text-base font-black uppercase">Uncut Raw Paper Sitting Idle in Factory Warehouse</h3>
                                    <p className="text-[11px] text-amber-100 font-semibold">Papers that have remained uncut for the longest time without going to production for cutting</p>
                                </div>
                            </div>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-amber-50 text-amber-950 font-black uppercase border-b border-amber-200">
                                    <tr>
                                        <th className="p-3.5">Paper Spec</th>
                                        <th className="p-3.5 text-center">Storage Unit</th>
                                        <th className="p-3.5 text-right">Uncut Reams Sitting</th>
                                        <th className="p-3.5 text-center">Days Sitting Uncut</th>
                                        <th className="p-3.5 text-right">Reams Cut ({lookbackDays}d)</th>
                                        <th className="p-3.5">Action Recommendation</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 font-bold">
                                    {uncutPaperAuditRows.map((p, idx) => (
                                            <tr key={`${p.id}_${idx}`} className="hover:bg-amber-50/30">
                                                <td className="p-3.5 font-black text-slate-900">
                                                    {p.size} • {p.colour} • <span className="font-mono text-indigo-700">{p.gsm}</span>
                                                </td>
                                                <td className="p-3.5 text-center">
                                                    <span className="px-2 py-0.5 rounded bg-purple-900 text-white font-black">Unit {p.unit}</span>
                                                </td>
                                                <td className="p-3.5 text-right font-mono font-black text-base text-amber-900">{p.currentReams} Reams</td>
                                                <td className="p-3.5 text-center">
                                                    <span className={`px-2.5 py-1 rounded-lg font-mono font-black ${
                                                        p.uncutSittingDays >= 30 ? 'bg-red-100 text-red-800 border border-red-300' : 'bg-amber-100 text-amber-900'
                                                    }`}>
                                                        {p.uncutSittingDays} Days Uncut
                                                    </span>
                                                </td>
                                                <td className="p-3.5 text-right font-mono text-slate-600">{p.reamsCutInPeriod} Reams</td>
                                                <td className="p-3.5 text-slate-700">{p.recommendation}</td>
                                            </tr>
                                        ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* TAB 5: 30-DAY PRODUCTION & OFFICE TRANSFER FORECAST PLANNER */}
            {activeTab === 'FORECAST' && (
                <div className="space-y-6">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <div className="bg-white rounded-2xl border-2 border-indigo-200 shadow-xs overflow-hidden flex flex-col">
                            <div className="p-4 bg-indigo-600 text-white flex justify-between items-center">
                                <div className="flex items-center gap-2">
                                    <Scissors size={20} />
                                    <div>
                                        <h3 className="text-base font-black uppercase">1. 30-Day Factory Cutting & Making Forecast</h3>
                                        <p className="text-[11px] text-indigo-100 font-semibold">
                                            Products where 30-day forecasted demand + packing orders exceed total stock
                                        </p>
                                    </div>
                                </div>
                                <span className="px-2.5 py-1 rounded-full bg-white/20 text-white font-mono font-black text-xs">
                                    {summaryKpis.urgentProductionCount} Items
                                </span>
                            </div>

                            <div className="overflow-x-auto flex-1">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-indigo-50 text-indigo-950 font-black uppercase border-b border-indigo-200">
                                        <tr>
                                            <th className="p-3">Product</th>
                                            <th className="p-3 text-right">30-Day Forecast</th>
                                            <th className="p-3 text-right">Current Total Stock</th>
                                            <th className="p-3 text-right">Net To Cut (Pcs)</th>
                                            <th className="p-3 text-right">Est. Paper Reams</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 font-bold">
                                        {forecastCuttingRows.map(r => (
                                                <tr key={r.product.id} className="hover:bg-indigo-50/40">
                                                    <td className="p-3">
                                                        <div className="font-black text-slate-900">{r.product.name}</div>
                                                        <div className="text-[10px] text-slate-500">
                                                            Velocity: {r.dailyVelocity}/day • Cover left: {r.totalDaysOfCover ?? 0}d
                                                        </div>
                                                    </td>
                                                    <td className="p-3 text-right font-mono text-slate-700">{r.monthlyDemandForecast.toLocaleString()}</td>
                                                    <td className="p-3 text-right font-mono text-slate-600">{r.totalStock.toLocaleString()}</td>
                                                    <td className="p-3 text-right font-mono font-black text-rose-700 text-sm">
                                                        +{r.net30DayProductionNeed.toLocaleString()} pcs
                                                    </td>
                                                    <td className="p-3 text-right">
                                                        <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-950 border border-amber-300 font-mono font-black">
                                                            ~{r.estimatedReamsForNeed} Reams
                                                        </span>
                                                    </td>
                                                </tr>
                                            ))}
                                        {forecastCuttingRows.length === 0 && (
                                            <tr>
                                                <td colSpan={5} className="p-8 text-center text-slate-400 font-bold">
                                                    All active products have sufficient stock to cover 30-day forecasted demand!
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        <div className="bg-white rounded-2xl border-2 border-sky-200 shadow-xs overflow-hidden flex flex-col">
                            <div className="p-4 bg-sky-600 text-white flex justify-between items-center">
                                <div className="flex items-center gap-2">
                                    <Truck size={20} />
                                    <div>
                                        <h3 className="text-base font-black uppercase">2. Factory → Office Floor Replenishment Plan</h3>
                                        <p className="text-[11px] text-sky-100 font-semibold">
                                            Fast-moving items low on Office counter where ready stock is sitting on Factory floor
                                        </p>
                                    </div>
                                </div>
                                <span className="px-2.5 py-1 rounded-full bg-white/20 text-white font-mono font-black text-xs">
                                    {summaryKpis.officeReplenishCount} Transfers
                                </span>
                            </div>

                            <div className="overflow-x-auto flex-1">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-sky-50 text-sky-950 font-black uppercase border-b border-sky-200">
                                        <tr>
                                            <th className="p-3">Product</th>
                                            <th className="p-3 text-right">Office Stock</th>
                                            <th className="p-3 text-right">Factory Available</th>
                                            <th className="p-3 text-right">Recommended Transfer</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 font-bold">
                                        {forecastTransferRows.map(r => (
                                                <tr key={r.product.id} className="hover:bg-sky-50/40">
                                                    <td className="p-3">
                                                        <div className="font-black text-slate-900">{r.product.name}</div>
                                                        <div className="text-[10px] text-slate-500">
                                                            Office cover: {r.officeDaysOfCover ?? 0}d • Factory sitting: {r.factorySittingDays}d
                                                        </div>
                                                    </td>
                                                    <td className="p-3 text-right font-mono text-blue-700">{r.officeStock.toLocaleString()} pcs</td>
                                                    <td className="p-3 text-right font-mono text-emerald-700">{r.factoryFinishedStock.toLocaleString()} pcs</td>
                                                    <td className="p-3 text-right">
                                                        <span className="px-2.5 py-1 rounded-lg bg-sky-100 text-sky-900 border border-sky-300 font-mono font-black text-sm">
                                                            Shift {r.officeReplenishNeed.toLocaleString()} pcs
                                                        </span>
                                                    </td>
                                                </tr>
                                            ))}
                                        {forecastTransferRows.length === 0 && (
                                            <tr>
                                                <td colSpan={4} className="p-8 text-center text-slate-400 font-bold">
                                                    No immediate Factory-to-Office transfers required based on 14-day office buffer.
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>
            )}
            {/* VELOCITY TREND DETAIL MODAL (30-DAY MOVING AVERAGE) */}
            {inspectedTrend && (
                <div
                    className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
                    onClick={() => setInspectedTrend(null)}
                >
                    <div
                        className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-3xl overflow-hidden animate-in fade-in zoom-in-95 duration-200"
                        onClick={e => e.stopPropagation()}
                    >
                        <div className="p-5 border-b border-slate-200 flex items-start justify-between gap-4 bg-slate-50">
                            <div>
                                <div className="flex items-center gap-2 flex-wrap">
                                    <Activity size={18} className="text-indigo-600" />
                                    <h3 className="text-lg font-black text-slate-900">{inspectedTrend.title}</h3>
                                    <span className={`px-2 py-0.5 rounded text-xs font-mono font-black ${
                                        inspectedTrend.direction === 'GROWING'
                                            ? 'bg-emerald-100 text-emerald-800'
                                            : inspectedTrend.direction === 'DECLINING'
                                                ? 'bg-red-100 text-red-800'
                                                : 'bg-blue-100 text-blue-800'
                                    }`}>
                                        {inspectedTrend.direction === 'GROWING'
                                            ? `Growing +${inspectedTrend.changePct}%`
                                            : inspectedTrend.direction === 'DECLINING'
                                                ? `Declining ${inspectedTrend.changePct}%`
                                                : inspectedTrend.direction === 'STEADY'
                                                    ? 'Steady'
                                                    : 'No Recent Sales'}
                                    </span>
                                </div>
                                <p className="text-xs font-semibold text-slate-500 mt-1">{inspectedTrend.subtitle}</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setInspectedTrend(null)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition cursor-pointer"
                                aria-label="Close chart modal"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="p-5 space-y-4">
                            <div className="grid grid-cols-3 gap-3">
                                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                                    <span className="text-[11px] font-bold text-slate-500 block">Current 30d Moving Avg</span>
                                    <span className="text-xl font-mono tabular-nums font-black text-indigo-700">
                                        {inspectedTrend.latestMa30.toLocaleString()} pcs/day
                                    </span>
                                </div>
                                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                                    <span className="text-[11px] font-bold text-slate-500 block">30-Day Trend Shift</span>
                                    <span className={`text-xl font-mono tabular-nums font-black ${
                                        inspectedTrend.direction === 'GROWING'
                                            ? 'text-emerald-700'
                                            : inspectedTrend.direction === 'DECLINING'
                                                ? 'text-red-700'
                                                : 'text-slate-800'
                                    }`}>
                                        {inspectedTrend.changePct > 0 ? `+${inspectedTrend.changePct}%` : `${inspectedTrend.changePct}%`}
                                    </span>
                                </div>
                                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                                    <span className="text-[11px] font-bold text-slate-500 block">Paper Size Group</span>
                                    <span className="text-xl font-mono font-black text-slate-900">
                                        {inspectedTrend.size}
                                    </span>
                                </div>
                            </div>

                            <div className="h-72 w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <ComposedChart
                                        data={inspectedTrend.points.map((pt, idx) => ({
                                            ...pt,
                                            sizeMa30: inspectedTrend.sizePoints?.[idx]?.ma30
                                        }))}
                                    >
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                                        <XAxis dataKey="dayLabel" fontSize={11} fontWeight={600} stroke="#64748B" minTickGap={16} />
                                        <YAxis fontSize={11} fontWeight={600} stroke="#64748B" />
                                        <Tooltip
                                            contentStyle={{ borderRadius: 12, border: '1px solid #CBD5E1', fontWeight: 700, fontSize: 12 }}
                                            formatter={(value: number, name: string) => [`${value.toLocaleString()} pcs`, name]}
                                        />
                                        <Legend />
                                        <Bar
                                            dataKey="dailyQty"
                                            name="Daily Sales (Pcs)"
                                            fill="#CBD5E1"
                                            radius={[4, 4, 0, 0]}
                                        />
                                        <Area
                                            type="monotone"
                                            dataKey="ma30"
                                            name="30-Day Moving Avg (Pcs/Day)"
                                            stroke={inspectedTrend.direction === 'DECLINING' ? '#DC2626' : '#4F46E5'}
                                            fill={inspectedTrend.direction === 'DECLINING' ? '#FEE2E2' : '#E0E7FF'}
                                            strokeWidth={2.5}
                                        />
                                        {inspectedTrend.sizePoints && (
                                            <Line
                                                type="monotone"
                                                dataKey="sizeMa30"
                                                name={`All ${inspectedTrend.size} Size 30d MA`}
                                                stroke="#059669"
                                                strokeWidth={2}
                                                strokeDasharray="4 4"
                                                dot={false}
                                            />
                                        )}
                                    </ComposedChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default InventoryIntelligence;
