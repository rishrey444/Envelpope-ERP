import React, { useState, useEffect, useRef } from 'react';
import { Staff, ProductionEntry } from '../types';
import { InventoryService } from '../services/inventoryService';
import { Users, PackageOpen, IndianRupee, Briefcase, Printer, FileText, Layers, Wallet } from 'lucide-react';

interface PayrollProps {
    onUpdate?: () => void;
}

interface WorkerWeeklyStats {
    staff: Staff;
    totalPcs: number;
    totalPay: number;
    logs: ProductionEntry[]; // Only FINISHING logs
}

const SaturdayPayroll: React.FC<PayrollProps> = ({ onUpdate }) => {
    const [staff, setStaff] = useState<Staff[]>([]);
    const [productionLog, setProductionLog] = useState<ProductionEntry[]>([]);
    const [view, setView] = useState<'PAYROLL' | 'MANAGE'>('PAYROLL');

    useEffect(() => {
        refreshData();
    }, []);

    const refreshData = async () => {
        const s = await InventoryService.getStaff();
        const p = await InventoryService.getProductionLog();
        setStaff(s);
        setProductionLog(p);
        if (onUpdate) onUpdate();
    };

    return (
        <div className="w-full flex flex-col animate-in fade-in duration-300">
            {/* Header Tabs */}
            <div className="bg-white p-2 rounded-xl shadow-sm border border-gray-200 mb-6 flex gap-2 print:hidden">
                <button 
                    onClick={() => setView('PAYROLL')}
                    className={`flex-1 py-3 rounded-lg font-bold flex items-center justify-center gap-2 transition-all ${view === 'PAYROLL' ? 'bg-emerald-600 text-white shadow-md' : 'bg-gray-50 text-gray-500 hover:bg-gray-100'}`}
                >
                    <IndianRupee size={20} /> Wages & Payroll
                </button>
                <button 
                    onClick={() => setView('MANAGE')}
                    className={`flex-1 py-3 rounded-lg font-bold flex items-center justify-center gap-2 transition-all ${view === 'MANAGE' ? 'bg-blue-600 text-white shadow-md' : 'bg-gray-50 text-gray-500 hover:bg-gray-100'}`}
                >
                    <Briefcase size={20} /> Manage Staff
                </button>
            </div>

            <div className="flex-1 overflow-hidden">
                {view === 'PAYROLL' ? (
                    <WeeklyPayrollList staff={staff} logs={productionLog} />
                ) : (
                    <StaffManageView staff={staff} onUpdate={refreshData} />
                )}
            </div>
        </div>
    );
};

// --- PAYROLL LIST COMPONENT ---
const WeeklyPayrollList = ({ staff, logs }: { staff: Staff[], logs: ProductionEntry[] }) => {
    
    // Print States
    const [printMode, setPrintMode] = useState<'INDIVIDUAL' | 'BULK_DETAIL' | 'SUMMARY' | null>(null);
    const [printData, setPrintData] = useState<any>(null); // Data passed to printer

    // Calculate Data for ALL Staff
    const processedStaff: WorkerWeeklyStats[] = staff.map(s => {
        // Only count FINISHING logs for payment
        const workerLogs = logs.filter(l => l.staffId === s.id && l.type === 'FINISHING');
        const totalPcs = workerLogs.reduce((sum, l) => sum + l.quantity, 0);
        let totalPay = 0;
        
        if (s.salaryType === 'FIXED') {
            totalPay = s.fixedWeeklySalary || 0;
        } else {
            totalPay = workerLogs.reduce((sum, l) => sum + (l.totalCost || 0), 0);
        }

        return { staff: s, totalPcs, totalPay, logs: workerLogs };
    });

    // Separation for Summary Calculation
    const inHouse = processedStaff.filter(s => s.staff.role === 'MAKER_INHOUSE');
    const outside = processedStaff.filter(s => s.staff.role === 'MAKER_OUTSIDE');
    const fixed = processedStaff.filter(s => s.staff.salaryType === 'FIXED');

    // Total Payout Calculation
    const grandTotal = processedStaff.reduce((sum, s) => sum + s.totalPay, 0);

    // --- PRINT HANDLERS ---

    const handlePrintIndividual = (stat: WorkerWeeklyStats) => {
        if (stat.staff.salaryType === 'FIXED') return; 
        setPrintData([stat]); 
        setPrintMode('INDIVIDUAL');
        
    };

    const handlePrintBulkDetails = () => {
        // Filter: Only workers who have logs or payment > 0
        const allPieceRate = [...inHouse, ...outside].filter(s => s.totalPcs > 0 || s.totalPay > 0);
        setPrintData(allPieceRate);
        setPrintMode('BULK_DETAIL');
        
    };

    const handlePrintSummary = () => {
        // Filter: Only active workers in summary too
        const activeInHouse = inHouse.filter(s => s.totalPcs > 0 || s.totalPay > 0);
        const activeOutside = outside.filter(s => s.totalPcs > 0 || s.totalPay > 0);
        const activeFixed = fixed; // Fixed always get paid usually, or can filter if pay is 0? Assuming fixed always appear.

        setPrintData({ inHouse: activeInHouse, outside: activeOutside, fixed: activeFixed, grandTotal });
        setPrintMode('SUMMARY');
        
    };

    return (
        <div className="flex flex-col h-full overflow-hidden p-2 gap-4">
            
            <div className={printMode ? "print:hidden flex flex-col h-full overflow-hidden p-2 gap-4" : "flex flex-col h-full overflow-hidden p-2 gap-4"}>
            {/* Top Stats & Bulk Actions */}
            <div className="flex flex-col md:flex-row gap-4 shrink-0 print:hidden">
                <div className="flex-1 bg-emerald-600 text-white p-6 rounded-xl shadow-lg flex justify-between items-center">
                    <div>
                        <p className="text-emerald-100 font-bold uppercase text-xs mb-1">Total Weekly Payout</p>
                        <h3 className="text-4xl font-mono font-black">₹{grandTotal.toLocaleString()}</h3>
                    </div>
                    <Wallet size={40} className="text-emerald-300 opacity-50"/>
                </div>
                
                <div className="flex-1 flex gap-2">
                     <button 
                        onClick={handlePrintBulkDetails}
                        className="flex-1 bg-white border-2 border-gray-200 text-gray-700 font-bold rounded-xl hover:bg-gray-50 flex flex-col items-center justify-center gap-2 shadow-sm"
                     >
                        <Layers size={24} className="text-blue-600"/>
                        <span>Print All Detail Slips</span>
                     </button>
                     <button 
                        onClick={handlePrintSummary}
                        className="flex-1 bg-gray-900 text-white font-bold rounded-xl hover:bg-black flex flex-col items-center justify-center gap-2 shadow-sm"
                     >
                        <FileText size={24} className="text-gray-400"/>
                        <span>Print Total Summary</span>
                     </button>
                </div>
            </div>

            {/* MAIN LIST (Merged InHouse Top, Outside Bottom) */}
            <div className="flex-1 overflow-y-auto bg-white rounded-xl shadow-sm border border-gray-200 print:hidden">
                <table className="w-full text-sm text-left">
                    <thead className="bg-gray-50 text-xs uppercase text-gray-500 font-bold sticky top-0 z-10">
                        <tr>
                            <th className="p-4">Worker Name</th>
                            <th className="p-4">Role / Type</th>
                            <th className="p-4 text-right">Output (Pcs)</th>
                            <th className="p-4 text-right">Total Pay</th>
                            <th className="p-4 text-center">Action</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                        
                        {/* 1. IN-HOUSE TEAM (Top Priority) */}
                        {inHouse.map((stat) => (
                            <WorkerRow key={stat.staff.id} stat={stat} onPrint={() => handlePrintIndividual(stat)} isHighlighted />
                        ))}

                        {/* 2. OUTSIDE MAKERS */}
                        {outside.map((stat) => (
                            <WorkerRow key={stat.staff.id} stat={stat} onPrint={() => handlePrintIndividual(stat)} />
                        ))}
                        
                        {/* 3. FIXED SALARY (Reference Only) */}
                        {fixed.map((stat) => (
                            <tr key={stat.staff.id} className="bg-gray-50/50">
                                <td className="p-4 font-bold text-gray-600">{stat.staff.name}</td>
                                <td className="p-4 text-xs font-bold text-gray-400 uppercase">{stat.staff.role}</td>
                                <td className="p-4 text-right font-mono text-gray-400">-</td>
                                <td className="p-4 text-right font-bold text-gray-500 font-mono">₹{stat.totalPay.toFixed(2)}</td>
                                <td className="p-4 text-center">
                                    <span className="text-[10px] text-gray-400 font-bold uppercase border border-gray-200 px-2 py-1 rounded">Fixed</span>
                                </td>
                            </tr>
                        ))}

                    </tbody>
                </table>
            </div>

            </div>

            {printMode && (
                <div className="fixed inset-0 z-50 bg-gray-900 bg-opacity-90 flex items-center justify-center p-4 print:p-0 print:bg-white print:static print:block overflow-y-auto">
                    <div id="payroll-print-modal" className="printable-area bg-white w-full max-w-4xl rounded-xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-300 my-8 print:max-w-none print:shadow-none print:my-0">
                        <div className="p-8">
                            <PayrollPrintTemplate mode={printMode} data={printData} />
                        </div>
                        <div className="bg-gray-50 p-4 flex flex-col space-y-3 no-print">
                            <div className="flex space-x-3">
                                <button onClick={() => {
                                    try {
                                        window.print();
                                    } catch (e) {
                                        console.error(e);
                                    }
                                }} className="flex-1 bg-gray-900 text-white py-3 rounded-lg font-bold flex items-center justify-center space-x-2 hover:bg-gray-800">
                                    <Printer size={18} /><span>Print Now</span>
                                </button>
                                <button onClick={() => { 
                                    setPrintMode(null);
                                    setPrintData(null);
                                }} className="flex-1 bg-gray-200 text-gray-800 py-3 rounded-lg font-bold hover:bg-gray-300 transition-colors">
                                    Cancel
                                </button>
                            </div>
                            {(() => {
                                const isIframe = window !== window.parent;
                                return isIframe ? (
                                   <div className="text-center text-xs text-red-600 font-bold bg-red-50 p-2 rounded border border-red-200 mt-2">
                                      ⚠️ <b>Browser Print Blocked in Preview.</b><br/>To see the print dialog, click the "Open in New Tab" icon at the top right of this window.
                                   </div>
                                ) : null;
                            })()}
                        </div>
                    </div>
                </div>
            )}

        </div>
    );
};

interface WorkerRowProps {
    stat: WorkerWeeklyStats;
    onPrint: () => void;
    isHighlighted?: boolean;
}

const WorkerRow: React.FC<WorkerRowProps> = ({ stat, onPrint, isHighlighted }) => (
    <tr className={`hover:bg-gray-50 transition-colors ${isHighlighted ? 'bg-blue-50/30' : ''}`}>
        <td className="p-4">
            <div className="font-bold text-gray-900">{stat.staff.name}</div>
            {isHighlighted && <span className="text-[10px] text-blue-600 font-bold uppercase">In-House Team</span>}
        </td>
        <td className="p-4">
             <span className="text-xs font-medium bg-gray-100 px-2 py-1 rounded text-gray-600">Piece Rate</span>
        </td>
        <td className="p-4 text-right font-mono text-gray-600 font-medium">{stat.totalPcs.toLocaleString()}</td>
        <td className="p-4 text-right font-bold text-green-700 font-mono text-lg">₹{stat.totalPay.toFixed(2)}</td>
        <td className="p-4 text-center">
            <button 
                onClick={onPrint}
                className="p-2 bg-white border-2 border-gray-200 text-gray-600 rounded-lg hover:border-blue-500 hover:text-blue-600 transition-all shadow-sm"
                title="Print Detailed Slip"
            >
                <Printer size={18} />
            </button>
        </td>
    </tr>
);

// --- PRINT TEMPLATE COMPONENT ---
// Handles formatting for the 3 different print modes
const PayrollPrintTemplate = ({ mode, data }: { mode: string | null, data: any }) => {
    if (!mode || !data) return null;

    // Helper to generate Mon-Sat dates for current week
    // We'll calculate based on "today" and assuming Saturday is the end of the pay period
    const getWeekDays = () => {
        const today = new Date();
        const currentDay = today.getDay(); // 0=Sun, 1=Mon ... 6=Sat
        const days = [];
        
        // Find Monday
        // If today is Sunday (0), Monday was 6 days ago. If Mon(1), 0 days ago.
        const diffToMon = currentDay === 0 ? 6 : currentDay - 1;
        const monday = new Date(today);
        monday.setDate(today.getDate() - diffToMon);

        for (let i = 0; i < 6; i++) {
            const d = new Date(monday);
            d.setDate(monday.getDate() + i);
            days.push(d);
        }
        return days;
    };

    // MODE: SUMMARY
    if (mode === 'SUMMARY') {
        const { inHouse, outside, fixed, grandTotal } = data;
        const today = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

        return (
            <div className="printable-area p-6 w-full max-w-none text-black bg-white font-sans">
                <div className="text-center border-b-4 border-black pb-4 mb-6">
                    <h1 className="text-3xl font-black uppercase tracking-tight">SATURDAY PAYROLL SUMMARY</h1>
                    <p className="text-gray-800 font-black text-sm mt-1 uppercase">Factory Weekly Wages Disbursement Record &bull; Week Ending: {today}</p>
                </div>

                {/* Table Spanning 100% Full Width Edge-to-Edge */}
                <table className="w-full text-sm border-collapse border-2 border-black mb-8 font-mono">
                    <thead>
                        <tr className="bg-gray-200 border-b-2 border-black uppercase text-xs font-black text-black">
                            <th className="p-3 text-left border-r-2 border-black">Worker / Staff Name</th>
                            <th className="p-3 text-left border-r-2 border-black">Role / Salary Type</th>
                            <th className="p-3 text-right">Total Payable Amount (₹)</th>
                        </tr>
                    </thead>
                    <tbody className="text-base font-bold divide-y-2 divide-gray-300">
                        {/* Fixed Salary Staff */}
                        {fixed.length > 0 && (
                            <tr className="bg-gray-100 font-black border-b-2 border-black">
                                <td colSpan={3} className="p-2 text-xs uppercase tracking-wider text-black bg-gray-200 font-black">
                                    Fixed Salary Staff
                                </td>
                            </tr>
                        )}
                        {fixed.map((s: WorkerWeeklyStats) => (
                             <tr key={s.staff.id} className="border-b border-gray-300">
                                 <td className="p-3 font-black text-black font-sans border-r-2 border-black">{s.staff.name}</td>
                                 <td className="p-3 text-xs uppercase text-gray-700 border-r-2 border-black">{s.staff.role} (Fixed)</td>
                                 <td className="p-3 text-right font-black text-black">₹{s.totalPay.toFixed(2)}</td>
                             </tr>
                        ))}

                        {/* In House */}
                        {inHouse.length > 0 && (
                             <tr className="bg-gray-100 font-black border-b-2 border-black">
                                 <td colSpan={3} className="p-2 text-xs uppercase tracking-wider text-black bg-gray-200 font-black">
                                     In-House Production Team
                                 </td>
                             </tr>
                        )}
                        {inHouse.map((s: WorkerWeeklyStats) => (
                             <tr key={s.staff.id} className="border-b border-gray-300">
                                 <td className="p-3 font-black text-black font-sans border-r-2 border-black">{s.staff.name}</td>
                                 <td className="p-3 text-xs uppercase text-gray-700 border-r-2 border-black">In-House Piece Rate</td>
                                 <td className="p-3 text-right font-black text-black">₹{s.totalPay.toFixed(2)}</td>
                             </tr>
                        ))}

                        {/* Outside Makers */}
                        {outside.length > 0 && (
                            <tr className="bg-gray-100 font-black border-b-2 border-black">
                                <td colSpan={3} className="p-2 text-xs uppercase tracking-wider text-black bg-gray-200 font-black">
                                    Outside Envelope Makers
                                </td>
                            </tr>
                        )}
                        {outside.map((s: WorkerWeeklyStats) => (
                             <tr key={s.staff.id} className="border-b border-gray-300">
                                 <td className="p-3 font-black text-black font-sans border-r-2 border-black">{s.staff.name}</td>
                                 <td className="p-3 text-xs uppercase text-gray-700 border-r-2 border-black">Outside Piece Rate</td>
                                 <td className="p-3 text-right font-black text-black">₹{s.totalPay.toFixed(2)}</td>
                             </tr>
                        ))}
                    </tbody>
                </table>

                {/* Grand Total Footer */}
                <div className="flex justify-between items-center border-t-4 border-black pt-4 bg-gray-100 p-4 rounded-xl border-2 border-black">
                    <span className="text-xl font-black uppercase tracking-tight text-black">GRAND TOTAL PAYOUT:</span>
                    <span className="text-3xl font-black font-mono text-black">₹{grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                </div>
            </div>
        );
    }

    // MODE: INDIVIDUAL or BULK_DETAIL
    const weekDays = getWeekDays();

    return (
        <div className="printable-area w-full max-w-none text-black bg-white font-sans space-y-4 print:space-y-2">
            {(data as WorkerWeeklyStats[]).map((stat, idx) => {
                const weekTotal = stat.totalPay;
                
                return (
                    <div 
                        key={idx} 
                        className="p-4 w-full max-w-none border-2 border-black rounded-xl bg-white mb-4 break-inside-avoid print:mb-2 print:p-3 print:rounded-none print:border-2 print:border-black"
                        style={{ minHeight: '82mm', maxHeight: '92mm' }}
                    >
                        {/* Header */}
                        <div className="border-b-2 border-black pb-1.5 mb-2 flex justify-between items-start">
                            <div>
                                <h2 className="text-lg font-black uppercase text-black leading-tight tracking-tight">
                                    {stat.staff.name}
                                </h2>
                                <p className="text-[11px] font-bold text-gray-700 font-mono">
                                    Weekly Work Slip &bull; {stat.staff.role === 'MAKER_INHOUSE' ? 'In-House Maker' : 'Outside Maker'}
                                </p>
                            </div>
                            <div className="text-right text-[11px] font-mono font-bold">
                                <div>Week Ending: {new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
                                <div className="text-[10px] text-gray-600">Slip #{idx + 1}</div>
                            </div>
                        </div>

                        {/* Daily Summary Table - Only shows day name, total quantity, and total daily amount */}
                        <table className="w-full text-xs border-collapse border-2 border-black font-mono mb-2">
                            <thead>
                                <tr className="bg-gray-200 border-b-2 border-black uppercase text-[10px] font-black text-black">
                                    <th className="p-1 border-r-2 border-black text-left">Day</th>
                                    <th className="p-1 border-r-2 border-black text-right w-28">Total Pieces (pcs)</th>
                                    <th className="p-1 text-right w-36">Daily Amount (₹)</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y border-black font-bold text-black">
                                {weekDays.map(day => {
                                    const dayName = day.toLocaleDateString('en-US', { weekday: 'long' });
                                    const dateStr = day.toLocaleDateString();
                                    
                                    // Find logs for this day
                                    const dayLogs = stat.logs.filter(l => new Date(l.date).toLocaleDateString() === dateStr);
                                    const dayPcs = dayLogs.reduce((sum, l) => sum + (l.quantity || 0), 0);
                                    const dayAmt = dayLogs.reduce((sum, l) => sum + (l.totalCost || 0), 0);

                                    return (
                                        <tr key={day.toISOString()} className="border-b border-black">
                                            <td className="p-1 font-bold border-r-2 border-black font-sans">{dayName}</td>
                                            <td className="p-1 text-right border-r-2 border-black font-mono">
                                                {dayPcs > 0 ? `${dayPcs.toLocaleString()} pcs` : '0 pcs'}
                                            </td>
                                            <td className="p-1 text-right font-mono font-black">
                                                ₹{dayAmt.toFixed(2)}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>

                        {/* Total Payable & Signatures */}
                        <div className="flex justify-between items-end text-xs font-mono border-t-2 border-black pt-1.5">
                            <div className="text-[10px] font-bold text-gray-700">
                                Total Output: <strong className="text-black">{stat.totalPcs.toLocaleString()} pcs</strong>
                                <div className="mt-3 border-t border-black pt-0.5 text-[10px] font-black uppercase text-black inline-block">
                                    Worker's Sign / Receipt
                                </div>
                            </div>
                            <div className="text-right">
                                <div className="text-sm font-black text-black bg-gray-200 px-3 py-0.5 rounded border border-black inline-block font-mono">
                                    WEEKLY PAYABLE: ₹{weekTotal.toFixed(2)}
                                </div>
                                <div className="mt-3 border-t border-black pt-0.5 text-[10px] font-black uppercase text-black block">
                                    Supervisor / Auth. Sign
                                </div>
                            </div>
                        </div>

                        {/* Cutoff Marker */}
                        <div className="mt-2 text-center text-[9px] text-gray-500 font-mono font-bold uppercase tracking-widest no-print">
                            ✂ -------------------------- WORKSLIP CUTOFF (3 SLIPS FIT PER A4 SHEET) -------------------------- ✂
                        </div>
                    </div>
                );
            })}
        </div>
    );
};

// --- STAFF MANAGE ---
const StaffManageView = ({ staff, onUpdate }: { staff: Staff[], onUpdate: () => void }) => {
    const [name, setName] = useState('');
    const [role, setRole] = useState<string>('MAKER_INHOUSE');
    const [salaryType, setSalaryType] = useState<string>('PIECE_RATE');
    const [fixedSalary, setFixedSalary] = useState('');
    const [editingId, setEditingId] = useState<string | null>(null);

    const resetForm = () => {
        setName(''); setRole('MAKER_INHOUSE'); setSalaryType('PIECE_RATE'); setFixedSalary(''); setEditingId(null);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const payload: Staff = {
            id: editingId || `ST-${Date.now()}`,
            name,
            role: role as any,
            salaryType: salaryType as any,
            fixedWeeklySalary: fixedSalary ? parseFloat(fixedSalary) : undefined
        };
        
        if (editingId) {
            await (InventoryService as any).updateStaffFull(payload);
        } else {
            await InventoryService.addStaff(payload);
        }
        
        onUpdate();
        resetForm();
    };

    const handleEdit = (s: Staff) => {
        setEditingId(s.id);
        setName(s.name);
        setRole(s.role);
        setSalaryType(s.salaryType);
        setFixedSalary(s.fixedWeeklySalary ? s.fixedWeeklySalary.toString() : '');
    };

    const handleDelete = async (id: string) => {
        if (true) {
            await (InventoryService as any).deleteStaff(id);
            onUpdate();
        }
    };

    return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 p-4">
            <div className="lg:col-span-1 bg-white p-6 rounded-xl shadow-sm border border-gray-200">
                <h3 className="font-bold text-lg mb-4">{editingId ? 'Edit Worker' : 'Add New Worker'}</h3>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <input type="text" placeholder="Worker Name" className="w-full p-3 border rounded-lg font-bold" value={name} onChange={e => setName(e.target.value)} required />
                    <select className="w-full p-3 border rounded-lg bg-white font-bold" value={role} onChange={e => setRole(e.target.value)}>
                        <option value="MAKER_INHOUSE">In-House Maker</option>
                        <option value="MAKER_OUTSIDE">Outside Maker</option>
                        <option value="CUTTER">Cutting Man</option>
                        <option value="GUMMING">Gumming</option>
                        <option value="STICKER">Sticker</option>
                        <option value="CARTON">Carton</option>
                        <option value="BOX">Box</option>
                        <option value="LABOUR">Labour</option>
                    </select>
                    <select className="w-full p-3 border rounded-lg bg-white font-bold" value={salaryType} onChange={e => setSalaryType(e.target.value)}>
                        <option value="PIECE_RATE">Piece Rate (Per 1000)</option>
                        <option value="FIXED">Fixed Weekly Salary</option>
                    </select>
                    {salaryType === 'FIXED' && (
                        <input type="number" placeholder="Fixed Amount (₹)" className="w-full p-3 border rounded-lg font-bold" value={fixedSalary} onChange={e => setFixedSalary(e.target.value)} required />
                    )}
                    <div className="flex gap-2">
                        <button type="submit" className="flex-1 py-3 bg-blue-600 text-white font-bold rounded-lg hover:bg-blue-700">{editingId ? 'Save Changes' : 'Add Staff'}</button>
                        {editingId && <button type="button" onClick={resetForm} className="py-3 px-4 bg-gray-200 text-gray-800 font-bold rounded-lg hover:bg-gray-300">Cancel</button>}
                    </div>
                </form>
            </div>
            <div className="lg:col-span-2 bg-white p-6 rounded-xl shadow-sm border border-gray-200 overflow-y-auto max-h-[600px]">
                <h3 className="font-bold text-lg mb-4">Current Staff List</h3>
                <div className="space-y-2">
                    {staff.map(s => (
                        <div key={s.id} className="p-4 border rounded-lg flex justify-between items-center hover:bg-gray-50">
                            <div>
                                <div className="font-bold">{s.name}</div>
                                <div className="text-xs text-gray-500 font-bold uppercase">{s.role} • {s.salaryType}</div>
                            </div>
                            <div className="flex items-center gap-4">
                                {s.salaryType === 'FIXED' && (
                                    <div className="font-mono font-bold text-blue-600">₹{s.fixedWeeklySalary}/wk</div>
                                )}
                                <button onClick={() => handleEdit(s)} className="text-sm font-bold text-blue-600 hover:text-blue-800">Edit</button>
                                <button onClick={() => handleDelete(s.id)} className="text-sm font-bold text-red-600 hover:text-red-800">Remove</button>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

export default SaturdayPayroll;