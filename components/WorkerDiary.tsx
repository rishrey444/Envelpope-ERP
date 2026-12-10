import React, { useState, useEffect, useMemo } from 'react';
import { Product, ProductionEntry, Staff } from '../types';
import { InventoryService } from '../services/inventoryService';
import { Calendar, BookOpen, Scissors, Hammer, ChevronLeft, ChevronRight, RotateCcw, Layers, Printer } from 'lucide-react';

interface WorkerDiaryProps {
  products: Product[];
}

interface DayInfo {
  dateStr: string; // "YYYY-MM-DD"
  dayName: string; // "Monday"
  dayShort: string; // "Mon"
  formattedShort: string; // "28 Sep"
  formattedFull: string; // "Monday, 28 Sep 2026"
  isToday: boolean;
}

const getWeekDetails = (offsetWeeks: number = 0) => {
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  
  // Calculate distance to current Monday (0 = Sun, 1 = Mon, ..., 6 = Sat)
  const currentDay = now.getDay();
  const distanceToMonday = currentDay === 0 ? -6 : 1 - currentDay;
  
  const monday = new Date(now);
  monday.setDate(now.getDate() + distanceToMonday + offsetWeeks * 7);
  monday.setHours(0, 0, 0, 0);

  const days: DayInfo[] = [];
  const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const DAY_SHORTS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  for (let i = 0; i < 6; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const dayName = DAY_NAMES[i];
    const dayShort = DAY_SHORTS[i];
    const formattedShort = d.toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
    const formattedFull = d.toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' });
    days.push({
      dateStr,
      dayName,
      dayShort,
      formattedShort,
      formattedFull,
      isToday: dateStr === todayStr
    });
  }

  const saturday = days[5];
  const weekLabel = `${days[0].formattedShort} – ${saturday.formattedShort} ${monday.getFullYear()}`;
  
  let relativeLabel = 'Current Week';
  if (offsetWeeks === -1) relativeLabel = 'Last Week';
  else if (offsetWeeks < -1) relativeLabel = `${Math.abs(offsetWeeks)} Weeks Ago`;
  else if (offsetWeeks === 1) relativeLabel = 'Next Week';
  else if (offsetWeeks > 1) relativeLabel = `In ${offsetWeeks} Weeks`;

  return {
    days,
    monday: days[0],
    saturday,
    weekLabel,
    relativeLabel,
    todayStr
  };
};

const WorkerDiary: React.FC<WorkerDiaryProps> = ({ products }) => {
  const [weekOffset, setWeekOffset] = useState<number>(0);
  const [selectedDateStr, setSelectedDateStr] = useState<string>('');
  const [logs, setLogs] = useState<ProductionEntry[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [viewMode, setViewMode] = useState<'MAKERS' | 'CUTTERS'>('MAKERS');

  const weekDetails = useMemo(() => getWeekDetails(weekOffset), [weekOffset]);

  // Set initial selected day to today (if today is in this week), otherwise Monday
  useEffect(() => {
    const todayInWeek = weekDetails.days.find(d => d.isToday);
    if (todayInWeek && weekOffset === 0) {
      setSelectedDateStr(todayInWeek.dateStr);
    } else {
      setSelectedDateStr(weekDetails.days[0].dateStr);
    }
  }, [weekOffset]);

  useEffect(() => {
    const fetchData = async () => {
      const l = await InventoryService.getProductionLog();
      const s = await InventoryService.getStaff();
      setLogs(l);
      setStaff(s);
    };
    fetchData();

    const handleSync = () => {
      fetchData();
    };
    window.addEventListener('storage-update', handleSync);
    return () => window.removeEventListener('storage-update', handleSync);
  }, []);

  // Helper to get formatted date string "YYYY-MM-DD" from any log
  const getLogDateStr = (dateVal: string) => {
    if (!dateVal) return '';
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return '';
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  // Compute daily worker counts for the day tabs
  const dayStats = useMemo(() => {
    const stats: Record<string, { workerCount: number; totalPieces: number }> = {};
    weekDetails.days.forEach(d => {
      stats[d.dateStr] = { workerCount: 0, totalPieces: 0 };
    });

    logs.forEach(l => {
      const staffMember = staff.find(s => s.id === l.staffId);

      if (viewMode === 'MAKERS') {
        if (l.type !== 'DISTRIBUTION' && l.type !== 'MAKING' && l.type !== 'FINISHING') return;
        if (staffMember?.role === 'MAKER_OUTSIDE' && l.type === 'FINISHING') return;
      } else {
        if (l.type !== 'CUTTING') return;
      }

      const lDate = getLogDateStr(l.date);
      if (stats[lDate]) {
        stats[lDate].totalPieces += (l.quantity || 0);
      }
    });

    return stats;
  }, [logs, staff, viewMode, weekDetails]);

  const diaryData = useMemo(() => {
    const filteredLogs = logs.filter(l => {
      const staffMember = staff.find(s => s.id === l.staffId);
      
      if (viewMode === 'MAKERS') {
        if (l.type !== 'DISTRIBUTION' && l.type !== 'MAKING' && l.type !== 'FINISHING') return false;
        if (staffMember?.role === 'MAKER_OUTSIDE' && l.type === 'FINISHING') return false;
      } else {
        if (l.type !== 'CUTTING') return false;
      }

      const logDateStr = getLogDateStr(l.date);

      // Exact Date Filter for the selected day or full week
      if (selectedDateStr === 'ALL_WEEK') {
        return logDateStr >= weekDetails.monday.dateStr && logDateStr <= weekDetails.saturday.dateStr;
      } else {
        return logDateStr === selectedDateStr;
      }
    });

    // Group by Worker and aggregate net product quantities to remove negative and cancelled items
    const grouped: Record<string, {
      workerName: string;
      role: string;
      productMap: Record<string, {
        id: string;
        productId: string;
        productName: string;
        quantity: number;
        isSpecial?: boolean;
      }>;
    }> = {};
    
    filteredLogs.forEach(entry => {
      const staffKey = entry.staffId || entry.staffName || 'UNKNOWN';
      if (!grouped[staffKey]) {
        const staffObj = staff.find(s => s.id === entry.staffId || s.name === entry.staffName);
        grouped[staffKey] = { 
          workerName: entry.staffName || staffObj?.name || 'Worker', 
          role: staffObj?.role || 'WORKER',
          productMap: {} 
        };
      }
      
      const pKey = entry.productId + (entry.isSpecial ? '_SPECIAL' : '');
      if (!grouped[staffKey].productMap[pKey]) {
        grouped[staffKey].productMap[pKey] = {
          id: entry.id,
          productId: entry.productId,
          productName: entry.productName || products.find(p => p.id === entry.productId)?.name || 'Envelope Product',
          quantity: 0,
          isSpecial: entry.isSpecial
        };
      }
      grouped[staffKey].productMap[pKey].quantity += (entry.quantity || 0);
    });

    // Only keep workers and products with a NET POSITIVE final assigned quantity
    const result: Array<{ 
      workerName: string; 
      role: string;
      items: Array<{ id: string; productId: string; productName: string; quantity: number; isSpecial?: boolean }> 
    }> = [];

    Object.values(grouped).forEach(g => {
      const netItems = Object.values(g.productMap).filter(item => item.quantity > 0);
      if (netItems.length > 0) {
        result.push({
          workerName: g.workerName,
          role: g.role,
          items: netItems
        });
      }
    });

    return result.sort((a, b) => a.workerName.localeCompare(b.workerName));
  }, [logs, staff, selectedDateStr, viewMode, products, weekDetails]);

  const activeDayObj = weekDetails.days.find(d => d.dateStr === selectedDateStr);
  const totalPiecesAssigned = diaryData.reduce((sum, w) => sum + w.items.reduce((iSum, item) => iSum + item.quantity, 0), 0);

  return (
    <div className="w-full flex flex-col animate-in fade-in duration-300">
       
       {/* Header & Toggle */}
       <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200 mb-6 flex flex-col md:flex-row justify-between items-center gap-4">
           <div className="flex items-center gap-4">
               <div className={`p-3.5 rounded-2xl shadow-xs ${viewMode === 'MAKERS' ? 'bg-purple-100 text-purple-600' : 'bg-blue-100 text-blue-600'}`}>
                   <BookOpen size={26} />
               </div>
               <div>
                   <h1 className="text-2xl font-black text-gray-900 tracking-tight">
                       {viewMode === 'MAKERS' ? 'Maker Assignment Diary' : 'Cutting Station Diary'}
                   </h1>
                   <p className="text-xs sm:text-sm text-gray-500 font-medium">
                       {viewMode === 'MAKERS' ? 'Weekly material issued to In-House & Outside Makers (Mon – Sat)' : 'Weekly output log of Cutting Masters (Mon – Sat)'}
                   </p>
               </div>
           </div>

           {/* Toggle Switch */}
           <div className="flex bg-gray-100 p-1.5 rounded-xl border border-gray-200">
               <button 
                  onClick={() => setViewMode('CUTTERS')}
                  className={`px-5 py-2.5 rounded-lg font-black text-sm flex items-center gap-2 transition-all cursor-pointer ${viewMode === 'CUTTERS' ? 'bg-white shadow-sm text-blue-700' : 'text-gray-600 hover:text-gray-900'}`}
               >
                   <Scissors size={16} /> Cutters Diary
               </button>
               <button 
                  onClick={() => setViewMode('MAKERS')}
                  className={`px-5 py-2.5 rounded-lg font-black text-sm flex items-center gap-2 transition-all cursor-pointer ${viewMode === 'MAKERS' ? 'bg-white shadow-sm text-purple-700' : 'text-gray-600 hover:text-gray-900'}`}
               >
                   <Hammer size={16} /> Makers Diary
               </button>
           </div>
       </div>

       {/* Week Selector / Switcher Bar */}
       <div className="bg-white p-4 rounded-2xl shadow-xs border border-gray-200 mb-4 flex flex-wrap items-center justify-between gap-3">
           <div className="flex items-center gap-2">
               <button 
                  onClick={() => setWeekOffset(prev => prev - 1)}
                  className="p-2.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-100 text-gray-700 transition flex items-center gap-1 font-bold text-sm cursor-pointer shadow-2xs"
                  title="Previous Week"
               >
                   <ChevronLeft size={18} />
                   <span className="hidden sm:inline">Prev Week</span>
               </button>
               
               <div className="px-4 py-2 rounded-xl bg-gray-50 border border-gray-200 text-center">
                   <div className="text-[10px] font-black uppercase tracking-wider text-gray-400">{weekDetails.relativeLabel}</div>
                   <div className="font-black text-gray-900 text-sm sm:text-base">{weekDetails.weekLabel}</div>
               </div>

               <button 
                  onClick={() => setWeekOffset(prev => prev + 1)}
                  className="p-2.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-100 text-gray-700 transition flex items-center gap-1 font-bold text-sm cursor-pointer shadow-2xs"
                  title="Next Week"
               >
                   <span className="hidden sm:inline">Next Week</span>
                   <ChevronRight size={18} />
               </button>
           </div>

           <div className="flex items-center gap-2">
               {weekOffset !== 0 && (
                   <button 
                      onClick={() => setWeekOffset(0)}
                      className="px-3.5 py-2 rounded-xl bg-purple-50 text-purple-700 hover:bg-purple-100 border border-purple-200 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                   >
                       <RotateCcw size={14} /> Jump to Current Week
                   </button>
               )}
               <button
                  onClick={() => setSelectedDateStr('ALL_WEEK')}
                  className={`px-4 py-2 rounded-xl font-black text-xs flex items-center gap-1.5 transition cursor-pointer ${
                      selectedDateStr === 'ALL_WEEK'
                      ? 'bg-gray-900 text-white shadow-md'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
               >
                   <Layers size={14} /> Full Week Summary
               </button>
           </div>
       </div>

       {/* Day Tabs (Monday to Saturday) */}
       <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 mb-6">
           {weekDetails.days.map(day => {
               const isSelected = selectedDateStr === day.dateStr;
               const stat = dayStats[day.dateStr] || { workerCount: 0, totalPieces: 0 };
               
               return (
                   <button
                     key={day.dateStr}
                     onClick={() => setSelectedDateStr(day.dateStr)}
                     className={`p-3.5 rounded-2xl font-bold transition-all text-left flex flex-col justify-between relative cursor-pointer border-2 ${
                         isSelected 
                         ? (viewMode === 'MAKERS' ? 'bg-purple-600 text-white border-purple-600 shadow-md scale-[1.02]' : 'bg-blue-600 text-white border-blue-600 shadow-md scale-[1.02]')
                         : 'bg-white text-gray-700 border-gray-200 hover:border-gray-300 hover:bg-gray-50/80 shadow-2xs'
                     }`}
                   >
                       <div className="flex justify-between items-start mb-1">
                           <span className={`text-xs font-black uppercase tracking-wider ${isSelected ? 'text-white/80' : 'text-gray-400'}`}>
                               {day.dayShort}
                           </span>
                           {day.isToday && (
                               <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-md uppercase tracking-wider ${
                                   isSelected ? 'bg-white text-purple-700' : 'bg-emerald-100 text-emerald-800'
                               }`}>
                                   Today
                               </span>
                           )}
                       </div>
                       
                       <div className={`text-lg font-black tracking-tight leading-tight ${isSelected ? 'text-white' : 'text-gray-900'}`}>
                           {day.formattedShort}
                       </div>

                       <div className="mt-2 pt-2 border-t border-current/10 flex justify-between items-center text-[11px]">
                           <span className={isSelected ? 'text-white/80' : 'text-gray-500'}>Output:</span>
                           <span className={`font-mono font-black ${isSelected ? 'text-white' : stat.totalPieces > 0 ? 'text-green-600' : 'text-gray-400'}`}>
                               {stat.totalPieces > 0 ? `${stat.totalPieces.toLocaleString()} pcs` : '0'}
                           </span>
                       </div>
                   </button>
               );
           })}
       </div>

       {/* Diary Content */}
       <div className={`flex-1 bg-white rounded-2xl shadow-sm border overflow-hidden flex flex-col ${viewMode === 'MAKERS' ? 'border-purple-100' : 'border-blue-100'}`}>
           <div className="p-4 sm:p-5 bg-gray-50/80 border-b border-gray-200 flex flex-wrap justify-between items-center gap-3">
               <div>
                   <h3 className="font-black text-base sm:text-lg text-gray-900 flex items-center gap-2">
                       <Calendar size={20} className={viewMode === 'MAKERS' ? 'text-purple-600' : 'text-blue-600'} />
                       {selectedDateStr === 'ALL_WEEK' 
                           ? `Full Week: ${weekDetails.weekLabel}` 
                           : `${activeDayObj?.formattedFull || selectedDateStr}`}
                   </h3>
                   <span className="text-xs font-bold text-gray-500">
                       {viewMode === 'MAKERS' ? 'Active material allocations in cycle' : 'Recorded cuttings output in cycle'}
                   </span>
               </div>
               
               <div className="flex items-center gap-2.5">
                   <div className="text-right">
                       <span className="text-[10px] font-black uppercase text-gray-400 block">Total Pieces</span>
                       <span className={`text-base font-black font-mono ${viewMode === 'MAKERS' ? 'text-purple-700' : 'text-blue-700'}`}>
                           {totalPiecesAssigned.toLocaleString()} pcs
                       </span>
                   </div>
                   <span className={`text-xs font-black px-3 py-1.5 rounded-xl ${viewMode === 'MAKERS' ? 'bg-purple-100 text-purple-800' : 'bg-blue-100 text-blue-800'}`}>
                       {diaryData.length} Workers Active
                   </span>
               </div>
           </div>

           <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 bg-gray-50/30 min-h-[350px]">
               {diaryData.length === 0 ? (
                   <div className="col-span-full flex flex-col items-center justify-center text-gray-400 py-16">
                       <div className="w-16 h-16 rounded-2xl bg-gray-100 flex items-center justify-center text-gray-400 mb-4">
                           <BookOpen size={36} strokeWidth={1.5} />
                       </div>
                       <p className="text-lg font-black text-gray-700">No activity recorded</p>
                       <p className="text-xs text-gray-400 mt-1">
                           {selectedDateStr === 'ALL_WEEK'
                               ? `No material was issued/cut during ${weekDetails.weekLabel}.`
                               : `No entries logged for ${activeDayObj?.dayName || 'this day'} (${activeDayObj?.formattedShort || selectedDateStr}).`}
                       </p>
                   </div>
               ) : (
                   diaryData.map((data, idx) => (
                       <div key={idx} className={`bg-white border-2 rounded-2xl p-5 shadow-2xs transition-all hover:shadow-md flex flex-col justify-between ${viewMode === 'MAKERS' ? 'border-purple-100 hover:border-purple-300' : 'border-blue-100 hover:border-blue-300'}`}>
                           <div>
                               <div className="flex items-center justify-between gap-3 mb-4 pb-3 border-b border-gray-100">
                                   <div className="flex items-center gap-3">
                                       <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-base shadow-xs ${viewMode === 'MAKERS' ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'}`}>
                                           {data.workerName.charAt(0)}
                                       </div>
                                       <div>
                                           <h4 className="font-black text-base text-gray-900 leading-tight">{data.workerName}</h4>
                                           <span className="text-[10px] font-black uppercase text-gray-400 tracking-wider">
                                               {data.role === 'MAKER_OUTSIDE' ? 'Outside Maker' : data.role === 'MAKER_INHOUSE' ? 'In-House Maker' : 'Cutting Master'}
                                           </span>
                                       </div>
                                   </div>
                                   <span className="text-xs font-mono font-bold bg-gray-100 text-gray-700 px-2 py-1 rounded-lg">
                                       {data.items.length} {data.items.length === 1 ? 'item' : 'items'}
                                   </span>
                               </div>
                               
                               <div className="space-y-2.5">
                                   {data.items.map(item => (
                                       <div key={item.id} className="flex justify-between items-start text-sm bg-gray-50/80 p-2 rounded-xl border border-gray-100">
                                           <span className="text-gray-700 font-bold leading-snug">
                                               {item.productName}
                                               {item.isSpecial && <span className="ml-2 bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded text-[9px] font-black uppercase">Special</span>}
                                           </span>
                                           <span className="font-mono font-black text-gray-900 bg-white px-2 py-0.5 rounded-lg border border-gray-200 ml-2 whitespace-nowrap shadow-2xs">
                                               {item.quantity.toLocaleString()} pcs
                                           </span>
                                       </div>
                                   ))}
                               </div>
                           </div>
                           
                           <div className={`mt-4 pt-3 border-t flex justify-between items-center ${viewMode === 'MAKERS' ? 'border-purple-50' : 'border-blue-50'}`}>
                               <span className="text-xs text-gray-400 uppercase font-black">Total Net {viewMode === 'MAKERS' ? 'Assigned' : 'Cut'}</span>
                               <span className={`text-base font-black font-mono ${viewMode === 'MAKERS' ? 'text-purple-700' : 'text-blue-700'}`}>
                                   {data.items.reduce((sum, i) => sum + i.quantity, 0).toLocaleString()} pcs
                               </span>
                           </div>
                       </div>
                   ))
               )}
           </div>
       </div>

    </div>
  );
};

export default WorkerDiary;