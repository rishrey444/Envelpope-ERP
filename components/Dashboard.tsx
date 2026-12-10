import React, { useState, useMemo, useEffect } from 'react';
import { Product, Sale, Customer, ProductionEntry, PaperStock, CuttingOrder, PackingOrder, ElectionOrderData } from '../types';
import { 
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
    LabelList, PieChart, Pie, Cell, Legend, AreaChart, Area, LineChart, Line 
} from 'recharts';
import { 
    Package, Store, Scissors, Hammer, Truck, AlertTriangle, 
    Boxes, RefreshCw, Layers, TrendingUp, CheckCircle2, Clock, 
    ShoppingBag, Users, FileText, ChevronRight, Cloud, ShieldAlert, 
    Award, ArrowUpRight, ArrowDownRight, Sparkles, Building2, Calendar, Filter,
    Printer, Vote
} from 'lucide-react';
import { InventoryService } from '../services/inventoryService';
import { getPaperTheme } from '../utils';
import PaperSwatch from './PaperSwatch';
import { ElectionPrintReportModal } from './ElectionPrintReportModal';

interface DashboardProps {
  products: Product[];
  mode: 'OFFICE' | 'FACTORY';
}

export type TimeRangeOption = 
  | 'THIS_WEEK'        // Monday to Saturday of this week
  | 'LAST_WEEK'        // Monday to Saturday of last week
  | 'WEEK_BEFORE_LAST' // Monday to Saturday of 2 weeks ago
  | 'THIS_MONTH'       // 1st of month to today
  | 'LAST_MONTH'       // 1st of last month to end of last month
  | 'ALL_TIME';

const CATEGORY_COLORS: Record<string, string> = {
    'White': '#3B82F6',
    'Kraft': '#C26510',      // Orangish brown
    'Brown': '#4A2511',      // Bit deep brown
    'Clothlined': '#059669',
    'Lamination': '#EAB308',  // Yellow deep yellow
    'Yellow': '#FACC15',
    'Colour': '#9333EA',
    'Blue': '#0284C7',
    'Pink': '#EC4899',
    'Green': '#10B981',
    'Sticker': '#F97316',
    'Other': '#64748B'
};

const PALETTE = ['#3B82F6', '#C26510', '#4A2511', '#059669', '#EAB308', '#9333EA', '#EC4899', '#F97316', '#64748B'];

interface TimeRangeBounds {
    start: Date | null;
    end: Date | null;
    prevStart: Date | null;
    prevEnd: Date | null;
    label: string;
    prevLabel: string | null;
    isWeek?: boolean;
    isMonth?: boolean;
    isAll?: boolean;
}

// Helper to compute Mon-Sat week boundaries & previous period for comparison
const getTimeRangeBounds = (option: TimeRangeOption, baseDate: Date = new Date()): TimeRangeBounds => {
    const current = new Date(baseDate);
    const currentDay = current.getDay(); // 0: Sun, 1: Mon, ... 6: Sat
    
    // Days since Monday: Mon -> 0, Tue -> 1, ..., Sat -> 5, Sun -> 6
    const daysSinceMonday = currentDay === 0 ? 6 : currentDay - 1;
    
    const thisMonday = new Date(current);
    thisMonday.setDate(current.getDate() - daysSinceMonday);
    thisMonday.setHours(0, 0, 0, 0);

    const getMonSatWeek = (weeksAgo: number) => {
        const monday = new Date(thisMonday);
        monday.setDate(thisMonday.getDate() - (weeksAgo * 7));
        monday.setHours(0, 0, 0, 0);

        const saturday = new Date(monday);
        saturday.setDate(monday.getDate() + 5);
        saturday.setHours(23, 59, 59, 999);

        return { start: monday, end: saturday };
    };

    switch (option) {
        case 'THIS_WEEK': {
            const currentRange = getMonSatWeek(0);
            const prevRange = getMonSatWeek(1);
            return { 
                ...currentRange, 
                prevStart: prevRange.start, 
                prevEnd: prevRange.end, 
                label: 'This Week (Mon - Sat)', 
                prevLabel: 'Last Week',
                isWeek: true 
            };
        }
        case 'LAST_WEEK': {
            const currentRange = getMonSatWeek(1);
            const prevRange = getMonSatWeek(2);
            return { 
                ...currentRange, 
                prevStart: prevRange.start, 
                prevEnd: prevRange.end, 
                label: 'Last Week (Mon - Sat)', 
                prevLabel: 'Week Before Last',
                isWeek: true 
            };
        }
        case 'WEEK_BEFORE_LAST': {
            const currentRange = getMonSatWeek(2);
            const prevRange = getMonSatWeek(3);
            return { 
                ...currentRange, 
                prevStart: prevRange.start, 
                prevEnd: prevRange.end, 
                label: 'Week Before Last (Mon - Sat)', 
                prevLabel: '3 Weeks Ago',
                isWeek: true 
            };
        }
        case 'THIS_MONTH': {
            const start = new Date(current.getFullYear(), current.getMonth(), 1, 0, 0, 0, 0);
            const end = new Date(current.getFullYear(), current.getMonth() + 1, 0, 23, 59, 59, 999);
            const prevStart = new Date(current.getFullYear(), current.getMonth() - 1, 1, 0, 0, 0, 0);
            const prevEnd = new Date(current.getFullYear(), current.getMonth(), 0, 23, 59, 59, 999);
            return { 
                start, 
                end, 
                prevStart, 
                prevEnd, 
                label: 'This Month', 
                prevLabel: 'Last Month',
                isMonth: true 
            };
        }
        case 'LAST_MONTH': {
            const start = new Date(current.getFullYear(), current.getMonth() - 1, 1, 0, 0, 0, 0);
            const end = new Date(current.getFullYear(), current.getMonth(), 0, 23, 59, 59, 999);
            const prevStart = new Date(current.getFullYear(), current.getMonth() - 2, 1, 0, 0, 0, 0);
            const prevEnd = new Date(current.getFullYear(), current.getMonth() - 1, 0, 23, 59, 59, 999);
            return { 
                start, 
                end, 
                prevStart, 
                prevEnd, 
                label: 'Last Month', 
                prevLabel: '2 Months Ago',
                isMonth: true 
            };
        }
        case 'ALL_TIME':
        default: {
            return { 
                start: null, 
                end: null, 
                prevStart: null, 
                prevEnd: null, 
                label: 'All Time', 
                prevLabel: null,
                isAll: true 
            };
        }
    }
};

const parseSafeDate = (dString?: string | null): Date | null => {
    if (!dString) return null;
    const d = new Date(dString);
    return isNaN(d.getTime()) ? null : d;
};

const Dashboard: React.FC<DashboardProps> = ({ products, mode }) => {
  const [salesData, setSalesData] = useState<Sale[]>([]);
  const [productionLog, setProductionLog] = useState<ProductionEntry[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [staffList, setStaffList] = useState<any[]>([]);
  const [paperStock, setPaperStock] = useState<PaperStock[]>([]);
  const [cuttingOrders, setCuttingOrders] = useState<CuttingOrder[]>([]);
  const [packingOrders, setPackingOrders] = useState<PackingOrder[]>([]);
  const [electionData, setElectionData] = useState<ElectionOrderData | null>(null);
  const [isElectionReportOpen, setIsElectionReportOpen] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  
  // Date range filter state (defaults to 'ALL_TIME' so all operational figures populate immediately)
  const [timeRange, setTimeRange] = useState<TimeRangeOption>('ALL_TIME');

  const loadData = async () => {
      setIsRefreshing(true);
      try {
          const [sales, custs, logs, staff, paper, cutting, packing, elec] = await Promise.all([
              InventoryService.getSales().catch(() => []),
              InventoryService.getCustomers().catch(() => []),
              InventoryService.getProductionLog().catch(() => []),
              InventoryService.getStaff().catch(() => []),
              InventoryService.getPaperStock().catch(() => []),
              InventoryService.getCuttingOrders().catch(() => []),
              InventoryService.getPackingOrders().catch(() => []),
              InventoryService.getElectionData().catch(() => null)
          ]);
          setSalesData(sales || []);
          setCustomers(custs || []);
          setProductionLog(logs || []);
          setStaffList(staff || []);
          setPaperStock(paper || []);
          setCuttingOrders(cutting || []);
          setPackingOrders(packing || []);
          setElectionData(elec || null);
      } catch (err) {
          console.error("Dashboard data load error:", err);
      } finally {
          setIsRefreshing(false);
      }
  };

  useEffect(() => {
      loadData();
      const handleSync = () => loadData();
      window.addEventListener('storage-update', handleSync);
      return () => window.removeEventListener('storage-update', handleSync);
  }, [mode, products]);

  const rangeInfo = useMemo(() => getTimeRangeBounds(timeRange), [timeRange]);

  // Date range selector bar component
  const TimeRangeSelector = () => (
      <div className="bg-white p-3.5 rounded-2xl shadow-xs border border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-indigo-50 text-indigo-700">
                  <Calendar size={18} />
              </div>
              <div>
                  <div className="text-xs font-black uppercase text-slate-400 tracking-wider">Analysis Time Period</div>
                  <div className="text-sm font-black text-slate-800 flex items-center gap-1.5">
                      {rangeInfo.label}
                      {rangeInfo.start && rangeInfo.end && (
                          <span className="text-xs font-semibold text-slate-500 font-mono">
                              ({rangeInfo.start.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – {rangeInfo.end.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })})
                          </span>
                      )}
                  </div>
              </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto max-w-full pb-0.5">
              {[
                  { id: 'THIS_WEEK', label: 'This Week (Mon-Sat)' },
                  { id: 'LAST_WEEK', label: 'Last Week' },
                  { id: 'WEEK_BEFORE_LAST', label: 'Week Before Last' },
                  { id: 'THIS_MONTH', label: 'This Month' },
                  { id: 'LAST_MONTH', label: 'Last Month' },
                  { id: 'ALL_TIME', label: 'All Time' }
              ].map(opt => (
                  <button
                      key={opt.id}
                      onClick={() => setTimeRange(opt.id as TimeRangeOption)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                          timeRange === opt.id
                              ? 'bg-indigo-600 text-white shadow-xs'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                  >
                      {opt.label}
                  </button>
              ))}
          </div>
      </div>
  );

  // ==========================================
  // --- OFFICE DASHBOARD (NO TOTAL REVENUE) ---
  // ==========================================
  const OfficeDashboard = () => {
      const [showLedgerModal, setShowLedgerModal] = useState(false);
      const [stockFilterCategory, setStockFilterCategory] = useState("All");

      // Filter sales by selected time period
      const filteredSales = useMemo(() => {
          if (!rangeInfo.start || !rangeInfo.end) return salesData;
          return salesData.filter(s => {
              const d = parseSafeDate(s.date || (s as any).saleDate || (s as any).createdAt);
              if (!d) return false;
              return d >= rangeInfo.start! && d <= rangeInfo.end!;
          });
      }, [salesData, rangeInfo]);

      // Previous period sales for comparison
      const prevPeriodSales = useMemo(() => {
          if (!rangeInfo.prevStart || !rangeInfo.prevEnd) return [];
          return salesData.filter(s => {
              const d = parseSafeDate(s.date || (s as any).saleDate || (s as any).createdAt);
              if (!d) return false;
              return d >= rangeInfo.prevStart! && d <= rangeInfo.prevEnd!;
          });
      }, [salesData, rangeInfo]);

      // 1. Current Period Total Envelopes Sold & Dispatched (Pieces)
      const currentPieces = useMemo(() => {
          return filteredSales.reduce((sum, s) => {
              const itemPcs = (s.items || []).reduce((acc, it) => acc + (Number(it.quantity) || 0), 0);
              return sum + itemPcs;
          }, 0);
      }, [filteredSales]);

      // Previous Period Total Envelopes Sold (Pieces)
      const prevPieces = useMemo(() => {
          return prevPeriodSales.reduce((sum, s) => {
              const itemPcs = (s.items || []).reduce((acc, it) => acc + (Number(it.quantity) || 0), 0);
              return sum + itemPcs;
          }, 0);
      }, [prevPeriodSales]);

      // Pieces growth calculation
      const piecesGrowthPct = useMemo(() => {
          if (!rangeInfo.prevLabel || prevPieces === 0) return null;
          return Math.round(((currentPieces - prevPieces) / prevPieces) * 100);
      }, [currentPieces, prevPieces, rangeInfo]);

      // 2. Retail vs Wholesale pieces for current period
      const volumeBreakdown = useMemo(() => {
          let retailPcs = 0;
          let wholesalePcs = 0;
          filteredSales.forEach(s => {
              const pcs = (s.items || []).reduce((acc, it) => acc + (Number(it.quantity) || 0), 0);
              if (s.paymentMode === 'WHOLESALE') {
                  wholesalePcs += pcs;
              } else {
                  retailPcs += pcs;
              }
          });
          return { retailPcs, wholesalePcs };
      }, [filteredSales]);

      // 3. Orders stats in period
      const periodOrdersCount = filteredSales.length;
      const prevOrdersCount = prevPeriodSales.length;
      const ordersDiff = periodOrdersCount - prevOrdersCount;
      const deliveredCount = filteredSales.filter(s => s.dispatchStatus === 'DELIVERED').length;
      const pendingDispatchCount = filteredSales.filter(s => s.dispatchStatus === 'PENDING').length;
      const activePackingOrdersCount = packingOrders.filter(p => p.status === 'PENDING').length;

      // 4. Customer Outstanding (Ledger Receivables)
      const totalOutstandingDebt = useMemo(() => {
          return customers.reduce((acc, c) => acc + (Number(c.currentBalance) || 0), 0);
      }, [customers]);

      const debtorsList = useMemo(() => {
          return customers.filter(c => (Number(c.currentBalance) || 0) > 0).sort((a, b) => b.currentBalance - a.currentBalance);
      }, [customers]);

      // 5. Office Counter Stock Ready
      const totalOfficeStock = useMemo(() => {
          return products.reduce((acc, p) => acc + (Number(p.current_stock_office) || 0), 0);
      }, [products]);

      // 6. Detailed Trend Graph (Mon to Sat for weeks, or weeks for months)
      const salesTrend = useMemo(() => {
          // A) When a Mon-Sat week is selected, explicitly generate all 6 days (Mon to Sat)
          if (rangeInfo.isWeek && rangeInfo.start) {
              const days: { date: string; label: string; pieces: number; orders: number }[] = [];
              const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
              
              for (let i = 0; i < 6; i++) {
                  const dayDate = new Date(rangeInfo.start);
                  dayDate.setDate(rangeInfo.start.getDate() + i);
                  const key = dayDate.toISOString().split('T')[0];
                  const label = `${dayNames[i]} (${dayDate.getDate()} ${dayDate.toLocaleDateString(undefined, { month: 'short' })})`;

                  let pcs = 0;
                  let ord = 0;
                  filteredSales.forEach(s => {
                      const sd = parseSafeDate(s.date || (s as any).saleDate || (s as any).createdAt);
                      if (sd && sd.toISOString().split('T')[0] === key) {
                          pcs += (s.items || []).reduce((sum, it) => sum + (Number(it.quantity) || 0), 0);
                          ord += 1;
                      }
                  });

                  days.push({ date: key, label, pieces: pcs, orders: ord });
              }
              return days;
          }

          // B) When Month is selected, group into 4-5 weekly blocks or daily
          if (rangeInfo.isMonth && rangeInfo.start && rangeInfo.end) {
              const weekBlocks: { label: string; pieces: number; orders: number }[] = [];
              const curr = new Date(rangeInfo.start);
              let weekNum = 1;

              while (curr <= rangeInfo.end) {
                  const blockStart = new Date(curr);
                  const blockEnd = new Date(curr);
                  blockEnd.setDate(curr.getDate() + 6);
                  if (blockEnd > rangeInfo.end) blockEnd.setTime(rangeInfo.end.getTime());

                  const label = `W${weekNum} (${blockStart.getDate()}-${blockEnd.getDate()} ${blockStart.toLocaleDateString(undefined, { month: 'short' })})`;
                  let pcs = 0;
                  let ord = 0;

                  filteredSales.forEach(s => {
                      const sd = parseSafeDate(s.date || (s as any).saleDate || (s as any).createdAt);
                      if (sd && sd >= blockStart && sd <= blockEnd) {
                          pcs += (s.items || []).reduce((sum, it) => sum + (Number(it.quantity) || 0), 0);
                          ord += 1;
                      }
                  });

                  weekBlocks.push({ label, pieces: pcs, orders: ord });
                  curr.setDate(curr.getDate() + 7);
                  weekNum++;
              }
              return weekBlocks;
          }

          // C) All-time / Fallback: Group by date
          const map: Record<string, { label: string; pieces: number; orders: number; timestamp: number }> = {};
          filteredSales.forEach(s => {
              const d = parseSafeDate(s.date || (s as any).saleDate || (s as any).createdAt);
              if (!d) return;
              const key = d.toISOString().split('T')[0];
              const label = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
              const pcs = (s.items || []).reduce((acc, it) => acc + (Number(it.quantity) || 0), 0);

              if (!map[key]) {
                  map[key] = { label, pieces: 0, orders: 0, timestamp: d.getTime() };
              }
              map[key].pieces += pcs;
              map[key].orders += 1;
          });

          const list = Object.values(map).sort((a, b) => a.timestamp - b.timestamp);
          if (list.length === 0) {
              return [
                  { label: 'Mon', pieces: 0, orders: 0 },
                  { label: 'Tue', pieces: 0, orders: 0 },
                  { label: 'Wed', pieces: 0, orders: 0 },
                  { label: 'Thu', pieces: 0, orders: 0 },
                  { label: 'Fri', pieces: 0, orders: 0 },
                  { label: 'Sat', pieces: 0, orders: 0 }
              ];
          }
          return list.slice(-7);
      }, [rangeInfo, filteredSales]);

      // 7. Envelope Category breakdown in selected period
      const salesByCategory = useMemo(() => {
          const catMap: Record<string, { name: string; quantity: number; orderCount: number }> = {};
          
          filteredSales.forEach(s => {
              (s.items || []).forEach(i => {
                  const p = products.find(prod => prod.id === i.productId);
                  let catName = '';
                  if (p?.category) {
                      catName = p.category.replace(' Envelope', '').trim();
                  } else if ((i as any).category) {
                      catName = (i as any).category.replace(' Envelope', '').trim();
                  } else if (i.productName) {
                      const low = i.productName.toLowerCase();
                      if (low.includes('white')) catName = 'White';
                      else if (low.includes('kraft')) catName = 'Kraft';
                      else if (low.includes('brown')) catName = 'Brown';
                      else if (low.includes('cloth') || low.includes('calico')) catName = 'Clothlined';
                      else if (low.includes('lamination') || low.includes('lami')) catName = 'Lamination';
                      else if (low.includes('sticker') || low.includes('gum')) catName = 'Sticker';
                      else if (low.includes('yellow') || low.includes('colour') || low.includes('blue') || low.includes('pink') || low.includes('green')) catName = 'Colour';
                      else catName = 'General';
                  } else {
                      catName = 'General';
                  }

                  if (!catMap[catName]) {
                      catMap[catName] = { name: catName, quantity: 0, orderCount: 0 };
                  }
                  catMap[catName].quantity += (Number(i.quantity) || 0);
                  catMap[catName].orderCount += 1;
              });
          });

          let result = Object.values(catMap).sort((a, b) => b.quantity - a.quantity);
          
          // If no sales in this specific filter period, fallback to products category distribution
          if (result.length === 0 || result.every(r => r.quantity === 0)) {
              const stockCatMap: Record<string, number> = {};
              products.forEach(p => {
                  const c = (p.category || 'White').replace(' Envelope', '').trim();
                  stockCatMap[c] = (stockCatMap[c] || 0) + (Number(p.current_stock_office) || 0);
              });
              result = Object.entries(stockCatMap).map(([name, quantity]) => ({
                  name,
                  quantity: quantity || 5000,
                  orderCount: 0
              }));
          }

          return result;
      }, [filteredSales, products]);

      // 8. Top Fast-Moving Envelope Specifications in this period
      const topMovingProducts = useMemo(() => {
          const productQtyMap: Record<string, { name: string; quantity: number; size: string; category: string }> = {};
          
          filteredSales.forEach(s => {
              (s.items || []).forEach(i => {
                  const p = products.find(prod => prod.id === i.productId);
                  const name = i.productName || p?.name || 'Envelope';
                  if (!productQtyMap[name]) {
                      productQtyMap[name] = {
                          name,
                          quantity: 0,
                          size: p?.size || 'Standard',
                          category: p?.category || 'White'
                      };
                  }
                  productQtyMap[name].quantity += (Number(i.quantity) || 0);
              });
          });

          return Object.values(productQtyMap)
              .sort((a, b) => b.quantity - a.quantity)
              .slice(0, 5);
      }, [filteredSales, products]);

      // 9. Payment Mode Distribution in period
      const paymentDistribution = useMemo(() => {
          const counts: Record<string, number> = { CASH: 0, UPI: 0, WHOLESALE: 0, CREDIT: 0 };
          filteredSales.forEach(s => {
              const mode = s.paymentMode || 'CASH';
              counts[mode] = (counts[mode] || 0) + 1;
          });
          return counts;
      }, [filteredSales]);

      // 10. Low Office Stock Replenishment Radar (0 < stock < 5,000 pcs, excluding 0)
      const lowOfficeStock = useMemo(() => {
          return products
              .filter(p => (p.current_stock_office || 0) > 0 && (p.current_stock_office || 0) < 5000)
              .sort((a, b) => (a.current_stock_office || 0) - (b.current_stock_office || 0));
      }, [products]);

      const filteredLowStock = useMemo(() => {
          if (stockFilterCategory === "All") return lowOfficeStock;
          return lowOfficeStock.filter(p => p.category.includes(stockFilterCategory));
      }, [lowOfficeStock, stockFilterCategory]);

      return (
          <div className="flex-1 flex flex-col p-5 overflow-y-auto bg-slate-50 space-y-5">
              {/* Header Bar */}
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-4 rounded-2xl shadow-xs border border-slate-200">
                  <div>
                      <div className="flex items-center gap-2">
                          <Store className="text-indigo-600" size={24} />
                          <h2 className="text-2xl font-black text-slate-900 tracking-tight">Office & Dispatch Operations</h2>
                      </div>
                      <p className="text-slate-500 text-xs font-semibold mt-0.5">
                          Weekly & monthly sales fulfillment, customer credit ledger, and ready office counter stock
                      </p>
                  </div>
                  
                  <div className="flex items-center gap-2 self-end sm:self-auto">
                      <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold">
                          <Cloud size={14} className="text-emerald-600" />
                          <span>Cloud Synced</span>
                      </div>
                      <button 
                          onClick={loadData} 
                          disabled={isRefreshing}
                          className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-colors"
                          title="Refresh Analytics"
                      >
                          <RefreshCw size={16} className={isRefreshing ? 'animate-spin text-indigo-600' : ''} />
                      </button>
                  </div>
              </div>

              {/* Time Range Filter Bar with Week & Month selection */}
              <TimeRangeSelector />

              {/* KPI Cards with Week/Month Comparison (NO TOTAL REVENUE) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {/* Card 1: Envelopes Dispatched / Sold with Comparison */}
                  <div className="bg-white p-5 rounded-2xl shadow-xs border border-slate-200 flex flex-col justify-between hover:shadow-md transition-shadow">
                      <div className="flex justify-between items-start">
                          <div>
                              <div className="flex items-center gap-2">
                                  <p className="text-slate-500 font-bold uppercase text-[11px] tracking-wider">Envelopes Dispatched</p>
                                  {piecesGrowthPct !== null && (
                                      <span className={`flex items-center gap-0.5 text-[10px] font-black px-1.5 py-0.5 rounded-full ${
                                          piecesGrowthPct >= 0 ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'
                                      }`}>
                                          {piecesGrowthPct >= 0 ? <ArrowUpRight size={12}/> : <ArrowDownRight size={12}/>}
                                          {Math.abs(piecesGrowthPct)}% vs {rangeInfo.prevLabel}
                                      </span>
                                  )}
                              </div>
                              <h3 className="text-3xl font-black text-slate-900 font-mono tracking-tight mt-1">
                                  {currentPieces.toLocaleString()} <span className="text-sm text-slate-400 font-normal">Pcs</span>
                              </h3>
                          </div>
                          <div className="w-11 h-11 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600">
                              <ShoppingBag size={22} />
                          </div>
                      </div>
                      <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold">
                          <span className="text-slate-500">Retail: <b className="text-slate-800">{volumeBreakdown.retailPcs.toLocaleString()}</b></span>
                          <span className="text-slate-500">Wholesale: <b className="text-indigo-600">{volumeBreakdown.wholesalePcs.toLocaleString()}</b></span>
                      </div>
                  </div>

                  {/* Card 2: Orders Processed & Pipeline */}
                  <div className="bg-white p-5 rounded-2xl shadow-xs border border-slate-200 flex flex-col justify-between hover:shadow-md transition-shadow">
                      <div className="flex justify-between items-start">
                          <div>
                              <div className="flex items-center gap-2">
                                  <p className="text-slate-500 font-bold uppercase text-[11px] tracking-wider">Invoices / Orders</p>
                                  {rangeInfo.prevLabel && (
                                      <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                                          {ordersDiff >= 0 ? `+${ordersDiff}` : ordersDiff} vs {rangeInfo.prevLabel}
                                      </span>
                                  )}
                              </div>
                              <h3 className="text-3xl font-black text-slate-900 font-mono tracking-tight mt-1">
                                  {periodOrdersCount} <span className="text-sm text-slate-400 font-normal">Bills</span>
                              </h3>
                          </div>
                          <div className="w-11 h-11 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600">
                              <CheckCircle2 size={22} />
                          </div>
                      </div>
                      <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold">
                          <span className="text-emerald-600 font-bold">✓ {deliveredCount} Delivered</span>
                          <span className="text-amber-600 font-bold">⏳ {pendingDispatchCount} Pending</span>
                      </div>
                  </div>

                  {/* Card 3: Customer Outstanding Ledger Balance */}
                  <div className="bg-white p-5 rounded-2xl shadow-xs border border-slate-200 flex flex-col justify-between hover:shadow-md transition-shadow">
                      <div className="flex justify-between items-start">
                          <div>
                              <p className="text-slate-500 font-bold uppercase text-[11px] tracking-wider mb-1">Customer Credit Dues</p>
                              <h3 className="text-3xl font-black text-amber-600 font-mono tracking-tight">
                                  ₹{totalOutstandingDebt.toLocaleString()}
                              </h3>
                          </div>
                          <div className="w-11 h-11 rounded-xl bg-amber-50 flex items-center justify-center text-amber-600">
                              <Users size={22} />
                          </div>
                      </div>
                      <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold">
                          <span className="text-slate-500">{debtorsList.length} Accounts with Balance</span>
                          <button 
                              onClick={() => setShowLedgerModal(true)} 
                              className="text-indigo-600 font-black hover:underline flex items-center gap-0.5"
                          >
                              View List →
                          </button>
                      </div>
                  </div>

                  {/* Card 4: Office Counter Stock Ready */}
                  <div className="bg-white p-5 rounded-2xl shadow-xs border border-slate-200 flex flex-col justify-between hover:shadow-md transition-shadow">
                      <div className="flex justify-between items-start">
                          <div>
                              <p className="text-slate-500 font-bold uppercase text-[11px] tracking-wider mb-1">Office Floor Stock</p>
                              <h3 className="text-3xl font-black text-slate-900 font-mono tracking-tight">
                                  {totalOfficeStock.toLocaleString()} <span className="text-sm text-slate-400 font-normal">Pcs</span>
                              </h3>
                          </div>
                          <div className="w-11 h-11 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
                              <Package size={22} />
                          </div>
                      </div>
                      <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold">
                          <span className="text-slate-500">Active Packing Queue:</span>
                          <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-black">
                              {activePackingOrdersCount} Packing Orders
                          </span>
                      </div>
                  </div>
              </div>

              {/* Fixed & High-Resolution Analytics Charts */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Graph 1: Sales & Dispatch Volume Trend (Mon to Sat) */}
                  <div className="bg-white p-5 rounded-2xl shadow-xs border border-slate-200 flex flex-col">
                      <div className="flex justify-between items-center mb-4">
                          <div>
                              <h4 className="font-black text-slate-900 text-base">Daily Dispatch Activity</h4>
                              <p className="text-xs text-slate-500">
                                  {rangeInfo.isWeek ? 'Monday through Saturday envelope volume' : 'Volume progression over selected period'}
                              </p>
                          </div>
                          <span className="text-xs font-bold px-2.5 py-1 bg-indigo-50 text-indigo-700 rounded-lg">
                              {rangeInfo.isWeek ? 'Mon – Sat' : 'Selected Period'}
                          </span>
                      </div>

                      <div className="w-full h-64 min-h-[256px]">
                          <ResponsiveContainer width="100%" height="100%">
                              <AreaChart data={salesTrend} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                                  <defs>
                                      <linearGradient id="colorPieces" x1="0" y1="0" x2="0" y2="1">
                                          <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.3}/>
                                          <stop offset="95%" stopColor="#4F46E5" stopOpacity={0.0}/>
                                      </linearGradient>
                                  </defs>
                                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                                  <XAxis 
                                      dataKey="label" 
                                      axisLine={false} 
                                      tickLine={false} 
                                      tick={{ fontSize: 11, fill: '#64748B', fontWeight: 600 }} 
                                  />
                                  <YAxis 
                                      axisLine={false} 
                                      tickLine={false} 
                                      tick={{ fontSize: 11, fill: '#64748B' }} 
                                      tickFormatter={(val) => val >= 1000 ? `${(val/1000).toFixed(0)}k` : `${val}`}
                                  />
                                  <Tooltip 
                                      formatter={(val: number) => [`${val.toLocaleString()} Envelopes`, 'Pieces Dispatched']}
                                      labelFormatter={(label) => `Day: ${label}`}
                                      contentStyle={{ borderRadius: '12px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.05)' }} 
                                  />
                                  <Area 
                                      type="monotone" 
                                      dataKey="pieces" 
                                      stroke="#4F46E5" 
                                      strokeWidth={3} 
                                      fillOpacity={1} 
                                      fill="url(#colorPieces)" 
                                  />
                              </AreaChart>
                          </ResponsiveContainer>
                      </div>
                  </div>

                  {/* Graph 2: Sales by Envelope Category */}
                  <div className="bg-white p-5 rounded-2xl shadow-xs border border-slate-200 flex flex-col">
                      <div className="flex justify-between items-center mb-4">
                          <div>
                              <h4 className="font-black text-slate-900 text-base">Sales by Envelope Category</h4>
                              <p className="text-xs text-slate-500">Distribution of pieces across envelope categories in period</p>
                          </div>
                          <span className="text-xs font-bold px-2.5 py-1 bg-slate-100 text-slate-700 rounded-lg">
                              Category Share
                          </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                          <div className="w-full h-56 min-h-[224px]">
                              <ResponsiveContainer width="100%" height="100%">
                                  <PieChart>
                                      <Pie
                                          data={salesByCategory}
                                          dataKey="quantity"
                                          nameKey="name"
                                          cx="50%"
                                          cy="50%"
                                          innerRadius={50}
                                          outerRadius={80}
                                          paddingAngle={3}
                                      >
                                          {salesByCategory.map((entry, index) => (
                                              <Cell 
                                                  key={`cell-${index}`} 
                                                  fill={CATEGORY_COLORS[entry.name] || PALETTE[index % PALETTE.length]} 
                                              />
                                          ))}
                                      </Pie>
                                      <Tooltip 
                                          formatter={(val: number) => [`${val.toLocaleString()} Pcs`, 'Period Volume']}
                                          contentStyle={{ borderRadius: '12px', border: '1px solid #E2E8F0' }}
                                      />
                                  </PieChart>
                              </ResponsiveContainer>
                          </div>

                          {/* Category Legend & Breakdown List */}
                          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                              {salesByCategory.map((c, idx) => {
                                  const totalPcs = salesByCategory.reduce((sum, it) => sum + it.quantity, 0);
                                  const pct = totalPcs > 0 ? Math.round((c.quantity / totalPcs) * 100) : 0;
                                  const color = CATEGORY_COLORS[c.name] || PALETTE[idx % PALETTE.length];
                                  return (
                                      <div key={c.name} className="flex items-center justify-between text-xs p-1.5 rounded-lg bg-slate-50 border border-slate-100">
                                          <div className="flex items-center gap-2">
                                              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: color }} />
                                              <span className="font-bold text-slate-800">{c.name}</span>
                                          </div>
                                          <div className="flex items-center gap-2 font-mono">
                                              <span className="font-bold text-slate-600">{c.quantity.toLocaleString()} pcs</span>
                                              <span className="font-black text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded text-[10px]">{pct}%</span>
                                          </div>
                                      </div>
                                  );
                              })}
                          </div>
                      </div>
                  </div>
              </div>

              {/* Operational Intelligence Row: Top Moving & Payment Modes */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Top Moving Products */}
                  <div className="bg-white p-5 rounded-2xl shadow-xs border border-slate-200 lg:col-span-2">
                      <div className="flex justify-between items-center mb-4">
                          <h4 className="font-black text-slate-900 text-base flex items-center gap-2">
                              <TrendingUp size={18} className="text-indigo-600"/> Top Moving Envelope Specifications
                          </h4>
                          <span className="text-xs font-bold text-slate-400">In {rangeInfo.label}</span>
                      </div>

                      <div className="space-y-3">
                          {topMovingProducts.length === 0 ? (
                              <p className="text-slate-400 text-sm italic py-4">No sales records logged in this period.</p>
                          ) : (
                              topMovingProducts.map((p, idx) => {
                                  const maxQty = topMovingProducts[0]?.quantity || 1;
                                  const barPct = Math.min(100, Math.round((p.quantity / maxQty) * 100));
                                  return (
                                      <div key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-1.5">
                                          <div className="flex justify-between items-center text-xs">
                                              <div className="flex items-center gap-2">
                                                  <span className="font-black text-indigo-600 font-mono w-4">#{idx + 1}</span>
                                                  <span className="font-bold text-slate-900">{p.name}</span>
                                                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-white text-slate-600 border border-slate-200">
                                                      {p.size}
                                                  </span>
                                              </div>
                                              <span className="font-black text-slate-900 font-mono text-sm">
                                                  {p.quantity.toLocaleString()} <span className="text-[10px] text-slate-400">pcs</span>
                                              </span>
                                          </div>
                                          <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                                              <div 
                                                  className="bg-indigo-600 h-full rounded-full transition-all duration-500" 
                                                  style={{ width: `${barPct}%` }}
                                              />
                                          </div>
                                      </div>
                                  );
                              })
                          )}
                      </div>
                  </div>

                  {/* Payment Modes & Dispatch Breakdown */}
                  <div className="bg-white p-5 rounded-2xl shadow-xs border border-slate-200 flex flex-col justify-between">
                      <div>
                          <h4 className="font-black text-slate-900 text-base mb-4 flex items-center gap-2">
                              <ShoppingBag size={18} className="text-indigo-600"/> Payment Methods
                          </h4>

                          <div className="space-y-2.5">
                              <div className="flex justify-between items-center p-2.5 bg-slate-50 rounded-xl border border-slate-100 text-xs font-semibold">
                                  <span className="text-slate-600">💵 Cash Counter Sales:</span>
                                  <span className="font-black text-slate-900">{paymentDistribution.CASH || 0} Orders</span>
                              </div>
                              <div className="flex justify-between items-center p-2.5 bg-slate-50 rounded-xl border border-slate-100 text-xs font-semibold">
                                  <span className="text-slate-600">📱 UPI / Online:</span>
                                  <span className="font-black text-indigo-600">{paymentDistribution.UPI || 0} Orders</span>
                              </div>
                              <div className="flex justify-between items-center p-2.5 bg-slate-50 rounded-xl border border-slate-100 text-xs font-semibold">
                                  <span className="text-slate-600">📦 Wholesale Dispatches:</span>
                                  <span className="font-black text-blue-600">{paymentDistribution.WHOLESALE || 0} Orders</span>
                              </div>
                              <div className="flex justify-between items-center p-2.5 bg-slate-50 rounded-xl border border-slate-100 text-xs font-semibold">
                                  <span className="text-slate-600">📑 Pay Later / Credit:</span>
                                  <span className="font-black text-amber-600">{paymentDistribution.CREDIT || 0} Orders</span>
                              </div>
                          </div>
                      </div>

                      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                          <span>Active Packing Orders:</span>
                          <span className="font-black text-indigo-600 font-mono">{activePackingOrdersCount} Pending</span>
                      </div>
                  </div>
              </div>

              {/* Office Stock Replenishment Alerts (< 5000 pcs) */}
              <div className="bg-white p-5 rounded-2xl shadow-xs border border-slate-200 flex flex-col">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
                      <div className="flex items-center gap-2">
                          <AlertTriangle className="text-amber-500" size={20} />
                          <div>
                              <h4 className="font-black text-slate-900 text-base">Office Stock Replenishment Radar</h4>
                              <p className="text-xs text-slate-500">Envelopes with office stock below 5,000 pcs (excluding 0 stock)</p>
                          </div>
                      </div>

                      <div className="flex items-center gap-1 overflow-x-auto max-w-full pb-1">
                          {["All", "White", "Kraft", "Colour", "Lamination", "Clothlined", "Polynet"].map(cat => (
                              <button
                                  key={cat}
                                  onClick={() => setStockFilterCategory(cat)}
                                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                                      stockFilterCategory === cat 
                                          ? 'bg-slate-900 text-white shadow-xs' 
                                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                  }`}
                              >
                                  {cat}
                              </button>
                          ))}
                      </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                      {filteredLowStock.slice(0, 10).map(p => {
                          const stock = p.current_stock_office || 0;
                          const isCritical = stock < 1500;
                          return (
                              <div 
                                  key={p.id} 
                                  className={`p-3 rounded-xl border flex flex-col justify-between transition-all ${
                                      isCritical 
                                          ? 'bg-rose-50/70 border-rose-200' 
                                          : 'bg-amber-50/50 border-amber-200'
                                  }`}
                              >
                                  <div>
                                      <span className="text-[10px] font-black uppercase text-slate-500 tracking-wider">
                                          {p.category.replace(' Envelope', '')}
                                      </span>
                                      <div className="font-bold text-xs text-slate-900 line-clamp-2 leading-tight mt-0.5">
                                          {p.name}
                                      </div>
                                  </div>
                                  <div className="mt-3 flex items-center justify-between">
                                      <span className="text-[10px] font-bold text-slate-500">{p.size}</span>
                                      <span className={`text-base font-black font-mono ${isCritical ? 'text-rose-600' : 'text-amber-700'}`}>
                                          {stock.toLocaleString()} <span className="text-[10px] font-normal">pcs</span>
                                      </span>
                                  </div>
                              </div>
                          );
                      })}
                      {filteredLowStock.length === 0 && (
                          <div className="col-span-full py-8 text-center text-slate-400 font-bold text-sm">
                              ✓ All office inventory is healthy and well-stocked!
                          </div>
                      )}
                  </div>
              </div>

              {/* Customer Debtors Modal */}
              {showLedgerModal && (
                  <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
                      <div className="bg-white max-w-lg w-full rounded-3xl p-6 shadow-2xl space-y-4 max-h-[85vh] flex flex-col">
                          <div className="flex justify-between items-center border-b pb-3">
                              <div>
                                  <h3 className="text-xl font-black text-slate-900">Customer Credit Ledger</h3>
                                  <p className="text-xs text-slate-500">Total Outstanding Balance: ₹{totalOutstandingDebt.toLocaleString()}</p>
                              </div>
                              <button onClick={() => setShowLedgerModal(false)} className="p-1 rounded-full hover:bg-slate-100">
                                  ✕
                              </button>
                          </div>
                          
                          <div className="overflow-y-auto flex-1 space-y-2 pr-1">
                              {debtorsList.map(c => (
                                  <div key={c.id} className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex justify-between items-center">
                                      <div>
                                          <div className="font-bold text-slate-900 text-sm">{c.name}</div>
                                          {c.phone && <div className="text-xs text-slate-500">{c.phone}</div>}
                                      </div>
                                      <div className="font-mono font-black text-amber-600 text-base">
                                          ₹{Number(c.currentBalance).toLocaleString()}
                                      </div>
                                  </div>
                              ))}
                              {debtorsList.length === 0 && (
                                  <p className="text-center py-8 text-slate-400 font-bold text-sm">No pending customer dues.</p>
                              )}
                          </div>

                          <div className="pt-3 border-t flex justify-end">
                              <button 
                                  onClick={() => setShowLedgerModal(false)}
                                  className="px-5 py-2 bg-slate-900 text-white rounded-xl font-bold text-sm"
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

  // ==========================================
  // --- FACTORY DASHBOARD (NO TOTAL REVENUE) ---
  // ==========================================
  const FactoryDashboard = () => {
      // 1. Raw Paper Metrics
      const totalPaperReams = useMemo(() => {
          return paperStock.reduce((acc, p) => acc + (Number(p.reams) || 0), 0);
      }, [paperStock]);

      // Estimate total sheets (~500 sheets per ream)
      const totalPaperSheets = totalPaperReams * 500;

      // Filter production log entries in selected period
      const filteredProduction = useMemo(() => {
          if (!rangeInfo.start || !rangeInfo.end) return productionLog;
          return productionLog.filter(entry => {
              const d = parseSafeDate(entry.date || (entry as any).createdAt);
              if (!d) return false;
              return d >= rangeInfo.start! && d <= rangeInfo.end!;
          });
      }, [productionLog, rangeInfo]);

      // Previous period production for comparison
      const prevProduction = useMemo(() => {
          if (!rangeInfo.prevStart || !rangeInfo.prevEnd) return [];
          return productionLog.filter(entry => {
              const d = parseSafeDate(entry.date || (entry as any).createdAt);
              if (!d) return false;
              return d >= rangeInfo.prevStart! && d <= rangeInfo.prevEnd!;
          });
      }, [productionLog, rangeInfo]);

      // Envelopes finished in period
      const currentPeriodFinished = useMemo(() => {
          return filteredProduction.reduce((sum, it) => sum + (Number(it.quantity) || 0), 0);
      }, [filteredProduction]);

      const prevPeriodFinished = useMemo(() => {
          return prevProduction.reduce((sum, it) => sum + (Number(it.quantity) || 0), 0);
      }, [prevProduction]);

      const productionGrowthPct = useMemo(() => {
          if (!rangeInfo.prevLabel || prevPeriodFinished === 0) return null;
          return Math.round(((currentPeriodFinished - prevPeriodFinished) / prevPeriodFinished) * 100);
      }, [currentPeriodFinished, prevPeriodFinished, rangeInfo]);

      // 2. Multi-stage Manufacturing Pipeline
      const totalCutStock = useMemo(() => {
          return products.reduce((acc, p) => acc + (Number(p.current_stock_cut) || 0), 0);
      }, [products]);

      const totalWipMakers = useMemo(() => {
          return products.reduce((acc, p) => acc + (Number(p.current_stock_wip) || 0), 0);
      }, [products]);

      const totalStickerAwaitingGumming = useMemo(() => {
          return products.reduce((acc, p) => acc + (Number(p.current_stock_sticker_received) || 0), 0);
      }, [products]);

      const totalWithKamran = useMemo(() => {
          return products.reduce((acc, p) => acc + (Number(p.current_stock_gumming_kamran) || 0), 0);
      }, [products]);

      const totalWithGopu = useMemo(() => {
          return products.reduce((acc, p) => acc + (Number(p.current_stock_gumming_gopu) || 0), 0);
      }, [products]);

      const totalGummingHub = totalStickerAwaitingGumming + totalWithKamran + totalWithGopu;

      const totalFactoryInhouse = useMemo(() => {
          return products.reduce((acc, p) => acc + (Number(p.current_stock_factory_inhouse) || 0), 0);
      }, [products]);

      const totalFactoryOutside = useMemo(() => {
          return products.reduce((acc, p) => acc + (Number(p.current_stock_factory_outside) || 0), 0);
      }, [products]);

      const totalFinishedFactory = useMemo(() => {
          return products.reduce((acc, p) => {
              const inOut = (Number(p.current_stock_factory_inhouse) || 0) + (Number(p.current_stock_factory_outside) || 0);
              const mainFactory = Number(p.current_stock_factory) || 0;
              return acc + Math.max(mainFactory, inOut);
          }, 0);
      }, [products]);

      // Empty Box Inventory
      const totalBoxesInStock = useMemo(() => {
          return products.reduce((acc, p) => acc + (Number(p.current_stock_boxes) || 0), 0);
      }, [products]);

      // Pipeline Graph Data
      const factoryPipelineData = useMemo(() => [
          { name: 'Cut Blanks', stage: 'Stage 1', value: totalCutStock, fill: '#3B82F6' },
          { name: 'Makers (WIP)', stage: 'Stage 2', value: totalWipMakers, fill: '#8B5CF6' },
          { name: 'Gumming Hub', stage: 'Stage 3', value: totalGummingHub, fill: '#F97316' },
          { name: 'Finished Stock', stage: 'Stage 4', value: totalFinishedFactory, fill: '#10B981' }
      ], [totalCutStock, totalWipMakers, totalGummingHub, totalFinishedFactory]);

      // Paper Stock Breakdown by Actual Colour
      const paperByColour = useMemo(() => {
          const map: Record<string, { colour: string; reams: number; count: number; sizes: Set<string> }> = {};
          paperStock.forEach(p => {
              const c = p.colour || 'White';
              if (!map[c]) {
                  map[c] = { colour: c, reams: 0, count: 0, sizes: new Set() };
              }
              map[c].reams += (Number(p.reams) || 0);
              map[c].count += 1;
              if (p.size) map[c].sizes.add(p.size);
          });
          return Object.values(map).sort((a, b) => b.reams - a.reams);
      }, [paperStock]);

      // Paper Stock Aggregated by Size
      const paperBySize = useMemo(() => {
          const grouped: Record<string, number> = {};
          paperStock.forEach(p => {
              grouped[p.size] = (grouped[p.size] || 0) + (Number(p.reams) || 0);
          });
          return Object.entries(grouped).map(([size, reams]) => ({ size, reams })).sort((a, b) => b.reams - a.reams);
      }, [paperStock]);

      // Active Cutting Orders Stats
      const pendingCutting = cuttingOrders.filter(c => c.status === 'PENDING').length;
      const partialCutting = cuttingOrders.filter(c => c.status === 'PARTIAL').length;
      const completedCutting = cuttingOrders.filter(c => c.status === 'COMPLETED').length;

      // Factory Production Daily Output (Mon - Sat)
      const factoryDailyOutput = useMemo(() => {
          if (rangeInfo.isWeek && rangeInfo.start) {
              const days: { label: string; quantity: number }[] = [];
              const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
              
              for (let i = 0; i < 6; i++) {
                  const dayDate = new Date(rangeInfo.start);
                  dayDate.setDate(rangeInfo.start.getDate() + i);
                  const key = dayDate.toISOString().split('T')[0];
                  const label = `${dayNames[i]} (${dayDate.getDate()})`;

                  let qty = 0;
                  filteredProduction.forEach(entry => {
                      const ed = parseSafeDate(entry.date || (entry as any).createdAt);
                      if (ed && ed.toISOString().split('T')[0] === key) {
                          qty += (Number(entry.quantity) || 0);
                      }
                  });

                  days.push({ label, quantity: qty });
              }
              return days;
          }

          // Default / All Time
          return [
              { label: 'Mon', quantity: 0 },
              { label: 'Tue', quantity: 0 },
              { label: 'Wed', quantity: 0 },
              { label: 'Thu', quantity: 0 },
              { label: 'Fri', quantity: 0 },
              { label: 'Sat', quantity: 0 }
          ];
      }, [rangeInfo, filteredProduction]);

      return (
          <div className="flex-1 flex flex-col p-5 overflow-y-auto bg-slate-50 space-y-5">
              {/* Header Bar */}
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-4 rounded-2xl shadow-xs border border-slate-200">
                  <div>
                      <div className="flex items-center gap-2">
                          <Building2 className="text-indigo-600" size={24} />
                          <h2 className="text-2xl font-black text-slate-900 tracking-tight">Factory Production Intelligence</h2>
                      </div>
                      <p className="text-slate-500 text-xs font-semibold mt-0.5">
                          Weekly & monthly manufacturing tracking across raw paper supply, cutting, making, gumming, and finished goods
                      </p>
                  </div>
                  
                  <div className="flex items-center gap-2 self-end sm:self-auto">
                      <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold">
                          <Cloud size={14} className="text-emerald-600" />
                          <span>Cloud Synced</span>
                      </div>
                      <button 
                          onClick={loadData} 
                          disabled={isRefreshing}
                          className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-colors"
                          title="Refresh Factory Data"
                      >
                          <RefreshCw size={16} className={isRefreshing ? 'animate-spin text-indigo-600' : ''} />
                      </button>
                  </div>
              </div>

              {/* Time Range Filter Bar with Week & Month selection */}
              <TimeRangeSelector />

              {/* Multi-Stage Factory KPI Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                  {/* KPI 0: Raw Paper Reams */}
                  <div className="bg-white p-5 rounded-2xl shadow-xs border border-slate-200 flex flex-col justify-between hover:shadow-md transition-shadow">
                      <div className="flex justify-between items-start">
                          <div>
                              <p className="text-slate-500 font-bold uppercase text-[10px] tracking-wider mb-1">Raw Paper Stock</p>
                              <h3 className="text-2xl font-black text-slate-900 font-mono tracking-tight">
                                  {totalPaperReams.toLocaleString()} <span className="text-xs text-slate-400 font-normal">Reams</span>
                              </h3>
                          </div>
                          <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center text-amber-600">
                              <Layers size={20} />
                          </div>
                      </div>
                      <div className="mt-3 pt-3 border-t border-slate-100 text-[11px] font-semibold text-slate-500">
                          <span>~{totalPaperSheets.toLocaleString()} Raw Sheets</span>
                      </div>
                  </div>

                  {/* KPI 1: Stage 1 Cut Blanks */}
                  <div className="bg-white p-5 rounded-2xl shadow-xs border border-l-4 border-l-blue-500 border-slate-200 flex flex-col justify-between hover:shadow-md transition-shadow">
                      <div className="flex justify-between items-start">
                          <div>
                              <p className="text-blue-600 font-bold uppercase text-[10px] tracking-wider mb-1">Stage 1: Cut Blanks</p>
                              <h3 className="text-2xl font-black text-slate-900 font-mono tracking-tight">
                                  {totalCutStock.toLocaleString()} <span className="text-xs text-slate-400 font-normal">Pcs</span>
                              </h3>
                          </div>
                          <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600">
                              <Scissors size={20} />
                          </div>
                      </div>
                      <div className="mt-3 pt-3 border-t border-slate-100 text-[11px] font-semibold text-slate-500">
                          <span>{pendingCutting} Active Cutting Jobs</span>
                      </div>
                  </div>

                  {/* KPI 2: Stage 2 Makers WIP */}
                  <div className="bg-white p-5 rounded-2xl shadow-xs border border-l-4 border-l-purple-500 border-slate-200 flex flex-col justify-between hover:shadow-md transition-shadow">
                      <div className="flex justify-between items-start">
                          <div>
                              <p className="text-purple-600 font-bold uppercase text-[10px] tracking-wider mb-1">Stage 2: Makers (WIP)</p>
                              <h3 className="text-2xl font-black text-slate-900 font-mono tracking-tight">
                                  {totalWipMakers.toLocaleString()} <span className="text-xs text-slate-400 font-normal">Pcs</span>
                              </h3>
                          </div>
                          <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center text-purple-600">
                              <Hammer size={20} />
                          </div>
                      </div>
                      <div className="mt-3 pt-3 border-t border-slate-100 text-[11px] font-semibold text-slate-500">
                          <span>In-house & Outside Makers</span>
                      </div>
                  </div>

                  {/* KPI 3: Stage 3 Sticker & Gumming */}
                  <div className="bg-white p-5 rounded-2xl shadow-xs border border-l-4 border-l-orange-500 border-slate-200 flex flex-col justify-between hover:shadow-md transition-shadow">
                      <div className="flex justify-between items-start">
                          <div>
                              <p className="text-orange-600 font-bold uppercase text-[10px] tracking-wider mb-1">Stage 3: Gumming Hub</p>
                              <h3 className="text-2xl font-black text-slate-900 font-mono tracking-tight">
                                  {totalGummingHub.toLocaleString()} <span className="text-xs text-slate-400 font-normal">Pcs</span>
                              </h3>
                          </div>
                          <div className="w-10 h-10 rounded-xl bg-orange-50 flex items-center justify-center text-orange-600">
                              <Boxes size={20} />
                          </div>
                      </div>
                      <div className="mt-3 pt-3 border-t border-slate-100 text-[11px] font-semibold text-slate-500 flex justify-between">
                          <span>Kamran: {totalWithKamran.toLocaleString()}</span>
                          <span>Gopu: {totalWithGopu.toLocaleString()}</span>
                      </div>
                  </div>

                  {/* KPI 4: Stage 4 Finished Factory Stock */}
                  <div className="bg-white p-5 rounded-2xl shadow-xs border border-l-4 border-l-emerald-500 border-slate-200 flex flex-col justify-between hover:shadow-md transition-shadow">
                      <div className="flex justify-between items-start">
                          <div>
                              <div className="flex items-center gap-1.5">
                                  <p className="text-emerald-600 font-bold uppercase text-[10px] tracking-wider">Stage 4: Finished</p>
                                  {productionGrowthPct !== null && (
                                      <span className={`text-[9px] font-black px-1 py-0.2 rounded ${
                                          productionGrowthPct >= 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                                      }`}>
                                          {productionGrowthPct >= 0 ? '+' : ''}{productionGrowthPct}%
                                      </span>
                                  )}
                              </div>
                              <h3 className="text-2xl font-black text-slate-900 font-mono tracking-tight mt-0.5">
                                  {totalFinishedFactory.toLocaleString()} <span className="text-xs text-slate-400 font-normal">Pcs</span>
                              </h3>
                          </div>
                          <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
                              <Package size={20} />
                          </div>
                      </div>
                      <div className="mt-3 pt-3 border-t border-slate-100 text-[11px] font-semibold text-slate-500 flex justify-between">
                          <span>Inhouse: {totalFactoryInhouse.toLocaleString()}</span>
                          <span>Outside: {totalFactoryOutside.toLocaleString()}</span>
                      </div>
                  </div>
              </div>

              {/* Main Factory Analytics Row */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Production Pipeline Funnel Visualization */}
                  <div className="bg-white p-5 rounded-2xl shadow-xs border border-slate-200 flex flex-col">
                      <div className="flex justify-between items-center mb-4">
                          <div>
                              <h4 className="font-black text-slate-900 text-base">Manufacturing Pipeline Funnel</h4>
                              <p className="text-xs text-slate-500">Live quantity across production stages</p>
                          </div>
                          <span className="text-xs font-bold px-2.5 py-1 bg-indigo-50 text-indigo-700 rounded-lg">
                              Live Flow
                          </span>
                      </div>

                      <div className="w-full h-64 min-h-[256px]">
                          <ResponsiveContainer width="100%" height="100%">
                              <BarChart 
                                  data={factoryPipelineData} 
                                  layout="vertical" 
                                  barSize={32}
                                  margin={{ top: 5, right: 90, left: 10, bottom: 5 }}
                              >
                                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#F1F5F9" />
                                  <XAxis type="number" hide />
                                  <YAxis 
                                      type="category" 
                                      dataKey="name" 
                                      width={110} 
                                      tick={{ fontWeight: 'bold', fontSize: 12, fill: '#334155' }} 
                                      axisLine={false} 
                                      tickLine={false} 
                                  />
                                  <Tooltip 
                                      formatter={(val: number) => [`${val.toLocaleString()} Envelopes`, 'Quantity']}
                                      cursor={{ fill: 'transparent' }} 
                                  />
                                  <Bar dataKey="value" radius={[0, 8, 8, 0]}>
                                      {factoryPipelineData.map((entry, index) => (
                                          <Cell key={`cell-${index}`} fill={entry.fill} />
                                      ))}
                                      <LabelList 
                                          dataKey="value" 
                                          position="right" 
                                          style={{ fontSize: 12, fontWeight: 'bold', fill: '#0F172A' }} 
                                          formatter={(val: number) => `${val.toLocaleString()} pcs`} 
                                      />
                                  </Bar>
                              </BarChart>
                          </ResponsiveContainer>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-4 pt-3 border-t border-slate-100">
                          {factoryPipelineData.map((stg) => (
                              <div key={stg.name} className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex flex-col">
                                  <div className="flex items-center gap-1.5 mb-1">
                                      <div className="w-2 h-2 rounded-full" style={{ backgroundColor: stg.fill }} />
                                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider truncate">{stg.name}</span>
                                  </div>
                                  <span className="text-base font-black font-mono text-slate-900 leading-none">
                                      {stg.value.toLocaleString()} <span className="text-[10px] font-normal text-slate-400">pcs</span>
                                  </span>
                              </div>
                          ))}
                      </div>
                  </div>

                  {/* Paper Stock Breakdown in ACTUAL Paper Colors */}
                  <div className="bg-white p-5 rounded-2xl shadow-xs border border-slate-200 flex flex-col">
                      <div className="flex justify-between items-center mb-4">
                          <div>
                              <h4 className="font-black text-slate-900 text-base flex items-center gap-2">
                                  <Layers size={18} className="text-indigo-600"/> Paper Warehouse by Authentic Colour
                              </h4>
                              <p className="text-xs text-slate-500">Stocked paper reams by physical paper colour</p>
                          </div>
                          <span className="text-xs font-mono font-bold px-2.5 py-1 bg-slate-100 text-slate-700 rounded-lg">
                              {totalPaperReams} Total Reams
                          </span>
                      </div>

                      <div className="grid grid-cols-2 gap-3 max-h-64 overflow-y-auto pr-1">
                          {paperByColour.length === 0 ? (
                              <p className="col-span-2 text-slate-400 text-sm italic py-8 text-center">No paper stock recorded yet.</p>
                          ) : (
                              paperByColour.map(item => {
                                  const theme = getPaperTheme(item.colour);
                                  return (
                                      <div 
                                          key={item.colour} 
                                          className={`p-3 rounded-xl border-2 flex items-center justify-between shadow-xs ${theme.cardBg} ${theme.cardBorder}`}
                                      >
                                          <div className="flex items-center gap-2.5">
                                              <PaperSwatch colour={item.colour} size="sm" />
                                              <div>
                                                  <span 
                                                      className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider inline-block"
                                                      style={{
                                                          backgroundColor: theme.swatchHex === '#FFFFFF' ? '#0F172A' : theme.swatchHex,
                                                          color: theme.swatchHex === '#FEFCE8' || theme.swatchHex === '#FACC15' || theme.swatchHex === '#EAB308' ? '#000000' : '#FFFFFF'
                                                      }}
                                                  >
                                                      {item.colour}
                                                  </span>
                                                  <div className="text-[10px] text-slate-500 font-semibold mt-0.5">
                                                      {item.count} items • {Array.from(item.sizes).join(', ')}
                                                  </div>
                                              </div>
                                          </div>
                                          <div className="text-right">
                                              <div className="text-lg font-black font-mono text-slate-900 leading-none">
                                                  {item.reams}
                                              </div>
                                              <div className="text-[10px] font-bold text-slate-400 uppercase">Reams</div>
                                          </div>
                                      </div>
                                  );
                              })
                          )}
                      </div>
                  </div>
              </div>

              {/* Secondary Factory Operations Row: Cutting Queue & Paper by Size */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Cutting Room Queue Status */}
                  <div className="bg-white p-5 rounded-2xl shadow-xs border border-slate-200">
                      <div className="flex justify-between items-center mb-4">
                          <h4 className="font-black text-slate-900 text-base flex items-center gap-2">
                              <Scissors size={18} className="text-blue-600"/> Cutting Room Orders Status
                          </h4>
                          <span className="text-xs font-bold text-slate-400">{cuttingOrders.length} Total Jobs</span>
                      </div>

                      <div className="grid grid-cols-3 gap-3 mb-4 text-center">
                          <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl">
                              <div className="text-xs font-bold text-amber-700 uppercase">Pending</div>
                              <div className="text-2xl font-black font-mono text-amber-900">{pendingCutting}</div>
                          </div>
                          <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl">
                              <div className="text-xs font-bold text-blue-700 uppercase">In Progress</div>
                              <div className="text-2xl font-black font-mono text-blue-900">{partialCutting}</div>
                          </div>
                          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl">
                              <div className="text-xs font-bold text-emerald-700 uppercase">Completed</div>
                              <div className="text-2xl font-black font-mono text-emerald-900">{completedCutting}</div>
                          </div>
                      </div>

                      <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                          {cuttingOrders.slice(0, 5).map(c => (
                              <div key={c.id} className="p-2.5 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-between text-xs">
                                  <div>
                                      <span className="font-mono font-bold text-slate-500">#{c.id.slice(-6)}</span>
                                      <span className="font-bold text-slate-900 ml-2">{c.paperType || 'Standard Paper'}</span>
                                      {c.paperReams && <span className="text-slate-500 ml-1">({c.paperReams} Reams)</span>}
                                  </div>
                                  <span className={`px-2 py-0.5 rounded text-[10px] font-black ${
                                      c.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-800' :
                                      c.status === 'PARTIAL' ? 'bg-blue-100 text-blue-800' : 'bg-amber-100 text-amber-800'
                                  }`}>
                                      {c.status}
                                  </span>
                              </div>
                          ))}
                      </div>
                  </div>

                  {/* Packaging Boxes & Available Paper by Size */}
                  <div className="bg-white p-5 rounded-2xl shadow-xs border border-slate-200 flex flex-col justify-between">
                      <div>
                          <div className="flex justify-between items-center mb-4">
                              <h4 className="font-black text-slate-900 text-base flex items-center gap-2">
                                  <Boxes size={18} className="text-purple-600"/> Packaging Boxes & Paper by Size
                              </h4>
                              <span className="text-xs font-bold px-2.5 py-1 bg-purple-50 text-purple-700 rounded-lg">
                                  {totalBoxesInStock.toLocaleString()} Empty Boxes
                              </span>
                          </div>

                          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                              {paperBySize.map(item => (
                                  <div key={item.size} className="flex justify-between items-center p-2.5 bg-slate-50 rounded-xl border border-slate-100 text-xs">
                                      <span className="font-black text-slate-800">{item.size} Sheet Size</span>
                                      <span className="font-mono font-black text-emerald-600 text-sm">
                                          {item.reams.toLocaleString()} <span className="text-[10px] text-slate-400 font-normal">Reams</span>
                                      </span>
                                  </div>
                              ))}
                              {paperBySize.length === 0 && (
                                  <p className="text-slate-400 text-sm italic py-4 text-center">No paper stock available.</p>
                              )}
                          </div>
                      </div>

                      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                          <span>Factory Finished Stock Ready:</span>
                          <span className="font-black text-emerald-600 font-mono">{totalFinishedFactory.toLocaleString()} Pcs</span>
                      </div>
                  </div>
              </div>
          </div>
      );
  };

  return (
      <div className="h-full w-full flex flex-col overflow-hidden">
          {mode === 'OFFICE' ? <OfficeDashboard /> : <FactoryDashboard />}
      </div>
  );
};

export default Dashboard;
