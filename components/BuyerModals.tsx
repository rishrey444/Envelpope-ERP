import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
    BillBuyer,
    BuyerPaymentRecord,
    Customer,
    PaymentFollowUp,
    Product,
    Sale,
    SaleItem
} from '../types';
import { InventoryService } from '../services/inventoryService';
import {
    RenderedBillImage,
    generateBuyerStatementImage,
    copyPngBlobToClipboard,
    downloadPngBlob,
    shareBillImageAndText,
    normalizeWhatsAppDigits
} from '../services/billImageService';
import {
    X,
    UserPlus,
    Phone,
    MapPin,
    Truck,
    Calendar,
    IndianRupee,
    Plus,
    Trash2,
    Search,
    Check,
    MessageCircle,
    Copy,
    Download,
    Share2,
    FileText,
    Clock,
    AlertCircle,
    PhoneCall,
    BellRing
} from 'lucide-react';

// --- Shared Financial & Aging Helpers ---

export const todayYmd = (): string => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
};

export const addDaysYmd = (dateStr: string, days: number): string => {
    const base = dateStr ? new Date(dateStr.includes('T') ? dateStr : `${dateStr}T12:00:00`) : new Date();
    if (isNaN(base.getTime())) return todayYmd();
    base.setDate(base.getDate() + days);
    const y = base.getFullYear();
    const m = String(base.getMonth() + 1).padStart(2, '0');
    const day = String(base.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
};

export const daysSinceDate = (dateStr?: string): number => {
    if (!dateStr) return 0;
    const d = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T12:00:00`);
    if (isNaN(d.getTime())) return 0;
    const now = new Date();
    const dMidnight = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const nowMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    return Math.max(0, Math.floor((nowMidnight - dMidnight) / (1000 * 60 * 60 * 24)));
};

export const formatShortDate = (dateStr?: string): string => {
    if (!dateStr) return '-';
    const d = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T12:00:00`);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const getSaleBillDisplay = (sale: Sale): string => {
    if (sale.billNumber?.trim()) return sale.billNumber.trim();
    return sale.id.length > 6 ? sale.id.slice(-6).toUpperCase() : sale.id;
};

export const getSaleFinancials = (sale: Sale) => {
    const total = Number(sale.totalAmount) || 0;
    if (sale.balanceDue !== undefined) {
        const balanceDue = Math.max(0, Number(sale.balanceDue) || 0);
        const amountPaid = sale.amountPaid !== undefined ? Math.max(0, Number(sale.amountPaid) || 0) : Math.max(0, total - balanceDue);
        return { total, amountPaid, balanceDue };
    }
    if (sale.paymentStatus === 'PAID') {
        return { total, amountPaid: total, balanceDue: 0 };
    }
    if ((sale.paymentMode === 'CASH' || sale.paymentMode === 'UPI') && !sale.paymentStatus) {
        return { total, amountPaid: total, balanceDue: 0 };
    }
    const amountPaid = Math.max(0, Number(sale.amountPaid) || 0);
    const balanceDue = Math.max(0, total - amountPaid);
    return { total, amountPaid, balanceDue };
};

export interface BuyerAccountSummary {
    buyer: BillBuyer;
    bills: Sale[];
    unpaidBills: Sale[];
    payments: BuyerPaymentRecord[];
    followUps: PaymentFollowUp[];
    openingOriginal: number;
    openingPaid: number;
    openingRemaining: number;
    openingDaysDue: number;
    billsTotal: number;
    billsPaid: number;
    billsRemaining: number;
    onAccountCredit: number;
    totalPaidAll: number;
    netDue: number;
    oldestDueDays: number;
    overdueDays: number;
    isOverdue: boolean;
    followUpState: 'NONE' | 'OVERDUE' | 'TODAY' | 'UPCOMING';
}

export const computeBuyerAccountSummary = (
    buyer: BillBuyer,
    allSales: Sale[],
    allPayments: BuyerPaymentRecord[],
    allFollowUps: PaymentFollowUp[]
): BuyerAccountSummary => {
    const nameLower = (buyer.name || '').trim().toLowerCase();
    const bills = allSales
        .filter(s => s.buyerId === buyer.id || (!s.buyerId && (s.customerName || '').trim().toLowerCase() === nameLower))
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    const payments = allPayments
        .filter(p => p.buyerId === buyer.id)
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    const followUps = allFollowUps
        .filter(f => f.buyerId === buyer.id)
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    const openingOriginal = Math.max(0, Number(buyer.openingDue) || 0);
    const openingPaid = Math.min(openingOriginal, Math.max(0, Number(buyer.openingPaid) || 0));
    const openingRemaining = Math.max(0, openingOriginal - openingPaid);
    const openingDaysDue = openingRemaining > 0 ? daysSinceDate(buyer.openingDueDate || buyer.createdAt) : 0;

    let billsTotal = 0;
    let billsPaid = 0;
    let billsRemaining = 0;
    const unpaidBills: Sale[] = [];

    for (const s of bills) {
        const fin = getSaleFinancials(s);
        billsTotal += fin.total;
        billsPaid += fin.amountPaid;
        billsRemaining += fin.balanceDue;
        if (fin.balanceDue > 0) unpaidBills.push(s);
    }

    const onAccountCredit = payments.reduce((sum, p) => {
        const onAcct = (p.allocations || [])
            .filter(a => a.targetType === 'ON_ACCOUNT')
            .reduce((s2, a) => s2 + (Number(a.amount) || 0), 0);
        return sum + onAcct;
    }, 0);

    const netDue = Math.max(0, openingRemaining + billsRemaining - onAccountCredit);
    const totalPaidAll = openingPaid + billsPaid + onAccountCredit;

    let oldestDueDays = openingRemaining > 0 ? openingDaysDue : 0;
    let maxOverdueDays = 0;
    const creditTerms = buyer.creditDays ?? 15;

    if (openingRemaining > 0 && openingDaysDue > creditTerms) {
        maxOverdueDays = Math.max(maxOverdueDays, openingDaysDue - creditTerms);
    }

    for (const ub of unpaidBills) {
        const age = daysSinceDate(ub.date);
        oldestDueDays = Math.max(oldestDueDays, age);
        if (ub.dueDate) {
            const over = daysSinceDate(ub.dueDate);
            if (over > 0) maxOverdueDays = Math.max(maxOverdueDays, over);
        } else if (age > creditTerms) {
            maxOverdueDays = Math.max(maxOverdueDays, age - creditTerms);
        }
    }

    const todayStr = todayYmd();
    let followUpState: 'NONE' | 'OVERDUE' | 'TODAY' | 'UPCOMING' = 'NONE';
    if (buyer.nextFollowUpDate && netDue > 0) {
        if (buyer.nextFollowUpDate < todayStr) followUpState = 'OVERDUE';
        else if (buyer.nextFollowUpDate === todayStr) followUpState = 'TODAY';
        else followUpState = 'UPCOMING';
    }

    return {
        buyer,
        bills,
        unpaidBills,
        payments,
        followUps,
        openingOriginal,
        openingPaid,
        openingRemaining,
        openingDaysDue,
        billsTotal,
        billsPaid,
        billsRemaining,
        onAccountCredit,
        totalPaidAll,
        netDue,
        oldestDueDays,
        overdueDays: maxOverdueDays,
        isOverdue: netDue > 0 && maxOverdueDays > 0,
        followUpState
    };
};

// =========================================================================
// 1. ADD / EDIT BUYER MODAL (Fast One-by-One Entry + Opening Remaining Due)
// =========================================================================

interface BuyerFormModalProps {
    editingBuyer?: BillBuyer | null;
    prefillName?: string;
    unlinkedNames?: string[];
    retailCustomers?: Customer[];
    existingBuyerNames?: Set<string>;
    onSaved: (buyer: BillBuyer, keepOpen: boolean) => Promise<void>;
    onClose: () => void;
}

export const BuyerFormModal: React.FC<BuyerFormModalProps> = ({
    editingBuyer,
    prefillName,
    unlinkedNames = [],
    retailCustomers = [],
    existingBuyerNames,
    onSaved,
    onClose
}) => {
    const [name, setName] = useState(editingBuyer?.name || prefillName || '');
    const [phone, setPhone] = useState(editingBuyer?.phone || '');
    const [location, setLocation] = useState(editingBuyer?.location || '');
    const [transportMode, setTransportMode] = useState<'NONE' | 'BUS' | 'TRANSPORT'>(editingBuyer?.transportMode || 'NONE');
    const [busName, setBusName] = useState(editingBuyer?.busName || '');
    const [transportPhone, setTransportPhone] = useState(editingBuyer?.transportPhone || '');
    const [creditDays, setCreditDays] = useState<string>(String(editingBuyer?.creditDays ?? 15));
    const [openingDue, setOpeningDue] = useState<string>(editingBuyer?.openingDue ? String(editingBuyer.openingDue) : '');
    const [openingDueDate, setOpeningDueDate] = useState<string>(editingBuyer?.openingDueDate || todayYmd());
    const [openingNotes, setOpeningNotes] = useState(editingBuyer?.openingNotes || '');
    const [nextFollowUpDate, setNextFollowUpDate] = useState(editingBuyer?.nextFollowUpDate || '');
    const [notes, setNotes] = useState(editingBuyer?.notes || '');
    const [linkedRetailCustomerId, setLinkedRetailCustomerId] = useState<string | undefined>(editingBuyer?.linkedRetailCustomerId);

    const [saving, setSaving] = useState(false);
    const savingRef = useRef(false);
    const [error, setError] = useState<string | null>(null);
    const [savedBanner, setSavedBanner] = useState<string | null>(null);

    const openingAmountNum = Math.max(0, parseFloat(openingDue) || 0);
    const previewDaysDue = openingAmountNum > 0 ? daysSinceDate(openingDueDate) : 0;

    const resetForNext = () => {
        setName('');
        setPhone('');
        setLocation('');
        setTransportMode('NONE');
        setBusName('');
        setTransportPhone('');
        setCreditDays('15');
        setOpeningDue('');
        setOpeningDueDate(todayYmd());
        setOpeningNotes('');
        setNextFollowUpDate('');
        setNotes('');
        setLinkedRetailCustomerId(undefined);
    };

    const handleSubmit = async (keepOpen: boolean) => {
        if (savingRef.current) return;
        setError(null);
        setSavedBanner(null);
        if (!name.trim()) {
            setError('Please enter Customer / Party Name.');
            return;
        }
        if (!editingBuyer && existingBuyerNames?.has(name.trim().toLowerCase())) {
            setError(`Customer "${name.trim()}" is already added.`);
            return;
        }

        savingRef.current = true;
        setSaving(true);
        try {
            const payload = {
                name: name.trim(),
                phone: phone.trim(),
                location: location.trim() || undefined,
                transportMode,
                busName: transportMode !== 'NONE' ? (busName.trim() || undefined) : undefined,
                transportPhone: transportMode !== 'NONE' ? (transportPhone.trim() || undefined) : undefined,
                creditDays: Math.max(0, parseInt(creditDays, 10) || 0),
                openingDue: openingAmountNum,
                openingDueDate: openingDueDate || todayYmd(),
                openingPaid: editingBuyer?.openingPaid || 0,
                openingNotes: openingNotes.trim() || undefined,
                nextFollowUpDate: nextFollowUpDate || undefined,
                notes: notes.trim() || undefined,
                linkedRetailCustomerId
            };

            let saved: BillBuyer;
            if (editingBuyer) {
                const upd = await InventoryService.updateBillBuyer(editingBuyer.id, payload);
                if (!upd) throw new Error('Customer record not found');
                saved = upd;
            } else {
                saved = await InventoryService.addBillBuyer(payload);
            }

            if (keepOpen && !editingBuyer) {
                setSavedBanner(`Saved "${saved.name}"! Enter the next customer below.`);
                resetForNext();
                await onSaved(saved, true);
            } else {
                onClose();
                void onSaved(saved, false);
            }
        } catch (err: any) {
            setError(err?.message || 'Could not save customer. Please try again.');
        } finally {
            savingRef.current = false;
            setSaving(false);
        }
    };

    const availableSuggestions = useMemo(() => {
        if (editingBuyer) return [];
        const items: Array<{ label: string; phone?: string; retailId?: string }> = [];
        const seen = new Set<string>();
        for (const n of unlinkedNames) {
            const key = n.trim().toLowerCase();
            if (key && !seen.has(key) && !existingBuyerNames?.has(key)) {
                seen.add(key);
                items.push({ label: n.trim() });
            }
        }
        for (const c of retailCustomers) {
            const key = (c.name || '').trim().toLowerCase();
            if (key && !seen.has(key) && !existingBuyerNames?.has(key)) {
                seen.add(key);
                items.push({ label: c.name.trim(), phone: c.phone, retailId: c.id });
            }
        }
        return items.slice(0, 10);
    }, [editingBuyer, unlinkedNames, retailCustomers, existingBuyerNames]);

    return (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
            <div className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl border border-slate-200 overflow-hidden my-4 flex flex-col max-h-[92vh]">
                <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
                    <div>
                        <h3 className="text-xl font-black flex items-center gap-2">
                            <UserPlus size={22} className="text-blue-400" />
                            {editingBuyer ? `Edit Customer: ${editingBuyer.name}` : 'Add Customer & Old Due'}
                        </h3>
                        <p className="text-sm text-slate-300 mt-0.5">
                            Fill in name, phone, transport, and any old unpaid amount
                        </p>
                    </div>
                    <button type="button" onClick={onClose} className="p-2 text-slate-400 hover:text-white rounded-lg cursor-pointer">
                        <X size={22} />
                    </button>
                </div>

                <div className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1">
                    {error && (
                        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-bold flex items-center gap-2">
                            <AlertCircle size={18} className="shrink-0" />
                            <span>{error}</span>
                        </div>
                    )}
                    {savedBanner && (
                        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-bold flex items-center gap-2">
                            <Check size={18} className="shrink-0" />
                            <span>{savedBanner}</span>
                        </div>
                    )}

                    {/* Quick Pick from existing unlinked bill names / retail customers */}
                    {availableSuggestions.length > 0 && (
                        <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
                            <div className="text-xs font-black text-slate-600 mb-2">
                                Tap to fill from past bills:
                            </div>
                            <div className="flex flex-wrap gap-2">
                                {availableSuggestions.map((s, idx) => (
                                    <button
                                        key={idx}
                                        type="button"
                                        onClick={() => {
                                            setName(s.label);
                                            if (s.phone) setPhone(s.phone);
                                            if (s.retailId) setLinkedRetailCustomerId(s.retailId);
                                        }}
                                        className="px-3 py-1.5 bg-white hover:bg-blue-50 text-slate-800 hover:text-blue-800 border border-slate-300 hover:border-blue-300 rounded-lg text-sm font-bold transition cursor-pointer"
                                    >
                                        + {s.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Basic Details */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-bold text-slate-800 mb-1.5">
                                Customer / Party Name <span className="text-rose-500">*</span>
                            </label>
                            <input
                                type="text"
                                autoFocus
                                value={name}
                                onChange={e => setName(e.target.value)}
                                placeholder="e.g. Rajesh Traders"
                                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-base font-bold text-slate-900 focus:bg-white focus:border-blue-500 outline-none"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-bold text-slate-800 mb-1.5">
                                WhatsApp Phone Number
                            </label>
                            <div className="relative">
                                <Phone size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="tel"
                                    value={phone}
                                    onChange={e => setPhone(e.target.value)}
                                    placeholder="10-digit mobile number"
                                    className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-base font-bold font-mono text-slate-900 focus:bg-white focus:border-blue-500 outline-none"
                                />
                            </div>
                        </div>
                        <div>
                            <label className="block text-sm font-bold text-slate-800 mb-1.5">City / Place</label>
                            <div className="relative">
                                <MapPin size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    value={location}
                                    onChange={e => setLocation(e.target.value)}
                                    placeholder="e.g. Surat, Nashik, Pune"
                                    className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-base font-bold text-slate-900 focus:bg-white focus:border-blue-500 outline-none"
                                />
                            </div>
                        </div>
                        <div>
                            <label className="block text-sm font-bold text-slate-800 mb-1.5">
                                Payment Due After (Days)
                            </label>
                            <div className="flex items-center gap-1.5">
                                {['0', '7', '15', '30'].map(d => (
                                    <button
                                        key={d}
                                        type="button"
                                        onClick={() => setCreditDays(d)}
                                        className={`px-3 py-2.5 rounded-lg text-sm font-bold border transition cursor-pointer whitespace-nowrap ${
                                            creditDays === d
                                                ? 'bg-slate-900 text-white border-slate-900'
                                                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                                        }`}
                                    >
                                        {d === '0' ? 'Cash' : `${d}d`}
                                    </button>
                                ))}
                                <input
                                    type="number"
                                    min="0"
                                    value={creditDays}
                                    onChange={e => setCreditDays(e.target.value)}
                                    className="w-20 px-2.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-bold font-mono text-center focus:bg-white focus:border-blue-500 outline-none"
                                    placeholder="Days"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Transport Defaults */}
                    <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                        <div className="flex items-center justify-between flex-wrap gap-2">
                            <span className="text-sm font-black text-slate-800 flex items-center gap-2">
                                <Truck size={17} className="text-blue-600" /> Usual Delivery Mode
                            </span>
                            <div className="flex gap-2">
                                {(['NONE', 'BUS', 'TRANSPORT'] as const).map(m => (
                                    <button
                                        key={m}
                                        type="button"
                                        onClick={() => setTransportMode(m)}
                                        className={`px-3.5 py-1.5 rounded-lg text-sm font-bold border transition cursor-pointer ${
                                            transportMode === m
                                                ? 'bg-blue-600 text-white border-blue-600'
                                                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                                        }`}
                                    >
                                        {m === 'NONE' ? 'Hand Delivery' : m === 'BUS' ? 'Bus' : 'Transport'}
                                    </button>
                                ))}
                            </div>
                        </div>
                        {transportMode !== 'NONE' && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <input
                                    type="text"
                                    value={busName}
                                    onChange={e => setBusName(e.target.value)}
                                    placeholder={transportMode === 'BUS' ? 'Bus Name' : 'Transport Company Name'}
                                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-base font-bold focus:border-blue-500 outline-none"
                                />
                                <input
                                    type="tel"
                                    value={transportPhone}
                                    onChange={e => setTransportPhone(e.target.value)}
                                    placeholder="Transport Phone (optional)"
                                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-base font-bold font-mono focus:border-blue-500 outline-none"
                                />
                            </div>
                        )}
                    </div>

                    {/* Opening / Already Remaining Due */}
                    <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-xl space-y-3">
                        <div className="flex items-center justify-between flex-wrap gap-2">
                            <div>
                                <div className="text-sm font-black text-amber-950">
                                    Old Pending Amount (If Any)
                                </div>
                                <div className="text-xs font-medium text-amber-900/80 mt-0.5">
                                    Enter old balance this party already owes you
                                </div>
                            </div>
                            {openingAmountNum > 0 && (
                                <span className="px-3 py-1 rounded-lg bg-amber-100 border border-amber-300 text-sm font-black font-mono tabular-nums text-amber-950">
                                    {previewDaysDue} Days Due
                                </span>
                            )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div>
                                <label className="block text-sm font-bold text-slate-800 mb-1.5">
                                    Old Due Amount (₹)
                                </label>
                                <input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    value={openingDue}
                                    onChange={e => setOpeningDue(e.target.value)}
                                    placeholder="0"
                                    className="w-full px-3.5 py-2.5 bg-white border border-amber-300 rounded-lg text-lg font-black font-mono tabular-nums focus:border-amber-600 outline-none"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-slate-800 mb-1.5">
                                    Due From Date
                                </label>
                                <input
                                    type="date"
                                    value={openingDueDate}
                                    onChange={e => setOpeningDueDate(e.target.value)}
                                    className="w-full px-3.5 py-2.5 bg-white border border-amber-300 rounded-lg text-sm font-bold font-mono focus:border-amber-600 outline-none"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-slate-800 mb-1.5">
                                    Next Reminder Date
                                </label>
                                <input
                                    type="date"
                                    value={nextFollowUpDate}
                                    onChange={e => setNextFollowUpDate(e.target.value)}
                                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm font-bold font-mono focus:border-blue-500 outline-none"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <input
                                type="text"
                                value={openingNotes}
                                onChange={e => setOpeningNotes(e.target.value)}
                                placeholder="Old due note (optional)"
                                className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm font-medium focus:border-blue-500 outline-none"
                            />
                            <input
                                type="text"
                                value={notes}
                                onChange={e => setNotes(e.target.value)}
                                placeholder="Other customer note (optional)"
                                className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm font-medium focus:border-blue-500 outline-none"
                            />
                        </div>
                    </div>
                </div>

                <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap gap-3 justify-end shrink-0">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={saving}
                        className="px-5 py-2.5 bg-white border border-slate-300 text-slate-700 font-bold rounded-xl text-sm hover:bg-slate-100 transition cursor-pointer disabled:opacity-50"
                    >
                        Cancel
                    </button>
                    {!editingBuyer && (
                        <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleSubmit(true)}
                            className="px-5 py-2.5 bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-300 font-black rounded-xl text-sm transition cursor-pointer disabled:opacity-50 whitespace-nowrap"
                        >
                            {saving ? 'Saving...' : 'Save & Add Another'}
                        </button>
                    )}
                    <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleSubmit(false)}
                        className="px-6 py-2.5 bg-slate-900 hover:bg-black text-white font-black rounded-xl text-sm shadow-sm transition cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                        {saving ? 'Saving...' : editingBuyer ? 'Save Changes' : 'Save & Close'}
                    </button>
                </div>
            </div>
        </div>
    );
};

// =========================================================================
// 2. ADD NEW BILL TO BUYER MODAL
// =========================================================================

interface AddBuyerBillModalProps {
    buyers: BillBuyer[];
    buyerSummariesMap: Map<string, BuyerAccountSummary>;
    products: Product[];
    initialBuyerId?: string;
    onCreated: (sale: Sale, openBillModal: boolean) => Promise<void>;
    onClose: () => void;
}

export const AddBuyerBillModal: React.FC<AddBuyerBillModalProps> = ({
    buyers,
    buyerSummariesMap,
    products,
    initialBuyerId,
    onCreated,
    onClose
}) => {
    const [selectedBuyerId, setSelectedBuyerId] = useState(initialBuyerId || (buyers[0]?.id || ''));
    const selectedBuyer = useMemo(() => buyers.find(b => b.id === selectedBuyerId) || null, [buyers, selectedBuyerId]);
    const selectedSummary = selectedBuyer ? buyerSummariesMap.get(selectedBuyer.id) : undefined;

    const [customCustomerName, setCustomCustomerName] = useState('');
    const [billNumber, setBillNumber] = useState('');
    const [billDate, setBillDate] = useState(todayYmd());
    const [dueDate, setDueDate] = useState(
        addDaysYmd(todayYmd(), selectedBuyer?.creditDays ?? 15)
    );
    const [entryMode, setEntryMode] = useState<'ITEMIZED' | 'MANUAL'>('ITEMIZED');

    // Itemized picker state
    const [productSearch, setProductSearch] = useState('');
    const [pickProductId, setPickProductId] = useState('');
    const [pickQty, setPickQty] = useState('1000');
    const [pickRate, setPickRate] = useState('');
    const [items, setItems] = useState<SaleItem[]>([]);

    // Custom / Quick manual line
    const [manualDesc, setManualDesc] = useState('Envelope Supply Bill');
    const [manualAmount, setManualAmount] = useState('');

    const getDefaultCartonRate = (m: 'NONE' | 'BUS' | 'TRANSPORT') =>
        m === 'TRANSPORT' ? 150 : m === 'BUS' ? 250 : 0;

    // Transport, payment & options
    const initMode: 'NONE' | 'BUS' | 'TRANSPORT' = selectedBuyer?.transportMode || 'NONE';
    const [location, setLocation] = useState(selectedBuyer?.location || '');
    const [transportMode, setTransportMode] = useState<'NONE' | 'BUS' | 'TRANSPORT'>(initMode);
    const [busName, setBusName] = useState(selectedBuyer?.busName || '');
    const [transportPhone, setTransportPhone] = useState(selectedBuyer?.transportPhone || '');
    const [cartonCount, setCartonCount] = useState('');
    const [packingRatePerCarton, setPackingRatePerCarton] = useState(String(getDefaultCartonRate(initMode)));
    const [packingCharge, setPackingCharge] = useState('0');
    const [tokenAmount, setTokenAmount] = useState('');
    const [paidNow, setPaidNow] = useState('');
    const [payMode, setPayMode] = useState<'CASH' | 'UPI' | 'BANK' | 'CHEQUE'>('CASH');
    const [dispatchStatus, setDispatchStatus] = useState<'DELIVERED' | 'PENDING'>('DELIVERED');
    const [deductStock, setDeductStock] = useState(false);
    const [createPackingOrder, setCreatePackingOrder] = useState(false);
    const [notes, setNotes] = useState('');

    const [saving, setSaving] = useState(false);
    const savingRef = useRef(false);
    const [error, setError] = useState<string | null>(null);

    // Sync defaults when selectedBuyer changes
    useEffect(() => {
        if (selectedBuyer) {
            const nextMode: 'NONE' | 'BUS' | 'TRANSPORT' = selectedBuyer.transportMode || 'NONE';
            const nextRate = getDefaultCartonRate(nextMode);
            setLocation(selectedBuyer.location || '');
            setTransportMode(nextMode);
            setBusName(selectedBuyer.busName || '');
            setTransportPhone(selectedBuyer.transportPhone || '');
            setPackingRatePerCarton(String(nextRate));
            const ctns = Math.max(0, parseFloat(cartonCount) || 0);
            if (ctns > 0) {
                setPackingCharge(String(ctns * nextRate));
            }
            setDueDate(addDaysYmd(billDate, selectedBuyer.creditDays ?? 15));
        }
    }, [selectedBuyerId]);

    const filteredProducts = useMemo(() => {
        const q = productSearch.trim().toLowerCase();
        if (!q) return products;
        return products.filter(p =>
            (p.name || '').toLowerCase().includes(q) ||
            (p.size || '').toLowerCase().includes(q) ||
            (p.category || '').toLowerCase().includes(q)
        );
    }, [products, productSearch]);

    const handleSelectProduct = (prodId: string) => {
        setPickProductId(prodId);
        const p = products.find(pr => pr.id === prodId);
        if (p) setPickRate(String(p.price || 0));
    };

    const handleAddProductItem = () => {
        setError(null);
        const prod = products.find(p => p.id === pickProductId);
        if (!prod) {
            setError('Please select a product first.');
            return;
        }
        const qty = parseInt(pickQty, 10);
        const rate = parseFloat(pickRate);
        if (isNaN(qty) || qty <= 0) {
            setError('Enter a valid quantity in pieces.');
            return;
        }
        if (isNaN(rate) || rate < 0) {
            setError('Enter a valid rate per 1,000.');
            return;
        }
        setItems(prev => [
            ...prev,
            {
                productId: prod.id,
                productName: `${prod.name} (${prod.size})`,
                quantity: qty,
                unitPrice: rate
            }
        ]);
        setPickProductId('');
        setPickQty('1000');
        setPickRate('');
    };

    const effectiveItems: SaleItem[] = useMemo(() => {
        if (entryMode === 'ITEMIZED') return items;
        const amt = Math.max(0, parseFloat(manualAmount) || 0);
        if (amt <= 0) return [];
        return [
            {
                productId: `MANUAL-${Date.now()}`,
                productName: manualDesc.trim() || 'Envelope Supply Bill',
                quantity: 1000,
                unitPrice: amt
            }
        ];
    }, [entryMode, items, manualDesc, manualAmount]);

    const subtotal = useMemo(
        () => effectiveItems.reduce((s, it) => s + (it.quantity / 1000) * it.unitPrice, 0),
        [effectiveItems]
    );
    const cartonNum = Math.max(0, parseFloat(cartonCount) || 0);
    const ratePerCartonNum = Math.max(0, parseFloat(packingRatePerCarton) || 0);
    const packingNum = Math.max(0, parseFloat(packingCharge) || 0);
    const tokenNum = Math.max(0, parseFloat(tokenAmount) || 0);
    const grandTotal = subtotal + packingNum + tokenNum;
    const paidNum = Math.min(grandTotal, Math.max(0, parseFloat(paidNow) || 0));
    const thisBillDue = Math.max(0, grandTotal - paidNum);
    const prevDue = selectedSummary?.netDue || 0;

    const handleTransportModeChange = (nextMode: 'NONE' | 'BUS' | 'TRANSPORT') => {
        const nextRate = getDefaultCartonRate(nextMode);
        setTransportMode(nextMode);
        setPackingRatePerCarton(String(nextRate));
        if (cartonNum > 0) {
            setPackingCharge(String(cartonNum * nextRate));
        } else if (nextMode === 'NONE') {
            setPackingCharge('0');
        }
    };

    const handleCreate = async (openBillModal: boolean) => {
        if (savingRef.current) return;
        setError(null);
        const finalName = selectedBuyer ? selectedBuyer.name : customCustomerName.trim();
        if (!finalName) {
            setError('Please select a Customer or enter Customer Name.');
            return;
        }
        if (effectiveItems.length === 0 || grandTotal <= 0) {
            setError(entryMode === 'ITEMIZED' ? 'Please add at least one item to the bill.' : 'Please enter the bill amount.');
            return;
        }

        savingRef.current = true;
        setSaving(true);
        try {
            const created = await InventoryService.createBuyerBill({
                buyerId: selectedBuyer?.id,
                customerName: finalName,
                customerPhone: selectedBuyer?.phone || undefined,
                customerLocation: location.trim() || undefined,
                transportMode,
                busName: busName.trim() || undefined,
                transportPersonNumber: transportPhone.trim() || undefined,
                billNumber: billNumber.trim() || undefined,
                date: billDate,
                dueDate: dueDate || undefined,
                items: effectiveItems,
                packingCharge: packingNum,
                cartonCount: cartonNum > 0 ? cartonNum : undefined,
                packingRatePerCarton: cartonNum > 0 ? ratePerCartonNum : undefined,
                tokenAmount: tokenNum > 0 ? tokenNum : undefined,
                amountPaid: paidNum,
                paymentMode: paidNum > 0 ? payMode : 'CREDIT',
                dispatchStatus,
                deductStock: entryMode === 'ITEMIZED' ? deductStock : false,
                createPackingOrder: entryMode === 'ITEMIZED' ? createPackingOrder : false,
                notes: notes.trim() || undefined
            });
            onClose();
            void onCreated(created, openBillModal);
        } catch (err: any) {
            setError(err?.message || 'Could not save bill. Please try again.');
        } finally {
            savingRef.current = false;
            setSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
            <div className="bg-white rounded-2xl w-full max-w-3xl shadow-2xl border border-slate-200 overflow-hidden my-4 flex flex-col max-h-[92vh]">
                <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
                    <div>
                        <h3 className="text-xl font-black flex items-center gap-2">
                            <FileText size={22} className="text-emerald-400" />
                            Add New Bill
                        </h3>
                        <p className="text-sm text-slate-300 mt-0.5">
                            Pick customer, add items or total amount, and send bill on WhatsApp
                        </p>
                    </div>
                    <button type="button" onClick={onClose} className="p-2 text-slate-400 hover:text-white rounded-lg cursor-pointer">
                        <X size={22} />
                    </button>
                </div>

                <div className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1">
                    {error && (
                        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-bold flex items-center gap-2">
                            <AlertCircle size={18} className="shrink-0" />
                            <span>{error}</span>
                        </div>
                    )}

                    {/* Buyer Selector + Previous Remaining Balance Alert */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                        <div>
                            <label className="block text-sm font-bold text-slate-800 mb-1.5">
                                Customer Name <span className="text-rose-500">*</span>
                            </label>
                            {buyers.length > 0 ? (
                                <select
                                    value={selectedBuyerId}
                                    onChange={e => setSelectedBuyerId(e.target.value)}
                                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-base font-bold text-slate-900 focus:bg-white focus:border-blue-500 outline-none"
                                >
                                    {buyers.map(b => {
                                        const sum = buyerSummariesMap.get(b.id);
                                        return (
                                            <option key={b.id} value={b.id}>
                                                {b.name}{b.location ? ` (${b.location})` : ''}{sum && sum.netDue > 0 ? ` — Due ₹${sum.netDue.toLocaleString('en-IN')}` : ''}
                                            </option>
                                        );
                                    })}
                                    <option value="">-- Other / New Customer Name --</option>
                                </select>
                            ) : (
                                <input
                                    type="text"
                                    value={customCustomerName}
                                    onChange={e => setCustomCustomerName(e.target.value)}
                                    placeholder="Enter Customer Name"
                                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-base font-bold text-slate-900 focus:bg-white focus:border-blue-500 outline-none"
                                />
                            )}
                            {buyers.length > 0 && !selectedBuyerId && (
                                <input
                                    type="text"
                                    value={customCustomerName}
                                    onChange={e => setCustomCustomerName(e.target.value)}
                                    placeholder="Type Customer Name"
                                    className="mt-2.5 w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-base font-bold text-slate-900 focus:bg-white focus:border-blue-500 outline-none"
                                />
                            )}
                        </div>

                        {selectedBuyer && (
                            <div className={`p-3.5 rounded-xl border ${prevDue > 0 ? 'bg-amber-50 border-amber-200' : 'bg-emerald-50 border-emerald-200'}`}>
                                <div className="text-xs font-bold text-slate-700">
                                    Old Pending Due
                                </div>
                                <div className={`text-2xl font-black font-mono tabular-nums mt-0.5 ${prevDue > 0 ? 'text-amber-900' : 'text-emerald-800'}`}>
                                    ₹{prevDue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </div>
                                <div className="text-xs font-medium text-slate-600 mt-0.5">
                                    {prevDue > 0 && selectedSummary
                                        ? `${selectedSummary.oldestDueDays} days pending · Due in ${selectedBuyer.creditDays ?? 15} days`
                                        : `No old balance · Due in ${selectedBuyer.creditDays ?? 15} days`}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Bill Number, Date, Due Date, Dispatch */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                        <div>
                            <label className="block text-sm font-bold text-slate-800 mb-1.5">Bill No.</label>
                            <input
                                type="text"
                                value={billNumber}
                                onChange={e => setBillNumber(e.target.value)}
                                placeholder="Auto"
                                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-bold font-mono focus:bg-white focus:border-blue-500 outline-none"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-bold text-slate-800 mb-1.5">Bill Date</label>
                            <input
                                type="date"
                                value={billDate}
                                onChange={e => {
                                    setBillDate(e.target.value);
                                    if (selectedBuyer) {
                                        setDueDate(addDaysYmd(e.target.value, selectedBuyer.creditDays ?? 15));
                                    }
                                }}
                                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-bold font-mono focus:bg-white focus:border-blue-500 outline-none"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-bold text-slate-800 mb-1.5">Due Date</label>
                            <input
                                type="date"
                                value={dueDate}
                                onChange={e => setDueDate(e.target.value)}
                                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-bold font-mono focus:bg-white focus:border-blue-500 outline-none"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-bold text-slate-800 mb-1.5">Delivery Status</label>
                            <select
                                value={dispatchStatus}
                                onChange={e => setDispatchStatus(e.target.value as 'DELIVERED' | 'PENDING')}
                                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-bold focus:bg-white focus:border-blue-500 outline-none"
                            >
                                <option value="DELIVERED">Dispatched / Sent</option>
                                <option value="PENDING">Not Sent Yet</option>
                            </select>
                        </div>
                    </div>

                    {/* Mode Toggle: Itemized vs Quick Lump-Sum */}
                    <div className="border border-slate-200 rounded-xl overflow-hidden">
                        <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 flex items-center justify-between flex-wrap gap-2">
                            <span className="text-sm font-black text-slate-800">Bill Items / Total</span>
                            <div className="flex bg-white border border-slate-300 rounded-lg p-1 gap-1">
                                <button
                                    type="button"
                                    onClick={() => setEntryMode('ITEMIZED')}
                                    className={`px-3.5 py-1.5 rounded-md text-sm font-bold transition cursor-pointer whitespace-nowrap ${
                                        entryMode === 'ITEMIZED' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                                    }`}
                                >
                                    Select Items
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setEntryMode('MANUAL')}
                                    className={`px-3.5 py-1.5 rounded-md text-sm font-bold transition cursor-pointer whitespace-nowrap ${
                                        entryMode === 'MANUAL' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                                    }`}
                                >
                                    Enter Total Directly
                                </button>
                            </div>
                        </div>

                        {entryMode === 'ITEMIZED' ? (
                            <div className="p-4 space-y-3">
                                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                                    <div className="sm:col-span-6 space-y-2">
                                        <div className="relative">
                                            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                            <input
                                                type="text"
                                                value={productSearch}
                                                onChange={e => setProductSearch(e.target.value)}
                                                placeholder="Search envelope size or name..."
                                                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-medium outline-none focus:border-blue-500"
                                            />
                                        </div>
                                        <select
                                            value={pickProductId}
                                            onChange={e => handleSelectProduct(e.target.value)}
                                            className="w-full px-3 py-2.5 bg-white border border-slate-300 rounded-lg text-sm font-bold outline-none focus:border-blue-500"
                                        >
                                            <option value="">-- Choose Envelope ({filteredProducts.length}) --</option>
                                            {filteredProducts.map(p => (
                                                <option key={p.id} value={p.id}>
                                                    {p.name} ({p.size}) · ₹{p.price}/1k · Stk: {(p.current_stock_office || 0).toLocaleString()}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="sm:col-span-2">
                                        <label className="block text-xs font-bold text-slate-700 mb-1">Qty (pcs)</label>
                                        <input
                                            type="number"
                                            value={pickQty}
                                            onChange={e => setPickQty(e.target.value)}
                                            className="w-full px-2.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm font-bold font-mono text-center outline-none focus:border-blue-500"
                                        />
                                    </div>
                                    <div className="sm:col-span-2">
                                        <label className="block text-xs font-bold text-slate-700 mb-1">Rate (/1k)</label>
                                        <input
                                            type="number"
                                            step="0.01"
                                            value={pickRate}
                                            onChange={e => setPickRate(e.target.value)}
                                            className="w-full px-2.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm font-bold font-mono text-center outline-none focus:border-blue-500"
                                        />
                                    </div>
                                    <div className="sm:col-span-2">
                                        <button
                                            type="button"
                                            onClick={handleAddProductItem}
                                            className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-black flex items-center justify-center gap-1 cursor-pointer"
                                        >
                                            <Plus size={16} /> Add
                                        </button>
                                    </div>
                                </div>

                                {items.length > 0 && (
                                    <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
                                        {items.map((it, idx) => (
                                            <div key={idx} className="px-3.5 py-2.5 bg-white flex items-center justify-between gap-2 text-sm">
                                                <div className="font-bold text-slate-900 flex-1 truncate">{it.productName}</div>
                                                <div className="font-mono font-bold text-slate-600 shrink-0 tabular-nums">
                                                    {it.quantity.toLocaleString()} × ₹{it.unitPrice.toFixed(2)}/1k
                                                </div>
                                                <div className="font-mono font-black text-slate-900 w-24 text-right shrink-0 tabular-nums">
                                                    ₹{((it.quantity / 1000) * it.unitPrice).toFixed(2)}
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => setItems(prev => prev.filter((_, i) => i !== idx))}
                                                    className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                                                >
                                                    <Trash2 size={15} />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                <div className="flex flex-wrap gap-5 pt-1 text-sm">
                                    <label className="flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={deductStock}
                                            onChange={e => setDeductStock(e.target.checked)}
                                            className="rounded text-blue-600 w-4 h-4"
                                        />
                                        Reduce Office Stock
                                    </label>
                                    <label className="flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={createPackingOrder}
                                            onChange={e => setCreatePackingOrder(e.target.checked)}
                                            className="rounded text-blue-600 w-4 h-4"
                                        />
                                        Send to Packing List
                                    </label>
                                </div>
                            </div>
                        ) : (
                            <div className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
                                <div className="sm:col-span-2">
                                    <label className="block text-sm font-bold text-slate-800 mb-1.5">What was supplied?</label>
                                    <input
                                        type="text"
                                        value={manualDesc}
                                        onChange={e => setManualDesc(e.target.value)}
                                        placeholder="e.g. Mixed Envelopes / Challan #45"
                                        className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-base font-bold outline-none focus:border-blue-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-slate-800 mb-1.5">Bill Amount (₹)</label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        value={manualAmount}
                                        onChange={e => setManualAmount(e.target.value)}
                                        placeholder="0"
                                        className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-lg font-black font-mono tabular-nums outline-none focus:border-blue-500"
                                    />
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Transport, Cartons, P&F Rate & Token Charges */}
                    <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-sm font-black text-slate-800">
                                Cartons, Packing &amp; Advance Paid
                            </span>
                            <span className="text-xs font-bold text-slate-600">
                                Transport: ₹150 / ctn · Bus: ₹250 / ctn
                            </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                            <div>
                                <label className="block text-sm font-bold text-slate-800 mb-1.5">Delivery By</label>
                                <select
                                    value={transportMode}
                                    onChange={e => handleTransportModeChange(e.target.value as any)}
                                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-bold focus:border-blue-500 outline-none"
                                >
                                    <option value="NONE">Hand Delivery (₹0/ctn)</option>
                                    <option value="TRANSPORT">Transport (₹150/ctn)</option>
                                    <option value="BUS">Bus (₹250/ctn)</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-slate-800 mb-1.5">Total Cartons</label>
                                <input
                                    type="number"
                                    min="0"
                                    step="1"
                                    value={cartonCount}
                                    onChange={e => {
                                        const val = e.target.value;
                                        setCartonCount(val);
                                        const c = Math.max(0, parseFloat(val) || 0);
                                        const r = Math.max(0, parseFloat(packingRatePerCarton) || 0);
                                        setPackingCharge(String(c * r));
                                    }}
                                    placeholder="0"
                                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-base font-black font-mono tabular-nums focus:border-blue-500 outline-none"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-slate-800 mb-1.5">Rate / Carton (₹)</label>
                                <input
                                    type="number"
                                    min="0"
                                    step="1"
                                    value={packingRatePerCarton}
                                    onChange={e => {
                                        const val = e.target.value;
                                        setPackingRatePerCarton(val);
                                        const r = Math.max(0, parseFloat(val) || 0);
                                        setPackingCharge(String(cartonNum * r));
                                    }}
                                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-base font-bold font-mono tabular-nums focus:border-blue-500 outline-none"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
                            <div>
                                <label className="block text-sm font-bold text-slate-800 mb-1.5">Total Packing (₹)</label>
                                <input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    value={packingCharge}
                                    onChange={e => setPackingCharge(e.target.value)}
                                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-base font-bold font-mono tabular-nums focus:border-blue-500 outline-none"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-slate-800 mb-1.5">Token (₹ Optional)</label>
                                <input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    value={tokenAmount}
                                    onChange={e => setTokenAmount(e.target.value)}
                                    placeholder="0"
                                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-base font-bold font-mono tabular-nums focus:border-blue-500 outline-none"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-slate-800 mb-1.5">Paid Now (₹)</label>
                                <input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    value={paidNow}
                                    onChange={e => setPaidNow(e.target.value)}
                                    placeholder="0"
                                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-base font-bold font-mono tabular-nums focus:border-emerald-500 outline-none"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-slate-800 mb-1.5">Paid By</label>
                                <select
                                    value={payMode}
                                    onChange={e => setPayMode(e.target.value as any)}
                                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-bold focus:border-blue-500 outline-none"
                                >
                                    <option value="CASH">Cash</option>
                                    <option value="UPI">UPI / Online</option>
                                    <option value="BANK">Bank / NEFT</option>
                                    <option value="CHEQUE">Cheque</option>
                                </select>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                        <div>
                            <label className="block text-sm font-bold text-slate-800 mb-1.5">City / Place</label>
                            <input
                                type="text"
                                value={location}
                                onChange={e => setLocation(e.target.value)}
                                placeholder="City name"
                                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-bold outline-none focus:border-blue-500"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-bold text-slate-800 mb-1.5">Bus / Transport Name</label>
                            <input
                                type="text"
                                value={busName}
                                onChange={e => {
                                    setBusName(e.target.value);
                                    if (e.target.value && transportMode === 'NONE') handleTransportModeChange('TRANSPORT');
                                }}
                                placeholder="Bus or Transport name"
                                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-bold outline-none focus:border-blue-500"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-bold text-slate-800 mb-1.5">Note (Optional)</label>
                            <input
                                type="text"
                                value={notes}
                                onChange={e => setNotes(e.target.value)}
                                placeholder="Any remark"
                                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-medium outline-none focus:border-blue-500"
                            />
                        </div>
                    </div>

                    {/* Totals Summary */}
                    <div className="p-4 bg-slate-900 text-white rounded-xl flex flex-wrap items-center justify-between gap-4">
                        <div>
                            <div className="text-xs font-bold text-slate-300">
                                New Bill Total
                                {cartonNum > 0 ? ` · ${cartonNum} Cartons` : ''}
                                {tokenNum > 0 ? ` (incl. ₹${tokenNum} token)` : ''}
                            </div>
                            <div className="text-2xl font-black font-mono tabular-nums">₹{grandTotal.toFixed(2)}</div>
                        </div>
                        <div>
                            <div className="text-xs font-bold text-slate-300">Balance Due (This Bill)</div>
                            <div className="text-xl font-black font-mono tabular-nums text-amber-400">₹{thisBillDue.toFixed(2)}</div>
                        </div>
                        {selectedBuyer && (
                            <div className="text-right">
                                <div className="text-xs font-bold text-slate-300">Total Party Balance</div>
                                <div className="text-xl font-black font-mono tabular-nums text-rose-400">
                                    ₹{(prevDue + thisBillDue).toFixed(2)}
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap gap-3 justify-end shrink-0">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={saving}
                        className="px-5 py-2.5 bg-white border border-slate-300 text-slate-700 font-bold rounded-xl text-sm hover:bg-slate-100 transition cursor-pointer disabled:opacity-50"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleCreate(false)}
                        className="px-5 py-2.5 bg-slate-900 hover:bg-black text-white font-black rounded-xl text-sm transition cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                        {saving ? 'Saving...' : 'Save & Close'}
                    </button>
                    <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleCreate(true)}
                        className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl text-sm shadow-sm flex items-center gap-2 transition cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                        <MessageCircle size={17} />
                        <span>{saving ? 'Saving...' : 'Save & Open WhatsApp Bill'}</span>
                    </button>
                </div>
            </div>
        </div>
    );
};

// =========================================================================
// 3. RECORD BUYER PAYMENT MODAL (Partial / Full Settlement + FIFO / Specific)
// =========================================================================

interface RecordBuyerPaymentModalProps {
    summary: BuyerAccountSummary;
    initialSaleId?: string;
    onSaved: () => Promise<void>;
    onClose: () => void;
}

export const RecordBuyerPaymentModal: React.FC<RecordBuyerPaymentModalProps> = ({
    summary,
    initialSaleId,
    onSaved,
    onClose
}) => {
    const { buyer, unpaidBills, openingRemaining, openingDaysDue, netDue } = summary;
    const defaultTargetSale = initialSaleId ? unpaidBills.find(b => b.id === initialSaleId) : undefined;
    const defaultTargetBal = defaultTargetSale ? getSaleFinancials(defaultTargetSale).balanceDue : 0;

    const [appliedTo, setAppliedTo] = useState<'AUTO_FIFO' | 'OPENING_DUE' | 'BILL'>(
        initialSaleId ? 'BILL' : 'AUTO_FIFO'
    );
    const [targetSaleId, setTargetSaleId] = useState(
        initialSaleId || (unpaidBills[unpaidBills.length - 1]?.id || '')
    );
    const [amount, setAmount] = useState<string>(
        defaultTargetBal > 0
            ? String(defaultTargetBal)
            : (netDue > 0 ? String(netDue) : '')
    );
    const [date, setDate] = useState(todayYmd());
    const [mode, setMode] = useState<'CASH' | 'UPI' | 'BANK' | 'CHEQUE'>('CASH');
    const [referenceNo, setReferenceNo] = useState('');
    const [notes, setNotes] = useState('');
    const [addToCashbook, setAddToCashbook] = useState(true);
    const [nextFollowUpDate, setNextFollowUpDate] = useState('');
    const [saving, setSaving] = useState(false);
    const savingRef = useRef(false);
    const [error, setError] = useState<string | null>(null);

    const amountNum = Math.max(0, parseFloat(amount) || 0);
    const remainingAfter = Math.max(0, netDue - amountNum);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (savingRef.current) return;
        setError(null);
        if (amountNum <= 0) {
            setError('Please enter an amount greater than 0.');
            return;
        }
        if (appliedTo === 'BILL' && !targetSaleId) {
            setError('Please pick a bill or select Oldest Bills First.');
            return;
        }

        savingRef.current = true;
        setSaving(true);
        try {
            await InventoryService.recordBuyerPayment({
                buyerId: buyer.id,
                amount: amountNum,
                mode,
                date,
                appliedTo,
                saleId: appliedTo === 'BILL' ? targetSaleId : undefined,
                referenceNo: referenceNo.trim() || undefined,
                notes: notes.trim() || undefined,
                addToCashbook: mode === 'CASH' ? addToCashbook : false,
                nextFollowUpDate: remainingAfter <= 0 ? '' : (nextFollowUpDate || undefined)
            });
            onClose();
            void onSaved();
        } catch (err: any) {
            setError(err?.message || 'Could not save payment. Please try again.');
        } finally {
            savingRef.current = false;
            setSaving(false);
        }
    };

    const oldestBill = unpaidBills.length > 0 ? unpaidBills[unpaidBills.length - 1] : undefined;
    const oldestBillBal = oldestBill ? getSaleFinancials(oldestBill).balanceDue : 0;

    return (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
            <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl border border-slate-200 overflow-hidden my-4 flex flex-col max-h-[92vh]">
                <div className="px-6 py-4 bg-emerald-700 text-white flex items-center justify-between shrink-0">
                    <div>
                        <h3 className="text-xl font-black flex items-center gap-2">
                            <IndianRupee size={22} /> Receive Payment
                        </h3>
                        <p className="text-sm text-emerald-100 mt-0.5 font-medium">
                            {buyer.name}{buyer.location ? ` · ${buyer.location}` : ''}
                        </p>
                    </div>
                    <button type="button" onClick={onClose} className="p-2 text-emerald-100 hover:text-white rounded-lg cursor-pointer">
                        <X size={22} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-5 sm:p-6 overflow-y-auto space-y-4 flex-1">
                    {error && (
                        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-bold flex items-center gap-2">
                            <AlertCircle size={18} className="shrink-0" />
                            <span>{error}</span>
                        </div>
                    )}

                    {/* Balance Breakdown */}
                    <div className="grid grid-cols-3 gap-2.5 p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-center">
                        <div>
                            <div className="text-xs font-bold text-slate-600">Old Pending</div>
                            <div className="text-base font-black font-mono tabular-nums text-amber-800 mt-0.5">
                                ₹{openingRemaining.toLocaleString('en-IN')}
                            </div>
                            {openingRemaining > 0 && (
                                <div className="text-xs text-slate-500 font-mono">{openingDaysDue}d due</div>
                            )}
                        </div>
                        <div>
                            <div className="text-xs font-bold text-slate-600">Bills Due ({unpaidBills.length})</div>
                            <div className="text-base font-black font-mono tabular-nums text-slate-900 mt-0.5">
                                ₹{summary.billsRemaining.toLocaleString('en-IN')}
                            </div>
                        </div>
                        <div>
                            <div className="text-xs font-bold text-slate-600">Total Due</div>
                            <div className="text-base font-black font-mono tabular-nums text-rose-700 mt-0.5">
                                ₹{netDue.toLocaleString('en-IN')}
                            </div>
                        </div>
                    </div>

                    {/* Amount + Quick Fill Chips */}
                    <div>
                        <label className="block text-sm font-bold text-slate-800 mb-1.5">
                            Amount Received (₹) <span className="text-rose-500">*</span>
                        </label>
                        <input
                            type="number"
                            step="0.01"
                            autoFocus
                            value={amount}
                            onChange={e => setAmount(e.target.value)}
                            placeholder="0"
                            className="w-full px-4 py-3 bg-emerald-50/40 border-2 border-emerald-400 rounded-xl text-2xl font-black font-mono tabular-nums text-slate-900 focus:border-emerald-600 outline-none"
                        />
                        <div className="flex flex-wrap gap-2 mt-2.5">
                            {openingRemaining > 0 && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setAppliedTo('OPENING_DUE');
                                        setAmount(String(openingRemaining));
                                    }}
                                    className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-lg text-xs font-bold cursor-pointer font-mono"
                                >
                                    Old Due: ₹{openingRemaining.toLocaleString('en-IN')}
                                </button>
                            )}
                            {oldestBill && oldestBillBal > 0 && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setAppliedTo('BILL');
                                        setTargetSaleId(oldestBill.id);
                                        setAmount(String(oldestBillBal));
                                    }}
                                    className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200 rounded-lg text-xs font-bold cursor-pointer font-mono"
                                >
                                    Bill #{getSaleBillDisplay(oldestBill)}: ₹{oldestBillBal.toLocaleString('en-IN')}
                                </button>
                            )}
                            {netDue > 0 && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setAppliedTo('AUTO_FIFO');
                                        setAmount(String(netDue));
                                    }}
                                    className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 rounded-lg text-xs font-bold cursor-pointer font-mono"
                                >
                                    Full Due: ₹{netDue.toLocaleString('en-IN')}
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Allocation Method */}
                    <div className="space-y-2">
                        <label className="block text-sm font-bold text-slate-800">Apply Payment To</label>
                        <div className="grid grid-cols-3 gap-2">
                            <button
                                type="button"
                                onClick={() => setAppliedTo('AUTO_FIFO')}
                                className={`py-2.5 px-2 rounded-xl text-sm font-bold border transition cursor-pointer ${
                                    appliedTo === 'AUTO_FIFO'
                                        ? 'bg-slate-900 text-white border-slate-900'
                                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                                }`}
                            >
                                Oldest First
                            </button>
                            <button
                                type="button"
                                disabled={openingRemaining <= 0}
                                onClick={() => setAppliedTo('OPENING_DUE')}
                                className={`py-2.5 px-2 rounded-xl text-sm font-bold border transition cursor-pointer disabled:opacity-40 ${
                                    appliedTo === 'OPENING_DUE'
                                        ? 'bg-slate-900 text-white border-slate-900'
                                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                                }`}
                            >
                                Old Due
                            </button>
                            <button
                                type="button"
                                disabled={unpaidBills.length === 0}
                                onClick={() => setAppliedTo('BILL')}
                                className={`py-2.5 px-2 rounded-xl text-sm font-bold border transition cursor-pointer disabled:opacity-40 ${
                                    appliedTo === 'BILL'
                                        ? 'bg-slate-900 text-white border-slate-900'
                                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                                }`}
                            >
                                One Bill
                            </button>
                        </div>

                        {appliedTo === 'BILL' && unpaidBills.length > 0 && (
                            <select
                                value={targetSaleId}
                                onChange={e => setTargetSaleId(e.target.value)}
                                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-bold outline-none focus:border-blue-500"
                            >
                                {unpaidBills.map(ub => {
                                    const bal = getSaleFinancials(ub).balanceDue;
                                    const age = daysSinceDate(ub.date);
                                    return (
                                        <option key={ub.id} value={ub.id}>
                                            #{getSaleBillDisplay(ub)} ({formatShortDate(ub.date)} · {age}d due) — Bal ₹{bal.toFixed(2)}
                                        </option>
                                    );
                                })}
                            </select>
                        )}
                    </div>

                    {/* Date & Mode */}
                    <div className="grid grid-cols-2 gap-3.5">
                        <div>
                            <label className="block text-sm font-bold text-slate-800 mb-1.5">Date</label>
                            <input
                                type="date"
                                value={date}
                                onChange={e => setDate(e.target.value)}
                                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-bold font-mono outline-none focus:border-blue-500"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-bold text-slate-800 mb-1.5">Payment Mode</label>
                            <select
                                value={mode}
                                onChange={e => setMode(e.target.value as any)}
                                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-bold outline-none focus:border-blue-500"
                            >
                                <option value="CASH">Cash</option>
                                <option value="UPI">UPI / PhonePe / GPay</option>
                                <option value="BANK">Bank Transfer / NEFT</option>
                                <option value="CHEQUE">Cheque</option>
                            </select>
                        </div>
                    </div>

                    {mode === 'CASH' && (
                        <label className="flex items-center gap-2.5 p-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-800 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={addToCashbook}
                                onChange={e => setAddToCashbook(e.target.checked)}
                                className="rounded text-emerald-600 w-4 h-4"
                            />
                            <span>Add received cash to Daily Cashbook</span>
                        </label>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                            <label className="block text-sm font-bold text-slate-800 mb-1.5">Reference No. (Optional)</label>
                            <input
                                type="text"
                                value={referenceNo}
                                onChange={e => setReferenceNo(e.target.value)}
                                placeholder="UTR / Cheque #"
                                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-medium outline-none focus:border-blue-500"
                            />
                        </div>
                        {remainingAfter > 0 && (
                            <div>
                                <label className="block text-sm font-bold text-slate-800 mb-1.5">
                                    Next Reminder (Bal ₹{remainingAfter.toLocaleString('en-IN')})
                                </label>
                                <input
                                    type="date"
                                    value={nextFollowUpDate}
                                    onChange={e => setNextFollowUpDate(e.target.value)}
                                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-bold font-mono outline-none focus:border-blue-500"
                                />
                            </div>
                        )}
                    </div>

                    <input
                        type="text"
                        value={notes}
                        onChange={e => setNotes(e.target.value)}
                        placeholder="Short note (optional)"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-medium outline-none focus:border-blue-500"
                    />

                    <div className="flex gap-3 pt-2">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={saving}
                            className="flex-1 py-3 bg-white border border-slate-300 text-slate-700 font-bold rounded-xl text-sm hover:bg-slate-100 cursor-pointer disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={saving}
                            className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl text-sm shadow-sm cursor-pointer disabled:opacity-50"
                        >
                            {saving ? 'Recording...' : `Save Payment (₹${amountNum.toLocaleString('en-IN')})`}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

// =========================================================================
// 4. FOLLOW-UP & WHATSAPP STATEMENT MODAL
// =========================================================================

interface BuyerFollowUpModalProps {
    summary: BuyerAccountSummary;
    onSaved: () => Promise<void>;
    onClose: () => void;
}

export const BuyerFollowUpModal: React.FC<BuyerFollowUpModalProps> = ({
    summary,
    onSaved,
    onClose
}) => {
    const { buyer, unpaidBills, payments, openingRemaining, openingOriginal, openingPaid, openingDaysDue, netDue, oldestDueDays } = summary;

    const [channel, setChannel] = useState<'WHATSAPP' | 'CALL' | 'VISIT'>('WHATSAPP');
    const [outcome, setOutcome] = useState<'REMINDER_SENT' | 'PROMISED_TO_PAY' | 'PARTIAL_RECEIVED' | 'NO_RESPONSE' | 'DISPUTE' | 'SETTLED'>('REMINDER_SENT');
    const [promisedAmount, setPromisedAmount] = useState<string>(netDue > 0 ? String(netDue) : '');
    const [promisedDate, setPromisedDate] = useState<string>('');
    const [nextFollowUpDate, setNextFollowUpDate] = useState<string>(addDaysYmd(todayYmd(), 3));
    const [notes, setNotes] = useState('');

    const [statementImg, setStatementImg] = useState<RenderedBillImage | null>(null);
    const [rendering, setRendering] = useState(false);
    const [waPhone, setWaPhone] = useState(buyer.phone || '');
    const [waFeedback, setWaFeedback] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState<string | null>(null);
    const savingRef = useRef(false);

    const statementLines = useMemo(() => {
        const lines: Array<{
            label: string;
            dateLabel: string;
            daysDue: number;
            billAmount: number;
            paidAmount: number;
            dueAmount: number;
        }> = [];
        if (openingRemaining > 0) {
            lines.push({
                label: buyer.openingNotes ? `Previous Due (${buyer.openingNotes})` : 'Opening / Previous Due Balance',
                dateLabel: formatShortDate(buyer.openingDueDate || buyer.createdAt),
                daysDue: openingDaysDue,
                billAmount: openingOriginal,
                paidAmount: openingPaid,
                dueAmount: openingRemaining
            });
        }
        [...unpaidBills]
            .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
            .forEach(ub => {
                const fin = getSaleFinancials(ub);
                lines.push({
                    label: `Bill #${getSaleBillDisplay(ub)} (${ub.items.length} items)`,
                    dateLabel: formatShortDate(ub.date),
                    daysDue: daysSinceDate(ub.date),
                    billAmount: fin.total,
                    paidAmount: fin.amountPaid,
                    dueAmount: fin.balanceDue
                });
            });
        return lines;
    }, [buyer, openingRemaining, openingOriginal, openingPaid, openingDaysDue, unpaidBills]);

    useEffect(() => {
        let active = true;
        setRendering(true);
        generateBuyerStatementImage({
            buyerName: buyer.name,
            phone: buyer.phone,
            location: buyer.location,
            asOfDate: formatShortDate(todayYmd()),
            creditDays: buyer.creditDays ?? 15,
            oldestDueDays,
            totalDue: netDue,
            lines: statementLines,
            recentPayments: payments.slice(0, 3).map(p => ({
                dateLabel: formatShortDate(p.date),
                amount: p.amount,
                mode: p.mode
            }))
        })
            .then(img => {
                if (active) setStatementImg(img);
            })
            .catch(err => console.error('Statement render error', err))
            .finally(() => {
                if (active) setRendering(false);
            });
        return () => {
            active = false;
        };
    }, [buyer, oldestDueDays, netDue, statementLines, payments]);

    const reminderText = useMemo(() => {
        const lines = [
            `Hello ${buyer.name},`,
            `Gentle reminder regarding your pending account balance:`,
            ...statementLines.map(
                (l, i) => `${i + 1}. ${l.label} (${l.dateLabel} · ${l.daysDue} days due) — Bal ₹${l.dueAmount.toLocaleString('en-IN')}`
            ),
            `*Total Due Balance: ₹${netDue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}*`,
            `Kindly arrange payment at your earliest convenience. Thank you!`
        ];
        return lines.join('\n');
    }, [buyer.name, statementLines, netDue]);

    const waDigits = normalizeWhatsAppDigits(waPhone);
    const waHref = waDigits
        ? `https://wa.me/${waDigits}?text=${encodeURIComponent(reminderText)}`
        : `https://wa.me/?text=${encodeURIComponent(reminderText)}`;

    const handleSaveFollowUp = async (e: React.FormEvent) => {
        e.preventDefault();
        if (savingRef.current) return;
        setSaveError(null);
        savingRef.current = true;
        setSaving(true);
        try {
            await InventoryService.addPaymentFollowUp({
                buyerId: buyer.id,
                buyerName: buyer.name,
                date: new Date().toISOString(),
                channel,
                outcome,
                note: notes.trim() || `${channel} follow-up (${outcome.replace(/_/g, ' ')})`,
                promisedAmount: promisedAmount ? (parseFloat(promisedAmount) || undefined) : undefined,
                promisedDate: promisedDate || undefined,
                nextFollowUpDate: outcome === 'SETTLED' ? undefined : (nextFollowUpDate || undefined),
                dueAmountAtTime: netDue,
                daysDueAtTime: oldestDueDays
            });
            onClose();
            void onSaved();
        } catch (err: any) {
            setSaveError(err?.message || 'Could not save reminder. Please try again.');
        } finally {
            savingRef.current = false;
            setSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
            <div className="bg-white rounded-2xl w-full max-w-4xl shadow-2xl border border-slate-200 overflow-hidden my-4 flex flex-col max-h-[92vh]">
                <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
                    <div>
                        <h3 className="text-xl font-black flex items-center gap-2">
                            <BellRing size={22} className="text-amber-400" />
                            WhatsApp Reminder &amp; Follow-Up
                        </h3>
                        <p className="text-sm text-slate-300 mt-0.5">
                            {buyer.name} · Total Due <span className="font-mono font-bold text-white">₹{netDue.toLocaleString('en-IN')}</span> ({oldestDueDays}d due)
                        </p>
                    </div>
                    <button type="button" onClick={onClose} className="p-2 text-slate-400 hover:text-white rounded-lg cursor-pointer">
                        <X size={22} />
                    </button>
                </div>

                <div className="p-5 sm:p-6 overflow-y-auto grid grid-cols-1 lg:grid-cols-2 gap-5 flex-1">
                    {/* Left: WhatsApp Statement Image + Dispatch */}
                    <div className="space-y-3 bg-emerald-50/60 border border-emerald-200 rounded-xl p-4">
                        <div className="flex items-center justify-between">
                            <span className="text-sm font-black text-emerald-950 flex items-center gap-1.5">
                                <MessageCircle size={17} className="text-emerald-600" /> Due Summary Image
                            </span>
                            {rendering && <span className="text-xs font-bold text-emerald-700">Creating image...</span>}
                        </div>

                        {statementImg && (
                            <div className="bg-white border border-slate-200 rounded-xl p-2 flex flex-col items-center">
                                <img
                                    src={statementImg.dataUrl}
                                    alt="Buyer Due Statement"
                                    className="max-h-60 w-auto object-contain rounded"
                                />
                            </div>
                        )}

                        <div>
                            <label className="block text-sm font-bold text-slate-800 mb-1.5">Customer WhatsApp Number</label>
                            <input
                                type="tel"
                                value={waPhone}
                                onChange={e => setWaPhone(e.target.value)}
                                placeholder="10-digit WhatsApp number"
                                className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-base font-bold font-mono outline-none focus:border-emerald-500"
                            />
                        </div>

                        {statementImg && (
                            <div className="space-y-2.5">
                                <div className="grid grid-cols-2 gap-2">
                                    <button
                                        type="button"
                                        onClick={async () => {
                                            const ok = await copyPngBlobToClipboard(statementImg.blob);
                                            setWaFeedback(ok ? 'Image copied — paste in WhatsApp!' : 'Use Download PNG or Share instead.');
                                        }}
                                        className="py-2.5 px-3 bg-white hover:bg-indigo-50 text-indigo-800 border border-indigo-200 rounded-lg text-sm font-black flex items-center justify-center gap-1.5 cursor-pointer"
                                    >
                                        <Copy size={15} /> Copy Image
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            downloadPngBlob(statementImg.blob, statementImg.fileName);
                                            setWaFeedback(`Saved ${statementImg.fileName}`);
                                        }}
                                        className="py-2.5 px-3 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 rounded-lg text-sm font-black flex items-center justify-center gap-1.5 cursor-pointer"
                                    >
                                        <Download size={15} /> Save PNG
                                    </button>
                                </div>

                                <button
                                    type="button"
                                    onClick={async () => {
                                        const res = await shareBillImageAndText({
                                            file: statementImg.file,
                                            title: `Payment Statement - ${buyer.name}`,
                                            text: reminderText
                                        });
                                        setChannel('WHATSAPP');
                                        setOutcome('REMINDER_SENT');
                                        if (res === 'UNSUPPORTED') {
                                            downloadPngBlob(statementImg.blob, statementImg.fileName);
                                            setWaFeedback('Image downloaded — attach it in WhatsApp.');
                                        } else {
                                            setWaFeedback('Opened share — click Save Follow-Up on the right.');
                                        }
                                    }}
                                    className="w-full py-2.5 px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-black flex items-center justify-center gap-1.5 cursor-pointer"
                                >
                                    <Share2 size={15} /> Share Image + Text
                                </button>

                                <a
                                    href={waHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={async () => {
                                        await copyPngBlobToClipboard(statementImg.blob);
                                        setChannel('WHATSAPP');
                                        setOutcome('REMINDER_SENT');
                                        setWaFeedback('Opened WhatsApp & copied image — paste in chat!');
                                    }}
                                    className="w-full py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-black flex items-center justify-center gap-1.5 shadow-sm"
                                >
                                    <MessageCircle size={16} /> Open WhatsApp &amp; Copy Image
                                </a>
                            </div>
                        )}

                        {waFeedback && (
                            <div className="p-2.5 rounded-lg bg-white border border-emerald-200 text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                                <Check size={14} className="shrink-0 text-emerald-600" />
                                <span>{waFeedback}</span>
                            </div>
                        )}
                    </div>

                    {/* Right: Log Follow-Up Activity & Schedule Next Follow-Up */}
                    <form onSubmit={handleSaveFollowUp} className="space-y-4 flex flex-col justify-between">
                        <div className="space-y-3.5">
                            <div className="text-sm font-black text-slate-800 flex items-center gap-2">
                                <PhoneCall size={17} className="text-blue-600" /> Save Call / WhatsApp Note
                            </div>

                            {saveError && (
                                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-bold flex items-center gap-2">
                                    <AlertCircle size={16} className="shrink-0" />
                                    <span>{saveError}</span>
                                </div>
                            )}

                            <div>
                                <label className="block text-sm font-bold text-slate-800 mb-1.5">Contacted Via</label>
                                <div className="grid grid-cols-3 gap-2">
                                    {(['WHATSAPP', 'CALL', 'VISIT'] as const).map(c => (
                                        <button
                                            key={c}
                                            type="button"
                                            onClick={() => setChannel(c)}
                                            className={`py-2.5 rounded-xl text-sm font-bold border transition cursor-pointer ${
                                                channel === c
                                                    ? 'bg-slate-900 text-white border-slate-900'
                                                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                                            }`}
                                        >
                                            {c === 'WHATSAPP' ? 'WhatsApp' : c === 'CALL' ? 'Phone Call' : 'Visit'}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-bold text-slate-800 mb-1.5">What Did Customer Say?</label>
                                <select
                                    value={outcome}
                                    onChange={e => setOutcome(e.target.value as any)}
                                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-bold outline-none focus:border-blue-500"
                                >
                                    <option value="REMINDER_SENT">Sent Reminder</option>
                                    <option value="PROMISED_TO_PAY">Promised to Pay on Date</option>
                                    <option value="PARTIAL_RECEIVED">Will Pay Part Amount</option>
                                    <option value="NO_RESPONSE">No Reply / Phone Busy</option>
                                    <option value="DISPUTE">Bill Question / Issue</option>
                                    <option value="SETTLED">All Paid / Settled</option>
                                </select>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-sm font-bold text-slate-800 mb-1.5">Promised Amount (₹)</label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        value={promisedAmount}
                                        onChange={e => setPromisedAmount(e.target.value)}
                                        placeholder="Optional"
                                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-bold font-mono outline-none focus:border-blue-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-slate-800 mb-1.5">Promised Date</label>
                                    <input
                                        type="date"
                                        value={promisedDate}
                                        onChange={e => {
                                            setPromisedDate(e.target.value);
                                            if (e.target.value) setNextFollowUpDate(e.target.value);
                                        }}
                                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-bold font-mono outline-none focus:border-blue-500"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-bold text-slate-800 mb-1.5">
                                    Next Reminder Date
                                </label>
                                <div className="flex items-center gap-1.5 flex-wrap">
                                    {[1, 2, 3, 7].map(d => {
                                        const dt = addDaysYmd(todayYmd(), d);
                                        return (
                                            <button
                                                key={d}
                                                type="button"
                                                onClick={() => setNextFollowUpDate(dt)}
                                                className={`px-3 py-2 rounded-lg text-sm font-bold border transition cursor-pointer ${
                                                    nextFollowUpDate === dt
                                                        ? 'bg-amber-600 text-white border-amber-600'
                                                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                                                }`}
                                            >
                                                +{d}d
                                            </button>
                                        );
                                    })}
                                    <input
                                        type="date"
                                        value={nextFollowUpDate}
                                        onChange={e => setNextFollowUpDate(e.target.value)}
                                        className="flex-1 min-w-[140px] px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm font-bold font-mono outline-none focus:border-blue-500"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-bold text-slate-800 mb-1.5">Note (Optional)</label>
                                <textarea
                                    rows={3}
                                    value={notes}
                                    onChange={e => setNotes(e.target.value)}
                                    placeholder="e.g. Will send ₹15,000 on Friday"
                                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-medium outline-none focus:border-blue-500 resize-none"
                                />
                            </div>
                        </div>

                        <div className="flex gap-3 pt-3 border-t border-slate-200">
                            <button
                                type="button"
                                onClick={onClose}
                                disabled={saving}
                                className="flex-1 py-3 bg-white border border-slate-300 text-slate-700 font-bold rounded-xl text-sm hover:bg-slate-100 cursor-pointer disabled:opacity-50"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={saving}
                                className="flex-1 py-3 bg-slate-900 hover:bg-black text-white font-black rounded-xl text-sm shadow-sm cursor-pointer disabled:opacity-50"
                            >
                                {saving ? 'Saving...' : 'Save & Close'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};
