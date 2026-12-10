import React, { useState, useEffect } from 'react';
import { InventoryService } from '../services/inventoryService';
import { IndianRupee, TrendingUp, Calendar, RefreshCcw, MinusCircle, X, ArrowRight } from 'lucide-react';

const CashRegister: React.FC = () => {
    const [selectedDate, setSelectedDate] = useState(() => {
        const d = new Date();
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    });
    const [transactions, setTransactions] = useState<any[]>([]);
    const [totalCash, setTotalCash] = useState(0);
    const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);

    useEffect(() => {
        loadData();

        const handleSync = () => {
            loadData();
        };
        window.addEventListener('storage-update', handleSync);
        return () => {
            window.removeEventListener('storage-update', handleSync);
        };
    }, [selectedDate]);

    const loadData = async () => {
        const data = await InventoryService.getDailyCashTransactions(selectedDate);
        setTransactions(data);
        const total = data.reduce((sum, t) => sum + t.amount, 0);
        setTotalCash(total);
    };

    const d = new Date();
    const isToday = selectedDate === `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 w-full animate-in fade-in duration-500">
            {/* Summary Card */}
            <div className="lg:col-span-1 space-y-6">
                <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6">
                    <div className="flex items-center space-x-3 text-gray-900 mb-6">
                        <div className="p-3 bg-emerald-100 text-emerald-600 rounded-xl">
                            <IndianRupee size={32} />
                        </div>
                        <div>
                            <h2 className="text-xl font-black">Daily Cash Register</h2>
                            <input type="date" value={selectedDate} onChange={e => setSelectedDate(e.target.value)} className="mt-1 text-sm font-bold text-gray-700 bg-gray-100 p-2 rounded-lg outline-none cursor-pointer hover:bg-gray-200" />
                        </div>
                    </div>
                    
                    <div className="bg-gray-900 rounded-xl p-6 text-white text-center mb-4">
                        <p className="text-sm text-gray-400 font-bold uppercase tracking-wider mb-2">Total Cash in Drawer</p>
                        <h3 className="text-4xl font-mono font-bold">₹{totalCash.toLocaleString()}</h3>
                    </div>

                    <p className="text-xs text-gray-500 text-center leading-relaxed mb-6">
                        Calculated from Instant Sales + Payments - Expenses.
                    </p>

                    <button 
                         onClick={() => setIsExpenseModalOpen(true)}
                         className="w-full py-4 bg-red-50 text-red-600 border border-red-200 font-black text-lg rounded-xl shadow-sm hover:bg-red-100 flex items-center justify-center gap-3 transition-colors"
                    >
                        <MinusCircle size={24} /> RECORD EXPENSE
                    </button>
                </div>
                
                <button 
                    onClick={loadData} 
                    className="w-full py-4 bg-white border border-gray-200 text-gray-600 font-bold rounded-xl shadow-sm hover:bg-gray-50 flex items-center justify-center gap-2"
                >
                    <RefreshCcw size={18} /> Refresh Data
                </button>
            </div>

            {/* Transaction List */}
            <div className="lg:col-span-2 bg-white rounded-xl shadow-lg border border-gray-200 flex flex-col overflow-hidden">
                <div className="p-4 border-b border-gray-100 bg-gray-50 flex justify-between items-center">
                    <h3 className="font-bold text-gray-800 flex items-center gap-2">
                        <TrendingUp size={20} className="text-blue-600"/> Transactions
                    </h3>
                    <div className="flex items-center text-xs font-bold text-gray-500 bg-white px-3 py-1 rounded-full border border-gray-200">
                        <Calendar size={14} className="mr-1"/> {selectedDate ? new Date(selectedDate).toLocaleDateString() : new Date().toLocaleDateString()}
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto">
                    <table className="w-full text-sm text-left">
                        <thead className="bg-white text-xs text-gray-500 uppercase font-bold sticky top-0 border-b border-gray-200">
                            <tr>
                                <th className="px-6 py-4">Time</th>
                                <th className="px-6 py-4">Retail Ledger / Account</th>
                                <th className="px-6 py-4">Type</th>
                                <th className="px-6 py-4 text-right">Amount</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {transactions.map((t, index) => (
                                <tr key={index} className="hover:bg-gray-50 transition-colors">
                                    <td className="px-6 py-4 font-mono text-gray-500 whitespace-nowrap">
                                        {new Date(t.time).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                                    </td>
                                    <td className="px-6 py-4">
                                        {t.customerName && t.customerName !== 'Expense' ? (
                                            <div>
                                                <div className="font-black text-gray-900 text-sm flex items-center gap-1.5">
                                                    <span>{t.customerName}</span>
                                                    {t.type === 'PAYMENT RECEIVED' && (
                                                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                                                            Retail Payment
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="text-xs text-gray-500 font-medium mt-0.5">{t.description}</div>
                                            </div>
                                        ) : (
                                            <div className="font-medium text-gray-900">{t.description}</div>
                                        )}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase 
                                            ${t.type === 'CASH SALE' ? 'bg-blue-100 text-blue-700' : 
                                              t.type === 'PAYMENT RECEIVED' ? 'bg-emerald-100 text-emerald-700' :
                                              'bg-red-100 text-red-700'}`}>
                                            {t.type}
                                        </span>
                                    </td>
                                    <td className={`px-6 py-4 text-right font-bold font-mono whitespace-nowrap ${t.amount < 0 ? 'text-red-600' : 'text-gray-900'}`}>
                                        {t.amount < 0 ? '-' : '+'}₹{Math.abs(t.amount).toFixed(2)}
                                    </td>
                                </tr>
                            ))}
                            {transactions.length === 0 && (
                                <tr>
                                    <td colSpan={4} className="py-20 text-center text-gray-400">
                                        No cash transactions recorded today.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Expense Modal (BIG VERSION) */}
            {isExpenseModalOpen && (
                <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl w-full max-w-lg animate-in zoom-in duration-200 overflow-hidden shadow-2xl">
                        <div className="p-6 border-b flex justify-between items-center bg-gray-50">
                            <h3 className="font-black text-2xl text-gray-800">ADD EXPENSE</h3>
                            <button onClick={() => setIsExpenseModalOpen(false)} className="p-2 hover:bg-gray-200 rounded-full"><X size={28}/></button>
                        </div>
                        <ExpenseForm 
                            onClose={() => setIsExpenseModalOpen(false)} 
                            onAdd={() => {
                                setIsExpenseModalOpen(false);
                                loadData();
                            }} 
                        />
                    </div>
                </div>
            )}
        </div>
    );
};

const ExpenseForm = ({ onClose, onAdd }: { onClose: () => void, onAdd: () => void }) => {
    const [desc, setDesc] = useState('');
    const [amount, setAmount] = useState('');

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!desc || !amount) return;
        await InventoryService.addExpense(desc, parseFloat(amount));
        onAdd();
    };

    return (
        <form onSubmit={handleSubmit} className="p-8 space-y-8">
            <div>
                <label className="block text-sm font-bold text-gray-500 uppercase tracking-wide mb-3">What is this expense for?</label>
                <input 
                    required 
                    autoFocus 
                    type="text" 
                    className="w-full border-2 border-gray-300 rounded-2xl p-6 text-2xl font-bold text-gray-900 focus:border-red-500 focus:ring-4 focus:ring-red-100 outline-none" 
                    value={desc} 
                    onChange={e => setDesc(e.target.value)} 
                    placeholder="e.g. Tea, Labour, Courier"
                />
            </div>
            <div>
                <label className="block text-sm font-bold text-gray-500 uppercase tracking-wide mb-3">Amount Spent (₹)</label>
                <input 
                    required 
                    type="number" 
                    className="w-full border-2 border-gray-300 rounded-2xl p-6 text-2xl font-mono font-bold text-gray-900 focus:border-red-500 focus:ring-4 focus:ring-red-100 outline-none" 
                    value={amount} 
                    onChange={e => setAmount(e.target.value)} 
                    placeholder="0"
                />
            </div>
            <button type="submit" className="w-full bg-red-600 text-white py-6 rounded-2xl font-black text-2xl hover:bg-red-700 shadow-xl transition-transform hover:scale-[1.02] flex items-center justify-center gap-3">
                SAVE EXPENSE <ArrowRight size={32} />
            </button>
        </form>
    );
};

export default CashRegister;