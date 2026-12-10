import React, { useState, useEffect, useMemo } from 'react';
import { Customer, LedgerEntry, CollectionRunState } from '../types';
import { InventoryService } from '../services/inventoryService';
import { 
    User, Phone, Plus, Search, BookOpen, Wallet, X, Printer, ClipboardList, 
    FileText, Check, CheckCircle2, ChevronLeft, Trash2,
    DollarSign, CheckCheck, AlertCircle, RefreshCw, Send, Clock, RotateCcw
} from 'lucide-react';

interface CustomerSummary {
    customer: Customer;
    paidToday: number;
    todayPurchases: number;
    previousDue: number;
    cycleTotal: number;
    hasPaidToday: boolean;
    isFullySettledToday: boolean;
}

const CustomerLedger: React.FC = () => {
    const [viewMode, setViewMode] = useState<'LEDGER' | 'MANAGE'>('LEDGER');
    const [customers, setCustomers] = useState<Customer[]>([]);
    const [customerSummaries, setCustomerSummaries] = useState<Record<string, CustomerSummary>>({});
    const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
    const [ledger, setLedger] = useState<LedgerEntry[]>([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [activeFilter, setActiveFilter] = useState<'ALL' | 'DUE' | 'PAID_TODAY' | 'SETTLED'>('ALL');
    
    // Modals
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [customerToEdit, setCustomerToEdit] = useState<Customer | null>(null);
    const [isPaymentWizardOpen, setIsPaymentWizardOpen] = useState(false);
    const [wizardPresetCustomer, setWizardPresetCustomer] = useState<Customer | null>(null);
    const [dailyBillData, setDailyBillData] = useState<any>(null);
    const [bulkBills, setBulkBills] = useState<Array<{customer: Customer, bill: any}>>([]);
    const [showBulkPrint, setShowBulkPrint] = useState(false);
    const [isCollectionRunModalOpen, setIsCollectionRunModalOpen] = useState(false);
    const [customerToDelete, setCustomerToDelete] = useState<Customer | null>(null);
    const [collectionRun, setCollectionRun] = useState<CollectionRunState>({
        isPersonOut: false,
        leftAt: null,
        returnedAt: null,
        frozenBalances: {}
    });

    // Toast
    const [statusToast, setStatusToast] = useState<string | null>(null);

    const showToast = (msg: string) => {
        setStatusToast(msg);
        setTimeout(() => setStatusToast(null), 3500);
    };

    useEffect(() => {
        fetchCustomers();

        const handleSync = () => {
            fetchCustomers();
            if (selectedCustomer) {
                InventoryService.getLedger(selectedCustomer.id).then(setLedger);
            }
        };
        window.addEventListener('storage-update', handleSync);
        return () => {
            window.removeEventListener('storage-update', handleSync);
        };
    }, [selectedCustomer?.id]);

    const fetchCustomers = async () => {
        const cList = await InventoryService.getCustomers();
        const summaries: Record<string, CustomerSummary> = {};
        const todayStr = new Date().toLocaleDateString();

        await Promise.all(cList.map(async (cust) => {
            const [custLedger, cycleBill] = await Promise.all([
                InventoryService.getLedger(cust.id),
                InventoryService.getDailyCustomerSales(cust.id)
            ]);

            const paidToday = custLedger
                .filter(e => e.type === 'PAYMENT' && new Date(e.date).toLocaleDateString() === todayStr)
                .reduce((sum, e) => sum + e.amount, 0);

            const todayPurchases = cycleBill?.todayPurchasesTotal || 0;
            const previousDue = cycleBill?.previousDue || 0;
            const cycleTotal = cycleBill?.cycleTotalBill || (previousDue + todayPurchases);

            summaries[cust.id] = {
                customer: cust,
                paidToday,
                todayPurchases,
                previousDue,
                cycleTotal,
                hasPaidToday: paidToday > 0,
                isFullySettledToday: paidToday > 0 && cust.currentBalance <= 0
            };
        }));

        setCustomerSummaries(summaries);
        setCustomers(cList);

        // Fetch collection run status
        const run = await InventoryService.getCollectionRun();
        setCollectionRun(run);

        // Keep selected customer in sync with fresh data
        if (selectedCustomer) {
            const updated = cList.find(c => c.id === selectedCustomer.id);
            if (updated) setSelectedCustomer(updated);
        }
    };

    const handleStartNewPeriod = async () => {
        if (collectionRun.isPersonOut) {
            const ok = window.confirm(
                "Payment collector is currently out. Do you want to start a new billing period now? This will reset the collection cutoff and all subsequent purchases will start fresh."
            );
            if (!ok) return;
        }
        const updated = await InventoryService.startCollectionRun();
        setCollectionRun(updated);
        await fetchCustomers();
        showToast("✓ Started new collection run! Billing period has reset.");
    };

    const handleMarkReturned = async () => {
        const updated = await InventoryService.markPersonReturned();
        setCollectionRun(updated);
        await fetchCustomers();
        showToast("✓ Marked payment collector as returned.");
    };

    const handleCustomerSelect = async (c: Customer) => {
        setSelectedCustomer(c);
        const l = await InventoryService.getLedger(c.id);
        setLedger(l);
    };

    const handleOpenPaymentWizard = (preset?: Customer) => {
        setWizardPresetCustomer(preset || selectedCustomer || null);
        setIsPaymentWizardOpen(true);
    };

    const handleConfirmPayment = async (
        amount: number, 
        customerId: string, 
        paymentNote?: string, 
        keepOpen = false
    ): Promise<boolean> => {
        const cust = customers.find(c => c.id === customerId);
        if (!cust || amount <= 0) return false;

        const desc = paymentNote 
            ? `${cust.name} - ${paymentNote}` 
            : `Payment received from ${cust.name}`;

        await InventoryService.recordLedgerEntry(customerId, 'PAYMENT', amount, desc);
        showToast(`✓ Received ₹${amount.toLocaleString()} from ${cust.name}`);

        await fetchCustomers();

        if (selectedCustomer && selectedCustomer.id === customerId) {
            const updatedLedger = await InventoryService.getLedger(customerId);
            setLedger(updatedLedger);
        }

        if (!keepOpen) {
            setIsPaymentWizardOpen(false);
        }
        return true;
    };

    const handleBatchConfirmPayments = async (
        payments: Array<{ customerId: string; amount: number; note?: string }>
    ) => {
        if (payments.length === 0) return;

        for (const p of payments) {
            const cust = customers.find(c => c.id === p.customerId);
            if (cust && p.amount > 0) {
                const desc = p.note ? `${cust.name} - ${p.note}` : `Payment received from ${cust.name}`;
                await InventoryService.recordLedgerEntry(p.customerId, 'PAYMENT', p.amount, desc);
            }
        }

        showToast(`✓ Recorded ${payments.length} collection payments!`);
        await fetchCustomers();

        if (selectedCustomer) {
            const updatedLedger = await InventoryService.getLedger(selectedCustomer.id);
            setLedger(updatedLedger);
        }
    };

    const handleSaveCustomer = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const form = e.currentTarget;
        const name = (form.elements.namedItem('name') as HTMLInputElement).value.trim();
        const phone = (form.elements.namedItem('phone') as HTMLInputElement).value.trim();

        if (!name) return;

        if (customerToEdit) {
            const updated = customers.map(c => c.id === customerToEdit.id ? { ...c, name, phone } : c);
            await InventoryService._save('envelope_flow_customers', updated);
            showToast(`Updated customer "${name}"`);
        } else {
            await InventoryService.addCustomer(name, phone);
            showToast(`Added customer "${name}"`);
        }

        setIsEditModalOpen(false);
        setCustomerToEdit(null);
        fetchCustomers();
    };

    const handleConfirmDeleteCustomer = async () => {
        if (!customerToDelete) return;
        const id = customerToDelete.id;
        const name = customerToDelete.name;

        const updated = customers.filter(c => c.id !== id);
        await InventoryService._save('envelope_flow_customers', updated);
        
        const allLedger: LedgerEntry[] = InventoryService._get('envelope_flow_ledger') || [];
        const filteredLedger = allLedger.filter(l => l.customerId !== id);
        await InventoryService._save('envelope_flow_ledger', filteredLedger);

        if (selectedCustomer?.id === id) {
            setSelectedCustomer(null);
            setLedger([]);
        }

        setCustomerToDelete(null);
        showToast(`Deleted customer "${name}" and related ledger entries.`);
        fetchCustomers();
    };

    const handleDeleteLedgerEntry = async (entryId: string) => {
        if (!selectedCustomer) return;
        if (confirm("Are you sure you want to delete this ledger entry?")) {
            await InventoryService.deleteLedgerEntry(entryId);
            const l = await InventoryService.getLedger(selectedCustomer.id);
            setLedger(l);
            showToast("Ledger entry removed.");
            fetchCustomers();
        }
    };

    const handleViewDailyBill = async (cust: Customer) => {
        const bill = await InventoryService.getDailyCustomerSales(cust.id);
        if (bill) {
            setDailyBillData({ customer: cust, bill });
        } else {
            setDailyBillData({ 
                customer: cust, 
                bill: { 
                    items: [], 
                    total: 0, 
                    previousDue: cust.currentBalance, 
                    paidToday: customerSummaries[cust.id]?.paidToday || 0,
                    totalBalance: cust.currentBalance,
                    date: new Date().toLocaleDateString()
                } 
            });
        }
    };

    const handleOpenBulkPrint = async () => {
        const bills = await InventoryService.getAllDailyRetailBills();
        setBulkBills(bills);
        setShowBulkPrint(true);
    };

    // Derived counts and totals
    const totalDue = useMemo(() => {
        return customers.reduce((sum, c) => sum + Math.max(0, c.currentBalance), 0);
    }, [customers]);

    const totalPaidToday = useMemo(() => {
        return (Object.values(customerSummaries) as CustomerSummary[]).reduce((sum, s) => sum + s.paidToday, 0);
    }, [customerSummaries]);

    // Pending Due: only accounts with balance > 0 that have NOT paid today yet!
    const pendingDueCount = useMemo(() => {
        return customers.filter(c => c.currentBalance > 0 && (customerSummaries[c.id]?.paidToday || 0) === 0).length;
    }, [customers, customerSummaries]);

    const paidTodayCount = useMemo(() => {
        return (Object.values(customerSummaries) as CustomerSummary[]).filter(s => s.paidToday > 0).length;
    }, [customerSummaries]);

    const settledCount = useMemo(() => {
        return customers.filter(c => c.currentBalance <= 0).length;
    }, [customers]);

    // Filtered customer list
    const filteredCustomers = useMemo(() => {
        return customers.filter(c => {
            const matchesSearch = 
                (c.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                (c.phone || '').includes(searchTerm);
            if (!matchesSearch) return false;

            const paidToday = customerSummaries[c.id]?.paidToday || 0;

            if (activeFilter === 'DUE') {
                // Pending collection: has unpaid balance and has not paid today yet
                return c.currentBalance > 0 && paidToday === 0;
            }
            if (activeFilter === 'PAID_TODAY') {
                // Accounts that paid today
                return paidToday > 0;
            }
            if (activeFilter === 'SETTLED') {
                return c.currentBalance <= 0;
            }
            return true;
        }).sort((a, b) => {
            const aPaidToday = customerSummaries[a.id]?.paidToday || 0;
            const bPaidToday = customerSummaries[b.id]?.paidToday || 0;

            // 1. Pending dues (not paid today) first
            const aPending = a.currentBalance > 0 && aPaidToday === 0;
            const bPending = b.currentBalance > 0 && bPaidToday === 0;
            if (aPending && !bPending) return -1;
            if (!aPending && bPending) return 1;

            // 2. Highest balance first
            return b.currentBalance - a.currentBalance;
        });
    }, [customers, searchTerm, activeFilter, customerSummaries]);

    const selectedSummary = selectedCustomer ? customerSummaries[selectedCustomer.id] : null;

    return (
        <div className="print:block print:w-full print:p-0 print:m-0 flex flex-col flex-1 h-full w-full min-h-0 bg-gray-100 overflow-hidden">
            {/* Top Bar: Title & High-Level Metrics */}
            <div className={(dailyBillData || showBulkPrint || isCollectionRunModalOpen) ? "print:hidden flex flex-col flex-1 min-h-0" : "flex flex-col flex-1 min-h-0"}>
            <div className="bg-white border-b border-gray-200 px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 shrink-0 shadow-xs">
                <div>
                    <h1 className="text-xl font-black text-gray-900 tracking-tight flex items-center gap-2">
                        <BookOpen size={22} className="text-blue-600" />
                        Retail Customer Ledgers
                    </h1>
                    <p className="text-xs text-gray-500 font-medium">
                        Manage retail accounts, track credit balances, and record collections.
                    </p>
                </div>

                {/* Primary Stats */}
                <div className="flex items-center gap-3">
                    <div className="bg-red-50 border border-red-200 px-3.5 py-1.5 rounded-xl">
                        <div className="text-[10px] uppercase font-black text-red-600">Total Outstanding Due</div>
                        <div className="text-base font-black font-mono text-red-700">₹{totalDue.toLocaleString()}</div>
                    </div>
                    <div className="bg-emerald-50 border border-emerald-200 px-3.5 py-1.5 rounded-xl">
                        <div className="text-[10px] uppercase font-black text-emerald-600">Collected Today</div>
                        <div className="text-base font-black font-mono text-emerald-700">₹{totalPaidToday.toLocaleString()}</div>
                    </div>
                    <div className="bg-blue-50 border border-blue-200 px-3.5 py-1.5 rounded-xl hidden sm:block">
                        <div className="text-[10px] uppercase font-black text-blue-600">Pending Collection</div>
                        <div className="text-base font-black font-mono text-blue-800">{pendingDueCount} / {customers.length}</div>
                    </div>
                </div>

                {/* Main Action Buttons */}
                <div className="flex items-center gap-2 flex-wrap">
                    {/* Payment Person / Collection Run Period Toggle */}
                    {collectionRun.isPersonOut ? (
                        <div className="flex items-center gap-1.5 bg-amber-50 border border-amber-300 px-3 py-1.5 rounded-xl text-xs">
                            <Clock size={14} className="text-amber-700 animate-pulse" />
                            <span className="font-bold text-amber-900">Collector Out</span>
                            <span className="text-amber-700 font-mono text-[11px]">
                                ({collectionRun.leftAt ? new Date(collectionRun.leftAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Active'})
                            </span>
                            <button
                                onClick={handleStartNewPeriod}
                                className="ml-1.5 px-2 py-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[11px] rounded-lg shadow-xs transition cursor-pointer"
                                title="Reset cutoff and start new billing period"
                            >
                                Start New Period
                            </button>
                            <button
                                onClick={handleMarkReturned}
                                className="px-2 py-1 bg-gray-200 hover:bg-gray-300 text-gray-800 font-bold text-[11px] rounded-lg transition cursor-pointer"
                                title="Mark collector returned"
                            >
                                Returned
                            </button>
                        </div>
                    ) : (
                        <button
                            onClick={handleStartNewPeriod}
                            className="flex items-center gap-1.5 px-3 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl shadow-xs transition-all active:scale-95 cursor-pointer"
                            title="Click when payment person leaves to collect payments and start a new billing period"
                        >
                            <Send size={14} />
                            <span>Collector Gone (Start New Period)</span>
                        </button>
                    )}

                    <button 
                        onClick={() => handleOpenPaymentWizard()}
                        className="flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-md transition-all active:scale-95 cursor-pointer"
                    >
                        <Wallet size={16} />
                        <span>Receive Payment</span>
                    </button>
                    <button 
                        onClick={handleOpenBulkPrint}
                        className="flex items-center gap-1.5 px-3.5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold text-xs rounded-xl transition-all cursor-pointer"
                        title="Print all collection memos"
                    >
                        <Printer size={15} />
                        <span className="hidden md:inline">Print Daily Bills</span>
                    </button>
                    <button 
                        onClick={() => setIsCollectionRunModalOpen(true)}
                        className="flex items-center gap-1.5 px-3.5 py-2.5 bg-amber-500 hover:bg-amber-600 text-gray-950 font-black text-xs rounded-xl shadow-xs transition-all cursor-pointer"
                        title="Print Payment Collection Run Sheet for Collector"
                    >
                        <ClipboardList size={15} />
                        <span className="hidden md:inline">Print Collection Sheet</span>
                    </button>
                    <button 
                        onClick={() => {
                            setCustomerToEdit(null);
                            setIsEditModalOpen(true);
                        }}
                        className="flex items-center gap-1.5 px-3.5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-xs transition-all cursor-pointer"
                    >
                        <Plus size={15} />
                        <span className="hidden md:inline">New Customer</span>
                    </button>
                </div>
            </div>

            {/* Main Content Area: 2-Column Responsive Split */}
            <div className="flex-1 flex overflow-hidden min-h-0">
                {/* LEFT COLUMN: Customer Search & Accounts List */}
                <div className="w-full md:w-96 lg:w-[420px] bg-white border-r border-gray-200 flex flex-col shrink-0">
                    {/* Search and Tabs */}
                    <div className="p-3 border-b border-gray-200 bg-gray-50/50 space-y-2.5">
                        {/* Search Bar */}
                        <div className="relative">
                            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                            <input 
                                type="text"
                                inputMode="search"
                                autoCapitalize="none"
                                autoCorrect="off"
                                placeholder="Search customer name or phone..."
                                value={searchTerm}
                                onChange={e => setSearchTerm(e.target.value)}
                                className="w-full pl-9 pr-8 py-2 bg-white border border-gray-300 rounded-xl text-xs font-semibold focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none"
                            />
                            {searchTerm && (
                                <button 
                                    onClick={() => setSearchTerm('')}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-0.5"
                                >
                                    <X size={14} />
                                </button>
                            )}
                        </div>

                        {/* Filter Tabs: Pending Due / Paid Today / Settled / All */}
                        <div className="flex gap-1 bg-gray-200/80 p-1 rounded-xl text-[11px] font-bold">
                            <button
                                onClick={() => setActiveFilter('ALL')}
                                className={`flex-1 py-1.5 rounded-lg transition-all ${
                                    activeFilter === 'ALL' 
                                        ? 'bg-white text-gray-900 shadow-xs' 
                                        : 'text-gray-600 hover:text-gray-900'
                                }`}
                            >
                                All ({customers.length})
                            </button>
                            <button
                                onClick={() => setActiveFilter('DUE')}
                                className={`flex-1 py-1.5 rounded-lg transition-all ${
                                    activeFilter === 'DUE' 
                                        ? 'bg-red-600 text-white shadow-xs' 
                                        : 'text-gray-600 hover:text-red-700'
                                }`}
                            >
                                Pending ({pendingDueCount})
                            </button>
                            <button
                                onClick={() => setActiveFilter('PAID_TODAY')}
                                className={`flex-1 py-1.5 rounded-lg transition-all ${
                                    activeFilter === 'PAID_TODAY' 
                                        ? 'bg-emerald-600 text-white shadow-xs' 
                                        : 'text-gray-600 hover:text-emerald-700'
                                }`}
                            >
                                Paid ({paidTodayCount})
                            </button>
                            <button
                                onClick={() => setActiveFilter('SETTLED')}
                                className={`flex-1 py-1.5 rounded-lg transition-all ${
                                    activeFilter === 'SETTLED' 
                                        ? 'bg-white text-gray-900 shadow-xs' 
                                        : 'text-gray-600 hover:text-gray-900'
                                }`}
                            >
                                Settled ({settledCount})
                            </button>
                        </div>
                    </div>

                    {/* Customer List Items */}
                    <div className="flex-1 overflow-y-auto divide-y divide-gray-100">
                        {filteredCustomers.map(c => {
                            const isSelected = selectedCustomer?.id === c.id;
                            const summary = customerSummaries[c.id];
                            const paidToday = summary?.paidToday || 0;
                            const hasPendingDue = c.currentBalance > 0 && paidToday === 0;
                            const isPaidWithRemainingBal = c.currentBalance > 0 && paidToday > 0;
                            const isFullySettled = c.currentBalance <= 0;

                            return (
                                <div
                                    key={c.id}
                                    onClick={() => handleCustomerSelect(c)}
                                    className={`p-3.5 transition-all cursor-pointer flex items-center justify-between gap-3 ${
                                        isSelected 
                                            ? 'bg-blue-50/90 border-l-4 border-blue-600' 
                                            : 'hover:bg-gray-50'
                                    }`}
                                >
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center gap-2">
                                            <span className="font-bold text-sm text-gray-900 truncate">
                                                {c.name}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-2 mt-0.5 text-xs text-gray-500">
                                            {c.phone ? (
                                                <span className="flex items-center gap-1">
                                                    <Phone size={11} className="text-gray-400" />
                                                    {c.phone}
                                                </span>
                                            ) : (
                                                <span className="text-gray-400 italic">No phone</span>
                                            )}
                                        </div>

                                        {/* Status badges */}
                                        {paidToday > 0 && (
                                            <div className="inline-flex items-center gap-1 mt-1 text-[10px] font-black text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-md">
                                                <Check size={11} className="stroke-[3]" />
                                                <span>Paid ₹{paidToday.toLocaleString()} Today</span>
                                            </div>
                                        )}
                                        {hasPendingDue && (
                                            <div className="text-[10px] text-gray-400 font-semibold mt-0.5">
                                                Pending Collection
                                            </div>
                                        )}
                                    </div>

                                    {/* Balance / Amount column */}
                                    <div className="text-right shrink-0">
                                        {hasPendingDue && (
                                            <div>
                                                <div className="text-[10px] font-bold text-red-500 uppercase tracking-wider">Due</div>
                                                <div className="font-mono font-black text-base text-red-600">
                                                    ₹{c.currentBalance.toLocaleString()}
                                                </div>
                                            </div>
                                        )}
                                        {isPaidWithRemainingBal && (
                                            <div>
                                                <div className="text-[10px] font-bold text-amber-600 uppercase tracking-wider">Remaining</div>
                                                <div className="font-mono font-bold text-sm text-gray-800">
                                                    ₹{c.currentBalance.toLocaleString()}
                                                </div>
                                                <div className="text-[9px] text-emerald-700 font-bold">Collected Today</div>
                                            </div>
                                        )}
                                        {isFullySettled && (
                                            <span className="inline-block px-2.5 py-1 bg-green-100 text-green-800 font-bold text-[10px] rounded-md">
                                                {paidToday > 0 ? '✓ Paid in Full' : 'Settled'}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            );
                        })}

                        {filteredCustomers.length === 0 && (
                            <div className="p-8 text-center text-gray-400">
                                <User size={28} className="mx-auto mb-2 opacity-30" />
                                <p className="text-xs font-semibold">No customer accounts found.</p>
                            </div>
                        )}
                    </div>
                </div>

                {/* RIGHT COLUMN: Customer Ledger Details */}
                <div className="flex-1 flex flex-col min-w-0 bg-gray-50 overflow-hidden">
                    {selectedCustomer ? (
                        <div className="flex-1 flex flex-col min-h-0">
                            {/* Selected Customer Header Card */}
                            <div className="bg-white border-b border-gray-200 p-5 shrink-0 shadow-xs">
                                <div className="flex flex-wrap items-start justify-between gap-4">
                                    {/* Left: Customer Info */}
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <h2 className="text-xl font-black text-gray-900 tracking-tight">
                                                {selectedCustomer.name}
                                            </h2>
                                            <button 
                                                onClick={() => {
                                                    setCustomerToEdit(selectedCustomer);
                                                    setIsEditModalOpen(true);
                                                }}
                                                className="p-1 text-gray-400 hover:text-blue-600 rounded"
                                                title="Edit customer details"
                                            >
                                                <User size={15} />
                                            </button>
                                        </div>
                                        <div className="flex items-center gap-3 mt-1 text-xs text-gray-500">
                                            {selectedCustomer.phone && (
                                                <span className="flex items-center gap-1 font-mono">
                                                    <Phone size={12} className="text-gray-400" />
                                                    {selectedCustomer.phone}
                                                </span>
                                            )}
                                            <span className="text-gray-300">•</span>
                                            <span className="font-mono text-gray-400">ID: {selectedCustomer.id}</span>
                                        </div>
                                    </div>

                                    {/* Right: Quick Stats & Actions */}
                                    <div className="flex flex-wrap items-center gap-3">
                                        {/* Current Balance Card */}
                                        <div className={`px-4 py-2 rounded-xl border ${
                                            selectedCustomer.currentBalance > 0 
                                                ? (selectedSummary?.paidToday || 0) > 0
                                                    ? 'bg-amber-50 border-amber-200 text-amber-950'
                                                    : 'bg-red-50 border-red-200 text-red-950' 
                                                : 'bg-emerald-50 border-emerald-200 text-emerald-950'
                                        }`}>
                                            <div className="text-[10px] font-black uppercase tracking-wider text-gray-500">
                                                {selectedCustomer.currentBalance > 0 
                                                    ? (selectedSummary?.paidToday || 0) > 0
                                                        ? 'Remaining Due (Carry Forward)'
                                                        : 'Outstanding Due' 
                                                    : 'Account Status'}
                                            </div>
                                            <div className={`text-xl font-black font-mono ${
                                                selectedCustomer.currentBalance > 0 
                                                    ? (selectedSummary?.paidToday || 0) > 0 ? 'text-amber-700' : 'text-red-600'
                                                    : 'text-emerald-700'
                                            }`}>
                                                {selectedCustomer.currentBalance <= 0 ? 'Settled (₹0)' : `₹${selectedCustomer.currentBalance.toLocaleString()}`}
                                            </div>
                                        </div>

                                        {/* Paid Today Stat */}
                                        {(selectedSummary?.paidToday || 0) > 0 && (
                                            <div className="bg-emerald-50 border border-emerald-200 px-3.5 py-2 rounded-xl">
                                                <div className="text-[10px] font-black uppercase text-emerald-700">
                                                    Collected Today
                                                </div>
                                                <div className="text-lg font-black font-mono text-emerald-700">
                                                    ₹{selectedSummary?.paidToday.toLocaleString()}
                                                </div>
                                            </div>
                                        )}

                                        {/* Action: Receive Payment */}
                                        <button 
                                            onClick={() => handleOpenPaymentWizard(selectedCustomer)}
                                            className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-md flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
                                        >
                                            <Wallet size={15} />
                                            <span>Receive Payment</span>
                                        </button>

                                        {/* Action: View Daily Bill */}
                                        <button 
                                            onClick={() => handleViewDailyBill(selectedCustomer)}
                                            className="px-3.5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold text-xs rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
                                        >
                                            <FileText size={15} />
                                            <span>Daily Bill</span>
                                        </button>

                                        {/* Action: Delete Customer */}
                                        <button 
                                            onClick={() => setCustomerToDelete(selectedCustomer)}
                                            className="p-2.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors cursor-pointer"
                                            title="Delete Customer Account"
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {/* Ledger Transactions Table */}
                            <div className="flex-1 overflow-y-auto p-4">
                                <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
                                    <table className="w-full text-sm">
                                        <thead className="bg-gray-50 border-b border-gray-200 text-[11px] uppercase font-bold text-gray-500">
                                            <tr>
                                                <th className="py-3 px-4 text-left">Date & Time</th>
                                                <th className="py-3 px-4 text-left">Description</th>
                                                <th className="py-3 px-4 text-right">Debit (Sale)</th>
                                                <th className="py-3 px-4 text-right">Credit (Paid)</th>
                                                <th className="py-3 px-4 text-right">Balance</th>
                                                <th className="py-3 px-4 text-center w-12"></th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100">
                                            {ledger.map(entry => (
                                                <tr key={entry.id} className="hover:bg-blue-50/30 transition-colors">
                                                    <td className="py-3.5 px-4 font-mono text-xs text-gray-600 whitespace-nowrap">
                                                        <div>{new Date(entry.date).toLocaleDateString()}</div>
                                                        <div className="text-[10px] text-gray-400">
                                                            {new Date(entry.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                        </div>
                                                    </td>
                                                    <td className="py-3.5 px-4">
                                                        <div className="font-semibold text-gray-800">{entry.description}</div>
                                                        {entry.referenceId && (
                                                            <div className="text-[10px] text-gray-400 font-mono">Ref: {entry.referenceId}</div>
                                                        )}
                                                    </td>
                                                    <td className="py-3.5 px-4 text-right font-mono font-bold text-red-600">
                                                        {entry.type === 'SALE' ? `₹${entry.amount.toFixed(2)}` : '-'}
                                                    </td>
                                                    <td className="py-3.5 px-4 text-right font-mono font-bold text-emerald-600">
                                                        {entry.type === 'PAYMENT' ? `₹${entry.amount.toFixed(2)}` : '-'}
                                                    </td>
                                                    <td className="py-3.5 px-4 text-right font-mono font-black text-gray-900">
                                                        ₹{entry.balanceAfter.toFixed(2)}
                                                    </td>
                                                    <td className="py-3.5 px-4 text-center">
                                                        <button 
                                                            onClick={() => handleDeleteLedgerEntry(entry.id)}
                                                            className="text-gray-300 hover:text-red-600 p-1 rounded"
                                                            title="Delete entry"
                                                        >
                                                            <Trash2 size={13} />
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                            {ledger.length === 0 && (
                                                <tr>
                                                    <td colSpan={6} className="text-center py-16 text-gray-400">
                                                        No transaction records found for this customer.
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="flex-1 flex flex-col items-center justify-center p-12 text-center text-gray-400">
                            <BookOpen size={48} className="text-gray-300 mb-3" />
                            <h3 className="text-base font-bold text-gray-700">Select a Retail Account</h3>
                            <p className="text-xs text-gray-500 max-w-sm mt-1">
                                Choose any customer account from the left panel to inspect their detailed ledger, check previous bills, or record payment receipts.
                            </p>
                        </div>
                    )}
                </div>
            </div>

            {/* RECEIVE PAYMENT MODAL (Supports Multi-Entry & Continuous Recording) */}
            {isPaymentWizardOpen && (
                <MultiPaymentModal 
                    customers={customers}
                    summaries={customerSummaries}
                    presetCustomer={wizardPresetCustomer}
                    onClose={() => {
                        setIsPaymentWizardOpen(false);
                        setWizardPresetCustomer(null);
                    }}
                    onRecordPayment={handleConfirmPayment}
                    onRecordBatchPayments={handleBatchConfirmPayments}
                />
            )}

            </div>

            {/* DAILY BILL MODAL */}
            {dailyBillData && (
                <DailyBillModal 
                    customer={dailyBillData.customer}
                    data={dailyBillData.bill}
                    onClose={() => setDailyBillData(null)}
                />
            )}

            {/* BULK PRINT MODAL */}
            {showBulkPrint && (
                <BulkPrintModal 
                    bills={bulkBills}
                    onClose={() => setShowBulkPrint(false)}
                />
            )}

            {/* COLLECTION RUN SHEET MODAL */}
            {isCollectionRunModalOpen && (
                <CollectionRunSheetModal 
                    customers={customers}
                    onClose={() => setIsCollectionRunModalOpen(false)}
                />
            )}

            {/* ADD / EDIT CUSTOMER MODAL */}
            {isEditModalOpen && (
                <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl animate-in zoom-in duration-200">
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="font-black text-lg text-gray-900">
                                {customerToEdit ? 'Edit Customer' : 'Add New Customer'}
                            </h3>
                            <button 
                                onClick={() => setIsEditModalOpen(false)}
                                className="text-gray-400 hover:text-gray-600 p-1"
                            >
                                <X size={18} />
                            </button>
                        </div>
                        <form onSubmit={handleSaveCustomer} className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Customer / Shop Name *</label>
                                <input 
                                    name="name" 
                                    defaultValue={customerToEdit?.name || ''} 
                                    required 
                                    autoFocus
                                    placeholder="e.g. Ramesh General Store"
                                    className="w-full p-2.5 border border-gray-300 rounded-xl text-sm font-semibold outline-none focus:border-blue-500" 
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Phone Number</label>
                                <input 
                                    name="phone" 
                                    defaultValue={customerToEdit?.phone || ''} 
                                    placeholder="e.g. 9876543210"
                                    className="w-full p-2.5 border border-gray-300 rounded-xl text-sm font-semibold outline-none focus:border-blue-500" 
                                />
                            </div>
                            <div className="flex justify-end gap-2 pt-2">
                                <button 
                                    type="button" 
                                    onClick={() => setIsEditModalOpen(false)} 
                                    className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs rounded-xl"
                                >
                                    Cancel
                                </button>
                                <button 
                                    type="submit" 
                                    className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-md"
                                >
                                    Save Account
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* DELETE CUSTOMER CONFIRMATION MODAL */}
            {customerToDelete && (
                <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl w-full max-w-md overflow-hidden shadow-2xl p-6 animate-in zoom-in duration-200">
                        <div className="w-12 h-12 bg-red-100 text-red-600 rounded-full flex items-center justify-center mb-4">
                            <AlertCircle size={24} />
                        </div>
                        <h3 className="text-lg font-black text-gray-900 mb-2">Delete Customer Account</h3>
                        <p className="text-xs text-gray-600 mb-6 leading-relaxed">
                            Are you sure you want to delete <strong className="font-bold text-gray-900">{customerToDelete.name}</strong>? This will permanently delete their account and complete ledger history.
                        </p>
                        <div className="flex gap-3 justify-end">
                            <button 
                                onClick={() => setCustomerToDelete(null)}
                                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs rounded-xl cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button 
                                onClick={handleConfirmDeleteCustomer}
                                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded-xl shadow-md cursor-pointer"
                            >
                                Confirm Delete
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* In-app Toast Notification */}
            {statusToast && (
                <div className="fixed bottom-6 right-6 z-50 bg-gray-900 text-white px-4 py-3 rounded-xl shadow-2xl text-xs font-bold flex items-center gap-2.5 animate-in slide-in-from-bottom duration-200 border border-gray-700">
                    <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
                    <span>{statusToast}</span>
                </div>
            )}
        </div>
    );
};

// ==========================================
// SUB-COMPONENT: MULTI-PAYMENT & QUICK SHEET MODAL
// ==========================================
interface MultiPaymentModalProps {
    customers: Customer[];
    summaries: Record<string, CustomerSummary>;
    presetCustomer: Customer | null;
    onClose: () => void;
    onRecordPayment: (amount: number, customerId: string, note?: string, keepOpen?: boolean) => Promise<boolean>;
    onRecordBatchPayments: (payments: Array<{ customerId: string; amount: number; note?: string }>) => Promise<void>;
}

const MultiPaymentModal: React.FC<MultiPaymentModalProps> = ({
    customers,
    summaries,
    presetCustomer,
    onClose,
    onRecordPayment,
    onRecordBatchPayments
}) => {
    const [mode, setMode] = useState<'CARD' | 'SHEET'>('CARD');
    const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(presetCustomer || null);
    const [amount, setAmount] = useState<string>('');
    const [paymentNote, setPaymentNote] = useState<string>('Payment Received');
    const [search, setSearch] = useState('');
    const [isSaving, setIsSaving] = useState(false);
    const [sessionTotal, setSessionTotal] = useState(0);
    const [sessionCount, setSessionCount] = useState(0);
    const [justRecordedCustomer, setJustRecordedCustomer] = useState<string | null>(null);

    // Sheet mode state: map of customerId -> entered amount string
    const [sheetAmounts, setSheetAmounts] = useState<Record<string, string>>({});

    // When customer is selected, pre-populate amount with due balance
    useEffect(() => {
        if (selectedCustomer) {
            const due = Math.max(0, selectedCustomer.currentBalance);
            setAmount(due > 0 ? due.toString() : '');
            setPaymentNote(`Payment Received - ${selectedCustomer.name}`);
        }
    }, [selectedCustomer]);

    const handleSelectCust = (c: Customer) => {
        setSelectedCustomer(c);
        const due = Math.max(0, c.currentBalance);
        setAmount(due > 0 ? due.toString() : '');
        setPaymentNote(`Payment Received - ${c.name}`);
    };

    const handleSaveAndNext = async () => {
        if (!selectedCustomer || !amount || parseFloat(amount) <= 0) return;
        setIsSaving(true);
        const val = parseFloat(amount);
        const custName = selectedCustomer.name;

        const ok = await onRecordPayment(val, selectedCustomer.id, paymentNote, true);
        setIsSaving(false);

        if (ok) {
            setSessionTotal(prev => prev + val);
            setSessionCount(prev => prev + 1);
            setJustRecordedCustomer(custName);
            setSelectedCustomer(null);
            setAmount('');
            setSearch('');
            setTimeout(() => setJustRecordedCustomer(null), 4000);
        }
    };

    const handleSaveAndClose = async () => {
        if (!selectedCustomer || !amount || parseFloat(amount) <= 0) return;
        setIsSaving(true);
        const val = parseFloat(amount);
        await onRecordPayment(val, selectedCustomer.id, paymentNote, false);
        setIsSaving(false);
        onClose();
    };

    // Filter customers for selection list
    const filteredCustomers = useMemo(() => {
        return customers.filter(c => 
            (c.name || '').toLowerCase().includes(search.toLowerCase()) ||
            (c.phone || '').includes(search)
        ).sort((a, b) => {
            // Unpaid with balance first
            if (a.currentBalance > 0 && b.currentBalance <= 0) return -1;
            if (b.currentBalance > 0 && a.currentBalance <= 0) return 1;
            return b.currentBalance - a.currentBalance;
        });
    }, [customers, search]);

    // Customers with pending dues for sheet mode
    const customersWithDue = useMemo(() => {
        return customers.filter(c => c.currentBalance > 0);
    }, [customers]);

    const handleSheetSaveRow = async (c: Customer) => {
        const amtStr = sheetAmounts[c.id];
        if (!amtStr || parseFloat(amtStr) <= 0) return;
        const val = parseFloat(amtStr);
        await onRecordPayment(val, c.id, `Payment received from ${c.name}`, true);
        setSheetAmounts(prev => ({ ...prev, [c.id]: '' }));
        setSessionTotal(prev => prev + val);
        setSessionCount(prev => prev + 1);
    };

    const handleSheetSaveAll = async () => {
        const toSave: Array<{ customerId: string; amount: number; note?: string }> = [];
        Object.entries(sheetAmounts).forEach(([cid, amtStr]: [string, any]) => {
            const val = parseFloat(String(amtStr || '0'));
            if (val > 0) {
                toSave.push({ customerId: cid, amount: val });
            }
        });
        if (toSave.length === 0) return;

        setIsSaving(true);
        await onRecordBatchPayments(toSave);
        setIsSaving(false);
        setSheetAmounts({});
        onClose();
    };

    return (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4 animate-in fade-in duration-150">
            <div className="bg-white rounded-3xl shadow-2xl w-full max-w-4xl h-[640px] flex flex-col overflow-hidden animate-in zoom-in duration-200">
                {/* Modal Header */}
                <div className="p-4 px-6 border-b border-gray-200 bg-gray-50 flex items-center justify-between shrink-0">
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 bg-emerald-100 text-emerald-800 rounded-xl">
                            <Wallet size={20} />
                        </div>
                        <div>
                            <h2 className="text-lg font-black text-gray-900">
                                Receive Retail Collection Payments
                            </h2>
                            <p className="text-xs text-gray-500">
                                Record payments quickly for one or multiple customer accounts without leaving this window.
                            </p>
                        </div>
                    </div>

                    {/* Mode Selector & Session Counter */}
                    <div className="flex items-center gap-3">
                        {sessionCount > 0 && (
                            <div className="bg-emerald-100 border border-emerald-300 text-emerald-900 px-3 py-1 rounded-xl text-xs font-bold flex items-center gap-1.5">
                                <Check size={14} className="stroke-[3]" />
                                <span>Session: ₹{sessionTotal.toLocaleString()} ({sessionCount})</span>
                            </div>
                        )}

                        <div className="flex bg-gray-200 p-1 rounded-xl text-xs font-bold">
                            <button
                                onClick={() => setMode('CARD')}
                                className={`px-3 py-1 rounded-lg transition-all ${
                                    mode === 'CARD' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-600'
                                }`}
                            >
                                Card Mode
                            </button>
                            <button
                                onClick={() => setMode('SHEET')}
                                className={`px-3 py-1 rounded-lg transition-all ${
                                    mode === 'SHEET' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-600'
                                }`}
                            >
                                Quick Sheet Mode
                            </button>
                        </div>

                        <button 
                            onClick={onClose} 
                            className="p-2 bg-gray-200 hover:bg-gray-300 text-gray-600 hover:text-gray-900 rounded-full transition-colors cursor-pointer"
                        >
                            <X size={18} />
                        </button>
                    </div>
                </div>

                {/* Modal Body */}
                <div className="flex-1 overflow-hidden flex flex-col bg-gray-100">
                    {justRecordedCustomer && (
                        <div className="bg-emerald-600 text-white px-6 py-2 text-xs font-black flex items-center justify-between shrink-0 animate-in slide-in-from-top duration-200">
                            <div className="flex items-center gap-2">
                                <CheckCircle2 size={16} />
                                <span>Payment for <strong>{justRecordedCustomer}</strong> recorded successfully! Select next customer...</span>
                            </div>
                            <span className="text-[11px] opacity-80">Ready for next entry</span>
                        </div>
                    )}

                    {mode === 'CARD' ? (
                        /* CARD MODE: Left side customer picker, Right side payment entry */
                        <div className="flex-1 flex overflow-hidden min-h-0">
                            {/* Left: Customer Picker */}
                            <div className="w-1/2 border-r border-gray-200 bg-white flex flex-col p-4">
                                <div className="relative mb-3">
                                    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                    <input 
                                        type="text"
                                        inputMode="search"
                                        autoCapitalize="none"
                                        autoCorrect="off"
                                        autoFocus
                                        placeholder="Type name or phone to pick customer..."
                                        value={search}
                                        onChange={e => setSearch(e.target.value)}
                                        className="w-full pl-9 pr-4 py-2 bg-gray-50 border border-gray-300 rounded-xl text-xs font-bold outline-none focus:border-emerald-500"
                                    />
                                </div>

                                <div className="flex-1 overflow-y-auto divide-y divide-gray-100 pr-1">
                                    {filteredCustomers.map(c => {
                                        const isSelected = selectedCustomer?.id === c.id;
                                        const paidToday = summaries[c.id]?.paidToday || 0;

                                        return (
                                            <div
                                                key={c.id}
                                                onClick={() => handleSelectCust(c)}
                                                className={`p-3 rounded-xl transition-all cursor-pointer flex items-center justify-between gap-2 my-1 ${
                                                    isSelected 
                                                        ? 'bg-emerald-50 border-2 border-emerald-500 shadow-xs' 
                                                        : 'hover:bg-gray-50 border border-transparent'
                                                }`}
                                            >
                                                <div className="min-w-0">
                                                    <div className="font-bold text-xs text-gray-900 truncate">{c.name}</div>
                                                    <div className="text-[10px] text-gray-400">{c.phone || 'No phone'}</div>
                                                    {paidToday > 0 && (
                                                        <span className="inline-flex items-center gap-1 text-[9px] font-black text-emerald-800 bg-emerald-100 px-1.5 py-0.5 rounded mt-0.5">
                                                            <Check size={10} /> Paid ₹{paidToday.toLocaleString()}
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="text-right shrink-0">
                                                    <span className="text-[9px] uppercase font-bold text-gray-400 block">Due</span>
                                                    <span className={`font-mono font-black text-xs ${c.currentBalance > 0 ? 'text-red-600' : 'text-gray-400'}`}>
                                                        ₹{c.currentBalance.toLocaleString()}
                                                    </span>
                                                </div>
                                            </div>
                                        );
                                    })}
                                    {filteredCustomers.length === 0 && (
                                        <div className="p-8 text-center text-gray-400 text-xs">No matching accounts.</div>
                                    )}
                                </div>
                            </div>

                            {/* Right: Payment Input Card */}
                            <div className="w-1/2 p-6 flex flex-col justify-between overflow-y-auto">
                                {selectedCustomer ? (
                                    <div className="flex flex-col h-full justify-between">
                                        <div>
                                            {/* Customer Header */}
                                            <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-xs mb-4">
                                                <div className="text-xs font-bold text-gray-400 uppercase">Receiving payment for</div>
                                                <div className="text-lg font-black text-gray-900 mt-0.5">{selectedCustomer.name}</div>
                                                <div className="flex items-center justify-between mt-2 pt-2 border-t border-gray-100">
                                                    <span className="text-xs font-bold text-gray-500">Current Outstanding Balance:</span>
                                                    <span className="font-mono font-black text-base text-red-600">
                                                        ₹{selectedCustomer.currentBalance.toLocaleString()}
                                                    </span>
                                                </div>
                                            </div>

                                            {/* Amount Input */}
                                            <div className="mb-4">
                                                <label className="block text-xs font-black text-gray-700 uppercase mb-1.5">
                                                    Amount Received (₹) *
                                                </label>
                                                <div className="relative">
                                                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-black text-gray-400">₹</span>
                                                    <input 
                                                        type="number"
                                                        inputMode="decimal"
                                                        pattern="[0-9]*"
                                                        autoFocus
                                                        value={amount}
                                                        onChange={e => setAmount(e.target.value)}
                                                        placeholder="0"
                                                        className="w-full pl-10 pr-4 py-3 bg-white border-2 border-emerald-500 rounded-2xl text-3xl font-mono font-black text-gray-900 outline-none shadow-xs"
                                                    />
                                                </div>

                                                {/* Quick amount shortcuts */}
                                                <div className="flex flex-wrap gap-1.5 mt-2">
                                                    {selectedCustomer.currentBalance > 0 && (
                                                        <button 
                                                            onClick={() => setAmount(selectedCustomer.currentBalance.toString())}
                                                            className="px-2.5 py-1 bg-emerald-100 hover:bg-emerald-200 text-emerald-900 text-[11px] font-bold rounded-lg transition-colors cursor-pointer"
                                                        >
                                                            Full Due (₹{selectedCustomer.currentBalance.toLocaleString()})
                                                        </button>
                                                    )}
                                                    <button 
                                                        onClick={() => setAmount('500')}
                                                        className="px-2.5 py-1 bg-gray-200 hover:bg-gray-300 text-gray-800 text-[11px] font-bold rounded-lg cursor-pointer"
                                                    >
                                                        ₹500
                                                    </button>
                                                    <button 
                                                        onClick={() => setAmount('1000')}
                                                        className="px-2.5 py-1 bg-gray-200 hover:bg-gray-300 text-gray-800 text-[11px] font-bold rounded-lg cursor-pointer"
                                                    >
                                                        ₹1,000
                                                    </button>
                                                    <button 
                                                        onClick={() => setAmount('2000')}
                                                        className="px-2.5 py-1 bg-gray-200 hover:bg-gray-300 text-gray-800 text-[11px] font-bold rounded-lg cursor-pointer"
                                                    >
                                                        ₹2,000
                                                    </button>
                                                    <button 
                                                        onClick={() => setAmount('')}
                                                        className="px-2 py-1 text-gray-400 hover:text-gray-600 text-[11px] font-bold ml-auto cursor-pointer"
                                                    >
                                                        Clear
                                                    </button>
                                                </div>
                                            </div>

                                            {/* Note / Description */}
                                            <div className="mb-4">
                                                <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                                                    Payment Note / Receipt Detail
                                                </label>
                                                <input 
                                                    type="text"
                                                    inputMode="text"
                                                    value={paymentNote}
                                                    onChange={e => setPaymentNote(e.target.value)}
                                                    placeholder="e.g. Cash received, Gopu collection"
                                                    className="w-full p-2.5 bg-white border border-gray-300 rounded-xl text-xs font-semibold outline-none focus:border-emerald-500"
                                                />
                                            </div>
                                        </div>

                                        {/* Action Buttons: "Save & Next" vs "Save & Close" */}
                                        <div className="space-y-2 pt-4">
                                            {/* Primary: Save & Next Customer */}
                                            <button 
                                                onClick={handleSaveAndNext}
                                                disabled={isSaving || !amount || parseFloat(amount) <= 0}
                                                className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-black text-sm rounded-2xl shadow-md flex items-center justify-center gap-2 transition-all active:scale-98 cursor-pointer"
                                            >
                                                <Check size={18} className="stroke-[3]" />
                                                <span>✓ Save & Record Next Customer</span>
                                            </button>

                                            <div className="flex gap-2">
                                                <button 
                                                    onClick={handleSaveAndClose}
                                                    disabled={isSaving || !amount || parseFloat(amount) <= 0}
                                                    className="flex-1 py-2.5 bg-gray-800 hover:bg-black disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer"
                                                >
                                                    Save & Done
                                                </button>
                                                <button 
                                                    onClick={() => setSelectedCustomer(null)}
                                                    className="px-4 py-2.5 bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold text-xs rounded-xl transition-colors cursor-pointer"
                                                >
                                                    Back
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="h-full flex flex-col items-center justify-center text-center p-6 text-gray-400">
                                        <Wallet size={40} className="opacity-30 mb-2" />
                                        <p className="text-xs font-bold text-gray-600">Select an Account from the Left</p>
                                        <p className="text-[11px] text-gray-400 mt-1 max-w-xs">
                                            Click on any customer to enter collection amount, then click <strong>"Save & Next Customer"</strong> to smoothly record the next one!
                                        </p>
                                    </div>
                                )}
                            </div>
                        </div>
                    ) : (
                        /* SHEET MODE: Fast batch entry table */
                        <div className="flex-1 flex flex-col overflow-hidden p-4">
                            <div className="bg-white rounded-2xl border border-gray-200 flex-1 flex flex-col overflow-hidden shadow-xs">
                                <div className="p-3 bg-gray-50 border-b border-gray-200 flex justify-between items-center text-xs font-bold text-gray-600">
                                    <span>Fast Collection Sheet: Enter amounts collected from retail accounts</span>
                                    <span className="font-mono text-blue-700">{customersWithDue.length} accounts with pending dues</span>
                                </div>
                                <div className="flex-1 overflow-y-auto">
                                    <table className="w-full text-xs">
                                        <thead className="bg-gray-100/70 border-b border-gray-200 uppercase font-bold text-gray-500 sticky top-0">
                                            <tr>
                                                <th className="py-2.5 px-4 text-left">Customer</th>
                                                <th className="py-2.5 px-4 text-right">Balance Due</th>
                                                <th className="py-2.5 px-4 text-left w-52">Amount Collected (₹)</th>
                                                <th className="py-2.5 px-4 text-right w-24">Action</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100 font-medium">
                                            {customersWithDue.map(c => {
                                                const currentVal = sheetAmounts[c.id] || '';
                                                return (
                                                    <tr key={c.id} className="hover:bg-blue-50/20">
                                                        <td className="py-2.5 px-4">
                                                            <span className="font-bold text-gray-900 block">{c.name}</span>
                                                            <span className="text-[10px] text-gray-400">{c.phone || 'No phone'}</span>
                                                        </td>
                                                        <td className="py-2.5 px-4 text-right font-mono font-bold text-red-600">
                                                            ₹{c.currentBalance.toLocaleString()}
                                                        </td>
                                                        <td className="py-2.5 px-4">
                                                            <div className="flex items-center gap-1.5">
                                                                <input 
                                                                    type="number"
                                                                    inputMode="decimal"
                                                                    pattern="[0-9]*"
                                                                    placeholder="0"
                                                                    value={currentVal}
                                                                    onChange={e => setSheetAmounts(prev => ({ ...prev, [c.id]: e.target.value }))}
                                                                    className="w-28 p-1.5 border border-gray-300 rounded-lg text-xs font-mono font-bold text-gray-900 outline-none focus:border-emerald-500"
                                                                />
                                                                <button 
                                                                    onClick={() => setSheetAmounts(prev => ({ ...prev, [c.id]: c.currentBalance.toString() }))}
                                                                    className="px-2 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 text-[10px] font-bold rounded"
                                                                >
                                                                    Full
                                                                </button>
                                                            </div>
                                                        </td>
                                                        <td className="py-2.5 px-4 text-right">
                                                            <button 
                                                                onClick={() => handleSheetSaveRow(c)}
                                                                disabled={!currentVal || parseFloat(currentVal) <= 0}
                                                                className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-30 text-white font-bold text-[11px] rounded-lg shadow-xs"
                                                            >
                                                                Save
                                                            </button>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                            {customersWithDue.length === 0 && (
                                                <tr>
                                                    <td colSpan={4} className="py-12 text-center text-gray-400">
                                                        All customer accounts are currently settled!
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>

                                {/* Bottom Bar for Sheet Mode */}
                                <div className="p-3 bg-gray-50 border-t border-gray-200 flex justify-between items-center">
                                    <span className="text-xs text-gray-500">
                                        Type amounts in the boxes above and click Save or Record All.
                                    </span>
                                    <button 
                                        onClick={handleSheetSaveAll}
                                        disabled={isSaving || Object.values(sheetAmounts).every((v: any) => !v || parseFloat(String(v)) <= 0)}
                                        className="px-6 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-bold text-xs rounded-xl shadow-md cursor-pointer"
                                    >
                                        Record All Entered Payments
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

// ==========================================
// SUB-COMPONENT: DAILY BILL MODAL & PRINT TEMPLATE
// ==========================================
const DailyBillModal: React.FC<{ customer: Customer; data: any; onClose: () => void }> = ({ customer, data, onClose }) => {
    return (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4 print:p-0 print:bg-white print:static print:block">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl overflow-hidden animate-in zoom-in duration-200 print:shadow-none print:w-full print:max-w-none max-h-[90vh] flex flex-col">
                <div className="no-print print:hidden p-4 border-b flex justify-between items-center bg-gray-50 shrink-0">
                    <h3 className="font-bold text-gray-800 text-sm">Retail Bill - {customer.name}</h3>
                    <div className="flex gap-2">
                        <button onClick={() => window.print()} className="flex items-center gap-2 px-5 py-1.5 bg-blue-600 text-white font-bold rounded-lg hover:bg-blue-700 text-sm shadow cursor-pointer">
                            <Printer size={16} /> Print Bill
                        </button>
                        <button onClick={onClose} className="p-1.5 bg-gray-200 hover:bg-gray-300 rounded-full transition-colors cursor-pointer">
                            <X size={18}/>
                        </button>
                    </div>
                </div>
                <div className="printable-area flex-1 overflow-y-auto p-4 print:p-0">
                    <BillTemplate customer={customer} data={data} />
                </div>
            </div>
        </div>
    );
};

const BillTemplate: React.FC<{ customer: Customer; data: any }> = ({ customer, data }) => {
    const items: any[] = data.items || [];
    const todayPurchases = data.todayPurchasesTotal !== undefined ? data.todayPurchasesTotal : (data.total || 0);
    const previousDue = data.previousDue !== undefined ? data.previousDue : 0;
    const paidToday = data.paidToday !== undefined ? data.paidToday : 0;
    const cycleTotal = data.cycleTotalBill !== undefined ? data.cycleTotalBill : (previousDue + todayPurchases);
    const totalBalance = customer.currentBalance !== undefined ? customer.currentBalance : (cycleTotal - paidToday);

    return (
        <div className="w-full max-w-full p-4 sm:p-5 print:p-1 bg-white text-gray-900 border border-gray-200 print:border-none print:w-full" style={{ breakInside: 'avoid', pageBreakInside: 'avoid', pageBreakAfter: 'avoid' }}>
            {/* Header: ONLY Customer Name as Heading */}
            <div className="border-b-2 border-black pb-2 mb-2.5 flex justify-between items-end">
                <div>
                    <h1 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-gray-900 leading-tight">
                        {customer.name}
                    </h1>
                    {customer.phone && (
                        <p className="text-xs text-gray-600 font-mono mt-0.5">{customer.phone}</p>
                    )}
                </div>
                <div className="text-right">
                    <p className="text-xs font-mono font-bold text-gray-800">
                        {data.date || new Date().toLocaleDateString('en-IN')}
                    </p>
                </div>
            </div>

            {/* Purchases in this cycle - compact table spreading 100% from left to right */}
            <div className="mb-2.5 w-full">
                <table className="w-full text-xs border-collapse">
                    <thead>
                        <tr className="border-y border-black font-bold uppercase text-[10px] bg-gray-50">
                            <th className="py-1 px-2 text-left w-24">Time / Date</th>
                            <th className="py-1 px-2 text-left">Item Description</th>
                            <th className="py-1 px-2 text-right w-16">Qty</th>
                            <th className="py-1 px-2 text-right w-20">Rate</th>
                            <th className="py-1 px-2 text-right w-24">Amount</th>
                        </tr>
                    </thead>
                    <tbody className="font-mono divide-y divide-gray-100">
                        {items.map((item, idx) => (
                            <tr key={idx}>
                                <td className="py-1 px-2 text-gray-500 text-[10px] whitespace-nowrap">{item.saleTime || '-'}</td>
                                <td className="py-1 px-2 font-medium font-sans">{item.productName}</td>
                                <td className="py-1 px-2 text-right">{item.quantity}</td>
                                <td className="py-1 px-2 text-right">{item.unitPrice.toFixed(2)}</td>
                                <td className="py-1 px-2 text-right font-bold">{((item.quantity / 1000) * item.unitPrice).toFixed(2)}</td>
                            </tr>
                        ))}
                        {items.length === 0 && (
                            <tr>
                                <td colSpan={5} className="py-2 text-center text-gray-400 italic text-xs">
                                    No new purchases recorded today.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* Financial Summary: Compact right-aligned summary box */}
            <div className="w-full flex justify-end border-t-2 border-black pt-2">
                <div className="w-full sm:w-80 space-y-1 text-xs">
                    <div className="flex justify-between py-0.5">
                        <span className="text-gray-600 font-bold uppercase text-[10px]">Previous Balance Due</span>
                        <span className="font-mono font-bold text-gray-800">₹{previousDue.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between py-0.5">
                        <span className="text-gray-600 font-bold uppercase text-[10px]">Today's Purchases</span>
                        <span className="font-mono font-bold text-blue-700">+₹{todayPurchases.toFixed(2)}</span>
                    </div>
                    {paidToday > 0 && (
                        <div className="flex justify-between py-0.5 text-emerald-700 font-bold">
                            <span className="uppercase text-[10px]">Payments Received Today</span>
                            <span className="font-mono">-₹{paidToday.toFixed(2)}</span>
                        </div>
                    )}
                    <div className="flex justify-between py-1.5 bg-blue-50 px-2.5 rounded-lg font-black border border-blue-200 mt-1">
                        <span className="text-blue-900 uppercase text-xs">
                            {paidToday > 0 ? 'Remaining Balance' : 'Balance Due'}
                        </span>
                        <span className="text-base font-mono text-blue-900">₹{totalBalance.toFixed(2)}</span>
                    </div>
                </div>
            </div>
        </div>
    );
};

// ==========================================
// SUB-COMPONENT: BULK PRINT MODAL
// ==========================================
const BulkPrintModal: React.FC<{ bills: Array<{ customer: Customer; bill: any }>; onClose: () => void }> = ({ bills, onClose }) => {
    return (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4 print:p-0 print:bg-white print:static print:block">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl h-[90vh] flex flex-col overflow-hidden print:w-full print:max-w-none print:h-auto print:shadow-none">
                <div className="no-print print:hidden p-4 border-b flex justify-between items-center bg-gray-50 shrink-0">
                    <h3 className="font-bold text-gray-800 text-base">Daily Retail Bills ({bills.length})</h3>
                    <div className="flex gap-2">
                        <button onClick={() => window.print()} className="flex items-center gap-2 px-5 py-2 bg-blue-600 text-white font-bold rounded-lg hover:bg-blue-700 text-sm shadow cursor-pointer">
                            <Printer size={16} /> Print All Bills
                        </button>
                        <button onClick={onClose} className="p-2 bg-gray-200 hover:bg-gray-300 rounded-full cursor-pointer">
                            <X size={18}/>
                        </button>
                    </div>
                </div>

                <div className="printable-area flex-1 overflow-y-auto p-6 print:p-0">
                    {bills.length > 0 ? (
                        <div className="space-y-4 w-full">
                            {bills.map((entry, idx) => (
                                <div 
                                    key={idx} 
                                    className="w-full pb-4 border-b-2 border-dashed border-gray-400 break-inside-avoid print:pb-3 print:border-black"
                                    style={{ breakInside: 'avoid', pageBreakInside: 'avoid', pageBreakAfter: 'avoid' }}
                                >
                                    <BillTemplate customer={entry.customer} data={entry.bill} />
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="p-12 text-center text-gray-500 font-bold">
                            No retail customer balances found to print.
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default CustomerLedger;


// ==========================================
// SUB-COMPONENT: COLLECTION RUN SHEET MODAL
// ==========================================
const CollectionRunSheetModal: React.FC<{ customers: Customer[]; onClose: () => void }> = ({ customers, onClose }) => {
    const dueCustomers = customers.filter(c => c.currentBalance > 0);
    const totalPendingSum = dueCustomers.reduce((s, c) => s + c.currentBalance, 0);

    return (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4 print:p-0 print:bg-white print:static print:block">
            <div className="printable-area bg-white rounded-2xl shadow-2xl w-full max-w-5xl h-[90vh] flex flex-col overflow-hidden print:w-full print:max-w-none print:h-auto print:shadow-none">
                <div className="print:hidden p-4 border-b flex justify-between items-center bg-gray-900 text-white shrink-0">
                    <div>
                        <h3 className="font-black text-white text-base">Payment Collection Run Sheet ({dueCustomers.length} Ledgers)</h3>
                        <p className="text-xs text-gray-400">Printable sheet for payment collector with blank collection amount & signature columns</p>
                    </div>
                    <div className="flex gap-2">
                        <button onClick={() => window.print()} className="flex items-center gap-2 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl text-xs shadow cursor-pointer">
                            <Printer size={16} /> Print Collection Sheet
                        </button>
                        <button onClick={onClose} className="p-2 text-gray-400 hover:text-white rounded-full cursor-pointer">
                            <X size={18}/>
                        </button>
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto p-6 print:p-2 bg-white">
                    <div className="p-4 bg-white text-black font-sans w-full max-w-none print:p-0 print:w-full">
                        {/* Header */}
                        <div className="border-b-4 border-black pb-3 mb-4 flex justify-between items-start">
                            <div>
                                <h1 className="text-2xl font-black uppercase tracking-tight text-black">PAYMENT COLLECTION RUN SHEET</h1>
                                <p className="text-xs font-bold text-gray-800 uppercase tracking-wider mt-0.5">
                                    Daily Payment Collection Run Sheet &bull; Customer Ledger Memos
                                </p>
                            </div>
                            <div className="text-right font-mono text-xs font-bold">
                                <div>Date: {new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</div>
                                <div className="text-gray-700 mt-0.5">Collector: ____________________</div>
                            </div>
                        </div>

                        {/* Table Spanning 100% Full Width Edge-to-Edge */}
                        <table className="w-full border-collapse border-2 border-black text-xs font-mono mb-4">
                            <thead>
                                <tr className="bg-gray-200 text-black border-b-2 border-black font-black uppercase text-[11px]">
                                    <th className="p-2 border-r-2 border-black text-center w-10">Sr #</th>
                                    <th className="p-2 border-r-2 border-black text-left">Customer / Ledger Name</th>
                                    <th className="p-2 border-r-2 border-black text-left w-28">Phone</th>
                                    <th className="p-2 border-r-2 border-black text-right w-32">Pending Due (₹)</th>
                                    <th className="p-2 border-r-2 border-black text-center w-36">Amount Paid Today (₹)</th>
                                    <th className="p-2 border-r-2 border-black text-center w-28">Mode (Cash/UPI)</th>
                                    <th className="p-2 text-center w-36 border-black">Customer Sign</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y-2 divide-gray-300 font-bold">
                                {dueCustomers.map((c, idx) => (
                                    <tr key={c.id} className="border-b-2 border-gray-300">
                                        <td className="p-2.5 text-center border-r-2 border-black">{idx + 1}</td>
                                        <td className="p-2.5 font-black text-black text-sm border-r-2 border-black font-sans">{c.name}</td>
                                        <td className="p-2.5 border-r-2 border-black text-gray-700">{c.phone || "-"}</td>
                                        <td className="p-2.5 text-right font-black text-black text-sm border-r-2 border-black">
                                            ₹{c.currentBalance.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                                        </td>
                                        <td className="p-2.5 border-r-2 border-black bg-gray-50/50"></td>
                                        <td className="p-2.5 border-r-2 border-black bg-gray-50/50"></td>
                                        <td className="p-2.5 border-black bg-gray-50/50"></td>
                                    </tr>
                                ))}
                                {dueCustomers.length === 0 && (
                                    <tr>
                                        <td colSpan={7} className="p-6 text-center text-gray-500 font-bold italic">
                                            No pending customer balances found.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                            <tfoot>
                                <tr className="bg-gray-100 font-black text-sm border-t-4 border-black">
                                    <td colSpan={3} className="p-2.5 text-right border-r-2 border-black uppercase font-sans">
                                        Grand Total Pending:
                                    </td>
                                    <td className="p-2.5 text-right font-black text-base border-r-2 border-black font-mono">
                                        ₹{totalPendingSum.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                                    </td>
                                    <td colSpan={3} className="p-2.5 font-black uppercase text-xs">
                                        Total Collected: ₹ ____________________
                                    </td>
                                </tr>
                            </tfoot>
                        </table>

                        {/* Footer Signatures */}
                        <div className="mt-12 pt-6 border-t-2 border-dashed border-gray-400 grid grid-cols-2 gap-8 text-xs font-bold text-gray-800">
                            <div>
                                <div className="h-10"></div>
                                <p className="border-t border-black pt-1 font-mono inline-block">Payment Collector Signature</p>
                            </div>
                            <div className="text-right">
                                <div className="h-10"></div>
                                <p className="border-t border-black pt-1 font-mono inline-block">Accounts / Manager Signature</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
