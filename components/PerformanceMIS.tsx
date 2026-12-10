import React, { useState, useMemo, useEffect } from 'react';
import { 
    Product, Sale, Customer, ProductionEntry, PaperStock, 
    CuttingOrder, PackingOrder, Staff, Transfer, GummingEntry, WindowEntry, Expense, LedgerEntry
} from '../types';
import { 
    ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, 
    Tooltip, Legend, PieChart, Pie, Cell, AreaChart, Area, LineChart, Line
} from 'recharts';
import { 
    Award, TrendingUp, TrendingDown, Scissors, Hammer, Package, 
    ShoppingBag, IndianRupee, Users, FileText, CheckCircle2, 
    Clock, AlertTriangle, Printer, Download, RefreshCw, Filter, 
    Calendar, Sparkles, Layers, ArrowUpRight, ArrowDownRight, 
    ShieldCheck, Boxes, Truck, Eye, BarChart3, PieChart as PieIcon, Activity
} from 'lucide-react';
import { InventoryService } from '../services/inventoryService';
import InventoryIntelligence from './InventoryIntelligence';

interface PerformanceMISProps {
    products: Product[];
}

export type MISTimeRange = 
    | 'TODAY' 
    | 'YESTERDAY'
    | 'THIS_WEEK' 
    | 'LAST_WEEK' 
    | 'THIS_MONTH' 
    | 'LAST_MONTH' 
    | 'ALL_TIME' 
    | 'CUSTOM';

const CATEGORY_COLORS: Record<string, string> = {
    'White Envelope': '#3B82F6',
    'Kraft Envelope': '#C26510',
    'Brown Envelope': '#4A2511',
    'Colour Envelope': '#9333EA',
    'Lamination Envelope': '#EAB308',
    'Clothlined Envelope': '#059669',
    'Sticker': '#F97316',
    'Window Envelope': '#0284C7',
    'Other': '#64748B'
};

const PALETTE = ['#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899', '#06B6D4', '#6366F1', '#F97316', '#14B8A6'];

export const PerformanceMIS: React.FC<PerformanceMISProps> = ({ products }) => {
    const [timeRange, setTimeRange] = useState<MISTimeRange>('ALL_TIME');
    const [customStart, setCustomStart] = useState<string>(() => {
        const d = new Date();
        d.setDate(d.getDate() - 7);
        return d.toISOString().split('T')[0];
    });
    const [customEnd, setCustomEnd] = useState<string>(() => new Date().toISOString().split('T')[0]);
    const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'VELOCITY' | 'CUTTING' | 'PRODUCTION' | 'SALES' | 'LABOR' | 'REPORT'>('OVERVIEW');
    const [isLoading, setIsLoading] = useState(false);

    // Data State
    const [cuttingOrders, setCuttingOrders] = useState<CuttingOrder[]>([]);
    const [staffList, setStaffList] = useState<Staff[]>([]);
    const [paperStock, setPaperStock] = useState<PaperStock[]>([]);
    const [sales, setSales] = useState<Sale[]>([]);
    const [customers, setCustomers] = useState<Customer[]>([]);
    const [transfers, setTransfers] = useState<Transfer[]>([]);
    const [packingOrders, setPackingOrders] = useState<PackingOrder[]>([]);
    const [diaryEntries, setDiaryEntries] = useState<ProductionEntry[]>([]);
    const [gummingEntries, setGummingEntries] = useState<GummingEntry[]>([]);
    const [windowEntries, setWindowEntries] = useState<WindowEntry[]>([]);
    const [expenses, setExpenses] = useState<Expense[]>([]);

    const loadAllData = async () => {
        setIsLoading(true);
        try {
            const [
                cOrders, staff, pStock, allSales, custs, trans, pOrders, diary, gumming, windows, exps
            ] = await Promise.all([
                InventoryService.getCuttingOrders(),
                InventoryService.getStaff(),
                InventoryService.getPaperStock(),
                InventoryService.getSales(),
                InventoryService.getCustomers(),
                InventoryService.getTransfers(),
                InventoryService.getPackingOrders(),
                InventoryService.getProductionLog(),
                InventoryService.getGummingEntries(),
                InventoryService.getWindowEntries(),
                InventoryService.getExpenses()
            ]);

            setCuttingOrders(cOrders || []);
            setStaffList(staff || []);
            setPaperStock(pStock || []);
            setSales(allSales || []);
            setCustomers(custs || []);
            setTransfers(trans || []);
            setPackingOrders(pOrders || []);
            setDiaryEntries(diary || []);
            setGummingEntries(gumming || []);
            setWindowEntries(windows || []);
            setExpenses(exps || []);
        } catch (e) {
            console.error('Error loading MIS data:', e);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        loadAllData();
        const handleSync = () => loadAllData();
        window.addEventListener('storage-update', handleSync);
        return () => window.removeEventListener('storage-update', handleSync);
    }, [products]);

    // Filter Boundaries
    const { startDate, endDate, rangeLabel } = useMemo(() => {
        const now = new Date();
        let s: Date | null = null;
        let e: Date | null = new Date();
        let lbl = 'All Time';

        const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
        const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

        switch (timeRange) {
            case 'TODAY':
                s = todayStart;
                e = todayEnd;
                lbl = 'Today';
                break;
            case 'YESTERDAY': {
                const yStart = new Date(todayStart);
                yStart.setDate(yStart.getDate() - 1);
                const yEnd = new Date(todayEnd);
                yEnd.setDate(yEnd.getDate() - 1);
                s = yStart;
                e = yEnd;
                lbl = 'Yesterday';
                break;
            }
            case 'THIS_WEEK': {
                const day = now.getDay();
                const diffToMon = day === 0 ? 6 : day - 1;
                const mon = new Date(now);
                mon.setDate(now.getDate() - diffToMon);
                mon.setHours(0, 0, 0, 0);
                const sat = new Date(mon);
                sat.setDate(mon.getDate() + 5);
                sat.setHours(23, 59, 59, 999);
                s = mon;
                e = sat;
                lbl = 'This Week (Mon - Sat)';
                break;
            }
            case 'LAST_WEEK': {
                const day = now.getDay();
                const diffToMon = day === 0 ? 6 : day - 1;
                const mon = new Date(now);
                mon.setDate(now.getDate() - diffToMon - 7);
                mon.setHours(0, 0, 0, 0);
                const sat = new Date(mon);
                sat.setDate(mon.getDate() + 5);
                sat.setHours(23, 59, 59, 999);
                s = mon;
                e = sat;
                lbl = 'Last Week';
                break;
            }
            case 'THIS_MONTH': {
                s = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
                e = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
                lbl = 'This Month';
                break;
            }
            case 'LAST_MONTH': {
                s = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0);
                e = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);
                lbl = 'Last Month';
                break;
            }
            case 'CUSTOM': {
                s = customStart ? new Date(`${customStart}T00:00:00`) : null;
                e = customEnd ? new Date(`${customEnd}T23:59:59`) : null;
                lbl = `${customStart || 'Start'} to ${customEnd || 'Now'}`;
                break;
            }
            case 'ALL_TIME':
            default:
                s = null;
                e = null;
                lbl = 'All Time Record';
                break;
        }

        return { startDate: s, endDate: e, rangeLabel: lbl };
    }, [timeRange, customStart, customEnd]);

    const isDateInRange = (dateStr?: string) => {
        if (!dateStr) return true;
        if (!startDate && !endDate) return true;
        const d = new Date(dateStr);
        if (isNaN(d.getTime())) return true;
        if (startDate && d < startDate) return false;
        if (endDate && d > endDate) return false;
        return true;
    };

    // Filtered Datasets
    const filteredCuttingOrders = useMemo(() => {
        return (cuttingOrders || []).filter(o => isDateInRange(o.dateCreated || o.date));
    }, [cuttingOrders, startDate, endDate]);

    const filteredSales = useMemo(() => {
        return (sales || []).filter(s => isDateInRange(s.date));
    }, [sales, startDate, endDate]);

    const filteredDiary = useMemo(() => {
        return (diaryEntries || []).filter(d => isDateInRange(d.date));
    }, [diaryEntries, startDate, endDate]);

    const filteredTransfers = useMemo(() => {
        return (transfers || []).filter(t => isDateInRange(t.date));
    }, [transfers, startDate, endDate]);

    const filteredGumming = useMemo(() => {
        return (gummingEntries || []).filter(g => isDateInRange(g.date));
    }, [gummingEntries, startDate, endDate]);

    const filteredWindows = useMemo(() => {
        return (windowEntries || []).filter(w => isDateInRange(w.date));
    }, [windowEntries, startDate, endDate]);

    // Cutters List
    const cutters = useMemo(() => {
        return (staffList || []).filter(s => s.role === 'CUTTER');
    }, [staffList]);

    // --- METRICS COMPUTATION ---
    const misStats = useMemo(() => {
        // Cutting Metrics
        let totalReamsCut = 0;
        let totalSheetsCut = 0;
        let totalPlannedCuttings = 0;
        let totalCompletedCuttings = 0;
        let pendingCuttingOrdersCount = 0;
        let completedCuttingOrdersCount = 0;

        (filteredCuttingOrders || []).forEach(o => {
            const reams = o.paperReams !== undefined ? o.paperReams : ((o.paperQuantity || 0) / 500);
            totalReamsCut += (reams || 0);
            totalSheetsCut += (o.paperQuantity || 0);

            let orderDone = true;
            (o.outputs || []).forEach(out => {
                totalPlannedCuttings += (out.plannedQuantity || 0);
                const completed = out.completedQuantity !== undefined ? out.completedQuantity : (o.status === 'COMPLETED' ? out.plannedQuantity : 0);
                totalCompletedCuttings += completed;
                if (completed < out.plannedQuantity) {
                    orderDone = false;
                }
            });

            if (o.status === 'COMPLETED' || orderDone) {
                completedCuttingOrdersCount++;
            } else {
                pendingCuttingOrdersCount++;
            }
        });

        const totalCuttingsLeft = Math.max(0, totalPlannedCuttings - totalCompletedCuttings);
        const overallUps = totalSheetsCut > 0 ? (totalPlannedCuttings / totalSheetsCut).toFixed(2) : '0';

        // Cutter-by-Cutter breakdown
        const cutterStatsMap: Record<string, {
            id: string;
            name: string;
            totalCompletedToday: number;
            totalCompletedPeriod: number;
            totalPlannedPeriod: number;
            totalLeft: number;
            reamsHandled: number;
            sheetsHandled: number;
            activeOrdersCount: number;
            completedOrdersCount: number;
            avgUps: number;
        }> = {};

        // Initialize cutters
        cutters.forEach(c => {
            cutterStatsMap[c.id] = {
                id: c.id,
                name: c.name,
                totalCompletedToday: 0,
                totalCompletedPeriod: 0,
                totalPlannedPeriod: 0,
                totalLeft: 0,
                reamsHandled: 0,
                sheetsHandled: 0,
                activeOrdersCount: 0,
                completedOrdersCount: 0,
                avgUps: 0
            };
        });

        const todayStr = new Date().toISOString().split('T')[0];

        (cuttingOrders || []).forEach(o => {
            const isToday = (o.dateCreated || o.date || '').startsWith(todayStr);
            const inPeriod = isDateInRange(o.dateCreated || o.date);
            const cid = o.assignedTo;

            if (cid && cutterStatsMap[cid]) {
                const reams = o.paperReams !== undefined ? o.paperReams : ((o.paperQuantity || 0) / 500);
                let isOrderDone = true;

                (o.outputs || []).forEach(out => {
                    const completed = out.completedQuantity !== undefined ? out.completedQuantity : (o.status === 'COMPLETED' ? out.plannedQuantity : 0);
                    if (isToday) {
                        cutterStatsMap[cid].totalCompletedToday += completed;
                    }
                    if (inPeriod) {
                        cutterStatsMap[cid].totalCompletedPeriod += completed;
                        cutterStatsMap[cid].totalPlannedPeriod += (out.plannedQuantity || 0);
                    }
                    if (completed < out.plannedQuantity) {
                        isOrderDone = false;
                        if (inPeriod) {
                            cutterStatsMap[cid].totalLeft += (out.plannedQuantity - completed);
                        }
                    }
                });

                if (inPeriod) {
                    cutterStatsMap[cid].reamsHandled += reams;
                    cutterStatsMap[cid].sheetsHandled += (o.paperQuantity || 0);
                    if (isOrderDone || o.status === 'COMPLETED') {
                        cutterStatsMap[cid].completedOrdersCount++;
                    } else {
                        cutterStatsMap[cid].activeOrdersCount++;
                    }
                }
            }
        });

        // Compute average UPS for each cutter
        Object.values(cutterStatsMap).forEach(cs => {
            cs.avgUps = cs.sheetsHandled > 0 ? parseFloat((cs.totalPlannedPeriod / cs.sheetsHandled).toFixed(2)) : 0;
        });

        // Sales & Revenue Metrics
        let totalRevenue = 0;
        let totalSalesCount = filteredSales.length;
        let totalUnitsSold = 0;
        let totalCashCollected = 0;
        let totalCreditGiven = 0;
        const categorySalesMap: Record<string, { units: number; revenue: number }> = {};
        const sizeSalesMap: Record<string, number> = {};

        filteredSales.forEach(s => {
            totalRevenue += (s.totalAmount || 0);
            if (s.paymentMode === 'CASH' || s.paymentMode === 'UPI') {
                totalCashCollected += (s.totalAmount || 0);
            } else {
                totalCreditGiven += (s.totalAmount || 0);
            }

            (s.items || []).forEach(item => {
                totalUnitsSold += (item.quantity || 0);
                const prod = (products || []).find(p => p.id === item.productId);
                const cat = prod?.category || 'Other';
                const size = prod?.size || item.productName.split(' ')[0] || 'Standard';

                if (!categorySalesMap[cat]) categorySalesMap[cat] = { units: 0, revenue: 0 };
                categorySalesMap[cat].units += (item.quantity || 0);
                categorySalesMap[cat].revenue += ((item.quantity || 0) * (item.unitPrice || 0));

                sizeSalesMap[size] = (sizeSalesMap[size] || 0) + (item.quantity || 0);
            });
        });

        // Finished Goods in Factory vs Office
        let totalFactoryFinishedStock = 0;
        let totalOfficeStock = 0;
        let totalCutStockAtMakingStation = 0;
        let totalWipStock = 0;

        (products || []).forEach(p => {
            const facInhouse = p.current_stock_factory_inhouse || 0;
            const facOutside = p.current_stock_factory_outside || 0;
            const legacyFac = p.current_stock_factory || 0;
            totalFactoryFinishedStock += (facInhouse + facOutside > 0 ? (facInhouse + facOutside) : legacyFac);
            totalOfficeStock += (p.current_stock_office || 0);
            totalCutStockAtMakingStation += (p.current_stock_cut || 0);
            totalWipStock += (p.current_stock_wip || 0);
        });

        // Paper Inventory
        let totalPaperReamsInStock = 0;
        (paperStock || []).forEach(ps => {
            totalPaperReamsInStock += (ps.reams || 0);
        });

        // Customer Ledger Total Balances
        let totalCustomerOutstanding = 0;
        (customers || []).forEach(c => {
            if (c.currentBalance > 0) totalCustomerOutstanding += c.currentBalance;
        });

        // Worker Diary totals
        let totalDiaryPieces = 0;
        let totalDiaryCost = 0;
        const workerDiaryMap: Record<string, { name: string; pieces: number; cost: number; entries: number }> = {};

        filteredDiary.forEach(d => {
            totalDiaryPieces += (d.quantity || 0);
            totalDiaryCost += (d.totalCost || 0);
            const wName = d.staffName || 'Worker';
            if (!workerDiaryMap[wName]) workerDiaryMap[wName] = { name: wName, pieces: 0, cost: 0, entries: 0 };
            workerDiaryMap[wName].pieces += (d.quantity || 0);
            workerDiaryMap[wName].cost += (d.totalCost || 0);
            workerDiaryMap[wName].entries++;
        });

        // Top sizes list
        const topSizesList = Object.entries(sizeSalesMap)
            .map(([size, units]) => ({ size, units }))
            .sort((a, b) => b.units - a.units)
            .slice(0, 8);

        // Category Sales list for Charts
        const categoryChartData = Object.entries(categorySalesMap).map(([name, val]) => ({
            name: name.replace(' Envelope', ''),
            units: val.units,
            revenue: val.revenue
        })).sort((a, b) => b.revenue - a.revenue);

        return {
            totalReamsCut,
            totalSheetsCut,
            totalPlannedCuttings,
            totalCompletedCuttings,
            totalCuttingsLeft,
            pendingCuttingOrdersCount,
            completedCuttingOrdersCount,
            overallUps,
            cutterStats: Object.values(cutterStatsMap),
            totalRevenue,
            totalSalesCount,
            totalUnitsSold,
            totalCashCollected,
            totalCreditGiven,
            totalFactoryFinishedStock,
            totalOfficeStock,
            totalCutStockAtMakingStation,
            totalWipStock,
            totalPaperReamsInStock,
            totalCustomerOutstanding,
            totalDiaryPieces,
            totalDiaryCost,
            workerDiaryList: Object.values(workerDiaryMap).sort((a, b) => b.pieces - a.pieces),
            topSizesList,
            categoryChartData
        };
    }, [filteredCuttingOrders, cuttingOrders, filteredSales, filteredDiary, paperStock, products, customers, cutters, isDateInRange]);

    const handlePrintReport = () => {
        window.print();
    };

    return (
        <div className="w-full flex flex-col bg-slate-50 text-slate-800 rounded-2xl border border-slate-200 shadow-sm overflow-hidden animate-in fade-in duration-300">
            {/* --- TOP HEADER & CONTROLS --- */}
            <header className="bg-white border-b border-slate-200 px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 shrink-0 shadow-xs print:hidden">
                <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-600 via-blue-600 to-sky-500 flex items-center justify-center text-white shadow-md shadow-indigo-200">
                        <Sparkles size={24} className="animate-pulse" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h2 className="text-2xl font-black tracking-tight text-slate-900">
                                ERP Performance & MIS Analytics
                            </h2>
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider bg-indigo-100 text-indigo-800 border border-indigo-200">
                                Executive Suite
                            </span>
                        </div>
                        <p className="text-xs text-slate-500 font-medium">
                            Comprehensive assessment of cutting floor, manufacturing throughput, raw material yield, POS sales, and staff productivity
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    {/* Time Range Filter */}
                    <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-bold">
                        <Calendar size={14} className="text-slate-500 ml-2 mr-1" />
                        <select 
                            value={timeRange} 
                            onChange={(e) => setTimeRange(e.target.value as MISTimeRange)}
                            className="bg-transparent text-slate-800 py-1.5 px-2 outline-none font-bold cursor-pointer"
                        >
                            <option value="TODAY">Today</option>
                            <option value="YESTERDAY">Yesterday</option>
                            <option value="THIS_WEEK">This Week (Mon-Sat)</option>
                            <option value="LAST_WEEK">Last Week</option>
                            <option value="THIS_MONTH">This Month</option>
                            <option value="LAST_MONTH">Last Month</option>
                            <option value="ALL_TIME">All Time</option>
                            <option value="CUSTOM">Custom Range</option>
                        </select>
                    </div>

                    {timeRange === 'CUSTOM' && (
                        <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-slate-300 text-xs">
                            <input 
                                type="date" 
                                value={customStart} 
                                onChange={e => setCustomStart(e.target.value)} 
                                className="px-2 py-1 rounded bg-slate-50 border font-bold text-xs outline-none"
                            />
                            <span className="text-slate-400 font-bold">to</span>
                            <input 
                                type="date" 
                                value={customEnd} 
                                onChange={e => setCustomEnd(e.target.value)} 
                                className="px-2 py-1 rounded bg-slate-50 border font-bold text-xs outline-none"
                            />
                        </div>
                    )}

                    <button 
                        onClick={loadAllData} 
                        disabled={isLoading}
                        className="p-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition font-bold text-xs flex items-center gap-1.5 border border-slate-200"
                        title="Refresh Analytics"
                    >
                        <RefreshCw size={15} className={isLoading ? 'animate-spin' : ''} />
                    </button>

                    <button 
                        onClick={handlePrintReport}
                        className="px-3.5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-black text-xs flex items-center gap-2 shadow-sm transition"
                    >
                        <Printer size={15} /> Print MIS Report
                    </button>
                </div>
            </header>

            {/* --- NAVIGATION TABS --- */}
            <div className="bg-white border-b border-slate-200 px-6 py-2 flex items-center gap-2 overflow-x-auto shrink-0 print:hidden">
                <button
                    onClick={() => setActiveTab('OVERVIEW')}
                    className={`px-4 py-2 rounded-xl text-xs font-black transition flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                        activeTab === 'OVERVIEW' 
                            ? 'bg-indigo-600 text-white shadow-sm' 
                            : 'text-slate-600 hover:bg-slate-100'
                    }`}
                >
                    <Activity size={15} /> Executive Overview
                </button>
                <button
                    onClick={() => setActiveTab('VELOCITY')}
                    className={`px-4 py-2 rounded-xl text-xs font-black transition flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                        activeTab === 'VELOCITY' 
                            ? 'bg-emerald-600 text-white shadow-sm' 
                            : 'text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200'
                    }`}
                >
                    <TrendingUp size={15} /> Inventory Velocity, Dead Stock & Forecast
                </button>
                <button
                    onClick={() => setActiveTab('CUTTING')}
                    className={`px-4 py-2 rounded-xl text-xs font-black transition flex items-center gap-2 ${
                        activeTab === 'CUTTING' 
                            ? 'bg-indigo-600 text-white shadow-sm' 
                            : 'text-slate-600 hover:bg-slate-100'
                    }`}
                >
                    <Scissors size={15} /> Cutting Floor & Cutter Performance
                </button>
                <button
                    onClick={() => setActiveTab('PRODUCTION')}
                    className={`px-4 py-2 rounded-xl text-xs font-black transition flex items-center gap-2 ${
                        activeTab === 'PRODUCTION' 
                            ? 'bg-indigo-600 text-white shadow-sm' 
                            : 'text-slate-600 hover:bg-slate-100'
                    }`}
                >
                    <Hammer size={15} /> Making, Gumming & WIP
                </button>
                <button
                    onClick={() => setActiveTab('SALES')}
                    className={`px-4 py-2 rounded-xl text-xs font-black transition flex items-center gap-2 ${
                        activeTab === 'SALES' 
                            ? 'bg-indigo-600 text-white shadow-sm' 
                            : 'text-slate-600 hover:bg-slate-100'
                    }`}
                >
                    <ShoppingBag size={15} /> Commercial Sales & POS MIS
                </button>
                <button
                    onClick={() => setActiveTab('LABOR')}
                    className={`px-4 py-2 rounded-xl text-xs font-black transition flex items-center gap-2 ${
                        activeTab === 'LABOR' 
                            ? 'bg-indigo-600 text-white shadow-sm' 
                            : 'text-slate-600 hover:bg-slate-100'
                    }`}
                >
                    <Users size={15} /> Worker Diary & Piece-Rate
                </button>
                <button
                    onClick={() => setActiveTab('REPORT')}
                    className={`px-4 py-2 rounded-xl text-xs font-black transition flex items-center gap-2 ${
                        activeTab === 'REPORT' 
                            ? 'bg-indigo-600 text-white shadow-sm' 
                            : 'text-slate-600 hover:bg-slate-100'
                    }`}
                >
                    <FileText size={15} /> Printable MIS Summary
                </button>
            </div>

            {/* --- MAIN CONTENT AREA --- */}
            <div className="p-6 space-y-6">
                {activeTab === 'VELOCITY' && (
                    <InventoryIntelligence products={products} />
                )}

                {/* --- 1. EXECUTIVE OVERVIEW TAB --- */}
                {activeTab === 'OVERVIEW' && (
                    <div className="space-y-6">
                        {/* Top 4 Hero KPIs */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                            {/* Card 1: Cutting Output */}
                            <div className="bg-white p-5 rounded-2xl border-2 border-slate-100 shadow-sm relative overflow-hidden group hover:border-indigo-200 transition">
                                <div className="absolute top-0 left-0 w-1.5 h-full bg-blue-600"></div>
                                <div className="flex justify-between items-start">
                                    <div>
                                        <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                                            Completed Cuttings ({rangeLabel})
                                        </p>
                                        <h3 className="text-3xl font-black text-slate-900 mt-1 font-mono">
                                            {misStats.totalCompletedCuttings.toLocaleString()}
                                        </h3>
                                        <p className="text-xs font-bold text-slate-500 mt-1">
                                            Backlog Left: <span className="text-amber-600 font-mono font-black">{misStats.totalCuttingsLeft.toLocaleString()} Pcs</span>
                                        </p>
                                    </div>
                                    <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-black">
                                        <Scissors size={22} />
                                    </div>
                                </div>
                                <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                                    <span>Average UPS Rate:</span>
                                    <span className="font-black text-blue-700 font-mono bg-blue-50 px-2 py-0.5 rounded-md">
                                        {misStats.overallUps} UPS
                                    </span>
                                </div>
                            </div>

                            {/* Card 2: Paper Material Pulled */}
                            <div className="bg-white p-5 rounded-2xl border-2 border-slate-100 shadow-sm relative overflow-hidden group hover:border-indigo-200 transition">
                                <div className="absolute top-0 left-0 w-1.5 h-full bg-amber-500"></div>
                                <div className="flex justify-between items-start">
                                    <div>
                                        <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                                            Paper Consumed ({rangeLabel})
                                        </p>
                                        <h3 className="text-3xl font-black text-slate-900 mt-1 font-mono">
                                            {misStats.totalReamsCut.toFixed(1)} <span className="text-base text-slate-500 font-sans font-bold">Reams</span>
                                        </h3>
                                        <p className="text-xs font-bold text-slate-500 mt-1">
                                            Sheets Pulled: <span className="text-indigo-600 font-mono font-black">{misStats.totalSheetsCut.toLocaleString()} Sheets</span>
                                        </p>
                                    </div>
                                    <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-black">
                                        <Layers size={22} />
                                    </div>
                                </div>
                                <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                                    <span>Current Paper in Stock:</span>
                                    <span className="font-black text-amber-700 font-mono bg-amber-50 px-2 py-0.5 rounded-md">
                                        {misStats.totalPaperReamsInStock} Reams
                                    </span>
                                </div>
                            </div>

                            {/* Card 3: POS Sales & Revenue */}
                            <div className="bg-white p-5 rounded-2xl border-2 border-slate-100 shadow-sm relative overflow-hidden group hover:border-indigo-200 transition">
                                <div className="absolute top-0 left-0 w-1.5 h-full bg-emerald-500"></div>
                                <div className="flex justify-between items-start">
                                    <div>
                                        <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                                            POS Gross Revenue ({rangeLabel})
                                        </p>
                                        <h3 className="text-3xl font-black text-slate-900 mt-1 font-mono">
                                            ₹{misStats.totalRevenue.toLocaleString()}
                                        </h3>
                                        <p className="text-xs font-bold text-slate-500 mt-1">
                                            Envelopes Sold: <span className="text-emerald-600 font-mono font-black">{misStats.totalUnitsSold.toLocaleString()} Pcs</span>
                                        </p>
                                    </div>
                                    <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-black">
                                        <IndianRupee size={22} />
                                    </div>
                                </div>
                                <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                                    <span>Invoices / Bills:</span>
                                    <span className="font-black text-emerald-700 font-mono bg-emerald-50 px-2 py-0.5 rounded-md">
                                        {misStats.totalSalesCount} Orders
                                    </span>
                                </div>
                            </div>

                            {/* Card 4: Factory Finished Goods Stock */}
                            <div className="bg-white p-5 rounded-2xl border-2 border-slate-100 shadow-sm relative overflow-hidden group hover:border-indigo-200 transition">
                                <div className="absolute top-0 left-0 w-1.5 h-full bg-purple-600"></div>
                                <div className="flex justify-between items-start">
                                    <div>
                                        <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                                            Factory Ready-made Stock
                                        </p>
                                        <h3 className="text-3xl font-black text-slate-900 mt-1 font-mono">
                                            {misStats.totalFactoryFinishedStock.toLocaleString()} <span className="text-base text-slate-500 font-sans font-bold">Pcs</span>
                                        </h3>
                                        <p className="text-xs font-bold text-slate-500 mt-1">
                                            Office Available: <span className="text-purple-600 font-mono font-black">{misStats.totalOfficeStock.toLocaleString()} Pcs</span>
                                        </p>
                                    </div>
                                    <div className="w-12 h-12 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center font-black">
                                        <Boxes size={22} />
                                    </div>
                                </div>
                                <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                                    <span>Making WIP:</span>
                                    <span className="font-black text-purple-700 font-mono bg-purple-50 px-2 py-0.5 rounded-md">
                                        {misStats.totalCutStockAtMakingStation.toLocaleString()} Cuts
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Cutter Performance Row on Overview */}
                        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4 mb-5">
                                <div>
                                    <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                                        <Scissors size={20} className="text-indigo-600" /> Cutting Master Productivity Assessment
                                    </h3>
                                    <p className="text-xs text-slate-500 mt-0.5">
                                        Real-time performance of each cutter: Today's cuts, Period Output, Pending Queue, and UPS Efficiency
                                    </p>
                                </div>
                                <div className="flex items-center gap-3">
                                    <div className="px-3 py-1 bg-green-50 text-green-800 rounded-xl text-xs font-black border border-green-200">
                                        Total Cut Done ({rangeLabel}): {misStats.totalCompletedCuttings.toLocaleString()} Pcs
                                    </div>
                                    <div className="px-3 py-1 bg-amber-50 text-amber-800 rounded-xl text-xs font-black border border-amber-200">
                                        Total Queue Left: {misStats.totalCuttingsLeft.toLocaleString()} Pcs
                                    </div>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                {misStats.cutterStats.map((c) => (
                                    <div key={c.id} className="p-4 rounded-xl border-2 border-slate-100 hover:border-indigo-200 bg-slate-50/50 transition">
                                        <div className="flex justify-between items-start mb-3">
                                            <div className="flex items-center gap-2.5">
                                                <div className="w-9 h-9 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-black text-sm">
                                                    {(c.name || 'C')[0]}
                                                </div>
                                                <div>
                                                    <h4 className="font-black text-slate-900 text-sm">{c.name}</h4>
                                                    <span className="text-[10px] font-bold text-slate-400 uppercase">Cutting Master</span>
                                                </div>
                                            </div>
                                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                                                c.activeOrdersCount > 0 ? 'bg-blue-100 text-blue-800' : 'bg-emerald-100 text-emerald-800'
                                            }`}>
                                                {c.activeOrdersCount > 0 ? `${c.activeOrdersCount} Active Jobs` : 'Queue Clear'}
                                            </span>
                                        </div>

                                        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200 text-xs">
                                            <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                                                <span className="text-[10px] font-bold text-slate-400 block uppercase">Today's Output</span>
                                                <span className="text-base font-black text-blue-700 font-mono">{c.totalCompletedToday.toLocaleString()}</span>
                                                <span className="text-[10px] text-slate-400 ml-1">cuts</span>
                                            </div>
                                            <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                                                <span className="text-[10px] font-bold text-slate-400 block uppercase">Cutting Left</span>
                                                <span className="text-base font-black text-amber-700 font-mono">{c.totalLeft.toLocaleString()}</span>
                                                <span className="text-[10px] text-slate-400 ml-1">cuts</span>
                                            </div>
                                            <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                                                <span className="text-[10px] font-bold text-slate-400 block uppercase">Period Total</span>
                                                <span className="text-base font-black text-emerald-700 font-mono">{c.totalCompletedPeriod.toLocaleString()}</span>
                                            </div>
                                            <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                                                <span className="text-[10px] font-bold text-slate-400 block uppercase">Avg UPS</span>
                                                <span className="text-base font-black text-purple-700 font-mono">{c.avgUps || '--'}</span>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Production Flow vs Sales Charts */}
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            {/* Top Selling Sizes */}
                            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                                <h3 className="text-base font-black text-slate-900 mb-4 flex items-center justify-between">
                                    <span>Top Envelope Sizes Dispatched (Units)</span>
                                    <span className="text-xs text-slate-400 font-bold">{rangeLabel}</span>
                                </h3>
                                <div className="h-64">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={misStats.topSizesList}>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                                            <XAxis dataKey="size" stroke="#64748B" fontSize={11} fontWeight={700} />
                                            <YAxis stroke="#64748B" fontSize={11} fontWeight={700} />
                                            <Tooltip 
                                                formatter={(val: number) => [`${val.toLocaleString()} Pcs`, 'Units Sold']}
                                                contentStyle={{ backgroundColor: '#1E293B', color: '#FFF', borderRadius: 8, fontWeight: 700 }}
                                            />
                                            <Bar dataKey="units" fill="#3B82F6" radius={[6, 6, 0, 0]} />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>

                            {/* Revenue by Product Category */}
                            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                                <h3 className="text-base font-black text-slate-900 mb-4 flex items-center justify-between">
                                    <span>Revenue Contribution by Category</span>
                                    <span className="text-xs text-slate-400 font-bold">{rangeLabel}</span>
                                </h3>
                                <div className="h-64">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <PieChart>
                                            <Pie
                                                data={misStats.categoryChartData}
                                                dataKey="revenue"
                                                nameKey="name"
                                                cx="50%"
                                                cy="50%"
                                                outerRadius={80}
                                                innerRadius={45}
                                                paddingAngle={3}
                                            >
                                                {misStats.categoryChartData.map((entry, index) => (
                                                    <Cell key={`cell-${index}`} fill={PALETTE[index % PALETTE.length]} />
                                                ))}
                                            </Pie>
                                            <Tooltip 
                                                formatter={(val: number) => [`₹${val.toLocaleString()}`, 'Revenue']}
                                                contentStyle={{ backgroundColor: '#1E293B', color: '#FFF', borderRadius: 8, fontWeight: 700 }}
                                            />
                                            <Legend verticalAlign="bottom" height={36} iconType="circle" />
                                        </PieChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* --- 2. CUTTING DEPARTMENT TAB --- */}
                {activeTab === 'CUTTING' && (
                    <div className="space-y-6">
                        {/* Summary Cards for Cutting */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                                <span className="text-xs font-black uppercase text-slate-400 block">Total Paper Pulled</span>
                                <div className="text-2xl font-black text-indigo-700 font-mono mt-1">
                                    {misStats.totalReamsCut.toFixed(1)} Reams <span className="text-sm font-sans font-bold text-slate-500">({misStats.totalSheetsCut.toLocaleString()} Sheets)</span>
                                </div>
                                <p className="text-xs text-slate-500 mt-1">Raw paper converted on the cutting table</p>
                            </div>

                            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                                <span className="text-xs font-black uppercase text-slate-400 block">Total Cuttings Generated</span>
                                <div className="text-2xl font-black text-emerald-700 font-mono mt-1">
                                    {misStats.totalCompletedCuttings.toLocaleString()} Envelopes
                                </div>
                                <p className="text-xs text-slate-500 mt-1">Total cut outputs handed over to Making Station</p>
                            </div>

                            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                                <span className="text-xs font-black uppercase text-slate-400 block">Average Machine UPS</span>
                                <div className="text-2xl font-black text-amber-700 font-mono mt-1">
                                    {misStats.overallUps} Cuttings / Sheet
                                </div>
                                <p className="text-xs text-slate-500 mt-1">Efficiency metric of sheet layout & die utilization</p>
                            </div>
                        </div>

                        {/* Detailed Cutter Table */}
                        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                            <div className="p-5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                                <div>
                                    <h3 className="font-black text-base text-slate-900">
                                        Cutter Detailed Performance Scorecard
                                    </h3>
                                    <p className="text-xs text-slate-500">Individual cutter output, workload, and efficiency tracking</p>
                                </div>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-slate-100 text-slate-600 font-black uppercase tracking-wider border-b border-slate-200">
                                        <tr>
                                            <th className="p-4">Cutter Name</th>
                                            <th className="p-4">Today's Cuts</th>
                                            <th className="p-4">Period Finished Cuts</th>
                                            <th className="p-4">Pending Cuts (Left)</th>
                                            <th className="p-4">Reams Handled</th>
                                            <th className="p-4">Sheets Pulled</th>
                                            <th className="p-4">Average UPS</th>
                                            <th className="p-4">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200 font-bold">
                                        {misStats.cutterStats.map((c) => (
                                            <tr key={c.id} className="hover:bg-slate-50 transition">
                                                <td className="p-4 flex items-center gap-2">
                                                    <div className="w-7 h-7 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-black">
                                                        {(c.name || 'C')[0]}
                                                    </div>
                                                    <span className="font-black text-slate-900">{c.name}</span>
                                                </td>
                                                <td className="p-4 font-mono font-black text-blue-700 text-sm">{c.totalCompletedToday.toLocaleString()}</td>
                                                <td className="p-4 font-mono font-black text-emerald-700 text-sm">{c.totalCompletedPeriod.toLocaleString()}</td>
                                                <td className="p-4 font-mono font-black text-amber-700 text-sm">{c.totalLeft.toLocaleString()}</td>
                                                <td className="p-4 font-mono text-slate-700">{c.reamsHandled.toFixed(1)} Reams</td>
                                                <td className="p-4 font-mono text-slate-700">{c.sheetsHandled.toLocaleString()}</td>
                                                <td className="p-4 font-mono font-black text-purple-700 text-sm">{c.avgUps || '--'} UPS</td>
                                                <td className="p-4">
                                                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase ${
                                                        c.activeOrdersCount > 0 ? 'bg-amber-100 text-amber-800' : 'bg-green-100 text-green-800'
                                                    }`}>
                                                        {c.activeOrdersCount > 0 ? `${c.activeOrdersCount} Pending` : 'All Clear'}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                    <tfoot className="bg-slate-100 font-black text-slate-900 border-t-2 border-slate-300">
                                        <tr>
                                            <td className="p-4 uppercase">Total All Cutters</td>
                                            <td className="p-4 font-mono text-blue-800 text-sm">
                                                {misStats.cutterStats.reduce((acc, c) => acc + c.totalCompletedToday, 0).toLocaleString()}
                                            </td>
                                            <td className="p-4 font-mono text-emerald-800 text-sm">
                                                {misStats.totalCompletedCuttings.toLocaleString()}
                                            </td>
                                            <td className="p-4 font-mono text-amber-800 text-sm">
                                                {misStats.totalCuttingsLeft.toLocaleString()}
                                            </td>
                                            <td className="p-4 font-mono text-slate-800">
                                                {misStats.totalReamsCut.toFixed(1)} Reams
                                            </td>
                                            <td className="p-4 font-mono text-slate-800">
                                                {misStats.totalSheetsCut.toLocaleString()}
                                            </td>
                                            <td className="p-4 font-mono text-purple-800 text-sm">
                                                {misStats.overallUps} UPS
                                            </td>
                                            <td className="p-4 font-mono text-slate-800">
                                                {misStats.pendingCuttingOrdersCount} Active Orders
                                            </td>
                                        </tr>
                                    </tfoot>
                                </table>
                            </div>
                        </div>
                    </div>
                )}

                {/* --- 3. PRODUCTION & MAKING FLOOR TAB --- */}
                {activeTab === 'PRODUCTION' && (
                    <div className="space-y-6">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                                <span className="text-xs font-black uppercase text-slate-400 block">Cut Stock Waiting at Making</span>
                                <div className="text-2xl font-black text-blue-700 font-mono mt-1">
                                    {misStats.totalCutStockAtMakingStation.toLocaleString()} Cuttings
                                </div>
                                <p className="text-xs text-slate-500 mt-1">Ready to be issued to machine or gumming makers</p>
                            </div>

                            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                                <span className="text-xs font-black uppercase text-slate-400 block">Making Work-In-Progress (WIP)</span>
                                <div className="text-2xl font-black text-amber-700 font-mono mt-1">
                                    {misStats.totalWipStock.toLocaleString()} Envelopes
                                </div>
                                <p className="text-xs text-slate-500 mt-1">Envelopes currently with outside & in-house makers</p>
                            </div>

                            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                                <span className="text-xs font-black uppercase text-slate-400 block">Ready Finished Factory Stock</span>
                                <div className="text-2xl font-black text-emerald-700 font-mono mt-1">
                                    {misStats.totalFactoryFinishedStock.toLocaleString()} Pcs
                                </div>
                                <p className="text-xs text-slate-500 mt-1">Finished goods ready for dispatch or office transfer</p>
                            </div>
                        </div>

                        {/* Gumming & Window Vendor Breakdown */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                                <h3 className="text-base font-black text-slate-900 mb-4 flex items-center justify-between">
                                    <span>Gumming Floor Activity</span>
                                    <span className="text-xs text-slate-400 font-bold">{filteredGumming.length} Entries</span>
                                </h3>
                                <div className="space-y-3">
                                    {['KAMRAN', 'GOPU'].map(person => {
                                        const pEntries = filteredGumming.filter(g => g.person === person);
                                        const totalQty = pEntries.reduce((acc, g) => acc + (g.quantity || 0), 0);
                                        const totalCost = pEntries.reduce((acc, g) => acc + (g.totalCost || 0), 0);
                                        return (
                                            <div key={person} className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                                                <div>
                                                    <h4 className="font-black text-slate-800 text-sm">{person} (Gumming Master)</h4>
                                                    <p className="text-xs text-slate-500">{pEntries.length} production batches</p>
                                                </div>
                                                <div className="text-right">
                                                    <div className="font-mono font-black text-indigo-700 text-base">{totalQty.toLocaleString()} Pcs</div>
                                                    <div className="text-xs font-bold text-slate-500">₹{totalCost.toLocaleString()} Cost</div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                                <h3 className="text-base font-black text-slate-900 mb-4 flex items-center justify-between">
                                    <span>Window Pasting & Film Activity</span>
                                    <span className="text-xs text-slate-400 font-bold">{filteredWindows.length} Batches</span>
                                </h3>
                                <div className="p-4 bg-sky-50 rounded-xl border border-sky-200">
                                    <div className="flex justify-between items-center mb-2">
                                        <span className="text-xs font-bold text-sky-800">Sent to Plastic Man:</span>
                                        <span className="font-mono font-black text-sky-950 text-sm">
                                            {filteredWindows.filter(w => w.type === 'SENT_TO_PLASTIC_MAN').reduce((acc, w) => acc + (w.quantity || 0), 0).toLocaleString()} Pcs
                                        </span>
                                    </div>
                                    <div className="flex justify-between items-center mb-2">
                                        <span className="text-xs font-bold text-emerald-800">Received After Film Pasting:</span>
                                        <span className="font-mono font-black text-emerald-950 text-sm">
                                            {filteredWindows.filter(w => w.type === 'RECEIVED_FROM_PLASTIC_MAN').reduce((acc, w) => acc + (w.quantity || 0), 0).toLocaleString()} Pcs
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* --- 4. SALES & COMMERCIAL MIS TAB --- */}
                {activeTab === 'SALES' && (
                    <div className="space-y-6">
                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                                <span className="text-xs font-black uppercase text-slate-400 block">Total POS Revenue</span>
                                <div className="text-2xl font-black text-emerald-700 font-mono mt-1">₹{misStats.totalRevenue.toLocaleString()}</div>
                                <p className="text-xs text-slate-500 mt-1">{misStats.totalSalesCount} total billing tickets</p>
                            </div>

                            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                                <span className="text-xs font-black uppercase text-slate-400 block">Envelopes Sold</span>
                                <div className="text-2xl font-black text-blue-700 font-mono mt-1">{misStats.totalUnitsSold.toLocaleString()} Pcs</div>
                                <p className="text-xs text-slate-500 mt-1">Finished units dispatched</p>
                            </div>

                            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                                <span className="text-xs font-black uppercase text-slate-400 block">Cash & Instant UPI</span>
                                <div className="text-2xl font-black text-indigo-700 font-mono mt-1">₹{misStats.totalCashCollected.toLocaleString()}</div>
                                <p className="text-xs text-slate-500 mt-1">Immediate cashflow realization</p>
                            </div>

                            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                                <span className="text-xs font-black uppercase text-slate-400 block">Customer Credit Balance</span>
                                <div className="text-2xl font-black text-rose-700 font-mono mt-1">₹{misStats.totalCustomerOutstanding.toLocaleString()}</div>
                                <p className="text-xs text-slate-500 mt-1">Total pending market receivables</p>
                            </div>
                        </div>

                        {/* Top 10 Best Selling SKUs */}
                        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
                            <h3 className="text-base font-black text-slate-900 mb-4">Fast-Moving Envelope Sizes Ranking</h3>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                                {misStats.topSizesList.map((item, idx) => (
                                    <div key={item.size} className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <span className="w-6 h-6 rounded-full bg-slate-200 text-slate-700 text-xs font-black flex items-center justify-center">
                                                #{idx + 1}
                                            </span>
                                            <span className="font-mono font-black text-slate-900 text-sm">{item.size}</span>
                                        </div>
                                        <span className="font-mono font-black text-blue-700 text-sm">{item.units.toLocaleString()} Pcs</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                )}

                {/* --- 5. WORKER DIARY & LABOR MIS TAB --- */}
                {activeTab === 'LABOR' && (
                    <div className="space-y-6">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                                <span className="text-xs font-black uppercase text-slate-400 block">Total Pieces Logged in Diary</span>
                                <div className="text-2xl font-black text-indigo-700 font-mono mt-1">{misStats.totalDiaryPieces.toLocaleString()} Pcs</div>
                                <p className="text-xs text-slate-500 mt-1">Individual worker piece counts recorded</p>
                            </div>

                            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                                <span className="text-xs font-black uppercase text-slate-400 block">Total Piece-Rate Wages Accrued</span>
                                <div className="text-2xl font-black text-emerald-700 font-mono mt-1">₹{misStats.totalDiaryCost.toLocaleString()}</div>
                                <p className="text-xs text-slate-500 mt-1">Labor cost computed from rate charts</p>
                            </div>
                        </div>

                        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                            <div className="p-5 border-b border-slate-200 bg-slate-50">
                                <h3 className="font-black text-base text-slate-900">Worker Productivity Breakdown</h3>
                            </div>
                            <table className="w-full text-left text-xs">
                                <thead className="bg-slate-100 text-slate-600 font-black uppercase">
                                    <tr>
                                        <th className="p-4">Staff / Worker</th>
                                        <th className="p-4">Batches Logged</th>
                                        <th className="p-4">Total Output (Pcs)</th>
                                        <th className="p-4">Total Earnings (₹)</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200 font-bold">
                                    {misStats.workerDiaryList.map((w) => (
                                        <tr key={w.name} className="hover:bg-slate-50">
                                            <td className="p-4 font-black text-slate-900">{w.name}</td>
                                            <td className="p-4 font-mono text-slate-600">{w.entries} entries</td>
                                            <td className="p-4 font-mono font-black text-blue-700 text-sm">{w.pieces.toLocaleString()}</td>
                                            <td className="p-4 font-mono font-black text-emerald-700 text-sm">₹{w.cost.toLocaleString()}</td>
                                        </tr>
                                    ))}
                                    {misStats.workerDiaryList.length === 0 && (
                                        <tr>
                                            <td colSpan={4} className="p-8 text-center text-slate-400 font-bold">
                                                No worker diary entries recorded for this time range.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* --- 6. PRINTABLE MIS REPORT --- */}
                {activeTab === 'REPORT' && (
                    <div className="bg-white p-8 rounded-3xl border border-slate-300 shadow-md space-y-6 max-w-5xl mx-auto print:border-none print:shadow-none print:p-0">
                        <div className="border-b-2 border-slate-900 pb-4 flex justify-between items-start">
                            <div>
                                <h1 className="text-2xl font-black text-slate-900 uppercase tracking-tight">Executive MIS & Performance Assessment Report</h1>
                                <p className="text-xs text-slate-600 font-bold mt-1">Management Information System & Floor Assessment</p>
                            </div>
                            <div className="text-right">
                                <div className="text-xs font-bold text-slate-500">Period: <span className="text-slate-900 font-black">{rangeLabel}</span></div>
                                <div className="text-xs font-bold text-slate-500">Generated: {new Date().toLocaleString()}</div>
                            </div>
                        </div>

                        {/* Executive Summary Table */}
                        <div>
                            <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 mb-2">1. Executive Overview</h3>
                            <div className="grid grid-cols-3 gap-4 text-xs font-bold">
                                <div className="p-3 bg-slate-50 border rounded-xl">
                                    <span className="text-slate-500 block">Total Finished Cuttings:</span>
                                    <span className="text-lg font-black font-mono text-slate-900">{misStats.totalCompletedCuttings.toLocaleString()} Pcs</span>
                                </div>
                                <div className="p-3 bg-slate-50 border rounded-xl">
                                    <span className="text-slate-500 block">Total Paper Pulled:</span>
                                    <span className="text-lg font-black font-mono text-slate-900">{misStats.totalReamsCut.toFixed(1)} Reams ({misStats.totalSheetsCut.toLocaleString()} Sheets)</span>
                                </div>
                                <div className="p-3 bg-slate-50 border rounded-xl">
                                    <span className="text-slate-500 block">POS Sales Revenue:</span>
                                    <span className="text-lg font-black font-mono text-emerald-800">₹{misStats.totalRevenue.toLocaleString()} ({misStats.totalUnitsSold.toLocaleString()} Units)</span>
                                </div>
                            </div>
                        </div>

                        {/* Cutter Performance Table */}
                        <div>
                            <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 mb-2">2. Cutter Performance Scorecard</h3>
                            <table className="w-full text-left text-xs border border-slate-300">
                                <thead className="bg-slate-200 font-black uppercase">
                                    <tr>
                                        <th className="p-2 border">Cutter</th>
                                        <th className="p-2 border">Today's Output</th>
                                        <th className="p-2 border">Period Cuts Done</th>
                                        <th className="p-2 border">Pending Queue</th>
                                        <th className="p-2 border">Avg UPS</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {misStats.cutterStats.map(c => (
                                        <tr key={c.id} className="border-b font-medium">
                                            <td className="p-2 border font-bold">{c.name}</td>
                                            <td className="p-2 border font-mono">{c.totalCompletedToday.toLocaleString()}</td>
                                            <td className="p-2 border font-mono">{c.totalCompletedPeriod.toLocaleString()}</td>
                                            <td className="p-2 border font-mono">{c.totalLeft.toLocaleString()}</td>
                                            <td className="p-2 border font-mono font-bold">{c.avgUps || '--'}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* Stock & Assets */}
                        <div>
                            <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 mb-2">3. Inventory & Financial Balances</h3>
                            <div className="grid grid-cols-2 gap-4 text-xs font-bold">
                                <div className="p-3 bg-slate-50 border rounded-xl space-y-1">
                                    <div className="flex justify-between"><span>Factory Finished Stock:</span><span className="font-mono">{misStats.totalFactoryFinishedStock.toLocaleString()} Pcs</span></div>
                                    <div className="flex justify-between"><span>Office Stock:</span><span className="font-mono">{misStats.totalOfficeStock.toLocaleString()} Pcs</span></div>
                                    <div className="flex justify-between"><span>Making Station Cuts:</span><span className="font-mono">{misStats.totalCutStockAtMakingStation.toLocaleString()} Pcs</span></div>
                                </div>
                                <div className="p-3 bg-slate-50 border rounded-xl space-y-1">
                                    <div className="flex justify-between"><span>Total Raw Paper Stock:</span><span className="font-mono">{misStats.totalPaperReamsInStock} Reams</span></div>
                                    <div className="flex justify-between"><span>Market Credit Dues:</span><span className="font-mono text-rose-700">₹{misStats.totalCustomerOutstanding.toLocaleString()}</span></div>
                                </div>
                            </div>
                        </div>

                        <div className="pt-6 border-t flex justify-between text-xs text-slate-500 font-bold">
                            <span>Report Certified for Internal Management Assessment</span>
                            <span>Factory & Operations Management System</span>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default PerformanceMIS;
