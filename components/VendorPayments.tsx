import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
    PaymentVendor,
    VendorCategory,
    VendorPaymentAccount,
    VendorPaymentEntry,
    VendorPaymentStatus
} from '../types';
import { InventoryService } from '../services/inventoryService';
import {
    Plus,
    Search,
    X,
    CheckCircle2,
    Clock,
    CalendarClock,
    Wallet,
    Landmark,
    Banknote,
    Users,
    Edit2,
    Trash2,
    Check,
    Printer,
    Copy,
    ClipboardList,
    Phone,
    ArrowUpRight,
    AlertTriangle
} from 'lucide-react';

type ViewMode = 'TO_BE_DONE' | 'WILL_BE_DOING' | 'HAVE_DONE' | 'VENDORS';
type PendingSubFilter = 'ALL_NOT_DONE' | 'DUE_NOW' | 'PARTIAL' | 'SCHEDULED';

const VENDOR_CATEGORIES: { id: VendorCategory; label: string; short: string }[] = [
    { id: 'LAMINATION', label: 'Lamination Person', short: 'Lamination' },
    { id: 'BOX', label: 'Box Person', short: 'Box' },
    { id: 'STICKER', label: 'Sticker Person', short: 'Sticker' },
    { id: 'PRINTER', label: 'Printer', short: 'Printer' },
    { id: 'PAPER_SUPPLIER', label: 'Paper Supplier', short: 'Paper Supplier' },
    { id: 'GUMMING', label: 'Gumming / Maker', short: 'Gumming' },
    { id: 'WINDOW_PLASTIC', label: 'Window Plastic', short: 'Window' },
    { id: 'TRANSPORT', label: 'Transport / Tempo', short: 'Transport' },
    { id: 'OTHER', label: 'Other Vendor', short: 'Other' }
];

const PAYMENT_ACCOUNTS: { id: VendorPaymentAccount; label: string; shortLabel: string; hint: string }[] = [
    {
        id: 'CURRENT_GST',
        label: 'Current Account (GST)',
        shortLabel: 'Current A/c (GST)',
        hint: 'GST bank transfer / RTGS / NEFT'
    },
    {
        id: 'SAVINGS_ACCOUNT',
        label: 'Savings Account',
        shortLabel: 'Savings A/c',
        hint: 'Personal / Savings bank UPI or transfer'
    },
    {
        id: 'CASH',
        label: 'Cash',
        shortLabel: 'Cash',
        hint: 'Physical cash payout'
    }
];

const getCategoryLabel = (cat: VendorCategory): string =>
    VENDOR_CATEGORIES.find(c => c.id === cat)?.label || cat;

const getCategoryShort = (cat: VendorCategory): string =>
    VENDOR_CATEGORIES.find(c => c.id === cat)?.short || cat;

const getAccountLabel = (acc: VendorPaymentAccount): string =>
    PAYMENT_ACCOUNTS.find(a => a.id === acc)?.shortLabel || acc;

const todayYmd = (): string => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
};

const formatDateShort = (raw?: string): string => {
    if (!raw) return '—';
    const d = new Date(raw.includes('T') ? raw : `${raw}T12:00:00`);
    if (isNaN(d.getTime())) return raw;
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const daysDiffFromToday = (ymd?: string): number | null => {
    if (!ymd) return null;
    const clean = ymd.slice(0, 10);
    const target = new Date(`${clean}T00:00:00`);
    const now = new Date(`${todayYmd()}T00:00:00`);
    if (isNaN(target.getTime())) return null;
    return Math.round((now.getTime() - target.getTime()) / (1000 * 60 * 60 * 24));
};

const formatInr = (val: number): string =>
    `₹${Math.round(val || 0).toLocaleString('en-IN')}`;

export const VendorPayments: React.FC = () => {
    const [vendors, setVendors] = useState<PaymentVendor[]>([]);
    const [entries, setEntries] = useState<VendorPaymentEntry[]>([]);
    const [loading, setLoading] = useState(true);

    // Navigation & filters
    const [viewMode, setViewMode] = useState<ViewMode>('TO_BE_DONE');
    const [pendingSubFilter, setPendingSubFilter] = useState<PendingSubFilter>('ALL_NOT_DONE');
    const [searchQuery, setSearchQuery] = useState('');
    const [categoryFilter, setCategoryFilter] = useState<'ALL' | VendorCategory>('ALL');
    const [accountFilter, setAccountFilter] = useState<'ALL' | VendorPaymentAccount>('ALL');
    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');
    const [selectedVendorId, setSelectedVendorId] = useState<string>('');

    // Notifications & pending list modal
    const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
    const [pendingListOpen, setPendingListOpen] = useState(false);
    const [copiedList, setCopiedList] = useState(false);

    // Confirm delete
    const [confirmDelete, setConfirmDelete] = useState<{
        type: 'ENTRY' | 'VENDOR' | 'INSTALLMENT';
        id: string;
        parentId?: string;
        label: string;
    } | null>(null);

    // Add / Edit Vendor Modal
    const [vendorModalOpen, setVendorModalOpen] = useState(false);
    const [editingVendor, setEditingVendor] = useState<PaymentVendor | null>(null);
    const [vName, setVName] = useState('');
    const [vCategory, setVCategory] = useState<VendorCategory>('LAMINATION');
    const [vPhone, setVPhone] = useState('');
    const [vDefaultAccount, setVDefaultAccount] = useState<VendorPaymentAccount>('CURRENT_GST');
    const [vGstNumber, setVGstNumber] = useState('');
    const [vBankDetails, setVBankDetails] = useState('');
    const [vNotes, setVNotes] = useState('');
    const [savingVendor, setSavingVendor] = useState(false);

    // Add / Edit Payment Entry Modal
    const [entryModalOpen, setEntryModalOpen] = useState(false);
    const [editingEntry, setEditingEntry] = useState<VendorPaymentEntry | null>(null);
    const [eVendorMode, setEVendorMode] = useState<'EXISTING' | 'NEW'>('EXISTING');
    const [eVendorId, setEVendorId] = useState('');
    const [eNewVendorName, setENewVendorName] = useState('');
    const [eCategory, setECategory] = useState<VendorCategory>('LAMINATION');
    const [ePhone, setEPhone] = useState('');
    const [eDescription, setEDescription] = useState('');
    const [eBillNumber, setEBillNumber] = useState('');
    const [eBillDate, setEBillDate] = useState(todayYmd());
    const [eDueDate, setEDueDate] = useState('');
    const [eTotalAmount, setETotalAmount] = useState('');
    const [eInitialStatus, setEInitialStatus] = useState<'TO_BE_DONE' | 'SCHEDULED' | 'PAID'>('TO_BE_DONE');
    const [eAmountPaidNow, setEAmountPaidNow] = useState('');
    const [eAccount, setEAccount] = useState<VendorPaymentAccount>('CURRENT_GST');
    const [eGstBill, setEGstBill] = useState(true);
    const [eRefNo, setERefNo] = useState('');
    const [eNotes, setENotes] = useState('');
    const [eDeductCashbook, setEDeductCashbook] = useState(false);
    const [savingEntry, setSavingEntry] = useState(false);

    // Record Payment / Mark Paid Modal
    const [payModalEntry, setPayModalEntry] = useState<VendorPaymentEntry | null>(null);
    const [payAmount, setPayAmount] = useState('');
    const [payAccount, setPayAccount] = useState<VendorPaymentAccount>('CURRENT_GST');
    const [payDate, setPayDate] = useState(todayYmd());
    const [payRef, setPayRef] = useState('');
    const [payNotes, setPayNotes] = useState('');
    const [payDeductCashbook, setPayDeductCashbook] = useState(false);
    const [savingPay, setSavingPay] = useState(false);

    const showToast = useCallback((type: 'success' | 'error', text: string) => {
        setToast({ type, text });
    }, []);

    useEffect(() => {
        if (!toast) return;
        const t = setTimeout(() => setToast(null), 4000);
        return () => clearTimeout(t);
    }, [toast]);

    const loadData = useCallback(async () => {
        const [vList, eList] = await Promise.all([
            InventoryService.getPaymentVendors(),
            InventoryService.getVendorPaymentEntries()
        ]);
        setVendors(vList || []);
        setEntries(eList || []);
        setLoading(false);
    }, []);

    useEffect(() => {
        loadData();
        const handler = () => {
            loadData();
        };
        window.addEventListener('storage-update', handler);
        return () => window.removeEventListener('storage-update', handler);
    }, [loadData]);

    useEffect(() => {
        if (vendors.length > 0 && (!selectedVendorId || !vendors.some(v => v.id === selectedVendorId))) {
            setSelectedVendorId(vendors[0].id);
        } else if (vendors.length === 0 && selectedVendorId) {
            setSelectedVendorId('');
        }
    }, [vendors, selectedVendorId]);

    // Global summary totals across all entries
    const summaryStats = useMemo(() => {
        let toBeDoneTotal = 0;
        let toBeDoneCount = 0;
        let scheduledTotal = 0;
        let scheduledCount = 0;
        let haveDoneTotal = 0;
        let paidEntriesCount = 0;

        const pendingByAccount: Record<VendorPaymentAccount, number> = {
            CURRENT_GST: 0,
            SAVINGS_ACCOUNT: 0,
            CASH: 0
        };
        const paidByAccount: Record<VendorPaymentAccount, number> = {
            CURRENT_GST: 0,
            SAVINGS_ACCOUNT: 0,
            CASH: 0
        };

        for (const e of entries) {
            const bal = Math.max(0, Number(e.balanceDue) || 0);
            const paid = Math.max(0, Number(e.amountPaid) || 0);

            if (bal > 0) {
                toBeDoneTotal += bal;
                toBeDoneCount += 1;
                pendingByAccount[e.preferredAccount || 'CASH'] += bal;
                if (e.status === 'SCHEDULED') {
                    scheduledTotal += bal;
                    scheduledCount += 1;
                }
            }
            if (e.status === 'PAID' || bal <= 0) {
                paidEntriesCount += 1;
            }

            if (e.installments && e.installments.length > 0) {
                for (const inst of e.installments) {
                    const amt = Math.max(0, Number(inst.amount) || 0);
                    haveDoneTotal += amt;
                    paidByAccount[inst.account || e.preferredAccount || 'CASH'] += amt;
                }
            } else if (paid > 0) {
                haveDoneTotal += paid;
                paidByAccount[e.preferredAccount || 'CASH'] += paid;
            }
        }

        return {
            toBeDoneTotal,
            toBeDoneCount,
            scheduledTotal,
            scheduledCount,
            haveDoneTotal,
            paidEntriesCount,
            pendingByAccount,
            paidByAccount
        };
    }, [entries]);

    // Filtered entries for TO_BE_DONE ("Payments To Be Done & Not Yet Done")
    const pendingEntries = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return entries
            .filter(e => (e.balanceDue || 0) > 0)
            .filter(e => {
                if (pendingSubFilter === 'DUE_NOW') return e.status === 'TO_BE_DONE';
                if (pendingSubFilter === 'PARTIAL') return e.status === 'PARTIAL';
                if (pendingSubFilter === 'SCHEDULED') return e.status === 'SCHEDULED';
                return true;
            })
            .filter(e => categoryFilter === 'ALL' || e.category === categoryFilter)
            .filter(e => accountFilter === 'ALL' || e.preferredAccount === accountFilter)
            .filter(e => {
                if (!q) return true;
                return (
                    (e.vendorName || '').toLowerCase().includes(q) ||
                    (e.workDescription || '').toLowerCase().includes(q) ||
                    (e.billNumber || '').toLowerCase().includes(q) ||
                    getCategoryLabel(e.category).toLowerCase().includes(q)
                );
            })
            .sort((a, b) => {
                const aDue = a.dueDate || a.billDate || '';
                const bDue = b.dueDate || b.billDate || '';
                return aDue.localeCompare(bDue);
            });
    }, [entries, pendingSubFilter, categoryFilter, accountFilter, searchQuery]);

    // Filtered entries for WILL_BE_DOING (Planned / Scheduled)
    const scheduledEntries = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return entries
            .filter(e => (e.balanceDue || 0) > 0 && e.status === 'SCHEDULED')
            .filter(e => categoryFilter === 'ALL' || e.category === categoryFilter)
            .filter(e => accountFilter === 'ALL' || e.preferredAccount === accountFilter)
            .filter(e => {
                if (!q) return true;
                return (
                    (e.vendorName || '').toLowerCase().includes(q) ||
                    (e.workDescription || '').toLowerCase().includes(q) ||
                    (e.billNumber || '').toLowerCase().includes(q)
                );
            })
            .sort((a, b) => (a.dueDate || a.billDate || '').localeCompare(b.dueDate || b.billDate || ''));
    }, [entries, categoryFilter, accountFilter, searchQuery]);

    // Flattened payment installments / paid history for HAVE_DONE
    const completedPaymentRows = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        const rows: Array<{
            id: string;
            entryId: string;
            vendorId: string;
            vendorName: string;
            category: VendorCategory;
            workDescription: string;
            billNumber?: string;
            date: string;
            amount: number;
            account: VendorPaymentAccount;
            referenceNo?: string;
            notes?: string;
            entryStatus: VendorPaymentStatus;
            totalBill: number;
            gstBill?: boolean;
            isInstallment: boolean;
        }> = [];

        for (const e of entries) {
            const insts = e.installments || [];
            if (insts.length > 0) {
                for (const inst of insts) {
                    rows.push({
                        id: inst.id,
                        entryId: e.id,
                        vendorId: e.vendorId,
                        vendorName: e.vendorName,
                        category: e.category,
                        workDescription: e.workDescription,
                        billNumber: e.billNumber,
                        date: inst.date,
                        amount: inst.amount,
                        account: inst.account,
                        referenceNo: inst.referenceNo,
                        notes: inst.notes,
                        entryStatus: e.status,
                        totalBill: e.totalAmount,
                        gstBill: e.gstBill,
                        isInstallment: true
                    });
                }
            } else if ((e.amountPaid || 0) > 0) {
                rows.push({
                    id: `LEGACY-${e.id}`,
                    entryId: e.id,
                    vendorId: e.vendorId,
                    vendorName: e.vendorName,
                    category: e.category,
                    workDescription: e.workDescription,
                    billNumber: e.billNumber,
                    date: e.paidAt || e.billDate,
                    amount: e.amountPaid,
                    account: e.preferredAccount,
                    entryStatus: e.status,
                    totalBill: e.totalAmount,
                    gstBill: e.gstBill,
                    isInstallment: false
                });
            }
        }

        return rows
            .filter(r => categoryFilter === 'ALL' || r.category === categoryFilter)
            .filter(r => accountFilter === 'ALL' || r.account === accountFilter)
            .filter(r => !dateFrom || r.date.slice(0, 10) >= dateFrom)
            .filter(r => !dateTo || r.date.slice(0, 10) <= dateTo)
            .filter(r => {
                if (!q) return true;
                return (
                    r.vendorName.toLowerCase().includes(q) ||
                    r.workDescription.toLowerCase().includes(q) ||
                    (r.billNumber || '').toLowerCase().includes(q) ||
                    (r.referenceNo || '').toLowerCase().includes(q)
                );
            })
            .sort((a, b) => b.date.localeCompare(a.date));
    }, [entries, categoryFilter, accountFilter, dateFrom, dateTo, searchQuery]);

    const filteredPaidTotalsByAccount = useMemo(() => {
        const totals: Record<VendorPaymentAccount, number> = {
            CURRENT_GST: 0,
            SAVINGS_ACCOUNT: 0,
            CASH: 0
        };
        for (const r of completedPaymentRows) {
            totals[r.account] += r.amount;
        }
        return totals;
    }, [completedPaymentRows]);

    // Vendor directory with aggregated pending / paid figures
    const vendorSummaries = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return vendors
            .map(v => {
                const vEntries = entries.filter(e => e.vendorId === v.id);
                const pending = vEntries.reduce((s, e) => s + Math.max(0, e.balanceDue || 0), 0);
                const paid = vEntries.reduce((s, e) => s + Math.max(0, e.amountPaid || 0), 0);
                const pendingCount = vEntries.filter(e => (e.balanceDue || 0) > 0).length;
                return { vendor: v, entries: vEntries, pending, paid, pendingCount };
            })
            .filter(item => categoryFilter === 'ALL' || item.vendor.category === categoryFilter)
            .filter(item => {
                if (!q) return true;
                return (
                    item.vendor.name.toLowerCase().includes(q) ||
                    (item.vendor.phone || '').toLowerCase().includes(q) ||
                    getCategoryLabel(item.vendor.category).toLowerCase().includes(q)
                );
            })
            .sort((a, b) => b.pending - a.pending || a.vendor.name.localeCompare(b.vendor.name));
    }, [vendors, entries, categoryFilter, searchQuery]);

    const activeVendorSummary = useMemo(
        () => vendorSummaries.find(s => s.vendor.id === selectedVendorId) || vendorSummaries[0] || null,
        [vendorSummaries, selectedVendorId]
    );

    // Handlers: Vendors
    const openAddVendorModal = (v?: PaymentVendor) => {
        if (v) {
            setEditingVendor(v);
            setVName(v.name);
            setVCategory(v.category);
            setVPhone(v.phone || '');
            setVDefaultAccount(v.defaultAccount || 'CURRENT_GST');
            setVGstNumber(v.gstNumber || '');
            setVBankDetails(v.upiOrBankDetails || '');
            setVNotes(v.notes || '');
        } else {
            setEditingVendor(null);
            setVName('');
            setVCategory('LAMINATION');
            setVPhone('');
            setVDefaultAccount('CURRENT_GST');
            setVGstNumber('');
            setVBankDetails('');
            setVNotes('');
        }
        setVendorModalOpen(true);
    };

    const handleSaveVendor = async (ev: React.FormEvent) => {
        ev.preventDefault();
        if (!vName.trim()) {
            showToast('error', 'Please enter vendor or person name.');
            return;
        }
        setSavingVendor(true);
        try {
            if (editingVendor) {
                await InventoryService.updatePaymentVendor(editingVendor.id, {
                    name: vName.trim(),
                    category: vCategory,
                    phone: vPhone.trim(),
                    defaultAccount: vDefaultAccount,
                    gstNumber: vGstNumber.trim(),
                    upiOrBankDetails: vBankDetails.trim(),
                    notes: vNotes.trim()
                });
                showToast('success', `Updated vendor "${vName.trim()}"`);
            } else {
                const created = await InventoryService.addPaymentVendor({
                    name: vName.trim(),
                    category: vCategory,
                    phone: vPhone.trim(),
                    defaultAccount: vDefaultAccount,
                    gstNumber: vGstNumber.trim(),
                    upiOrBankDetails: vBankDetails.trim(),
                    notes: vNotes.trim()
                });
                setSelectedVendorId(created.id);
                showToast('success', `Added ${getCategoryLabel(vCategory)}: "${created.name}"`);
            }
            setVendorModalOpen(false);
            await loadData();
        } catch (err: any) {
            showToast('error', err?.message || 'Failed to save vendor');
        } finally {
            setSavingVendor(false);
        }
    };

    // Handlers: Payment Entries
    const openAddEntryModal = (preset?: {
        vendor?: PaymentVendor;
        status?: 'TO_BE_DONE' | 'SCHEDULED' | 'PAID';
        entryToEdit?: VendorPaymentEntry;
    }) => {
        if (preset?.entryToEdit) {
            const e = preset.entryToEdit;
            setEditingEntry(e);
            setEVendorMode('EXISTING');
            setEVendorId(e.vendorId);
            setENewVendorName(e.vendorName);
            setECategory(e.category);
            setEDescription(e.workDescription);
            setEBillNumber(e.billNumber || '');
            setEBillDate(e.billDate || todayYmd());
            setEDueDate(e.dueDate || '');
            setETotalAmount(String(e.totalAmount || ''));
            setEInitialStatus(e.status === 'SCHEDULED' ? 'SCHEDULED' : e.status === 'PAID' ? 'PAID' : 'TO_BE_DONE');
            setEAmountPaidNow('');
            setEAccount(e.preferredAccount || 'CURRENT_GST');
            setEGstBill(Boolean(e.gstBill));
            setERefNo('');
            setENotes(e.notes || '');
            setEDeductCashbook(false);
        } else {
            setEditingEntry(null);
            const targetVendor = preset?.vendor || (vendors.length > 0 ? vendors[0] : undefined);
            if (targetVendor) {
                setEVendorMode('EXISTING');
                setEVendorId(targetVendor.id);
                setENewVendorName('');
                setECategory(targetVendor.category);
                const defAcc = targetVendor.defaultAccount || 'CURRENT_GST';
                setEAccount(defAcc);
                setEGstBill(defAcc === 'CURRENT_GST');
            } else {
                setEVendorMode('NEW');
                setEVendorId('');
                setENewVendorName('');
                setECategory('LAMINATION');
                setEAccount('CURRENT_GST');
                setEGstBill(true);
            }
            setEPhone('');
            setEDescription('');
            setEBillNumber('');
            setEBillDate(todayYmd());
            setEDueDate('');
            setETotalAmount('');
            setEInitialStatus(preset?.status || 'TO_BE_DONE');
            setEAmountPaidNow('');
            setERefNo('');
            setENotes('');
            setEDeductCashbook(false);
        }
        setEntryModalOpen(true);
    };

    const handleSelectExistingVendorInModal = (id: string) => {
        setEVendorId(id);
        const found = vendors.find(v => v.id === id);
        if (found) {
            setECategory(found.category);
            if (found.defaultAccount) {
                setEAccount(found.defaultAccount);
                setEGstBill(found.defaultAccount === 'CURRENT_GST');
            }
        }
    };

    const handleSaveEntry = async (ev: React.FormEvent) => {
        ev.preventDefault();
        const totalNum = parseFloat(eTotalAmount) || 0;
        if (totalNum <= 0) {
            showToast('error', 'Please enter an amount greater than ₹0.');
            return;
        }
        setSavingEntry(true);
        try {
            if (editingEntry) {
                await InventoryService.updateVendorPaymentEntry(editingEntry.id, {
                    workDescription: eDescription.trim() || editingEntry.workDescription,
                    billNumber: eBillNumber.trim(),
                    billDate: eBillDate,
                    dueDate: eDueDate.trim(),
                    totalAmount: totalNum,
                    preferredAccount: eAccount,
                    gstBill: eGstBill,
                    status: editingEntry.amountPaid > 0
                        ? (totalNum - editingEntry.amountPaid <= 0 ? 'PAID' : 'PARTIAL')
                        : (eInitialStatus === 'SCHEDULED' ? 'SCHEDULED' : 'TO_BE_DONE'),
                    notes: eNotes.trim()
                });
                showToast('success', 'Payment entry updated.');
            } else {
                let vendorName = '';
                let vendorId: string | undefined;
                if (eVendorMode === 'EXISTING' && eVendorId) {
                    const v = vendors.find(x => x.id === eVendorId);
                    if (!v) {
                        showToast('error', 'Select a vendor or switch to New Person.');
                        setSavingEntry(false);
                        return;
                    }
                    vendorId = v.id;
                    vendorName = v.name;
                } else {
                    if (!eNewVendorName.trim()) {
                        showToast('error', 'Enter the person or vendor name.');
                        setSavingEntry(false);
                        return;
                    }
                    const createdVendor = await InventoryService.addPaymentVendor({
                        name: eNewVendorName.trim(),
                        category: eCategory,
                        phone: ePhone.trim() || undefined,
                        defaultAccount: eAccount
                    });
                    vendorId = createdVendor.id;
                    vendorName = createdVendor.name;
                }

                await InventoryService.addVendorPaymentEntry({
                    vendorId,
                    vendorName,
                    category: eCategory,
                    workDescription: eDescription.trim() || `${getCategoryShort(eCategory)} Work / Bill`,
                    billNumber: eBillNumber.trim() || undefined,
                    billDate: eBillDate || todayYmd(),
                    dueDate: eDueDate.trim() || undefined,
                    totalAmount: totalNum,
                    amountPaidNow: eInitialStatus === 'PAID' ? totalNum : (parseFloat(eAmountPaidNow) || 0),
                    initialStatus: eInitialStatus,
                    preferredAccount: eAccount,
                    gstBill: eGstBill,
                    referenceNo: eRefNo.trim() || undefined,
                    notes: eNotes.trim() || undefined,
                    deductFromCashbook: eDeductCashbook
                });
                showToast(
                    'success',
                    eInitialStatus === 'PAID'
                        ? `Recorded paid payment for ${vendorName}`
                        : eInitialStatus === 'SCHEDULED'
                        ? `Scheduled upcoming payment for ${vendorName}`
                        : `Added payment to be done for ${vendorName}`
                );
            }
            setEntryModalOpen(false);
            await loadData();
        } catch (err: any) {
            showToast('error', err?.message || 'Failed to save payment entry');
        } finally {
            setSavingEntry(false);
        }
    };

    // Handlers: Pay / Mark Done
    const openPayModal = (entry: VendorPaymentEntry) => {
        setPayModalEntry(entry);
        setPayAmount(String(entry.balanceDue || 0));
        setPayAccount(entry.preferredAccount || 'CURRENT_GST');
        setPayDate(todayYmd());
        setPayRef('');
        setPayNotes('');
        setPayDeductCashbook(false);
    };

    const handleRecordPay = async (ev: React.FormEvent) => {
        ev.preventDefault();
        if (!payModalEntry) return;
        const amt = parseFloat(payAmount) || 0;
        if (amt <= 0) {
            showToast('error', 'Enter payment amount greater than ₹0.');
            return;
        }
        setSavingPay(true);
        try {
            const updated = await InventoryService.recordVendorInstallment({
                entryId: payModalEntry.id,
                amount: amt,
                account: payAccount,
                date: payDate || todayYmd(),
                referenceNo: payRef.trim() || undefined,
                notes: payNotes.trim() || undefined,
                deductFromCashbook: payDeductCashbook
            });
            setPayModalEntry(null);
            await loadData();
            if (updated?.status === 'PAID') {
                showToast('success', `Marked "${updated.vendorName}" payment done via ${getAccountLabel(payAccount)}.`);
            } else {
                showToast('success', `Recorded partial payment of ${formatInr(amt)} via ${getAccountLabel(payAccount)}.`);
            }
        } catch (err: any) {
            showToast('error', err?.message || 'Could not record payment');
        } finally {
            setSavingPay(false);
        }
    };

    const handleMoveScheduledToDueNow = async (entry: VendorPaymentEntry) => {
        await InventoryService.updateVendorPaymentEntry(entry.id, { status: 'TO_BE_DONE' });
        await loadData();
        showToast('success', `"${entry.vendorName}" moved to Payments To Be Done.`);
    };

    const handleConfirmDelete = async () => {
        if (!confirmDelete) return;
        try {
            if (confirmDelete.type === 'ENTRY') {
                await InventoryService.deleteVendorPaymentEntry(confirmDelete.id);
            } else if (confirmDelete.type === 'VENDOR') {
                await InventoryService.deletePaymentVendor(confirmDelete.id);
            } else if (confirmDelete.type === 'INSTALLMENT' && confirmDelete.parentId) {
                await InventoryService.deleteVendorInstallment(confirmDelete.parentId, confirmDelete.id);
            }
            showToast('success', `Deleted "${confirmDelete.label}"`);
            setConfirmDelete(null);
            await loadData();
        } catch (err: any) {
            showToast('error', err?.message || 'Delete failed');
        }
    };

    // Pending List printable / WhatsApp copy text
    const pendingListText = useMemo(() => {
        const lines: string[] = [
            `*PAYMENTS TO BE DONE LIST (${formatDateShort(todayYmd())})*`,
            `Total Pending: ${formatInr(pendingEntries.reduce((s, e) => s + (e.balanceDue || 0), 0))} (${pendingEntries.length} items)`,
            ''
        ];

        const byAccount: Record<VendorPaymentAccount, VendorPaymentEntry[]> = {
            CURRENT_GST: pendingEntries.filter(e => e.preferredAccount === 'CURRENT_GST'),
            SAVINGS_ACCOUNT: pendingEntries.filter(e => e.preferredAccount === 'SAVINGS_ACCOUNT'),
            CASH: pendingEntries.filter(e => e.preferredAccount === 'CASH')
        };

        (['CURRENT_GST', 'SAVINGS_ACCOUNT', 'CASH'] as VendorPaymentAccount[]).forEach(acc => {
            const list = byAccount[acc];
            if (list.length === 0) return;
            const accTotal = list.reduce((s, e) => s + (e.balanceDue || 0), 0);
            lines.push(`*${getAccountLabel(acc).toUpperCase()} — ${formatInr(accTotal)}*`);
            list.forEach((item, idx) => {
                lines.push(
                    `${idx + 1}. ${item.vendorName} (${getCategoryShort(item.category)}) — ${formatInr(item.balanceDue)} | ${item.workDescription}${item.billNumber ? ` [Bill #${item.billNumber}]` : ''}${item.dueDate ? ` (Due: ${formatDateShort(item.dueDate)})` : ''}`
                );
            });
            lines.push('');
        });

        return lines.join('\n').trim();
    }, [pendingEntries]);

    if (loading) {
        return (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-slate-500 text-sm font-medium">
                Loading vendor payments...
            </div>
        );
    }

    return (
        <div className="space-y-5 pb-12">
            {/* Toast */}
            {toast && (
                <div
                    className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl border shadow-lg text-sm font-bold flex items-center gap-2.5 ${
                        toast.type === 'success'
                            ? 'bg-emerald-950 text-white border-emerald-700'
                            : 'bg-red-900 text-white border-red-700'
                    }`}
                >
                    {toast.type === 'success' ? <CheckCircle2 size={17} /> : <AlertTriangle size={17} />}
                    <span>{toast.text}</span>
                </div>
            )}

            {/* Top Header & Primary Actions */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 print:hidden">
                <div>
                    <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                        Vendor Payments &amp; Account Tracker
                    </h2>
                    <p className="text-sm text-slate-500 mt-0.5">
                        Track lamination, box, sticker, printer &amp; supplier payments across Current Account (GST), Savings Account, and Cash.
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                    <button
                        type="button"
                        onClick={() => {
                            setViewMode('TO_BE_DONE');
                            setPendingSubFilter('ALL_NOT_DONE');
                            setPendingListOpen(true);
                        }}
                        className="px-4 py-2.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-lg text-sm font-bold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                        <ClipboardList size={17} />
                        <span>Get Pending List ({summaryStats.toBeDoneCount})</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => openAddVendorModal()}
                        className="px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 rounded-lg text-sm font-bold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                        <Users size={16} />
                        <span>+ Add Person / Vendor</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => openAddEntryModal({ status: viewMode === 'WILL_BE_DOING' ? 'SCHEDULED' : viewMode === 'HAVE_DONE' ? 'PAID' : 'TO_BE_DONE' })}
                        className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-sm font-bold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                        <Plus size={17} />
                        <span>Add Payment Entry</span>
                    </button>
                </div>
            </div>

            {/* 4-Column Interactive Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 print:hidden">
                {/* 1. To Be Done (Not Yet Done) */}
                <button
                    type="button"
                    onClick={() => {
                        setViewMode('TO_BE_DONE');
                        setPendingSubFilter('ALL_NOT_DONE');
                    }}
                    className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                        viewMode === 'TO_BE_DONE'
                            ? 'bg-rose-50/70 border-rose-400 ring-2 ring-rose-200'
                            : 'bg-white border-slate-200 hover:border-rose-300'
                    }`}
                >
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-rose-700 flex items-center gap-1.5">
                            <Clock size={14} /> Payments To Be Done
                        </span>
                        <span className="text-xs font-mono tabular-nums font-bold text-slate-500">
                            {summaryStats.toBeDoneCount} pending
                        </span>
                    </div>
                    <div className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 mt-1.5">
                        {formatInr(summaryStats.toBeDoneTotal)}
                    </div>
                    <div className="mt-2 pt-2 border-t border-slate-200/70 text-[11px] font-medium text-slate-600 flex items-center justify-between gap-1 font-mono tabular-nums">
                        <span>GST: {formatInr(summaryStats.pendingByAccount.CURRENT_GST)}</span>
                        <span aria-hidden="true">·</span>
                        <span>Sav: {formatInr(summaryStats.pendingByAccount.SAVINGS_ACCOUNT)}</span>
                        <span aria-hidden="true">·</span>
                        <span>Cash: {formatInr(summaryStats.pendingByAccount.CASH)}</span>
                    </div>
                </button>

                {/* 2. Will Be Doing (Scheduled) */}
                <button
                    type="button"
                    onClick={() => setViewMode('WILL_BE_DOING')}
                    className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                        viewMode === 'WILL_BE_DOING'
                            ? 'bg-amber-50/70 border-amber-400 ring-2 ring-amber-200'
                            : 'bg-white border-slate-200 hover:border-amber-300'
                    }`}
                >
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-amber-800 flex items-center gap-1.5">
                            <CalendarClock size={14} /> Will Be Doing (Planned)
                        </span>
                        <span className="text-xs font-mono tabular-nums font-bold text-slate-500">
                            {summaryStats.scheduledCount} planned
                        </span>
                    </div>
                    <div className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 mt-1.5">
                        {formatInr(summaryStats.scheduledTotal)}
                    </div>
                    <div className="mt-2 pt-2 border-t border-slate-200/70 text-[11px] font-medium text-slate-500 flex items-center justify-between">
                        <span>Upcoming scheduled payouts</span>
                        <ArrowUpRight size={13} />
                    </div>
                </button>

                {/* 3. Have Done (Completed) */}
                <button
                    type="button"
                    onClick={() => setViewMode('HAVE_DONE')}
                    className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                        viewMode === 'HAVE_DONE'
                            ? 'bg-emerald-50/70 border-emerald-400 ring-2 ring-emerald-200'
                            : 'bg-white border-slate-200 hover:border-emerald-300'
                    }`}
                >
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-emerald-800 flex items-center gap-1.5">
                            <CheckCircle2 size={14} /> Have Done (Paid)
                        </span>
                        <span className="text-xs font-mono tabular-nums font-bold text-slate-500">
                            {summaryStats.paidEntriesCount} settled
                        </span>
                    </div>
                    <div className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 mt-1.5">
                        {formatInr(summaryStats.haveDoneTotal)}
                    </div>
                    <div className="mt-2 pt-2 border-t border-slate-200/70 text-[11px] font-medium text-slate-600 flex items-center justify-between gap-1 font-mono tabular-nums">
                        <span>GST: {formatInr(summaryStats.paidByAccount.CURRENT_GST)}</span>
                        <span aria-hidden="true">·</span>
                        <span>Sav: {formatInr(summaryStats.paidByAccount.SAVINGS_ACCOUNT)}</span>
                        <span aria-hidden="true">·</span>
                        <span>Cash: {formatInr(summaryStats.paidByAccount.CASH)}</span>
                    </div>
                </button>

                {/* 4. Persons / Vendors */}
                <button
                    type="button"
                    onClick={() => setViewMode('VENDORS')}
                    className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                        viewMode === 'VENDORS'
                            ? 'bg-indigo-50/70 border-indigo-400 ring-2 ring-indigo-200'
                            : 'bg-white border-slate-200 hover:border-indigo-300'
                    }`}
                >
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-indigo-800 flex items-center gap-1.5">
                            <Users size={14} /> Persons &amp; Vendors
                        </span>
                        <span className="text-xs font-mono tabular-nums font-bold text-slate-500">
                            {vendors.length} saved
                        </span>
                    </div>
                    <div className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 mt-1.5">
                        {vendors.length}
                    </div>
                    <div className="mt-2 pt-2 border-t border-slate-200/70 text-[11px] font-medium text-slate-500 flex items-center justify-between">
                        <span>Lamination, Box, Sticker, Printer</span>
                        <ArrowUpRight size={13} />
                    </div>
                </button>
            </div>

            {/* Filter & Search Bar */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 print:hidden">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    {/* Segmented View Tabs */}
                    <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
                        <button
                            type="button"
                            onClick={() => setViewMode('TO_BE_DONE')}
                            className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                viewMode === 'TO_BE_DONE'
                                    ? 'bg-white text-slate-900 shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            To Be Done / Not Yet Done ({summaryStats.toBeDoneCount})
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewMode('WILL_BE_DOING')}
                            className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                viewMode === 'WILL_BE_DOING'
                                    ? 'bg-white text-slate-900 shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            Will Be Doing ({summaryStats.scheduledCount})
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewMode('HAVE_DONE')}
                            className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                viewMode === 'HAVE_DONE'
                                    ? 'bg-white text-slate-900 shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            Have Done (Paid Log)
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewMode('VENDORS')}
                            className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                viewMode === 'VENDORS'
                                    ? 'bg-white text-slate-900 shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            Vendors / Persons ({vendors.length})
                        </button>
                    </div>

                    {/* Search & Filters */}
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="relative flex-1 min-w-[200px]">
                            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={e => setSearchQuery(e.target.value)}
                                placeholder="Search person, work, bill no..."
                                className="w-full pl-9 pr-7 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold focus:bg-white focus:border-slate-400 outline-none"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery('')}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                                >
                                    <X size={13} />
                                </button>
                            )}
                        </div>

                        <select
                            value={categoryFilter}
                            onChange={e => setCategoryFilter(e.target.value as 'ALL' | VendorCategory)}
                            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-700 focus:bg-white outline-none"
                        >
                            <option value="ALL">All Vendor Types</option>
                            {VENDOR_CATEGORIES.map(c => (
                                <option key={c.id} value={c.id}>
                                    {c.label}
                                </option>
                            ))}
                        </select>

                        {viewMode !== 'VENDORS' && (
                            <select
                                value={accountFilter}
                                onChange={e => setAccountFilter(e.target.value as 'ALL' | VendorPaymentAccount)}
                                className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-700 focus:bg-white outline-none"
                            >
                                <option value="ALL">All Accounts (GST / Sav / Cash)</option>
                                {PAYMENT_ACCOUNTS.map(a => (
                                    <option key={a.id} value={a.id}>
                                        {a.label}
                                    </option>
                                ))}
                            </select>
                        )}
                    </div>
                </div>

                {/* Sub-bar for TO_BE_DONE: sub-filter + clickable account breakdown */}
                {viewMode === 'TO_BE_DONE' && (
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
                        <div className="flex flex-wrap items-center gap-1.5">
                            {(
                                [
                                    { id: 'ALL_NOT_DONE', label: 'All Not Yet Done' },
                                    { id: 'DUE_NOW', label: 'To Be Done Now' },
                                    { id: 'PARTIAL', label: 'Partially Paid' },
                                    { id: 'SCHEDULED', label: 'Planned / Upcoming' }
                                ] as { id: PendingSubFilter; label: string }[]
                            ).map(btn => (
                                <button
                                    key={btn.id}
                                    type="button"
                                    onClick={() => setPendingSubFilter(btn.id)}
                                    className={`px-2.5 py-1 rounded-md text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                                        pendingSubFilter === btn.id
                                            ? 'bg-slate-900 text-white border-slate-900'
                                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                                    }`}
                                >
                                    {btn.label}
                                </button>
                            ))}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="text-slate-500 font-medium">Filter by source:</span>
                            {PAYMENT_ACCOUNTS.map(acc => {
                                const isActive = accountFilter === acc.id;
                                return (
                                    <button
                                        key={acc.id}
                                        type="button"
                                        onClick={() => setAccountFilter(isActive ? 'ALL' : acc.id)}
                                        className={`px-2.5 py-1 rounded-md border font-mono tabular-nums font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                            isActive
                                                ? 'bg-slate-900 text-white border-slate-900'
                                                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                                        }`}
                                    >
                                        {acc.shortLabel}: {formatInr(summaryStats.pendingByAccount[acc.id])}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* Date range filter for HAVE_DONE */}
                {viewMode === 'HAVE_DONE' && (
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-slate-600">Date Range:</span>
                            <input
                                type="date"
                                value={dateFrom}
                                onChange={e => setDateFrom(e.target.value)}
                                className="px-2.5 py-1 border border-slate-200 rounded-md font-mono"
                            />
                            <span className="text-slate-400">to</span>
                            <input
                                type="date"
                                value={dateTo}
                                onChange={e => setDateTo(e.target.value)}
                                className="px-2.5 py-1 border border-slate-200 rounded-md font-mono"
                            />
                            {(dateFrom || dateTo) && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setDateFrom('');
                                        setDateTo('');
                                    }}
                                    className="text-slate-500 hover:text-slate-900 font-bold underline cursor-pointer"
                                >
                                    Clear Dates
                                </button>
                            )}
                        </div>
                        <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums font-bold text-slate-700">
                            <span>Current A/c (GST): {formatInr(filteredPaidTotalsByAccount.CURRENT_GST)}</span>
                            <span aria-hidden="true">·</span>
                            <span>Savings A/c: {formatInr(filteredPaidTotalsByAccount.SAVINGS_ACCOUNT)}</span>
                            <span aria-hidden="true">·</span>
                            <span>Cash: {formatInr(filteredPaidTotalsByAccount.CASH)}</span>
                        </div>
                    </div>
                )}
            </div>

            {/* MAIN CONTENT: TO_BE_DONE or WILL_BE_DOING */}
            {(viewMode === 'TO_BE_DONE' || viewMode === 'WILL_BE_DOING') && (() => {
                const list = viewMode === 'TO_BE_DONE' ? pendingEntries : scheduledEntries;
                const totalBalance = list.reduce((s, e) => s + (e.balanceDue || 0), 0);

                return (
                    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
                            <div>
                                <h3 className="text-sm font-bold text-slate-900">
                                    {viewMode === 'TO_BE_DONE'
                                        ? 'Payments To Be Done & Not Yet Done'
                                        : 'Will Be Doing — Planned Upcoming Payments'}
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    {list.length} entries <span aria-hidden="true">·</span> Total Remaining:{' '}
                                    <span className="font-mono tabular-nums font-bold text-slate-900">
                                        {formatInr(totalBalance)}
                                    </span>
                                </p>
                            </div>
                            <div className="flex items-center gap-2">
                                {viewMode === 'TO_BE_DONE' && list.length > 0 && (
                                    <button
                                        type="button"
                                        onClick={() => setPendingListOpen(true)}
                                        className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold text-slate-700 flex items-center gap-1.5 cursor-pointer"
                                    >
                                        <Printer size={14} /> Print / Copy To-Do List
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={() => openAddEntryModal({ status: viewMode === 'WILL_BE_DOING' ? 'SCHEDULED' : 'TO_BE_DONE' })}
                                    className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                                >
                                    <Plus size={14} /> {viewMode === 'WILL_BE_DOING' ? 'Add Planned Payment' : 'Add Payment To Be Done'}
                                </button>
                            </div>
                        </div>

                        {list.length === 0 ? (
                            <div className="p-10 text-center space-y-3">
                                <div className="w-11 h-11 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
                                    <CheckCircle2 size={22} />
                                </div>
                                <div className="text-sm font-bold text-slate-900">
                                    {viewMode === 'TO_BE_DONE'
                                        ? 'No unpaid vendor payments matching these filters'
                                        : 'No planned future payments yet'}
                                </div>
                                <p className="text-xs text-slate-500 max-w-md mx-auto">
                                    {viewMode === 'TO_BE_DONE'
                                        ? 'Add bills or work amounts owed to your Lamination Person, Box Person, Sticker Person, Printer, or Supplier to track pending payments.'
                                        : 'Add upcoming payments you plan to make soon and mark them as Will Be Doing.'}
                                </p>
                                <button
                                    type="button"
                                    onClick={() => openAddEntryModal({ status: viewMode === 'WILL_BE_DOING' ? 'SCHEDULED' : 'TO_BE_DONE' })}
                                    className="px-4 py-2 bg-slate-900 text-white text-xs font-bold rounded-lg hover:bg-slate-800 cursor-pointer"
                                >
                                    + Add Payment Entry
                                </button>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500 bg-slate-50/40">
                                            <th className="py-2.5 px-4">Person / Vendor</th>
                                            <th className="py-2.5 px-4">Work / Bill Details</th>
                                            <th className="py-2.5 px-4">Due Date</th>
                                            <th className="py-2.5 px-4">Account Source</th>
                                            <th className="py-2.5 px-4 text-right">Total / Paid</th>
                                            <th className="py-2.5 px-4 text-right">Remaining</th>
                                            <th className="py-2.5 px-4">Status</th>
                                            <th className="py-2.5 px-4 text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-xs">
                                        {list.map(entry => {
                                            const diff = daysDiffFromToday(entry.dueDate);
                                            const isOverdue = diff !== null && diff > 0;
                                            const isDueToday = diff === 0;
                                            return (
                                                <tr key={entry.id} className="hover:bg-slate-50/80 transition-colors">
                                                    <td className="py-3 px-4 align-top">
                                                        <div className="font-bold text-slate-900 text-sm">{entry.vendorName}</div>
                                                        <div className="text-[11px] text-slate-500 mt-0.5">
                                                            {getCategoryLabel(entry.category)}
                                                        </div>
                                                    </td>
                                                    <td className="py-3 px-4 align-top">
                                                        <div className="font-semibold text-slate-800">{entry.workDescription}</div>
                                                        <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-2">
                                                            <span>Bill Date: {formatDateShort(entry.billDate)}</span>
                                                            {entry.billNumber && (
                                                                <>
                                                                    <span aria-hidden="true">·</span>
                                                                    <span className="font-mono">#{entry.billNumber}</span>
                                                                </>
                                                            )}
                                                            {entry.gstBill && (
                                                                <>
                                                                    <span aria-hidden="true">·</span>
                                                                    <span className="font-bold text-indigo-700">GST Bill</span>
                                                                </>
                                                            )}
                                                        </div>
                                                        {entry.notes && (
                                                            <div className="text-[11px] text-slate-400 mt-0.5 italic">{entry.notes}</div>
                                                        )}
                                                    </td>
                                                    <td className="py-3 px-4 align-top whitespace-nowrap">
                                                        {entry.dueDate ? (
                                                            <div>
                                                                <div className="font-mono tabular-nums font-semibold text-slate-800">
                                                                    {formatDateShort(entry.dueDate)}
                                                                </div>
                                                                {isOverdue && (
                                                                    <div className="text-[11px] font-bold text-red-600 mt-0.5">
                                                                        Overdue {diff}d
                                                                    </div>
                                                                )}
                                                                {isDueToday && (
                                                                    <div className="text-[11px] font-bold text-amber-700 mt-0.5">
                                                                        Due Today
                                                                    </div>
                                                                )}
                                                                {diff !== null && diff < 0 && (
                                                                    <div className="text-[11px] text-slate-500 mt-0.5">
                                                                        In {Math.abs(diff)}d
                                                                    </div>
                                                                )}
                                                            </div>
                                                        ) : (
                                                            <span className="text-slate-400">No due date</span>
                                                        )}
                                                    </td>
                                                    <td className="py-3 px-4 align-top whitespace-nowrap">
                                                        <div className="inline-flex items-center gap-1.5 font-bold text-slate-800">
                                                            {entry.preferredAccount === 'CURRENT_GST' && <Landmark size={13} className="text-indigo-600" />}
                                                            {entry.preferredAccount === 'SAVINGS_ACCOUNT' && <Wallet size={13} className="text-sky-600" />}
                                                            {entry.preferredAccount === 'CASH' && <Banknote size={13} className="text-emerald-600" />}
                                                            <span>{getAccountLabel(entry.preferredAccount)}</span>
                                                        </div>
                                                    </td>
                                                    <td className="py-3 px-4 align-top text-right font-mono tabular-nums whitespace-nowrap">
                                                        <div className="font-semibold text-slate-700">{formatInr(entry.totalAmount)}</div>
                                                        {entry.amountPaid > 0 && (
                                                            <div className="text-[11px] text-emerald-700 font-bold">
                                                                Paid {formatInr(entry.amountPaid)}
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="py-3 px-4 align-top text-right font-mono tabular-nums whitespace-nowrap">
                                                        <span className="text-sm font-extrabold text-rose-700">
                                                            {formatInr(entry.balanceDue)}
                                                        </span>
                                                    </td>
                                                    <td className="py-3 px-4 align-top whitespace-nowrap">
                                                        {entry.status === 'SCHEDULED' && (
                                                            <span className="inline-flex items-center gap-1 text-amber-800 font-bold">
                                                                <CalendarClock size={13} /> Will Be Doing
                                                            </span>
                                                        )}
                                                        {entry.status === 'PARTIAL' && (
                                                            <span className="inline-flex items-center gap-1 text-sky-700 font-bold">
                                                                <Clock size={13} /> Partial Paid
                                                            </span>
                                                        )}
                                                        {entry.status === 'TO_BE_DONE' && (
                                                            <span className="inline-flex items-center gap-1 text-rose-700 font-bold">
                                                                <Clock size={13} /> To Be Done
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                                                        <div className="inline-flex items-center justify-end gap-1.5">
                                                            {entry.status === 'SCHEDULED' && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleMoveScheduledToDueNow(entry)}
                                                                    className="px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-md font-bold text-[11px] cursor-pointer"
                                                                >
                                                                    Due Now
                                                                </button>
                                                            )}
                                                            <button
                                                                type="button"
                                                                onClick={() => openPayModal(entry)}
                                                                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                                                            >
                                                                <Check size={13} /> Pay / Done
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => openAddEntryModal({ entryToEdit: entry })}
                                                                className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md cursor-pointer"
                                                                title="Edit Entry"
                                                            >
                                                                <Edit2 size={14} />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    setConfirmDelete({
                                                                        type: 'ENTRY',
                                                                        id: entry.id,
                                                                        label: `${entry.vendorName} (${formatInr(entry.totalAmount)})`
                                                                    })
                                                                }
                                                                className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md cursor-pointer"
                                                                title="Delete Entry"
                                                            >
                                                                <Trash2 size={14} />
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                );
            })()}

            {/* HAVE DONE (PAID HISTORY) */}
            {viewMode === 'HAVE_DONE' && (
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                    <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
                        <div>
                            <h3 className="text-sm font-bold text-slate-900">Have Done — Completed Vendor Payments</h3>
                            <p className="text-xs text-slate-500 mt-0.5">
                                {completedPaymentRows.length} payments <span aria-hidden="true">·</span> Total Paid:{' '}
                                <span className="font-mono tabular-nums font-bold text-emerald-700">
                                    {formatInr(completedPaymentRows.reduce((s, r) => s + r.amount, 0))}
                                </span>
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => openAddEntryModal({ status: 'PAID' })}
                            className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                            <Plus size={14} /> Log Already Paid Entry
                        </button>
                    </div>

                    {completedPaymentRows.length === 0 ? (
                        <div className="p-10 text-center space-y-2">
                            <div className="text-sm font-bold text-slate-900">No completed vendor payments recorded</div>
                            <p className="text-xs text-slate-500">
                                Payments marked done from the To Be Done list or logged directly as already paid appear here with account details.
                            </p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500 bg-slate-50/40">
                                        <th className="py-2.5 px-4">Paid Date</th>
                                        <th className="py-2.5 px-4">Person / Vendor</th>
                                        <th className="py-2.5 px-4">Work / Bill Details</th>
                                        <th className="py-2.5 px-4">Paid From Account</th>
                                        <th className="py-2.5 px-4">UTR / Ref &amp; Notes</th>
                                        <th className="py-2.5 px-4 text-right">Amount Paid</th>
                                        <th className="py-2.5 px-4 text-right">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-xs">
                                    {completedPaymentRows.map(row => (
                                        <tr key={row.id} className="hover:bg-slate-50/80 transition-colors">
                                            <td className="py-3 px-4 font-mono tabular-nums font-semibold text-slate-700 whitespace-nowrap">
                                                {formatDateShort(row.date)}
                                            </td>
                                            <td className="py-3 px-4">
                                                <div className="font-bold text-slate-900">{row.vendorName}</div>
                                                <div className="text-[11px] text-slate-500">{getCategoryLabel(row.category)}</div>
                                            </td>
                                            <td className="py-3 px-4">
                                                <div className="font-semibold text-slate-800">{row.workDescription}</div>
                                                <div className="text-[11px] text-slate-500">
                                                    {row.billNumber ? `Bill #${row.billNumber}` : 'No bill no.'}
                                                    {row.gstBill ? ' · GST Bill' : ''}
                                                    {row.entryStatus === 'PARTIAL' ? ' · Partial settlement' : ''}
                                                </div>
                                            </td>
                                            <td className="py-3 px-4 whitespace-nowrap">
                                                <span className="inline-flex items-center gap-1.5 font-bold text-slate-800">
                                                    {row.account === 'CURRENT_GST' && <Landmark size={13} className="text-indigo-600" />}
                                                    {row.account === 'SAVINGS_ACCOUNT' && <Wallet size={13} className="text-sky-600" />}
                                                    {row.account === 'CASH' && <Banknote size={13} className="text-emerald-600" />}
                                                    {getAccountLabel(row.account)}
                                                </span>
                                            </td>
                                            <td className="py-3 px-4 text-slate-600">
                                                {row.referenceNo && <div className="font-mono font-semibold text-slate-800">{row.referenceNo}</div>}
                                                {row.notes && <div className="text-[11px] text-slate-500">{row.notes}</div>}
                                                {!row.referenceNo && !row.notes && <span className="text-slate-400">—</span>}
                                            </td>
                                            <td className="py-3 px-4 text-right font-mono tabular-nums font-extrabold text-emerald-700 whitespace-nowrap">
                                                {formatInr(row.amount)}
                                            </td>
                                            <td className="py-3 px-4 text-right whitespace-nowrap">
                                                {row.isInstallment ? (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setConfirmDelete({
                                                                type: 'INSTALLMENT',
                                                                id: row.id,
                                                                parentId: row.entryId,
                                                                label: `${row.vendorName} payment ${formatInr(row.amount)}`
                                                            })
                                                        }
                                                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md cursor-pointer"
                                                        title="Undo / Delete this payment record"
                                                    >
                                                        <Trash2 size={14} />
                                                    </button>
                                                ) : (
                                                    <span className="text-slate-300">—</span>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}

            {/* VENDORS / PERSONS DIRECTORY + PERSON LEDGER */}
            {viewMode === 'VENDORS' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                    {/* Left: Vendors list */}
                    <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
                        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
                            <span className="text-xs font-bold uppercase text-slate-600">
                                Saved Persons &amp; Vendors ({vendorSummaries.length})
                            </span>
                            <button
                                type="button"
                                onClick={() => openAddVendorModal()}
                                className="px-2.5 py-1 bg-slate-900 text-white rounded-md text-xs font-bold hover:bg-slate-800 cursor-pointer"
                            >
                                + Add Person
                            </button>
                        </div>
                        {vendorSummaries.length === 0 ? (
                            <div className="p-8 text-center space-y-2">
                                <div className="text-sm font-bold text-slate-800">No vendors added yet</div>
                                <p className="text-xs text-slate-500">
                                    Add your Lamination Person, Box Person, Sticker Person, Printer, or Paper Supplier.
                                </p>
                            </div>
                        ) : (
                            <div className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
                                {vendorSummaries.map(item => {
                                    const isSelected = activeVendorSummary?.vendor.id === item.vendor.id;
                                    return (
                                        <button
                                            key={item.vendor.id}
                                            type="button"
                                            onClick={() => setSelectedVendorId(item.vendor.id)}
                                            className={`w-full text-left px-4 py-3 transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                                                isSelected ? 'bg-slate-100' : 'hover:bg-slate-50'
                                            }`}
                                        >
                                            <div className="min-w-0">
                                                <div className="font-bold text-sm text-slate-900 truncate">{item.vendor.name}</div>
                                                <div className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                                                    <span>{getCategoryLabel(item.vendor.category)}</span>
                                                    {item.vendor.defaultAccount && (
                                                        <>
                                                            <span aria-hidden="true">·</span>
                                                            <span>{getAccountLabel(item.vendor.defaultAccount)}</span>
                                                        </>
                                                    )}
                                                </div>
                                            </div>
                                            <div className="text-right shrink-0 font-mono tabular-nums">
                                                {item.pending > 0 ? (
                                                    <div className="text-sm font-extrabold text-rose-700">{formatInr(item.pending)}</div>
                                                ) : (
                                                    <div className="text-xs font-bold text-emerald-700">All Clear</div>
                                                )}
                                                <div className="text-[11px] text-slate-400">Paid {formatInr(item.paid)}</div>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* Right: Selected Vendor Ledger */}
                    <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
                        {!activeVendorSummary ? (
                            <div className="p-10 text-center text-sm text-slate-500">
                                Select a vendor on the left or add a new person to view their payments.
                            </div>
                        ) : (
                            <div>
                                <div className="p-5 border-b border-slate-200 flex flex-wrap items-start justify-between gap-3 bg-slate-50/50">
                                    <div>
                                        <h3 className="text-lg font-bold text-slate-900">{activeVendorSummary.vendor.name}</h3>
                                        <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-2">
                                            <span>{getCategoryLabel(activeVendorSummary.vendor.category)}</span>
                                            {activeVendorSummary.vendor.phone && (
                                                <>
                                                    <span aria-hidden="true">·</span>
                                                    <span className="font-mono flex items-center gap-1">
                                                        <Phone size={11} /> {activeVendorSummary.vendor.phone}
                                                    </span>
                                                </>
                                            )}
                                            {activeVendorSummary.vendor.defaultAccount && (
                                                <>
                                                    <span aria-hidden="true">·</span>
                                                    <span>Default: {getAccountLabel(activeVendorSummary.vendor.defaultAccount)}</span>
                                                </>
                                            )}
                                        </div>
                                        {(activeVendorSummary.vendor.gstNumber || activeVendorSummary.vendor.upiOrBankDetails) && (
                                            <div className="text-[11px] text-slate-500 font-mono mt-1">
                                                {activeVendorSummary.vendor.gstNumber && `GSTIN: ${activeVendorSummary.vendor.gstNumber} `}
                                                {activeVendorSummary.vendor.upiOrBankDetails && `· ${activeVendorSummary.vendor.upiOrBankDetails}`}
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => openAddEntryModal({ vendor: activeVendorSummary.vendor, status: 'TO_BE_DONE' })}
                                            className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold cursor-pointer"
                                        >
                                            + Add Payment
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => openAddVendorModal(activeVendorSummary.vendor)}
                                            className="p-1.5 border border-slate-300 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
                                            title="Edit Vendor"
                                        >
                                            <Edit2 size={14} />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setConfirmDelete({
                                                    type: 'VENDOR',
                                                    id: activeVendorSummary.vendor.id,
                                                    label: activeVendorSummary.vendor.name
                                                })
                                            }
                                            className="p-1.5 border border-slate-300 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                                            title="Delete Vendor"
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                    </div>
                                </div>

                                <div className="grid grid-cols-3 border-b border-slate-200 divide-x divide-slate-200 text-center py-3">
                                    <div>
                                        <div className="text-[11px] font-bold text-slate-500">To Be Done</div>
                                        <div className="text-base font-extrabold font-mono tabular-nums text-rose-700 mt-0.5">
                                            {formatInr(activeVendorSummary.pending)}
                                        </div>
                                    </div>
                                    <div>
                                        <div className="text-[11px] font-bold text-slate-500">Total Paid</div>
                                        <div className="text-base font-extrabold font-mono tabular-nums text-emerald-700 mt-0.5">
                                            {formatInr(activeVendorSummary.paid)}
                                        </div>
                                    </div>
                                    <div>
                                        <div className="text-[11px] font-bold text-slate-500">Total Bills / Entries</div>
                                        <div className="text-base font-extrabold font-mono tabular-nums text-slate-900 mt-0.5">
                                            {activeVendorSummary.entries.length}
                                        </div>
                                    </div>
                                </div>

                                {activeVendorSummary.entries.length === 0 ? (
                                    <div className="p-8 text-center text-xs text-slate-500">
                                        No payment entries for {activeVendorSummary.vendor.name} yet. Click "+ Add Payment" above.
                                    </div>
                                ) : (
                                    <div className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto">
                                        {activeVendorSummary.entries
                                            .slice()
                                            .sort((a, b) => b.billDate.localeCompare(a.billDate))
                                            .map(entry => (
                                                <div key={entry.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                                                    <div>
                                                        <div className="font-bold text-sm text-slate-900">{entry.workDescription}</div>
                                                        <div className="text-[11px] text-slate-500 mt-0.5">
                                                            {formatDateShort(entry.billDate)}
                                                            {entry.billNumber ? ` · #${entry.billNumber}` : ''}
                                                            {' · '}
                                                            {getAccountLabel(entry.preferredAccount)}
                                                            {entry.dueDate ? ` · Due ${formatDateShort(entry.dueDate)}` : ''}
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-3 font-mono tabular-nums">
                                                        <div className="text-right">
                                                            <div className="text-xs font-bold text-slate-700">{formatInr(entry.totalAmount)}</div>
                                                            {entry.balanceDue > 0 ? (
                                                                <div className="text-xs font-extrabold text-rose-700">
                                                                    Due {formatInr(entry.balanceDue)}
                                                                </div>
                                                            ) : (
                                                                <div className="text-[11px] font-bold text-emerald-700">Paid Done</div>
                                                            )}
                                                        </div>
                                                        {entry.balanceDue > 0 && (
                                                            <button
                                                                type="button"
                                                                onClick={() => openPayModal(entry)}
                                                                className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-[11px] font-bold font-sans cursor-pointer"
                                                            >
                                                                Pay
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            ))}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* MODAL: PENDING TO-DO LIST SHEET (PRINT & WHATSAPP COPY) */}
            {pendingListOpen && (
                <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
                    <div className="bg-white rounded-xl w-full max-w-3xl border border-slate-200 shadow-2xl overflow-hidden my-6 print:shadow-none print:border-0 print:max-w-none print:my-0">
                        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50 print:bg-white">
                            <div>
                                <h3 className="text-lg font-bold text-slate-900">Payments To Be Done — Pending Checklist</h3>
                                <p className="text-xs text-slate-500">
                                    Generated {formatDateShort(todayYmd())} <span aria-hidden="true">·</span> {pendingEntries.length} unpaid entries <span aria-hidden="true">·</span> Total:{' '}
                                    <span className="font-mono font-bold text-slate-900">
                                        {formatInr(pendingEntries.reduce((s, e) => s + (e.balanceDue || 0), 0))}
                                    </span>
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setPendingListOpen(false)}
                                className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-500 print:hidden cursor-pointer"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="p-6 space-y-5 max-h-[68vh] overflow-y-auto print:max-h-none print:overflow-visible">
                            {pendingEntries.length === 0 ? (
                                <div className="text-center py-8 text-sm text-slate-500 font-medium">
                                    All vendor payments are settled. Nothing pending right now.
                                </div>
                            ) : (
                                (['CURRENT_GST', 'SAVINGS_ACCOUNT', 'CASH'] as VendorPaymentAccount[]).map(acc => {
                                    const accList = pendingEntries.filter(e => e.preferredAccount === acc);
                                    if (accList.length === 0) return null;
                                    const accTotal = accList.reduce((s, e) => s + (e.balanceDue || 0), 0);
                                    return (
                                        <div key={acc} className="border border-slate-200 rounded-lg overflow-hidden">
                                            <div className="px-4 py-2.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between text-xs font-bold text-slate-900">
                                                <span>{getAccountLabel(acc)}</span>
                                                <span className="font-mono tabular-nums">{formatInr(accTotal)} ({accList.length})</span>
                                            </div>
                                            <div className="divide-y divide-slate-100">
                                                {accList.map((item, idx) => (
                                                    <div key={item.id} className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
                                                        <div className="min-w-0">
                                                            <div className="font-bold text-slate-900">
                                                                {idx + 1}. {item.vendorName}{' '}
                                                                <span className="font-normal text-slate-500">({getCategoryShort(item.category)})</span>
                                                            </div>
                                                            <div className="text-[11px] text-slate-500">
                                                                {item.workDescription}
                                                                {item.billNumber ? ` · Bill #${item.billNumber}` : ''}
                                                                {item.dueDate ? ` · Due ${formatDateShort(item.dueDate)}` : ''}
                                                                {item.gstBill ? ' · GST Bill' : ''}
                                                            </div>
                                                        </div>
                                                        <div className="flex items-center gap-3 shrink-0">
                                                            <span className="font-mono tabular-nums font-extrabold text-sm text-rose-700">
                                                                {formatInr(item.balanceDue)}
                                                            </span>
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setPendingListOpen(false);
                                                                    openPayModal(item);
                                                                }}
                                                                className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[11px] font-bold print:hidden cursor-pointer"
                                                            >
                                                                Pay
                                                            </button>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>

                        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 print:hidden">
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    disabled={pendingEntries.length === 0}
                                    onClick={async () => {
                                        try {
                                            await navigator.clipboard.writeText(pendingListText);
                                            setCopiedList(true);
                                            setTimeout(() => setCopiedList(false), 2500);
                                        } catch {
                                            showToast('error', 'Clipboard blocked. Use Print instead.');
                                        }
                                    }}
                                    className="px-3.5 py-2 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg text-xs font-bold text-slate-800 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                                >
                                    {copiedList ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                                    <span>{copiedList ? 'Copied Pending List!' : 'Copy List Text'}</span>
                                </button>
                                <button
                                    type="button"
                                    disabled={pendingEntries.length === 0}
                                    onClick={() => window.print()}
                                    className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                                >
                                    <Printer size={14} /> Print Checklist
                                </button>
                            </div>
                            <button
                                type="button"
                                onClick={() => setPendingListOpen(false)}
                                className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* MODAL: ADD / EDIT VENDOR (PERSON) */}
            {vendorModalOpen && (
                <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto">
                    <form
                        onSubmit={handleSaveVendor}
                        className="bg-white rounded-xl w-full max-w-lg border border-slate-200 shadow-2xl overflow-hidden my-6"
                    >
                        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
                            <h3 className="text-base font-bold text-slate-900">
                                {editingVendor ? 'Edit Person / Vendor' : 'Add Person / Vendor'}
                            </h3>
                            <button
                                type="button"
                                onClick={() => setVendorModalOpen(false)}
                                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="p-5 space-y-4 text-xs">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block font-bold text-slate-700 mb-1">Person / Vendor Name *</label>
                                    <input
                                        type="text"
                                        required
                                        value={vName}
                                        onChange={e => setVName(e.target.value)}
                                        placeholder="e.g. Apex Lamination, Moli Box"
                                        className="w-full px-3 py-2 border border-slate-300 rounded-lg font-semibold focus:border-slate-900 outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block font-bold text-slate-700 mb-1">Category / Role *</label>
                                    <select
                                        value={vCategory}
                                        onChange={e => setVCategory(e.target.value as VendorCategory)}
                                        className="w-full px-3 py-2 border border-slate-300 rounded-lg font-semibold focus:border-slate-900 outline-none"
                                    >
                                        {VENDOR_CATEGORIES.map(c => (
                                            <option key={c.id} value={c.id}>
                                                {c.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="block font-bold text-slate-700 mb-1">Usual Payment Account</label>
                                <div className="grid grid-cols-3 gap-2">
                                    {PAYMENT_ACCOUNTS.map(acc => (
                                        <button
                                            key={acc.id}
                                            type="button"
                                            onClick={() => setVDefaultAccount(acc.id)}
                                            className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                                                vDefaultAccount === acc.id
                                                    ? 'bg-slate-900 text-white border-slate-900'
                                                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                                            }`}
                                        >
                                            <div className="font-bold text-xs">{acc.shortLabel}</div>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block font-bold text-slate-700 mb-1">Phone Number</label>
                                    <input
                                        type="tel"
                                        value={vPhone}
                                        onChange={e => setVPhone(e.target.value)}
                                        placeholder="10-digit phone"
                                        className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono focus:border-slate-900 outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block font-bold text-slate-700 mb-1">GST Number (Optional)</label>
                                    <input
                                        type="text"
                                        value={vGstNumber}
                                        onChange={e => setVGstNumber(e.target.value)}
                                        placeholder="GSTIN"
                                        className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono uppercase focus:border-slate-900 outline-none"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block font-bold text-slate-700 mb-1">UPI ID / Bank Account Details (Optional)</label>
                                <input
                                    type="text"
                                    value={vBankDetails}
                                    onChange={e => setVBankDetails(e.target.value)}
                                    placeholder="UPI ID, Account No., IFSC..."
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:border-slate-900 outline-none"
                                />
                            </div>

                            <div>
                                <label className="block font-bold text-slate-700 mb-1">Notes (Optional)</label>
                                <input
                                    type="text"
                                    value={vNotes}
                                    onChange={e => setVNotes(e.target.value)}
                                    placeholder="Rate notes or remarks"
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:border-slate-900 outline-none"
                                />
                            </div>
                        </div>

                        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setVendorModalOpen(false)}
                                className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={savingVendor}
                                className="px-5 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-lg text-xs font-bold cursor-pointer"
                            >
                                {savingVendor ? 'Saving...' : editingVendor ? 'Save Changes' : 'Add Vendor'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* MODAL: ADD / EDIT PAYMENT ENTRY */}
            {entryModalOpen && (
                <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto">
                    <form
                        onSubmit={handleSaveEntry}
                        className="bg-white rounded-xl w-full max-w-2xl border border-slate-200 shadow-2xl overflow-hidden my-6"
                    >
                        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
                            <h3 className="text-base font-bold text-slate-900">
                                {editingEntry ? 'Edit Vendor Payment Entry' : 'Add Vendor Payment Entry'}
                            </h3>
                            <button
                                type="button"
                                onClick={() => setEntryModalOpen(false)}
                                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="p-5 space-y-4 text-xs max-h-[75vh] overflow-y-auto">
                            {/* Vendor selection or quick new vendor */}
                            {!editingEntry && (
                                <div className="space-y-2.5 bg-slate-50 p-3.5 rounded-lg border border-slate-200">
                                    <div className="flex items-center justify-between">
                                        <span className="font-bold text-slate-800">Select or Add Person / Vendor</span>
                                        <div className="flex items-center gap-1 bg-white p-0.5 rounded-md border border-slate-200">
                                            <button
                                                type="button"
                                                onClick={() => setEVendorMode('EXISTING')}
                                                disabled={vendors.length === 0}
                                                className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                                                    eVendorMode === 'EXISTING' ? 'bg-slate-900 text-white' : 'text-slate-600'
                                                } disabled:opacity-40`}
                                            >
                                                Saved Person ({vendors.length})
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setEVendorMode('NEW')}
                                                className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                                                    eVendorMode === 'NEW' ? 'bg-slate-900 text-white' : 'text-slate-600'
                                                }`}
                                            >
                                                + New Person
                                            </button>
                                        </div>
                                    </div>

                                    {eVendorMode === 'EXISTING' && vendors.length > 0 ? (
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            <div>
                                                <label className="block font-bold text-slate-600 mb-1">Person / Vendor *</label>
                                                <select
                                                    value={eVendorId}
                                                    onChange={e => handleSelectExistingVendorInModal(e.target.value)}
                                                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-bold outline-none"
                                                >
                                                    {vendors.map(v => (
                                                        <option key={v.id} value={v.id}>
                                                            {v.name} ({getCategoryShort(v.category)})
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div>
                                                <label className="block font-bold text-slate-600 mb-1">Role / Category</label>
                                                <select
                                                    value={eCategory}
                                                    onChange={e => setECategory(e.target.value as VendorCategory)}
                                                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-semibold outline-none"
                                                >
                                                    {VENDOR_CATEGORIES.map(c => (
                                                        <option key={c.id} value={c.id}>
                                                            {c.label}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                            <div>
                                                <label className="block font-bold text-slate-600 mb-1">New Person Name *</label>
                                                <input
                                                    type="text"
                                                    required
                                                    value={eNewVendorName}
                                                    onChange={e => setENewVendorName(e.target.value)}
                                                    placeholder="e.g. Raju Printer"
                                                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-semibold outline-none"
                                                />
                                            </div>
                                            <div>
                                                <label className="block font-bold text-slate-600 mb-1">Type / Role *</label>
                                                <select
                                                    value={eCategory}
                                                    onChange={e => setECategory(e.target.value as VendorCategory)}
                                                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-semibold outline-none"
                                                >
                                                    {VENDOR_CATEGORIES.map(c => (
                                                        <option key={c.id} value={c.id}>
                                                            {c.label}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div>
                                                <label className="block font-bold text-slate-600 mb-1">Phone (Optional)</label>
                                                <input
                                                    type="tel"
                                                    value={ePhone}
                                                    onChange={e => setEPhone(e.target.value)}
                                                    placeholder="Phone"
                                                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-mono outline-none"
                                                />
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Lifecycle Status */}
                            <div>
                                <label className="block font-bold text-slate-700 mb-1.5">Payment Status</label>
                                <div className="grid grid-cols-3 gap-2">
                                    {(
                                        [
                                            { id: 'TO_BE_DONE', title: 'To Be Done', desc: 'Pending / Not yet paid' },
                                            { id: 'SCHEDULED', title: 'Will Be Doing', desc: 'Planned for upcoming date' },
                                            { id: 'PAID', title: 'Have Done (Paid)', desc: 'Already paid in full' }
                                        ] as const
                                    ).map(opt => (
                                        <button
                                            key={opt.id}
                                            type="button"
                                            onClick={() => setEInitialStatus(opt.id)}
                                            className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                                                eInitialStatus === opt.id
                                                    ? 'bg-slate-900 text-white border-slate-900'
                                                    : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
                                            }`}
                                        >
                                            <div className="font-bold text-xs">{opt.title}</div>
                                            <div className={`text-[10px] mt-0.5 ${eInitialStatus === opt.id ? 'text-slate-300' : 'text-slate-500'}`}>
                                                {opt.desc}
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Account Type */}
                            <div>
                                <label className="block font-bold text-slate-700 mb-1.5">
                                    Payment Account Source (Current GST / Savings / Cash)
                                </label>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                    {PAYMENT_ACCOUNTS.map(acc => (
                                        <button
                                            key={acc.id}
                                            type="button"
                                            onClick={() => {
                                                setEAccount(acc.id);
                                                if (acc.id === 'CURRENT_GST') setEGstBill(true);
                                            }}
                                            className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                                                eAccount === acc.id
                                                    ? 'bg-indigo-600 text-white border-indigo-600'
                                                    : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
                                            }`}
                                        >
                                            <div className="font-bold text-xs">{acc.label}</div>
                                            <div className={`text-[10px] mt-0.5 ${eAccount === acc.id ? 'text-indigo-100' : 'text-slate-500'}`}>
                                                {acc.hint}
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Work description & Amount */}
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div className="sm:col-span-2">
                                    <label className="block font-bold text-slate-700 mb-1">Work / Purpose Description *</label>
                                    <input
                                        type="text"
                                        required
                                        value={eDescription}
                                        onChange={e => setEDescription(e.target.value)}
                                        placeholder="e.g. 20 Reams Yellow Lamination, 500 Printed Boxes, Stickers"
                                        className="w-full px-3 py-2 border border-slate-300 rounded-lg font-semibold focus:border-slate-900 outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block font-bold text-slate-700 mb-1">Total Amount (₹) *</label>
                                    <input
                                        type="number"
                                        required
                                        min="1"
                                        step="0.01"
                                        value={eTotalAmount}
                                        onChange={e => setETotalAmount(e.target.value)}
                                        placeholder="0.00"
                                        className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono font-extrabold text-sm focus:border-slate-900 outline-none"
                                    />
                                </div>
                            </div>

                            {/* Dates & Bill No */}
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div>
                                    <label className="block font-bold text-slate-700 mb-1">Bill / Work Date</label>
                                    <input
                                        type="date"
                                        value={eBillDate}
                                        onChange={e => setEBillDate(e.target.value)}
                                        className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block font-bold text-slate-700 mb-1">Target / Due Date (Optional)</label>
                                    <input
                                        type="date"
                                        value={eDueDate}
                                        onChange={e => setEDueDate(e.target.value)}
                                        className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block font-bold text-slate-700 mb-1">Bill / Challan No.</label>
                                    <input
                                        type="text"
                                        value={eBillNumber}
                                        onChange={e => setEBillNumber(e.target.value)}
                                        placeholder="Optional bill #"
                                        className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono outline-none"
                                    />
                                </div>
                            </div>

                            {/* Partial advance / Ref */}
                            {!editingEntry && eInitialStatus !== 'PAID' && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className="block font-bold text-slate-700 mb-1">Advance Already Paid Now (₹ Optional)</label>
                                        <input
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            value={eAmountPaidNow}
                                            onChange={e => setEAmountPaidNow(e.target.value)}
                                            placeholder="0 if full amount pending"
                                            className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="block font-bold text-slate-700 mb-1">UTR / Payment Ref (If paying advance)</label>
                                        <input
                                            type="text"
                                            value={eRefNo}
                                            onChange={e => setERefNo(e.target.value)}
                                            placeholder="UTR / Cheque / Slip no"
                                            className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono outline-none"
                                        />
                                    </div>
                                </div>
                            )}

                            {!editingEntry && eInitialStatus === 'PAID' && (
                                <div>
                                    <label className="block font-bold text-slate-700 mb-1">UTR / Transaction Reference (Optional)</label>
                                    <input
                                        type="text"
                                        value={eRefNo}
                                        onChange={e => setERefNo(e.target.value)}
                                        placeholder="UTR / UPI Ref / Voucher No."
                                        className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono outline-none"
                                    />
                                </div>
                            )}

                            <div className="flex flex-wrap items-center gap-4 pt-1">
                                <label className="inline-flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={eGstBill}
                                        onChange={e => setEGstBill(e.target.checked)}
                                        className="w-4 h-4 accent-slate-900"
                                    />
                                    <span>GST Invoice / Tax Bill</span>
                                </label>

                                {!editingEntry && eAccount === 'CASH' && (eInitialStatus === 'PAID' || (parseFloat(eAmountPaidNow) || 0) > 0) && (
                                    <label className="inline-flex items-center gap-2 font-bold text-emerald-800 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={eDeductCashbook}
                                            onChange={e => setEDeductCashbook(e.target.checked)}
                                            className="w-4 h-4 accent-emerald-700"
                                        />
                                        <span>Also record cash payout in Daily Cashbook</span>
                                    </label>
                                )}
                            </div>

                            <div>
                                <label className="block font-bold text-slate-700 mb-1">Notes (Optional)</label>
                                <input
                                    type="text"
                                    value={eNotes}
                                    onChange={e => setENotes(e.target.value)}
                                    placeholder="Any extra note..."
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none"
                                />
                            </div>
                        </div>

                        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setEntryModalOpen(false)}
                                className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={savingEntry}
                                className="px-5 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-lg text-xs font-bold cursor-pointer"
                            >
                                {savingEntry ? 'Saving...' : editingEntry ? 'Save Changes' : 'Save Payment Entry'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* MODAL: MARK PAID / RECORD PAYMENT INSTALLMENT */}
            {payModalEntry && (
                <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto">
                    <form
                        onSubmit={handleRecordPay}
                        className="bg-white rounded-xl w-full max-w-md border border-slate-200 shadow-2xl overflow-hidden my-6"
                    >
                        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
                            <div>
                                <h3 className="text-base font-bold text-slate-900">Record Vendor Payment</h3>
                                <p className="text-xs text-slate-500">
                                    {payModalEntry.vendorName} <span aria-hidden="true">·</span> {getCategoryShort(payModalEntry.category)}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setPayModalEntry(null)}
                                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="p-5 space-y-4 text-xs">
                            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
                                <div>
                                    <div className="font-bold text-slate-800">{payModalEntry.workDescription}</div>
                                    <div className="text-[11px] text-slate-500">
                                        Bill {formatInr(payModalEntry.totalAmount)} · Paid {formatInr(payModalEntry.amountPaid)}
                                    </div>
                                </div>
                                <div className="text-right font-mono tabular-nums">
                                    <div className="text-[10px] font-bold uppercase text-slate-500">Remaining</div>
                                    <div className="text-base font-extrabold text-rose-700">{formatInr(payModalEntry.balanceDue)}</div>
                                </div>
                            </div>

                            <div>
                                <label className="block font-bold text-slate-700 mb-1.5">Paid From Account *</label>
                                <div className="grid grid-cols-3 gap-2">
                                    {PAYMENT_ACCOUNTS.map(acc => (
                                        <button
                                            key={acc.id}
                                            type="button"
                                            onClick={() => setPayAccount(acc.id)}
                                            className={`p-2 rounded-lg border text-center font-bold transition-colors cursor-pointer ${
                                                payAccount === acc.id
                                                    ? 'bg-emerald-700 text-white border-emerald-700'
                                                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                                            }`}
                                        >
                                            {acc.shortLabel}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block font-bold text-slate-700 mb-1">Amount Paying (₹) *</label>
                                    <input
                                        type="number"
                                        required
                                        min="1"
                                        step="0.01"
                                        value={payAmount}
                                        onChange={e => setPayAmount(e.target.value)}
                                        className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono font-extrabold text-sm outline-none focus:border-emerald-600"
                                    />
                                </div>
                                <div>
                                    <label className="block font-bold text-slate-700 mb-1">Payment Date *</label>
                                    <input
                                        type="date"
                                        required
                                        value={payDate}
                                        onChange={e => setPayDate(e.target.value)}
                                        className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono outline-none focus:border-emerald-600"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block font-bold text-slate-700 mb-1">UTR / Transaction / Receipt Ref (Optional)</label>
                                <input
                                    type="text"
                                    value={payRef}
                                    onChange={e => setPayRef(e.target.value)}
                                    placeholder="UTR / UPI Ref / Voucher #"
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono outline-none"
                                />
                            </div>

                            <div>
                                <label className="block font-bold text-slate-700 mb-1">Notes (Optional)</label>
                                <input
                                    type="text"
                                    value={payNotes}
                                    onChange={e => setPayNotes(e.target.value)}
                                    placeholder="Full settlement or partial note"
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none"
                                />
                            </div>

                            {payAccount === 'CASH' && (
                                <label className="inline-flex items-center gap-2 font-bold text-emerald-800 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={payDeductCashbook}
                                        onChange={e => setPayDeductCashbook(e.target.checked)}
                                        className="w-4 h-4 accent-emerald-700"
                                    />
                                    <span>Also record cash payout in Daily Cashbook</span>
                                </label>
                            )}
                        </div>

                        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setPayModalEntry(null)}
                                className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={savingPay}
                                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg text-xs font-bold cursor-pointer"
                            >
                                {savingPay ? 'Saving...' : 'Confirm Payment Done'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* MODAL: CONFIRM DELETE */}
            {confirmDelete && (
                <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
                    <div className="bg-white rounded-xl w-full max-w-sm border border-slate-200 shadow-2xl p-5 space-y-4">
                        <div className="flex items-start gap-3">
                            <div className="p-2 rounded-lg bg-red-50 text-red-600 shrink-0">
                                <AlertTriangle size={18} />
                            </div>
                            <div>
                                <h4 className="text-sm font-bold text-slate-900">Delete Record?</h4>
                                <p className="text-xs text-slate-600 mt-1">
                                    Are you sure you want to remove <strong className="text-slate-900">{confirmDelete.label}</strong>?
                                </p>
                            </div>
                        </div>
                        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                            <button
                                type="button"
                                onClick={() => setConfirmDelete(null)}
                                className="px-3.5 py-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={handleConfirmDelete}
                                className="px-4 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-bold cursor-pointer"
                            >
                                Delete
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default VendorPayments;
