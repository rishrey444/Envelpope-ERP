import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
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
import { BillModal } from './BillModal';
import {
    AddBuyerBillModal,
    BuyerAccountSummary,
    BuyerFollowUpModal,
    BuyerFormModal,
    RecordBuyerPaymentModal,
    computeBuyerAccountSummary,
    daysSinceDate,
    formatShortDate,
    getSaleBillDisplay,
    getSaleFinancials,
    todayYmd
} from './BuyerModals';
import {
    Search,
    FileText,
    Edit2,
    Trash2,
    Eye,
    X,
    Plus,
    Truck,
    MapPin,
    Phone,
    Calendar,
    CheckCircle2,
    Clock,
    AlertCircle,
    ArrowLeft,
    IndianRupee,
    Building2,
    Users,
    UserPlus,
    MessageCircle,
    BellRing,
    PhoneCall,
    History,
    Check,
    Download
} from 'lucide-react';

interface BillsHistoryProps {
    sales?: Sale[];
    products?: Product[];
    onRefresh?: () => Promise<void>;
    onClose?: () => void;
}

type MainSection = 'BUYERS' | 'ALL_BILLS' | 'FOLLOW_UPS';
type BuyerDetailTab = 'BILLS' | 'PAYMENTS' | 'FOLLOW_UPS';

export const BillsHistory: React.FC<BillsHistoryProps> = ({
    sales: propSales,
    products: propProducts,
    onRefresh,
    onClose
}) => {
    // Core standalone state
    const [localSales, setLocalSales] = useState<Sale[]>(propSales || []);
    const [localProducts, setLocalProducts] = useState<Product[]>(propProducts || []);
    const [buyers, setBuyers] = useState<BillBuyer[]>([]);
    const [payments, setPayments] = useState<BuyerPaymentRecord[]>([]);
    const [followUps, setFollowUps] = useState<PaymentFollowUp[]>([]);
    const [retailCustomers, setRetailCustomers] = useState<Customer[]>([]);
    const [loading, setLoading] = useState<boolean>(!propSales);

    const sales = propSales ?? localSales;
    const products = propProducts ?? localProducts;

    // Navigation & filter state
    const [activeSection, setActiveSection] = useState<MainSection>('BUYERS');
    const [selectedBuyerId, setSelectedBuyerId] = useState<string>('');
    const [buyerDetailTab, setBuyerDetailTab] = useState<BuyerDetailTab>('BILLS');

    // Buyers directory filters
    const [buyerSearch, setBuyerSearch] = useState('');
    const [buyerFilter, setBuyerFilter] = useState<'ALL' | 'WITH_DUE' | 'OVERDUE' | 'FOLLOW_UP'>('ALL');
    const [buyerSort, setBuyerSort] = useState<'DUE_DESC' | 'AGE_DESC' | 'FOLLOW_UP' | 'NAME_ASC'>('DUE_DESC');

    // Follow-up queue filters
    const [queueFilter, setQueueFilter] = useState<'ALL_DUE' | 'DUE_TODAY' | 'AGE_30' | 'AGE_15' | 'OVERDUE'>('ALL_DUE');

    // All Bills filters
    const [billSearch, setBillSearch] = useState('');
    const [billFilter, setBillFilter] = useState<'ALL' | 'PENDING_PAYMENT' | 'OVERDUE' | 'DETAILED' | 'PACK_LATER' | 'NORMAL'>('ALL');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');

    // Notice / Confirm banners
    const [toastMsg, setToastMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
    const [confirmDelete, setConfirmDelete] = useState<{
        type: 'BUYER' | 'SALE' | 'PAYMENT' | 'FOLLOWUP';
        id: string;
        label: string;
        subtext?: string;
    } | null>(null);

    // Modals state
    const [buyerFormState, setBuyerFormState] = useState<{
        open: boolean;
        editing?: BillBuyer | null;
        prefillName?: string;
    }>({ open: false });
    const [addBillBuyerId, setAddBillBuyerId] = useState<string | null | undefined>(undefined);
    const [paymentBuyerTarget, setPaymentBuyerTarget] = useState<{
        summary: BuyerAccountSummary;
        saleId?: string;
    } | null>(null);
    const [followUpSummary, setFollowUpSummary] = useState<BuyerAccountSummary | null>(null);
    const [importModalOpen, setImportModalOpen] = useState(false);
    const [importSelections, setImportSelections] = useState<Record<string, boolean>>({});

    // Bill Viewer / Editor / Unlinked POS Payment Modal
    const [viewingBill, setViewingBill] = useState<Sale | null>(null);
    const [editingSale, setEditingSale] = useState<Sale | null>(null);
    const [posPaymentSale, setPosPaymentSale] = useState<Sale | null>(null);
    const [posPayAmount, setPosPayAmount] = useState('');
    const [posPayMode, setPosPayMode] = useState<'CASH' | 'UPI'>('CASH');
    const [posMoveToPacking, setPosMoveToPacking] = useState(true);
    const [isSubmittingPosPay, setIsSubmittingPosPay] = useState(false);
    const [isSavingEdit, setIsSavingEdit] = useState(false);
    const [isConfirmDeleting, setIsConfirmDeleting] = useState(false);
    const [isImportingBuyers, setIsImportingBuyers] = useState(false);

    const posPayLockRef = useRef(false);
    const editSaveLockRef = useRef(false);
    const confirmDeleteLockRef = useRef(false);
    const importBuyersLockRef = useRef(false);

    // Legacy Edit Sale Form State
    const [editCustomerName, setEditCustomerName] = useState('');
    const [editBillNumber, setEditBillNumber] = useState('');
    const [editDate, setEditDate] = useState('');
    const [editDueDate, setEditDueDate] = useState('');
    const [editPaymentMode, setEditPaymentMode] = useState<'CASH' | 'CREDIT' | 'WHOLESALE' | 'UPI'>('CASH');
    const [editDispatchStatus, setEditDispatchStatus] = useState<'DELIVERED' | 'PENDING'>('DELIVERED');
    const [editLocation, setEditLocation] = useState('');
    const [editTransportMode, setEditTransportMode] = useState<'NONE' | 'BUS' | 'TRANSPORT'>('NONE');
    const [editBusName, setEditBusName] = useState('');
    const [editPhone, setEditPhone] = useState('');
    const [editPackingCharge, setEditPackingCharge] = useState<number>(0);
    const [editCartonCount, setEditCartonCount] = useState<number>(0);
    const [editPackingRatePerCarton, setEditPackingRatePerCarton] = useState<number>(0);
    const [editTokenAmount, setEditTokenAmount] = useState<number>(0);
    const [editItems, setEditItems] = useState<SaleItem[]>([]);
    const [addItemId, setAddItemId] = useState('');
    const [addItemQty, setAddItemQty] = useState('');
    const [addItemPrice, setAddItemPrice] = useState('');

    const getDefaultCartonRate = (m: 'NONE' | 'BUS' | 'TRANSPORT') =>
        m === 'TRANSPORT' ? 150 : m === 'BUS' ? 250 : 0;

    const showToast = useCallback((type: 'success' | 'error', text: string) => {
        setToastMsg({ type, text });
    }, []);

    useEffect(() => {
        if (!toastMsg) return;
        const t = setTimeout(() => setToastMsg(null), 4000);
        return () => clearTimeout(t);
    }, [toastMsg]);

    const loadAllData = useCallback(async () => {
        const [b, p, f, c, sList, prodList] = await Promise.all([
            InventoryService.getBillBuyers(),
            InventoryService.getBuyerPayments(),
            InventoryService.getPaymentFollowUps(),
            InventoryService.getCustomers(),
            propSales ? Promise.resolve(propSales) : InventoryService.getSales(),
            propProducts ? Promise.resolve(propProducts) : InventoryService.getProducts()
        ]);
        setBuyers(b);
        setPayments(p);
        setFollowUps(f);
        setRetailCustomers(c);
        if (!propSales) setLocalSales(sList);
        if (!propProducts) setLocalProducts(prodList);
        setLoading(false);
    }, [propSales, propProducts]);

    useEffect(() => {
        loadAllData();
        const handler = () => {
            loadAllData();
        };
        window.addEventListener('storage-update', handler);
        return () => window.removeEventListener('storage-update', handler);
    }, [loadAllData]);

    const handleRefreshAll = async () => {
        await loadAllData();
        if (onRefresh) await onRefresh();
    };

    // Build Buyer Account Summaries
    const buyerSummaries = useMemo(() => {
        return buyers.map(b => computeBuyerAccountSummary(b, sales, payments, followUps));
    }, [buyers, sales, payments, followUps]);

    const buyerSummariesMap = useMemo(() => {
        const map = new Map<string, BuyerAccountSummary>();
        buyerSummaries.forEach(s => map.set(s.buyer.id, s));
        return map;
    }, [buyerSummaries]);

    const existingBuyerNames = useMemo(() => {
        return new Set(buyers.map(b => (b.name || '').trim().toLowerCase()));
    }, [buyers]);

    // Ensure a valid selectedBuyerId
    useEffect(() => {
        if (buyers.length === 0) {
            if (selectedBuyerId) setSelectedBuyerId('');
            return;
        }
        if (!selectedBuyerId || !buyers.some(b => b.id === selectedBuyerId)) {
            setSelectedBuyerId(buyers[0].id);
        }
    }, [buyers, selectedBuyerId]);

    // Identify unlinked buyer names from past Detailed / Credit / Pending bills
    const unlinkedBillBuyers = useMemo(() => {
        const map = new Map<string, { name: string; phone?: string; location?: string; billCount: number; dueTotal: number }>();
        for (const s of sales) {
            if (s.buyerId) continue;
            const rawName = (s.customerName || '').trim();
            if (!rawName || rawName.toLowerCase() === 'counter cash' || rawName.toLowerCase() === 'walk-in customer') continue;
            const key = rawName.toLowerCase();
            if (existingBuyerNames.has(key)) continue;
            const fin = getSaleFinancials(s);
            if (s.billType === 'DETAILED' || s.paymentMode === 'CREDIT' || s.paymentMode === 'WHOLESALE' || fin.balanceDue > 0) {
                const prev = map.get(key) || {
                    name: rawName,
                    phone: s.customerPhone || s.transportPersonNumber,
                    location: s.customerLocation,
                    billCount: 0,
                    dueTotal: 0
                };
                prev.billCount += 1;
                prev.dueTotal += fin.balanceDue;
                if (!prev.phone && (s.customerPhone || s.transportPersonNumber)) {
                    prev.phone = s.customerPhone || s.transportPersonNumber;
                }
                if (!prev.location && s.customerLocation) {
                    prev.location = s.customerLocation;
                }
                map.set(key, prev);
            }
        }
        return Array.from(map.values()).sort((a, b) => b.dueTotal - a.dueTotal || b.billCount - a.billCount);
    }, [sales, existingBuyerNames]);

    const unlinkedNamesOnly = useMemo(() => unlinkedBillBuyers.map(u => u.name), [unlinkedBillBuyers]);

    // Global KPI Metrics
    const globalStats = useMemo(() => {
        let totalBuyerDue = 0;
        let overdueDue = 0;
        let overdueAccounts = 0;
        let followUpsDueCount = 0;
        let buyerCollected = 0;

        buyerSummaries.forEach(sum => {
            totalBuyerDue += sum.netDue;
            buyerCollected += sum.totalPaidAll;
            if (sum.isOverdue) {
                overdueAccounts++;
                overdueDue += sum.netDue;
            }
            if (sum.followUpState === 'TODAY' || sum.followUpState === 'OVERDUE') {
                followUpsDueCount++;
            }
        });

        // Add any unlinked unpaid bills so total remaining due is 100% accurate
        let unlinkedPending = 0;
        let packLaterCount = 0;
        let unpaidBillCount = 0;
        let detailedCount = 0;
        let normalCount = 0;
        let overdueBillCount = 0;

        sales.forEach(s => {
            const fin = getSaleFinancials(s);
            if (s.billType === 'DETAILED') detailedCount++;
            else normalCount++;
            if (s.packStatus === 'PACK_LATER' && !s.movedToPackingOrder) packLaterCount++;
            if (fin.balanceDue > 0) {
                unpaidBillCount++;
                const isLinked = Boolean(s.buyerId) || existingBuyerNames.has((s.customerName || '').trim().toLowerCase());
                if (!isLinked) unlinkedPending += fin.balanceDue;
                const matchedBuyer = s.buyerId
                    ? buyers.find(b => b.id === s.buyerId)
                    : buyers.find(b => (b.name || '').trim().toLowerCase() === (s.customerName || '').trim().toLowerCase());
                const terms = matchedBuyer?.creditDays ?? 15;
                const isBillOverdue = s.dueDate ? daysSinceDate(s.dueDate) > 0 : daysSinceDate(s.date) > terms;
                if (isBillOverdue) overdueBillCount++;
            }
        });

        return {
            totalRemainingDue: totalBuyerDue + unlinkedPending,
            overdueDue,
            overdueAccounts,
            followUpsDueCount,
            buyerCollected,
            packLaterCount,
            unpaidBillCount,
            detailedCount,
            normalCount,
            overdueBillCount
        };
    }, [buyerSummaries, sales, buyers, existingBuyerNames]);

    // Filtered Buyers Directory
    const filteredBuyerSummaries = useMemo(() => {
        const q = buyerSearch.trim().toLowerCase();
        const filtered = buyerSummaries.filter(sum => {
            if (buyerFilter === 'WITH_DUE' && sum.netDue <= 0) return false;
            if (buyerFilter === 'OVERDUE' && !sum.isOverdue) return false;
            if (buyerFilter === 'FOLLOW_UP' && sum.followUpState !== 'TODAY' && sum.followUpState !== 'OVERDUE') return false;
            if (!q) return true;
            return (
                (sum.buyer.name || '').toLowerCase().includes(q) ||
                (sum.buyer.location || '').toLowerCase().includes(q) ||
                (sum.buyer.phone || '').toLowerCase().includes(q) ||
                (sum.buyer.busName || '').toLowerCase().includes(q)
            );
        });

        filtered.sort((a, b) => {
            if (buyerSort === 'DUE_DESC') return b.netDue - a.netDue || b.oldestDueDays - a.oldestDueDays;
            if (buyerSort === 'AGE_DESC') return b.oldestDueDays - a.oldestDueDays || b.netDue - a.netDue;
            if (buyerSort === 'FOLLOW_UP') {
                const fa = a.buyer.nextFollowUpDate || '9999-12-31';
                const fb = b.buyer.nextFollowUpDate || '9999-12-31';
                return fa.localeCompare(fb) || b.netDue - a.netDue;
            }
            return (a.buyer.name || '').localeCompare(b.buyer.name || '');
        });

        return filtered;
    }, [buyerSummaries, buyerSearch, buyerFilter, buyerSort]);

    const activeBuyerSummary = useMemo(
        () => buyerSummariesMap.get(selectedBuyerId) || filteredBuyerSummaries[0] || null,
        [buyerSummariesMap, selectedBuyerId, filteredBuyerSummaries]
    );

    // Filtered Follow-Up Queue
    const followUpQueueList = useMemo(() => {
        return buyerSummaries
            .filter(s => s.netDue > 0)
            .filter(s => {
                if (queueFilter === 'DUE_TODAY') return s.followUpState === 'TODAY' || s.followUpState === 'OVERDUE';
                if (queueFilter === 'AGE_30') return s.oldestDueDays >= 30;
                if (queueFilter === 'AGE_15') return s.oldestDueDays >= 15 && s.oldestDueDays < 30;
                if (queueFilter === 'OVERDUE') return s.isOverdue;
                return true;
            })
            .sort((a, b) => {
                // Priority: Follow-up overdue/today first, then oldest days due descending
                const rankA = a.followUpState === 'OVERDUE' ? 0 : a.followUpState === 'TODAY' ? 1 : 2;
                const rankB = b.followUpState === 'OVERDUE' ? 0 : b.followUpState === 'TODAY' ? 1 : 2;
                if (queueFilter === 'DUE_TODAY' && rankA !== rankB) return rankA - rankB;
                return b.oldestDueDays - a.oldestDueDays || b.netDue - a.netDue;
            });
    }, [buyerSummaries, queueFilter]);

    // Filtered All Bills list
    const filteredSales = useMemo(() => {
        return sales.filter(sale => {
            const fin = getSaleFinancials(sale);
            if (billFilter === 'DETAILED' && sale.billType !== 'DETAILED') return false;
            if (billFilter === 'NORMAL' && sale.billType === 'DETAILED') return false;
            if (billFilter === 'PACK_LATER' && (sale.packStatus !== 'PACK_LATER' || sale.movedToPackingOrder)) return false;
            if (billFilter === 'PENDING_PAYMENT' && fin.balanceDue <= 0) return false;
            if (billFilter === 'OVERDUE') {
                if (fin.balanceDue <= 0) return false;
                const matchedBuyer = sale.buyerId
                    ? buyers.find(b => b.id === sale.buyerId)
                    : buyers.find(b => (b.name || '').trim().toLowerCase() === (sale.customerName || '').trim().toLowerCase());
                const terms = matchedBuyer?.creditDays ?? 15;
                const over = sale.dueDate ? daysSinceDate(sale.dueDate) > 0 : daysSinceDate(sale.date) > terms;
                if (!over) return false;
            }

            if (startDate) {
                const d = new Date(sale.date).toISOString().slice(0, 10);
                if (d < startDate) return false;
            }
            if (endDate) {
                const d = new Date(sale.date).toISOString().slice(0, 10);
                if (d > endDate) return false;
            }

            if (!billSearch.trim()) return true;
            const q = billSearch.toLowerCase().trim();
            return (
                (sale.id || '').toLowerCase().includes(q) ||
                (sale.billNumber || '').toLowerCase().includes(q) ||
                (sale.customerName || '').toLowerCase().includes(q) ||
                (sale.customerLocation || '').toLowerCase().includes(q) ||
                (sale.busName || '').toLowerCase().includes(q) ||
                (sale.customerPhone || sale.transportPersonNumber || '').toLowerCase().includes(q) ||
                sale.items.some(i => (i.productName || '').toLowerCase().includes(q))
            );
        });
    }, [sales, billFilter, startDate, endDate, billSearch, buyers]);

    // Helpers for editing a sale
    const handleStartEdit = (sale: Sale) => {
        setEditingSale(sale);
        setEditCustomerName(sale.customerName || '');
        setEditBillNumber(sale.billNumber || '');
        setEditDate(sale.date ? new Date(sale.date).toISOString().slice(0, 16) : '');
        setEditDueDate(sale.dueDate || '');
        setEditPaymentMode(sale.paymentMode || 'CASH');
        setEditDispatchStatus(sale.dispatchStatus || 'DELIVERED');
        setEditLocation(sale.customerLocation || '');
        setEditTransportMode(sale.transportMode || 'NONE');
        setEditBusName(sale.busName || '');
        setEditPhone(sale.customerPhone || sale.transportPersonNumber || '');
        const tMode = sale.transportMode || 'NONE';
        setEditPackingCharge(sale.packingCharge || 0);
        setEditCartonCount(sale.cartonCount || 0);
        setEditPackingRatePerCarton(
            sale.packingRatePerCarton !== undefined ? sale.packingRatePerCarton : getDefaultCartonRate(tMode)
        );
        setEditTokenAmount(sale.tokenAmount || 0);
        setEditItems([...sale.items]);
        setAddItemId('');
        setAddItemQty('');
        setAddItemPrice('');
    };

    const handleAddEditItem = () => {
        if (!addItemId || !addItemQty) return;
        const prod = products.find(p => p.id === addItemId);
        if (!prod) return;
        const qty = parseInt(addItemQty, 10);
        const price = parseFloat(addItemPrice) || prod.price || 0;
        if (isNaN(qty) || qty <= 0) return;

        const existingIdx = editItems.findIndex(i => i.productId === addItemId);
        if (existingIdx !== -1) {
            const copy = [...editItems];
            copy[existingIdx] = { ...copy[existingIdx], quantity: copy[existingIdx].quantity + qty, unitPrice: price };
            setEditItems(copy);
        } else {
            setEditItems([
                ...editItems,
                {
                    productId: prod.id,
                    productName: `${prod.name} (${prod.size})`,
                    quantity: qty,
                    unitPrice: price
                }
            ]);
        }
        setAddItemId('');
        setAddItemQty('');
        setAddItemPrice('');
    };

    const editSubtotal = useMemo(
        () => editItems.reduce((sum, item) => sum + (item.quantity / 1000) * item.unitPrice, 0),
        [editItems]
    );
    const editGrandTotal = editSubtotal + (Number(editPackingCharge) || 0) + (Number(editTokenAmount) || 0);

    const handleSaveEdit = async () => {
        if (!editingSale || editSaveLockRef.current) return;
        if (!editCustomerName.trim() || editItems.length === 0) {
            showToast('error', 'Enter a customer name and at least one item.');
            return;
        }
        editSaveLockRef.current = true;
        setIsSavingEdit(true);
        try {
            const curPaid = editingSale.amountPaid || 0;
            const nextBalance = editingSale.balanceDue !== undefined
                ? Math.max(0, editGrandTotal - curPaid)
                : (editPaymentMode === 'CREDIT' || editPaymentMode === 'WHOLESALE' ? Math.max(0, editGrandTotal - curPaid) : 0);
            const cartonNum = Math.max(0, Number(editCartonCount) || 0);
            const rateNum = Math.max(0, Number(editPackingRatePerCarton) || 0);
            const tokenNum = Math.max(0, Number(editTokenAmount) || 0);
            const updated: Sale = {
                ...editingSale,
                billNumber: editBillNumber.trim() || undefined,
                customerName: editCustomerName.trim(),
                customerPhone: editPhone.trim() || undefined,
                date: editDate ? new Date(editDate).toISOString() : editingSale.date,
                dueDate: editDueDate || undefined,
                paymentMode: editPaymentMode,
                dispatchStatus: editDispatchStatus,
                customerLocation: editLocation.trim() || undefined,
                transportMode: editTransportMode,
                busName: editBusName.trim() || undefined,
                transportPersonNumber: editPhone.trim() || undefined,
                packingCharge: Number(editPackingCharge) || 0,
                cartonCount: cartonNum > 0 ? cartonNum : undefined,
                packingRatePerCarton: cartonNum > 0 && rateNum > 0 ? rateNum : undefined,
                tokenAmount: tokenNum > 0 ? tokenNum : undefined,
                subtotal: editSubtotal,
                totalAmount: editGrandTotal,
                balanceDue: nextBalance,
                paymentStatus: nextBalance <= 0 ? 'PAID' : (curPaid > 0 ? 'PARTIAL' : 'PENDING'),
                items: editItems,
                billType: (editLocation || editBusName || editPackingCharge > 0 || cartonNum > 0 || tokenNum > 0) ? 'DETAILED' : (editingSale.billType || 'NORMAL')
            };
            await InventoryService.updateSale(updated);
            setEditingSale(null);
            await handleRefreshAll();
            showToast('success', 'Bill updated.');
        } catch (err: any) {
            showToast('error', err?.message || 'Failed to update bill.');
        } finally {
            editSaveLockRef.current = false;
            setIsSavingEdit(false);
        }
    };

    // Unlinked POS Payment Modal submit
    const handleOpenPosPaymentModal = (sale: Sale) => {
        const fin = getSaleFinancials(sale);
        setPosPaymentSale(sale);
        setPosPayAmount(String(fin.balanceDue > 0 ? fin.balanceDue : fin.total));
        setPosPayMode('CASH');
        setPosMoveToPacking(true);
    };

    const handleSubmitPosPayment = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!posPaymentSale || posPayLockRef.current) return;
        const amt = parseFloat(posPayAmount);
        if (isNaN(amt) || amt <= 0) {
            showToast('error', 'Enter a valid amount.');
            return;
        }
        posPayLockRef.current = true;
        setIsSubmittingPosPay(true);
        try {
            const targetSale = posPaymentSale;
            if (posMoveToPacking && targetSale.packStatus === 'PACK_LATER' && !targetSale.movedToPackingOrder) {
                await InventoryService.moveSaleToPackingOrder(targetSale.id, amt, posPayMode);
            } else {
                await InventoryService.updateSalePayment(targetSale.id, amt, posPayMode);
            }
            setPosPaymentSale(null);
            await handleRefreshAll();
            showToast('success', 'Payment saved.');
        } catch (err: any) {
            showToast('error', err?.message || 'Failed to save payment.');
        } finally {
            posPayLockRef.current = false;
            setIsSubmittingPosPay(false);
        }
    };

    // Execute Confirmed Delete
    const executeConfirmDelete = async () => {
        if (!confirmDelete || confirmDeleteLockRef.current) return;
        confirmDeleteLockRef.current = true;
        setIsConfirmDeleting(true);
        const target = confirmDelete;
        try {
            if (target.type === 'BUYER') {
                await InventoryService.deleteBillBuyer(target.id);
                setConfirmDelete(null);
                showToast('success', `Removed buyer "${target.label}".`);
            } else if (target.type === 'SALE') {
                await InventoryService.deleteSale(target.id);
                setConfirmDelete(null);
                showToast('success', 'Bill deleted and stock restored.');
            } else if (target.type === 'PAYMENT') {
                await InventoryService.deleteBuyerPayment(target.id);
                setConfirmDelete(null);
                showToast('success', 'Payment removed and balances updated.');
            } else if (target.type === 'FOLLOWUP') {
                await InventoryService.deletePaymentFollowUp(target.id);
                setConfirmDelete(null);
                showToast('success', 'Follow-up note deleted.');
            }
            await handleRefreshAll();
        } catch (err: any) {
            showToast('error', err?.message || 'Delete failed.');
        } finally {
            confirmDeleteLockRef.current = false;
            setIsConfirmDeleting(false);
        }
    };

    // Bulk Import Unlinked Buyers
    const handleOpenImportModal = () => {
        const init: Record<string, boolean> = {};
        unlinkedBillBuyers.forEach(u => {
            init[u.name] = true;
        });
        setImportSelections(init);
        setImportModalOpen(true);
    };

    const handleConfirmImport = async () => {
        if (importBuyersLockRef.current) return;
        const toAdd = unlinkedBillBuyers.filter(u => importSelections[u.name]);
        if (toAdd.length === 0) {
            setImportModalOpen(false);
            return;
        }
        importBuyersLockRef.current = true;
        setIsImportingBuyers(true);
        try {
            for (const u of toAdd) {
                await InventoryService.addBillBuyer({
                    name: u.name,
                    phone: u.phone || '',
                    location: u.location,
                    creditDays: 15,
                    openingDue: 0,
                    openingDueDate: todayYmd(),
                    openingPaid: 0
                });
            }
            setImportModalOpen(false);
            await handleRefreshAll();
            showToast('success', `Added ${toAdd.length} customer${toAdd.length === 1 ? '' : 's'} to tracker.`);
        } catch (err: any) {
            showToast('error', err?.message || 'Failed to add customers.');
        } finally {
            importBuyersLockRef.current = false;
            setIsImportingBuyers(false);
        }
    };

    const resolveSaleModalProps = (sale: Sale) => {
        const fin = getSaleFinancials(sale);
        const matchedBuyer = sale.buyerId
            ? buyers.find(b => b.id === sale.buyerId)
            : buyers.find(b => (b.name || '').trim().toLowerCase() === (sale.customerName || '').trim().toLowerCase());
        return {
            id: sale.id,
            billNumber: sale.billNumber,
            customerName: sale.customerName,
            customerPhone: sale.customerPhone || matchedBuyer?.phone || sale.transportPersonNumber,
            date: sale.date,
            paymentMode: sale.paymentMode,
            total: fin.total,
            subtotal: sale.subtotal || fin.total,
            items: sale.items,
            billType: sale.billType,
            customerLocation: sale.customerLocation || matchedBuyer?.location,
            transportPersonNumber: sale.transportPersonNumber || matchedBuyer?.transportPhone,
            transportMode: sale.transportMode,
            busName: sale.busName,
            packingCharge: sale.packingCharge,
            cartonCount: sale.cartonCount,
            packingRatePerCarton: sale.packingRatePerCarton,
            tokenAmount: sale.tokenAmount,
            dispatchStatus: sale.dispatchStatus,
            paymentStatus: sale.paymentStatus,
            amountPaid: fin.amountPaid,
            balanceDue: fin.balanceDue,
            packStatus: sale.packStatus
        };
    };

    if (loading) {
        return (
            <div className="flex-1 flex items-center justify-center bg-slate-50 text-slate-500 text-sm font-bold">
                Loading bills & buyer accounts...
            </div>
        );
    }

    return (
        <div className="flex-1 flex flex-col bg-slate-50 h-full overflow-hidden">
            {/* Inline Notification Toast */}
            {toastMsg && (
                <div className={`px-6 py-2.5 text-xs font-bold flex items-center justify-between border-b shrink-0 ${
                    toastMsg.type === 'success'
                        ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                        : 'bg-rose-50 text-rose-900 border-rose-200'
                }`}>
                    <div className="flex items-center gap-2">
                        {toastMsg.type === 'success' ? <CheckCircle2 size={15} className="text-emerald-600" /> : <AlertCircle size={15} className="text-rose-600" />}
                        <span>{toastMsg.text}</span>
                    </div>
                    <button onClick={() => setToastMsg(null)} className="p-0.5 hover:opacity-70 cursor-pointer">
                        <X size={14} />
                    </button>
                </div>
            )}

            {/* Header + Primary Actions */}
            <div className="bg-white border-b border-slate-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-3">
                    {onClose && (
                        <button
                            onClick={onClose}
                            className="p-2 hover:bg-slate-100 rounded-xl transition text-slate-700 cursor-pointer"
                            title="Back to POS"
                        >
                            <ArrowLeft size={20} />
                        </button>
                    )}
                    <div>
                        <h2 className="text-lg sm:text-xl font-black text-slate-900 flex items-center gap-2">
                            <FileText className="text-rose-600" size={22} />
                            Bills &amp; Buyer Due Tracker
                        </h2>
                        <p className="text-xs font-medium text-slate-500">
                            Enter buyers &amp; remaining dues one by one · Add bills · Track payments, overdue days &amp; WhatsApp follow-ups
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {unlinkedBillBuyers.length > 0 && (
                        <button
                            type="button"
                            onClick={handleOpenImportModal}
                            className="px-3 py-2 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
                        >
                            <Download size={14} /> Import {unlinkedBillBuyers.length} Past Buyer{unlinkedBillBuyers.length > 1 ? 's' : ''}
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => setBuyerFormState({ open: true, editing: null })}
                        className="px-3.5 py-2 bg-slate-900 hover:bg-black text-white rounded-xl text-xs font-black flex items-center gap-1.5 shadow-xs transition cursor-pointer whitespace-nowrap"
                    >
                        <UserPlus size={15} /> + Add Buyer
                    </button>
                    <button
                        type="button"
                        onClick={() => setAddBillBuyerId(selectedBuyerId || '')}
                        className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black flex items-center gap-1.5 shadow-xs transition cursor-pointer whitespace-nowrap"
                    >
                        <Plus size={15} /> + Add New Bill
                    </button>
                </div>
            </div>

            {/* 4 KPI Summary Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 px-5 py-3 bg-slate-50 border-b border-slate-200 shrink-0">
                <div className="bg-white p-3 rounded-xl border border-slate-200">
                    <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Total Remaining Due</div>
                    <div className="text-xl font-black text-rose-700 mt-0.5 font-mono tabular-nums">
                        ₹{globalStats.totalRemainingDue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 font-medium">
                        {buyers.length} tracked buyers · {globalStats.unpaidBillCount} unpaid bills
                    </div>
                </div>
                <div className={`p-3 rounded-xl border ${globalStats.overdueAccounts > 0 ? 'bg-amber-50/70 border-amber-300' : 'bg-white border-slate-200'}`}>
                    <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Overdue Accounts</div>
                    <div className="text-xl font-black text-amber-800 mt-0.5 font-mono tabular-nums">
                        ₹{globalStats.overdueDue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                    </div>
                    <div className="text-[11px] text-amber-900/80 mt-0.5 font-medium">
                        {globalStats.overdueAccounts} buyer{globalStats.overdueAccounts === 1 ? '' : 's'} past credit terms
                    </div>
                </div>
                <div className="bg-white p-3 rounded-xl border border-slate-200">
                    <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Follow-Ups Due</div>
                    <div className="text-xl font-black text-slate-900 mt-0.5 font-mono tabular-nums">
                        {globalStats.followUpsDueCount} <span className="text-xs font-bold text-slate-500">buyers</span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 font-medium">
                        {globalStats.packLaterCount > 0 ? `${globalStats.packLaterCount} pack-later awaiting payment` : 'Scheduled today or overdue'}
                    </div>
                </div>
                <div className="bg-white p-3 rounded-xl border border-slate-200">
                    <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Total Collected (Trackers)</div>
                    <div className="text-xl font-black text-emerald-700 mt-0.5 font-mono tabular-nums">
                        ₹{globalStats.buyerCollected.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 font-medium">
                        {payments.length} recorded buyer payment{payments.length === 1 ? '' : 's'}
                    </div>
                </div>
            </div>

            {/* 3 Workspace Tabs */}
            <div className="bg-white border-b border-slate-200 px-5 flex items-center gap-2 overflow-x-auto shrink-0">
                <button
                    type="button"
                    onClick={() => setActiveSection('BUYERS')}
                    className={`px-4 py-3 text-xs font-black border-b-2 transition flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                        activeSection === 'BUYERS'
                            ? 'border-slate-900 text-slate-900'
                            : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                >
                    <Users size={15} />
                    <span>Buyers &amp; Dues ({buyers.length})</span>
                </button>
                <button
                    type="button"
                    onClick={() => setActiveSection('ALL_BILLS')}
                    className={`px-4 py-3 text-xs font-black border-b-2 transition flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                        activeSection === 'ALL_BILLS'
                            ? 'border-slate-900 text-slate-900'
                            : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                >
                    <FileText size={15} />
                    <span>All Bills &amp; Dispatches ({sales.length})</span>
                </button>
                <button
                    type="button"
                    onClick={() => setActiveSection('FOLLOW_UPS')}
                    className={`px-4 py-3 text-xs font-black border-b-2 transition flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                        activeSection === 'FOLLOW_UPS'
                            ? 'border-slate-900 text-slate-900'
                            : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                >
                    <BellRing size={15} />
                    <span>Follow-Up Queue ({buyerSummaries.filter(s => s.netDue > 0).length})</span>
                </button>
            </div>

            {/* ==================== SECTION 1: BUYERS & DUES (MASTER-DETAIL) ==================== */}
            {activeSection === 'BUYERS' && (
                <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
                    {buyers.length === 0 ? (
                        <div className="flex-1 flex items-center justify-center p-6">
                            <div className="bg-white border border-slate-200 rounded-2xl p-8 max-w-lg w-full text-center space-y-4">
                                <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center mx-auto">
                                    <Users size={24} />
                                </div>
                                <div>
                                    <h3 className="text-lg font-black text-slate-900">Start Adding Your Buyers One by One</h3>
                                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                                        Enter each existing customer along with their phone number, credit days, and any already remaining due (with date so we calculate exact days due). Then add new bills, record partial payments, and dispatch on WhatsApp.
                                    </p>
                                </div>
                                <div className="flex flex-wrap gap-2 justify-center pt-1">
                                    <button
                                        type="button"
                                        onClick={() => setBuyerFormState({ open: true, editing: null })}
                                        className="px-5 py-2.5 bg-slate-900 hover:bg-black text-white rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer"
                                    >
                                        <UserPlus size={15} /> + Add First Buyer &amp; Remaining Due
                                    </button>
                                    {unlinkedBillBuyers.length > 0 && (
                                        <button
                                            type="button"
                                            onClick={handleOpenImportModal}
                                            className="px-4 py-2.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-xl text-xs font-bold cursor-pointer"
                                        >
                                            Import {unlinkedBillBuyers.length} Past Bill Buyers
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    ) : (
                        <>
                            {/* Left Pane: Searchable Buyer Directory */}
                            <div className="w-full lg:w-[370px] shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col max-h-[42vh] lg:max-h-none">
                                <div className="p-3 border-b border-slate-200 space-y-2.5 shrink-0">
                                    <div className="relative">
                                        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                        <input
                                            type="text"
                                            value={buyerSearch}
                                            onChange={e => setBuyerSearch(e.target.value)}
                                            placeholder="Search buyer, city, phone..."
                                            className="w-full pl-9 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold outline-none focus:bg-white focus:border-blue-500"
                                        />
                                        {buyerSearch && (
                                            <button
                                                onClick={() => setBuyerSearch('')}
                                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                                            >
                                                <X size={13} />
                                            </button>
                                        )}
                                    </div>

                                    <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-1 overflow-x-auto">
                                            {[
                                                { id: 'ALL', label: 'All' },
                                                { id: 'WITH_DUE', label: 'Due' },
                                                { id: 'OVERDUE', label: 'Overdue' },
                                                { id: 'FOLLOW_UP', label: 'Follow-Up' }
                                            ].map(chip => (
                                                <button
                                                    key={chip.id}
                                                    type="button"
                                                    onClick={() => setBuyerFilter(chip.id as any)}
                                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition whitespace-nowrap cursor-pointer ${
                                                        buyerFilter === chip.id
                                                            ? 'bg-slate-900 text-white'
                                                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                                    }`}
                                                >
                                                    {chip.label}
                                                </button>
                                            ))}
                                        </div>
                                        <select
                                            value={buyerSort}
                                            onChange={e => setBuyerSort(e.target.value as any)}
                                            className="px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-[11px] font-bold text-slate-700 outline-none shrink-0"
                                        >
                                            <option value="DUE_DESC">Sort: Highest Due</option>
                                            <option value="AGE_DESC">Sort: Oldest Days</option>
                                            <option value="FOLLOW_UP">Sort: Follow-Up</option>
                                            <option value="NAME_ASC">Sort: A–Z</option>
                                        </select>
                                    </div>
                                </div>

                                <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
                                    {filteredBuyerSummaries.length === 0 ? (
                                        <div className="p-6 text-center text-xs font-medium text-slate-400">
                                            No buyers match this filter.
                                        </div>
                                    ) : (
                                        filteredBuyerSummaries.map(sum => {
                                            const isSelected = activeBuyerSummary?.buyer.id === sum.buyer.id;
                                            return (
                                                <button
                                                    key={sum.buyer.id}
                                                    type="button"
                                                    onClick={() => setSelectedBuyerId(sum.buyer.id)}
                                                    className={`w-full text-left px-4 py-3 transition cursor-pointer flex items-start justify-between gap-2 ${
                                                        isSelected ? 'bg-slate-100' : 'hover:bg-slate-50'
                                                    }`}
                                                >
                                                    <div className="min-w-0 flex-1">
                                                        <div className="font-bold text-sm text-slate-900 truncate">
                                                            {sum.buyer.name}
                                                        </div>
                                                        <div className="text-[11px] text-slate-500 font-medium truncate mt-0.5">
                                                            {[sum.buyer.location, sum.buyer.phone].filter(Boolean).join(' · ') || 'No city/phone saved'}
                                                        </div>
                                                        <div className="flex items-center gap-2 mt-1.5 text-[11px] font-mono tabular-nums">
                                                            {sum.netDue > 0 ? (
                                                                <span className={`font-bold ${sum.isOverdue ? 'text-rose-700' : 'text-amber-800'}`}>
                                                                    {sum.oldestDueDays}d due{sum.isOverdue ? ` · Overdue ${sum.overdueDays}d` : ''}
                                                                </span>
                                                            ) : (
                                                                <span className="font-bold text-emerald-700">Settled</span>
                                                            )}
                                                            {sum.buyer.nextFollowUpDate && sum.netDue > 0 && (
                                                                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                                                    sum.followUpState === 'OVERDUE' || sum.followUpState === 'TODAY'
                                                                        ? 'bg-amber-100 text-amber-900'
                                                                        : 'bg-slate-100 text-slate-600'
                                                                }`}>
                                                                    FU: {formatShortDate(sum.buyer.nextFollowUpDate)}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>

                                                    <div className="text-right shrink-0">
                                                        <div className={`text-sm font-black font-mono tabular-nums ${
                                                            sum.netDue > 0 ? 'text-rose-700' : 'text-emerald-700'
                                                        }`}>
                                                            ₹{sum.netDue.toLocaleString('en-IN')}
                                                        </div>
                                                        <div className="text-[10px] font-medium text-slate-400 font-mono">
                                                            {sum.bills.length} bill{sum.bills.length === 1 ? '' : 's'}
                                                        </div>
                                                    </div>
                                                </button>
                                            );
                                        })
                                    )}
                                </div>
                            </div>

                            {/* Right Pane: Active Buyer Workspace */}
                            <div className="flex-1 flex flex-col min-w-0 overflow-hidden bg-slate-50">
                                {activeBuyerSummary ? (
                                    <>
                                        {/* Buyer Header */}
                                        <div className="bg-white border-b border-slate-200 px-5 py-4 shrink-0 space-y-3">
                                            <div className="flex flex-wrap items-start justify-between gap-3">
                                                <div>
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <h3 className="text-xl font-black text-slate-900">
                                                            {activeBuyerSummary.buyer.name}
                                                        </h3>
                                                        {activeBuyerSummary.isOverdue && (
                                                            <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 text-[11px] font-black font-mono">
                                                                Overdue {activeBuyerSummary.overdueDays}d
                                                            </span>
                                                        )}
                                                        {activeBuyerSummary.buyer.nextFollowUpDate && activeBuyerSummary.netDue > 0 && (
                                                            <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[11px] font-bold font-mono">
                                                                Next Follow-Up: {formatShortDate(activeBuyerSummary.buyer.nextFollowUpDate)}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 font-medium mt-1">
                                                        {activeBuyerSummary.buyer.phone && (
                                                            <span className="flex items-center gap-1 font-mono">
                                                                <Phone size={13} className="text-slate-400" /> {activeBuyerSummary.buyer.phone}
                                                            </span>
                                                        )}
                                                        {activeBuyerSummary.buyer.location && (
                                                            <span className="flex items-center gap-1">
                                                                <MapPin size={13} className="text-slate-400" /> {activeBuyerSummary.buyer.location}
                                                            </span>
                                                        )}
                                                        {activeBuyerSummary.buyer.transportMode && activeBuyerSummary.buyer.transportMode !== 'NONE' && (
                                                            <span className="flex items-center gap-1">
                                                                <Truck size={13} className="text-blue-600" /> {activeBuyerSummary.buyer.busName || activeBuyerSummary.buyer.transportMode}
                                                            </span>
                                                        )}
                                                        <span className="font-mono text-slate-500">
                                                            Terms: {activeBuyerSummary.buyer.creditDays ?? 15} days
                                                        </span>
                                                    </div>
                                                </div>

                                                <div className="flex flex-wrap items-center gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => setAddBillBuyerId(activeBuyerSummary.buyer.id)}
                                                        className="px-3 py-1.5 bg-slate-900 hover:bg-black text-white rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                                                    >
                                                        <Plus size={14} /> Add Bill
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setPaymentBuyerTarget({ summary: activeBuyerSummary })}
                                                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                                                    >
                                                        <IndianRupee size={14} /> Record Payment
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setFollowUpSummary(activeBuyerSummary)}
                                                        className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                                                    >
                                                        <MessageCircle size={14} /> WhatsApp / Follow-Up
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setBuyerFormState({ open: true, editing: activeBuyerSummary.buyer })}
                                                        className="p-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-xl cursor-pointer"
                                                        title="Edit Buyer"
                                                    >
                                                        <Edit2 size={14} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setConfirmDelete({
                                                                type: 'BUYER',
                                                                id: activeBuyerSummary.buyer.id,
                                                                label: activeBuyerSummary.buyer.name,
                                                                subtext: 'Removes the buyer profile, payment logs, and follow-up history (past bills remain in All Bills).'
                                                            })
                                                        }
                                                        className="p-2 bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-700 border border-slate-200 rounded-xl cursor-pointer"
                                                        title="Delete Buyer"
                                                    >
                                                        <Trash2 size={14} />
                                                    </button>
                                                </div>
                                            </div>

                                            {/* 4 KPI Mini Cards for Buyer */}
                                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                                                <div className="p-2.5 rounded-xl bg-amber-50/60 border border-amber-200">
                                                    <div className="text-[10px] font-bold uppercase text-slate-500">Opening Remaining</div>
                                                    <div className="text-base font-black font-mono tabular-nums text-amber-900">
                                                        ₹{activeBuyerSummary.openingRemaining.toLocaleString('en-IN')}
                                                    </div>
                                                    <div className="text-[10px] text-slate-500 font-mono">
                                                        {activeBuyerSummary.openingRemaining > 0
                                                            ? `${activeBuyerSummary.openingDaysDue}d due since ${formatShortDate(activeBuyerSummary.buyer.openingDueDate)}`
                                                            : (activeBuyerSummary.openingOriginal > 0 ? 'Opening cleared' : 'None')}
                                                    </div>
                                                </div>
                                                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                                                    <div className="text-[10px] font-bold uppercase text-slate-500">Billed ({activeBuyerSummary.bills.length})</div>
                                                    <div className="text-base font-black font-mono tabular-nums text-slate-900">
                                                        ₹{activeBuyerSummary.billsTotal.toLocaleString('en-IN')}
                                                    </div>
                                                    <div className="text-[10px] text-slate-500 font-mono">
                                                        {activeBuyerSummary.unpaidBills.length} unpaid bill{activeBuyerSummary.unpaidBills.length === 1 ? '' : 's'}
                                                    </div>
                                                </div>
                                                <div className="p-2.5 rounded-xl bg-emerald-50/50 border border-emerald-200">
                                                    <div className="text-[10px] font-bold uppercase text-slate-500">Total Paid</div>
                                                    <div className="text-base font-black font-mono tabular-nums text-emerald-700">
                                                        ₹{activeBuyerSummary.totalPaidAll.toLocaleString('en-IN')}
                                                    </div>
                                                    <div className="text-[10px] text-slate-500 font-mono">
                                                        {activeBuyerSummary.payments.length} receipt{activeBuyerSummary.payments.length === 1 ? '' : 's'}
                                                    </div>
                                                </div>
                                                <div className={`p-2.5 rounded-xl border ${activeBuyerSummary.netDue > 0 ? 'bg-rose-50/60 border-rose-200' : 'bg-emerald-50/50 border-emerald-200'}`}>
                                                    <div className="text-[10px] font-bold uppercase text-slate-500">Net Remaining Due</div>
                                                    <div className={`text-base font-black font-mono tabular-nums ${activeBuyerSummary.netDue > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                                                        ₹{activeBuyerSummary.netDue.toLocaleString('en-IN')}
                                                    </div>
                                                    <div className="text-[10px] font-mono font-bold text-slate-600">
                                                        {activeBuyerSummary.netDue > 0 ? `Oldest: ${activeBuyerSummary.oldestDueDays} days due` : 'Account clear'}
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Inner Tabs */}
                                            <div className="flex items-center gap-2 pt-1 border-t border-slate-100">
                                                <button
                                                    type="button"
                                                    onClick={() => setBuyerDetailTab('BILLS')}
                                                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                                                        buyerDetailTab === 'BILLS'
                                                            ? 'bg-slate-900 text-white'
                                                            : 'text-slate-600 hover:bg-slate-100'
                                                    }`}
                                                >
                                                    Bills &amp; Opening Due ({activeBuyerSummary.bills.length})
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setBuyerDetailTab('PAYMENTS')}
                                                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                                                        buyerDetailTab === 'PAYMENTS'
                                                            ? 'bg-slate-900 text-white'
                                                            : 'text-slate-600 hover:bg-slate-100'
                                                    }`}
                                                >
                                                    Payments Ledger ({activeBuyerSummary.payments.length})
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setBuyerDetailTab('FOLLOW_UPS')}
                                                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                                                        buyerDetailTab === 'FOLLOW_UPS'
                                                            ? 'bg-slate-900 text-white'
                                                            : 'text-slate-600 hover:bg-slate-100'
                                                    }`}
                                                >
                                                    Follow-Up History ({activeBuyerSummary.followUps.length})
                                                </button>
                                            </div>
                                        </div>

                                        {/* Inner Tab Content */}
                                        <div className="flex-1 overflow-y-auto p-5 space-y-3">
                                            {buyerDetailTab === 'BILLS' && (
                                                <>
                                                    {/* Opening Remaining Due Card */}
                                                    {activeBuyerSummary.openingOriginal > 0 && (
                                                        <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                                                            <div>
                                                                <div className="flex items-center gap-2 flex-wrap">
                                                                    <span className="text-xs font-black uppercase text-amber-900">
                                                                        Opening / Previous Remaining Due
                                                                    </span>
                                                                    {activeBuyerSummary.openingRemaining > 0 ? (
                                                                        <span className="px-2 py-0.5 rounded bg-amber-100 border border-amber-300 text-amber-950 text-[11px] font-black font-mono">
                                                                            {activeBuyerSummary.openingDaysDue} Days Due
                                                                        </span>
                                                                    ) : (
                                                                        <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                                                                            Settled
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <div className="text-xs text-slate-600 font-medium mt-1 font-mono tabular-nums">
                                                                    Pending since {formatShortDate(activeBuyerSummary.buyer.openingDueDate)} · Original ₹{activeBuyerSummary.openingOriginal.toLocaleString('en-IN')} · Paid ₹{activeBuyerSummary.openingPaid.toLocaleString('en-IN')}
                                                                </div>
                                                                {activeBuyerSummary.buyer.openingNotes && (
                                                                    <div className="text-xs text-slate-600 mt-0.5">
                                                                        Note: {activeBuyerSummary.buyer.openingNotes}
                                                                    </div>
                                                                )}
                                                            </div>
                                                            <div className="flex items-center gap-2">
                                                                <div className="text-right mr-2">
                                                                    <div className="text-[10px] font-bold uppercase text-slate-500">Remaining</div>
                                                                    <div className="text-lg font-black font-mono tabular-nums text-amber-950">
                                                                        ₹{activeBuyerSummary.openingRemaining.toLocaleString('en-IN')}
                                                                    </div>
                                                                </div>
                                                                {activeBuyerSummary.openingRemaining > 0 && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setPaymentBuyerTarget({ summary: activeBuyerSummary })}
                                                                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-black cursor-pointer whitespace-nowrap"
                                                                    >
                                                                        Pay Opening
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </div>
                                                    )}

                                                    {/* Buyer Bills List */}
                                                    {activeBuyerSummary.bills.length === 0 ? (
                                                        <div className="bg-white border border-dashed border-slate-300 rounded-xl p-8 text-center space-y-3">
                                                            <FileText size={32} className="mx-auto text-slate-300" />
                                                            <div className="text-sm font-bold text-slate-700">No Bills Added Yet for {activeBuyerSummary.buyer.name}</div>
                                                            <button
                                                                type="button"
                                                                onClick={() => setAddBillBuyerId(activeBuyerSummary.buyer.id)}
                                                                className="px-4 py-2 bg-slate-900 hover:bg-black text-white rounded-xl text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                                                            >
                                                                <Plus size={14} /> Add New Bill for {activeBuyerSummary.buyer.name}
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        activeBuyerSummary.bills.map(sale => {
                                                            const fin = getSaleFinancials(sale);
                                                            const ageDays = daysSinceDate(sale.date);
                                                            const creditTerms = activeBuyerSummary.buyer.creditDays ?? 15;
                                                            const overdueDays = sale.dueDate ? daysSinceDate(sale.dueDate) : Math.max(0, ageDays - creditTerms);
                                                            const isBillOverdue = fin.balanceDue > 0 && overdueDays > 0;
                                                            const billNo = getSaleBillDisplay(sale);

                                                            return (
                                                                <div key={sale.id} className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row justify-between gap-3 hover:border-slate-300 transition">
                                                                    <div className="space-y-1 flex-1 min-w-0">
                                                                        <div className="flex flex-wrap items-center gap-2">
                                                                            <span className="font-mono font-black text-xs text-blue-800 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                                                                                #{billNo}
                                                                            </span>
                                                                            <span className="text-xs font-bold font-mono text-slate-700">
                                                                                {formatShortDate(sale.date)}
                                                                            </span>
                                                                            {fin.balanceDue > 0 ? (
                                                                                <span className={`text-[11px] font-black font-mono px-2 py-0.5 rounded ${
                                                                                    isBillOverdue ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-900'
                                                                                }`}>
                                                                                    {ageDays}d due{isBillOverdue ? ` · Overdue ${overdueDays}d` : ''}
                                                                                </span>
                                                                            ) : (
                                                                                <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                                                                                    Paid Full
                                                                                </span>
                                                                            )}
                                                                            {(sale.cartonCount || 0) > 0 && (
                                                                                <span className="text-[11px] font-bold font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                                                                                    {sale.cartonCount} Cartons
                                                                                </span>
                                                                            )}
                                                                            {sale.whatsappSentAt && (
                                                                                <span className="text-[11px] font-bold text-emerald-700 flex items-center gap-1">
                                                                                    <MessageCircle size={12} /> WhatsApp Sent {formatShortDate(sale.whatsappSentAt)}
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                        <div className="text-xs text-slate-600 font-medium truncate">
                                                                            {sale.items.map(i => `${i.productName} (${i.quantity.toLocaleString()})`).join(', ')}
                                                                        </div>
                                                                        {sale.notes && (
                                                                            <div className="text-[11px] text-slate-500">Note: {sale.notes}</div>
                                                                        )}
                                                                    </div>

                                                                    <div className="flex sm:flex-col items-end justify-between gap-2 shrink-0">
                                                                        <div className="text-right font-mono tabular-nums">
                                                                            <div className="text-base font-black text-slate-900">
                                                                                ₹{fin.total.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                                            </div>
                                                                            {fin.balanceDue > 0 && (
                                                                                <div className="text-xs font-bold text-rose-700">
                                                                                    Due: ₹{fin.balanceDue.toFixed(2)}
                                                                                    {fin.amountPaid > 0 ? ` (Paid ₹${fin.amountPaid.toFixed(0)})` : ''}
                                                                                </div>
                                                                            )}
                                                                        </div>
                                                                        <div className="flex items-center gap-1.5">
                                                                            {fin.balanceDue > 0 && (
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() => setPaymentBuyerTarget({ summary: activeBuyerSummary, saleId: sale.id })}
                                                                                    className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-black cursor-pointer whitespace-nowrap"
                                                                                >
                                                                                    Pay Bill
                                                                                </button>
                                                                            )}
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => setViewingBill(sale)}
                                                                                className="px-2.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                                                                            >
                                                                                <Eye size={13} /> Bill &amp; WhatsApp
                                                                            </button>
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => handleStartEdit(sale)}
                                                                                className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg border border-slate-200 cursor-pointer"
                                                                                title="Edit Bill"
                                                                            >
                                                                                <Edit2 size={13} />
                                                                            </button>
                                                                            <button
                                                                                type="button"
                                                                                onClick={() =>
                                                                                    setConfirmDelete({
                                                                                        type: 'SALE',
                                                                                        id: sale.id,
                                                                                        label: `Bill #${billNo}`,
                                                                                        subtext: 'Deletes this bill and restores stock if previously deducted.'
                                                                                    })
                                                                                }
                                                                                className="p-1.5 text-slate-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg border border-slate-200 cursor-pointer"
                                                                                title="Delete Bill"
                                                                            >
                                                                                <Trash2 size={13} />
                                                                            </button>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            );
                                                        })
                                                    )}
                                                </>
                                            )}

                                            {buyerDetailTab === 'PAYMENTS' && (
                                                <>
                                                    {activeBuyerSummary.payments.length === 0 ? (
                                                        <div className="bg-white border border-dashed border-slate-300 rounded-xl p-8 text-center space-y-3">
                                                            <IndianRupee size={32} className="mx-auto text-slate-300" />
                                                            <div className="text-sm font-bold text-slate-700">No Payments Recorded Yet</div>
                                                            <button
                                                                type="button"
                                                                onClick={() => setPaymentBuyerTarget({ summary: activeBuyerSummary })}
                                                                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                                                            >
                                                                <Plus size={14} /> Record First Payment
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        activeBuyerSummary.payments.map(pay => (
                                                            <div key={pay.id} className="bg-white border border-slate-200 rounded-xl p-4 flex items-start justify-between gap-3">
                                                                <div className="space-y-1">
                                                                    <div className="flex items-center gap-2 flex-wrap">
                                                                        <span className="text-sm font-black font-mono tabular-nums text-emerald-700">
                                                                            + ₹{pay.amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                                        </span>
                                                                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 text-[11px] font-bold font-mono">
                                                                            {pay.mode}
                                                                        </span>
                                                                        <span className="text-xs font-mono text-slate-500">
                                                                            {formatShortDate(pay.date)}
                                                                        </span>
                                                                        {pay.referenceNo && (
                                                                            <span className="text-[11px] font-mono text-slate-600">
                                                                                Ref: {pay.referenceNo}
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                    <div className="text-xs text-slate-600 font-medium">
                                                                        Settled:{' '}
                                                                        {(pay.allocations || []).map((a, idx) =>
                                                                            a.targetType === 'OPENING_DUE'
                                                                                ? `${idx > 0 ? ' · ' : ''}Opening Due ₹${a.amount.toLocaleString('en-IN')}`
                                                                                : a.targetType === 'BILL'
                                                                                ? `${idx > 0 ? ' · ' : ''}Bill #${a.billNumber || ''} ₹${a.amount.toLocaleString('en-IN')}`
                                                                                : `${idx > 0 ? ' · ' : ''}On Account Credit ₹${a.amount.toLocaleString('en-IN')}`
                                                                        )}
                                                                    </div>
                                                                    {pay.notes && <div className="text-[11px] text-slate-500">Note: {pay.notes}</div>}
                                                                </div>
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        setConfirmDelete({
                                                                            type: 'PAYMENT',
                                                                            id: pay.id,
                                                                            label: `Payment ₹${pay.amount.toLocaleString('en-IN')}`,
                                                                            subtext: 'Reverses this payment and restores due balances on the linked bills/opening due.'
                                                                        })
                                                                    }
                                                                    className="p-1.5 text-slate-400 hover:text-rose-700 hover:bg-rose-50 rounded-lg border border-slate-200 cursor-pointer shrink-0"
                                                                    title="Reverse / Delete Payment"
                                                                >
                                                                    <Trash2 size={14} />
                                                                </button>
                                                            </div>
                                                        ))
                                                    )}
                                                </>
                                            )}

                                            {buyerDetailTab === 'FOLLOW_UPS' && (
                                                <>
                                                    <div className="flex justify-end">
                                                        <button
                                                            type="button"
                                                            onClick={() => setFollowUpSummary(activeBuyerSummary)}
                                                            className="px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer"
                                                        >
                                                            <MessageCircle size={14} /> Send WhatsApp Reminder &amp; Log Follow-Up
                                                        </button>
                                                    </div>
                                                    {activeBuyerSummary.followUps.length === 0 ? (
                                                        <div className="bg-white border border-dashed border-slate-300 rounded-xl p-8 text-center space-y-2">
                                                            <PhoneCall size={30} className="mx-auto text-slate-300" />
                                                            <div className="text-sm font-bold text-slate-700">No Follow-Ups Logged Yet</div>
                                                            <p className="text-xs text-slate-500">
                                                                Send a WhatsApp due statement or log calls &amp; payment promises here.
                                                            </p>
                                                        </div>
                                                    ) : (
                                                        activeBuyerSummary.followUps.map(fu => (
                                                            <div key={fu.id} className="bg-white border border-slate-200 rounded-xl p-4 flex items-start justify-between gap-3">
                                                                <div className="space-y-1">
                                                                    <div className="flex items-center gap-2 flex-wrap">
                                                                        <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-[10px] font-black uppercase">
                                                                            {fu.channel}
                                                                        </span>
                                                                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 text-[11px] font-bold">
                                                                            {fu.outcome.replace(/_/g, ' ')}
                                                                        </span>
                                                                        <span className="text-xs font-mono text-slate-500">
                                                                            {formatShortDate(fu.date)}
                                                                        </span>
                                                                    </div>
                                                                    {(fu.promisedAmount || fu.promisedDate) && (
                                                                        <div className="text-xs font-bold text-amber-900 font-mono">
                                                                            Promised:{' '}
                                                                            {fu.promisedAmount ? `₹${fu.promisedAmount.toLocaleString('en-IN')}` : ''}{' '}
                                                                            {fu.promisedDate ? `on ${formatShortDate(fu.promisedDate)}` : ''}
                                                                        </div>
                                                                    )}
                                                                    {fu.nextFollowUpDate && (
                                                                        <div className="text-xs text-slate-600 font-mono">
                                                                            Next Follow-Up: {formatShortDate(fu.nextFollowUpDate)}
                                                                        </div>
                                                                    )}
                                                                    {fu.note && <div className="text-xs text-slate-700">{fu.note}</div>}
                                                                </div>
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        setConfirmDelete({
                                                                            type: 'FOLLOWUP',
                                                                            id: fu.id,
                                                                            label: 'Follow-Up Log Entry'
                                                                        })
                                                                    }
                                                                    className="p-1.5 text-slate-400 hover:text-rose-700 hover:bg-rose-50 rounded-lg border border-slate-200 cursor-pointer shrink-0"
                                                                >
                                                                    <Trash2 size={14} />
                                                                </button>
                                                            </div>
                                                        ))
                                                    )}
                                                </>
                                            )}
                                        </div>
                                    </>
                                ) : null}
                            </div>
                        </>
                    )}
                </div>
            )}

            {/* ==================== SECTION 2: ALL BILLS & DISPATCHES ==================== */}
            {activeSection === 'ALL_BILLS' && (
                <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
                    <div className="px-5 py-3 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                            {[
                                { id: 'ALL', label: `All (${sales.length})` },
                                { id: 'PENDING_PAYMENT', label: `Unpaid (${globalStats.unpaidBillCount})` },
                                { id: 'OVERDUE', label: `Overdue (${globalStats.overdueBillCount})` },
                                { id: 'DETAILED', label: `Detailed (${globalStats.detailedCount})` },
                                { id: 'PACK_LATER', label: `Pack Later (${globalStats.packLaterCount})` },
                                { id: 'NORMAL', label: `Cash Memos (${globalStats.normalCount})` }
                            ].map(chip => (
                                <button
                                    key={chip.id}
                                    type="button"
                                    onClick={() => setBillFilter(chip.id as any)}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                                        billFilter === chip.id
                                            ? 'bg-slate-900 text-white'
                                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                    }`}
                                >
                                    {chip.label}
                                </button>
                            ))}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 ml-auto">
                            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1 text-xs">
                                <Calendar size={13} className="text-slate-400 shrink-0" />
                                <input
                                    type="date"
                                    value={startDate}
                                    onChange={e => setStartDate(e.target.value)}
                                    className="bg-transparent text-xs font-bold text-slate-800 outline-none font-mono"
                                />
                                <span className="text-slate-400">–</span>
                                <input
                                    type="date"
                                    value={endDate}
                                    onChange={e => setEndDate(e.target.value)}
                                    className="bg-transparent text-xs font-bold text-slate-800 outline-none font-mono"
                                />
                                {(startDate || endDate) && (
                                    <button
                                        onClick={() => { setStartDate(''); setEndDate(''); }}
                                        className="text-slate-400 hover:text-slate-700 cursor-pointer"
                                    >
                                        <X size={13} />
                                    </button>
                                )}
                            </div>
                            <div className="relative w-64">
                                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    value={billSearch}
                                    onChange={e => setBillSearch(e.target.value)}
                                    placeholder="Search buyer, bill #, item..."
                                    className="w-full pl-8 pr-7 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold outline-none focus:bg-white focus:border-blue-500"
                                />
                                {billSearch && (
                                    <button
                                        onClick={() => setBillSearch('')}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                                    >
                                        <X size={13} />
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="flex-1 overflow-y-auto p-5 space-y-3">
                        {filteredSales.length === 0 ? (
                            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center text-slate-400">
                                <FileText size={40} className="mx-auto mb-2 opacity-40" />
                                <div className="text-base font-black text-slate-700">No Matching Bills</div>
                            </div>
                        ) : (
                            filteredSales.map(sale => {
                                const billNum = getSaleBillDisplay(sale);
                                const fin = getSaleFinancials(sale);
                                const ageDays = daysSinceDate(sale.date);
                                const linkedSummary = sale.buyerId
                                    ? buyerSummariesMap.get(sale.buyerId)
                                    : buyerSummaries.find(s => (s.buyer.name || '').trim().toLowerCase() === (sale.customerName || '').trim().toLowerCase());
                                const terms = linkedSummary?.buyer.creditDays ?? 15;
                                const overdueDays = sale.dueDate ? daysSinceDate(sale.dueDate) : Math.max(0, ageDays - terms);
                                const isBillOverdue = fin.balanceDue > 0 && overdueDays > 0;
                                const isPackLaterAwaiting = sale.packStatus === 'PACK_LATER' && !sale.movedToPackingOrder;
                                const totalPieces = sale.items.reduce((s, i) => s + i.quantity, 0);
                                const customerName = sale.customerName?.trim() || (sale.billType === 'DETAILED' ? 'Detailed Customer' : 'Counter Cash');

                                return (
                                    <div key={sale.id} className="bg-white rounded-xl p-4 border border-slate-200 flex flex-col md:flex-row justify-between gap-4 hover:border-slate-300 transition">
                                        <div className="flex-1 min-w-0 space-y-1.5">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="font-mono font-black text-blue-800 text-xs bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                                                    #{billNum}
                                                </span>
                                                <h3 className="text-base font-black text-slate-900">{customerName}</h3>
                                                {!linkedSummary && sale.customerName?.trim() && sale.customerName.toLowerCase() !== 'counter cash' && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setBuyerFormState({ open: true, editing: null, prefillName: customerName })}
                                                        className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
                                                    >
                                                        + Track Buyer
                                                    </button>
                                                )}
                                                {fin.balanceDue > 0 ? (
                                                    <span className={`text-[11px] font-black font-mono px-2 py-0.5 rounded ${
                                                        isBillOverdue ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-900'
                                                    }`}>
                                                        Due ₹{fin.balanceDue.toFixed(0)} · {ageDays}d due
                                                    </span>
                                                ) : (
                                                    <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                                                        Paid Full ({sale.paymentMode || 'CASH'})
                                                    </span>
                                                )}
                                                {isPackLaterAwaiting && (
                                                    <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-900">
                                                        Pack Later (Awaiting Payment)
                                                    </span>
                                                )}
                                                {sale.whatsappSentAt && (
                                                    <span className="text-[11px] font-bold text-emerald-700 flex items-center gap-1">
                                                        <MessageCircle size={12} /> Sent {formatShortDate(sale.whatsappSentAt)}
                                                    </span>
                                                )}
                                            </div>

                                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 font-medium">
                                                <span className="font-mono text-slate-600">{formatShortDate(sale.date)}</span>
                                                {sale.customerLocation && <span>{sale.customerLocation}</span>}
                                                {sale.busName && <span>Transport: {sale.busName}</span>}
                                                {(sale.cartonCount || 0) > 0 && (
                                                    <span className="font-mono font-bold text-slate-700">{sale.cartonCount} Cartons</span>
                                                )}
                                                {(sale.customerPhone || sale.transportPersonNumber) && (
                                                    <span className="font-mono">{sale.customerPhone || sale.transportPersonNumber}</span>
                                                )}
                                            </div>

                                            <div className="text-xs text-slate-600 bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-100 truncate">
                                                <strong className="text-slate-800">{sale.items.length} items</strong> ({totalPieces.toLocaleString()} pcs):{' '}
                                                {sale.items.map(i => `${i.productName} (${i.quantity.toLocaleString()})`).join(', ')}
                                            </div>
                                        </div>

                                        <div className="flex sm:flex-col items-end justify-between gap-2 shrink-0">
                                            <div className="text-right font-mono tabular-nums">
                                                <div className="text-lg font-black text-slate-900">₹{fin.total.toFixed(2)}</div>
                                                {fin.balanceDue > 0 && (
                                                    <div className="text-xs font-bold text-rose-700">Bal: ₹{fin.balanceDue.toFixed(2)}</div>
                                                )}
                                            </div>

                                            <div className="flex flex-wrap items-center gap-1.5">
                                                {isPackLaterAwaiting ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleOpenPosPaymentModal(sale)}
                                                        className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-black cursor-pointer whitespace-nowrap"
                                                    >
                                                        Pay &amp; Pack
                                                    </button>
                                                ) : fin.balanceDue > 0 ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            if (linkedSummary) {
                                                                setPaymentBuyerTarget({ summary: linkedSummary, saleId: sale.id });
                                                            } else {
                                                                handleOpenPosPaymentModal(sale);
                                                            }
                                                        }}
                                                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black cursor-pointer whitespace-nowrap"
                                                    >
                                                        Pay Balance
                                                    </button>
                                                ) : null}

                                                <button
                                                    type="button"
                                                    onClick={() => setViewingBill(sale)}
                                                    className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                                                >
                                                    <Eye size={14} /> View &amp; WhatsApp
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleStartEdit(sale)}
                                                    className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl border border-slate-200 cursor-pointer"
                                                >
                                                    <Edit2 size={14} />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setConfirmDelete({
                                                            type: 'SALE',
                                                            id: sale.id,
                                                            label: `Bill #${billNum} (${customerName})`,
                                                            subtext: 'Restores inventory and reverses payment ledger entries.'
                                                        })
                                                    }
                                                    className="p-2 text-slate-600 hover:text-rose-700 hover:bg-rose-50 rounded-xl border border-slate-200 cursor-pointer"
                                                >
                                                    <Trash2 size={14} />
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>
            )}

            {/* ==================== SECTION 3: FOLLOW-UP QUEUE ==================== */}
            {activeSection === 'FOLLOW_UPS' && (
                <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
                    <div className="px-5 py-3 bg-white border-b border-slate-200 flex flex-wrap items-center gap-2 shrink-0">
                        {[
                            { id: 'ALL_DUE', label: 'All With Remaining Due' },
                            { id: 'DUE_TODAY', label: `Follow-Up Today / Missed (${globalStats.followUpsDueCount})` },
                            { id: 'OVERDUE', label: `Past Credit Terms (${globalStats.overdueAccounts})` },
                            { id: 'AGE_15', label: '15–29 Days Due' },
                            { id: 'AGE_30', label: '30+ Days Due' }
                        ].map(chip => (
                            <button
                                key={chip.id}
                                type="button"
                                onClick={() => setQueueFilter(chip.id as any)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                                    queueFilter === chip.id
                                        ? 'bg-slate-900 text-white'
                                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                }`}
                            >
                                {chip.label}
                            </button>
                        ))}
                    </div>

                    <div className="flex-1 overflow-y-auto p-5 space-y-3">
                        {followUpQueueList.length === 0 ? (
                            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-2">
                                <CheckCircle2 size={36} className="mx-auto text-emerald-500" />
                                <div className="text-base font-black text-slate-800">No Pending Follow-Ups in This View</div>
                                <p className="text-xs text-slate-500">All matching buyers are settled or not scheduled yet.</p>
                            </div>
                        ) : (
                            followUpQueueList.map(sum => {
                                const latestFu = sum.followUps[0];
                                return (
                                    <div key={sum.buyer.id} className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
                                        <div className="space-y-1 flex-1 min-w-0">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setSelectedBuyerId(sum.buyer.id);
                                                        setActiveSection('BUYERS');
                                                    }}
                                                    className="text-base font-black text-slate-900 hover:text-blue-700 cursor-pointer text-left"
                                                >
                                                    {sum.buyer.name}
                                                </button>
                                                <span className={`px-2 py-0.5 rounded text-[11px] font-black font-mono ${
                                                    sum.oldestDueDays >= 30
                                                        ? 'bg-rose-100 text-rose-800'
                                                        : sum.oldestDueDays >= 15
                                                        ? 'bg-amber-100 text-amber-900'
                                                        : 'bg-slate-100 text-slate-800'
                                                }`}>
                                                    {sum.oldestDueDays} Days Due
                                                </span>
                                                {sum.isOverdue && (
                                                    <span className="px-2 py-0.5 rounded bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-bold font-mono">
                                                        Overdue by {sum.overdueDays}d
                                                    </span>
                                                )}
                                                {sum.buyer.nextFollowUpDate && (
                                                    <span className={`px-2 py-0.5 rounded text-[11px] font-bold font-mono ${
                                                        sum.followUpState === 'OVERDUE' || sum.followUpState === 'TODAY'
                                                            ? 'bg-amber-100 text-amber-950 border border-amber-300'
                                                            : 'bg-slate-100 text-slate-600'
                                                    }`}>
                                                        Next Follow-Up: {formatShortDate(sum.buyer.nextFollowUpDate)}
                                                    </span>
                                                )}
                                            </div>

                                            <div className="text-xs text-slate-600 font-medium font-mono tabular-nums">
                                                {[
                                                    sum.buyer.phone || 'No phone',
                                                    sum.buyer.location,
                                                    sum.openingRemaining > 0 ? `Opening ₹${sum.openingRemaining.toLocaleString('en-IN')}` : null,
                                                    sum.unpaidBills.length > 0 ? `${sum.unpaidBills.length} Unpaid Bill${sum.unpaidBills.length > 1 ? 's' : ''} (₹${sum.billsRemaining.toLocaleString('en-IN')})` : null
                                                ].filter(Boolean).join(' · ')}
                                            </div>

                                            {latestFu && (
                                                <div className="text-xs text-slate-500 bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-100 inline-block">
                                                    Last ({formatShortDate(latestFu.date)} · {latestFu.channel}):{' '}
                                                    <strong className="text-slate-700">{latestFu.outcome.replace(/_/g, ' ')}</strong>
                                                    {latestFu.note ? ` — ${latestFu.note}` : ''}
                                                </div>
                                            )}
                                        </div>

                                        <div className="flex flex-wrap items-center gap-3 shrink-0 w-full lg:w-auto justify-between lg:justify-end">
                                            <div className="text-left lg:text-right mr-2">
                                                <div className="text-[10px] font-bold uppercase text-slate-500">Net Balance Due</div>
                                                <div className="text-xl font-black font-mono tabular-nums text-rose-700">
                                                    ₹{sum.netDue.toLocaleString('en-IN')}
                                                </div>
                                            </div>
                                            <div className="flex flex-wrap items-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => setFollowUpSummary(sum)}
                                                    className="px-3 py-2 bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                                                >
                                                    <MessageCircle size={14} /> WhatsApp Reminder
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setPaymentBuyerTarget({ summary: sum })}
                                                    className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                                                >
                                                    <IndianRupee size={14} /> Record Payment
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>
            )}

            {/* ==================== MODALS ==================== */}

            {buyerFormState.open && (
                <BuyerFormModal
                    editingBuyer={buyerFormState.editing}
                    prefillName={buyerFormState.prefillName}
                    unlinkedNames={unlinkedNamesOnly}
                    retailCustomers={retailCustomers}
                    existingBuyerNames={existingBuyerNames}
                    onSaved={async (savedBuyer, keepOpen) => {
                        await handleRefreshAll();
                        setSelectedBuyerId(savedBuyer.id);
                        showToast('success', `Saved buyer "${savedBuyer.name}".`);
                        if (!keepOpen) setActiveSection('BUYERS');
                    }}
                    onClose={() => setBuyerFormState({ open: false })}
                />
            )}

            {addBillBuyerId !== undefined && (
                <AddBuyerBillModal
                    buyers={buyers}
                    buyerSummariesMap={buyerSummariesMap}
                    products={products}
                    initialBuyerId={addBillBuyerId || undefined}
                    onCreated={async (createdSale, openBillModal) => {
                        await handleRefreshAll();
                        if (createdSale.buyerId) setSelectedBuyerId(createdSale.buyerId);
                        showToast('success', `Bill #${getSaleBillDisplay(createdSale)} saved for ${createdSale.customerName}.`);
                        if (openBillModal) setViewingBill(createdSale);
                    }}
                    onClose={() => setAddBillBuyerId(undefined)}
                />
            )}

            {paymentBuyerTarget && (() => {
                const target = paymentBuyerTarget;
                const buyerName = target.summary.buyer.name;
                return (
                    <RecordBuyerPaymentModal
                        summary={target.summary}
                        initialSaleId={target.saleId}
                        onSaved={async () => {
                            await handleRefreshAll();
                            showToast('success', `Payment saved for ${buyerName}.`);
                        }}
                        onClose={() => setPaymentBuyerTarget(null)}
                    />
                );
            })()}

            {followUpSummary && (() => {
                const targetSummary = followUpSummary;
                const buyerName = targetSummary.buyer.name;
                return (
                    <BuyerFollowUpModal
                        summary={targetSummary}
                        onSaved={async () => {
                            await handleRefreshAll();
                            showToast('success', `Follow-up saved for ${buyerName}.`);
                        }}
                        onClose={() => setFollowUpSummary(null)}
                    />
                );
            })()}

            {viewingBill && (
                <BillModal
                    sale={resolveSaleModalProps(viewingBill)}
                    onClose={() => setViewingBill(null)}
                    onEdit={() => {
                        const s = viewingBill;
                        setViewingBill(null);
                        handleStartEdit(s);
                    }}
                    onWhatsAppSent={async () => {
                        await InventoryService.markSaleWhatsAppSent(viewingBill.id);
                        await handleRefreshAll();
                    }}
                />
            )}

            {/* Import Past Unlinked Buyers Modal */}
            {importModalOpen && (
                <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[85vh]">
                        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
                            <div>
                                <h3 className="text-xl font-black">Add Old Customers from Bills</h3>
                                <p className="text-sm text-slate-300 mt-0.5">Tick the customers you want to track</p>
                            </div>
                            <button
                                type="button"
                                disabled={isImportingBuyers}
                                onClick={() => setImportModalOpen(false)}
                                className="text-slate-300 hover:text-white cursor-pointer disabled:opacity-50"
                            >
                                <X size={20} />
                            </button>
                        </div>
                        <div className="p-4 overflow-y-auto divide-y divide-slate-100 flex-1">
                            {unlinkedBillBuyers.map(u => (
                                <label key={u.name} className="flex items-center justify-between gap-3 py-3 px-2 hover:bg-slate-50 rounded-lg cursor-pointer">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <input
                                            type="checkbox"
                                            checked={!!importSelections[u.name]}
                                            onChange={e => setImportSelections(prev => ({ ...prev, [u.name]: e.target.checked }))}
                                            className="w-4 h-4 rounded text-slate-900"
                                        />
                                        <div className="min-w-0">
                                            <div className="font-bold text-base text-slate-900 truncate">{u.name}</div>
                                            <div className="text-sm text-slate-500 font-mono">
                                                {[u.location, u.phone, `${u.billCount} bill${u.billCount > 1 ? 's' : ''}`].filter(Boolean).join(' · ')}
                                            </div>
                                        </div>
                                    </div>
                                    {u.dueTotal > 0 && (
                                        <span className="text-sm font-black font-mono text-rose-700 shrink-0">
                                            ₹{u.dueTotal.toLocaleString('en-IN')} due
                                        </span>
                                    )}
                                </label>
                            ))}
                        </div>
                        <div className="px-5 py-4 bg-slate-50 border-t border-slate-200 flex gap-3 justify-end">
                            <button
                                type="button"
                                disabled={isImportingBuyers}
                                onClick={() => setImportModalOpen(false)}
                                className="px-4 py-2.5 bg-white border border-slate-300 text-slate-700 rounded-xl text-sm font-bold cursor-pointer disabled:opacity-50"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={isImportingBuyers}
                                onClick={handleConfirmImport}
                                className="px-5 py-2.5 bg-slate-900 hover:bg-black text-white rounded-xl text-sm font-black cursor-pointer disabled:opacity-50"
                            >
                                {isImportingBuyers ? 'Adding...' : 'Add Selected & Close'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Inline Delete Confirmation Modal */}
            {confirmDelete && (
                <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl border border-slate-200 p-6 space-y-5">
                        <div className="flex items-start gap-3.5">
                            <div className="w-11 h-11 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                                <Trash2 size={22} />
                            </div>
                            <div>
                                <h3 className="text-xl font-black text-slate-900">Delete {confirmDelete.label}?</h3>
                                <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                                    {confirmDelete.subtext || 'Once deleted, this cannot be brought back.'}
                                </p>
                            </div>
                        </div>
                        <div className="flex gap-3 justify-end pt-1">
                            <button
                                type="button"
                                disabled={isConfirmDeleting}
                                onClick={() => setConfirmDelete(null)}
                                className="px-4 py-2.5 bg-white border border-slate-300 text-slate-700 rounded-xl text-sm font-bold hover:bg-slate-100 cursor-pointer disabled:opacity-50"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={isConfirmDeleting}
                                onClick={executeConfirmDelete}
                                className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-sm font-black cursor-pointer disabled:opacity-50"
                            >
                                {isConfirmDeleting ? 'Deleting...' : 'Confirm & Delete'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Legacy POS Payment & Pack Later Modal */}
            {posPaymentSale && (
                <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl w-full max-w-md overflow-hidden shadow-2xl border border-slate-200">
                        <div className="bg-amber-600 text-white px-6 py-4 flex items-center justify-between">
                            <div>
                                <h3 className="text-xl font-black flex items-center gap-2">
                                    <IndianRupee size={20} /> Receive Payment
                                </h3>
                                <p className="text-sm text-amber-100 mt-0.5">
                                    #{getSaleBillDisplay(posPaymentSale)} · {posPaymentSale.customerName || 'Customer'}
                                </p>
                            </div>
                            <button
                                type="button"
                                disabled={isSubmittingPosPay}
                                onClick={() => setPosPaymentSale(null)}
                                className="text-white/80 hover:text-white cursor-pointer disabled:opacity-50"
                            >
                                <X size={20} />
                            </button>
                        </div>
                        <form onSubmit={handleSubmitPosPayment} className="p-6 space-y-5">
                            <div>
                                <label className="block text-sm font-bold text-slate-700 mb-1.5">Amount Paid (₹)</label>
                                <input
                                    type="number"
                                    step="0.01"
                                    required
                                    value={posPayAmount}
                                    onChange={e => setPosPayAmount(e.target.value)}
                                    className="w-full text-2xl font-black font-mono px-4 py-3 border-2 border-amber-300 rounded-xl focus:border-amber-600 outline-none"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-slate-700 mb-1.5">Payment Method</label>
                                <div className="grid grid-cols-2 gap-2.5">
                                    {(['CASH', 'UPI'] as const).map(m => (
                                        <button
                                            key={m}
                                            type="button"
                                            onClick={() => setPosPayMode(m)}
                                            className={`py-3 rounded-xl text-sm font-black border cursor-pointer ${
                                                posPayMode === m
                                                    ? 'bg-slate-900 text-white border-slate-900'
                                                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                                            }`}
                                        >
                                            {m === 'CASH' ? 'Cash' : 'UPI / Online'}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            {posPaymentSale.packStatus === 'PACK_LATER' && !posPaymentSale.movedToPackingOrder && (
                                <label className="flex items-center gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-800 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={posMoveToPacking}
                                        onChange={e => setPosMoveToPacking(e.target.checked)}
                                        className="w-4 h-4 rounded text-blue-600"
                                    />
                                    <span>Send Order for Packing</span>
                                </label>
                            )}
                            <div className="flex gap-3 pt-1">
                                <button
                                    type="button"
                                    disabled={isSubmittingPosPay}
                                    onClick={() => setPosPaymentSale(null)}
                                    className="flex-1 py-3 bg-white border border-slate-300 text-slate-700 rounded-xl text-sm font-bold cursor-pointer disabled:opacity-50"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSubmittingPosPay}
                                    className="flex-1 py-3 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-sm font-black cursor-pointer disabled:opacity-50"
                                >
                                    {isSubmittingPosPay ? 'Saving...' : 'Save & Close'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Full Bill Editor Modal */}
            {editingSale && (
                <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4 overflow-y-auto">
                    <div className="bg-white rounded-2xl w-full max-w-3xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh]">
                        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between shrink-0">
                            <div>
                                <h3 className="text-xl font-black flex items-center gap-2">
                                    <Edit2 size={20} className="text-blue-400" /> Edit Bill #{getSaleBillDisplay(editingSale)}
                                </h3>
                                <p className="text-sm text-slate-300 mt-0.5">
                                    Change customer info, items, cartons, or charges
                                </p>
                            </div>
                            <button
                                type="button"
                                disabled={isSavingEdit}
                                onClick={() => setEditingSale(null)}
                                className="text-slate-300 hover:text-white cursor-pointer disabled:opacity-50"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <div className="p-6 overflow-y-auto flex-1 space-y-5">
                            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
                                <div className="sm:col-span-2">
                                    <label className="block text-sm font-bold text-slate-700 mb-1.5">Customer Name *</label>
                                    <input
                                        type="text"
                                        value={editCustomerName}
                                        onChange={e => setEditCustomerName(e.target.value)}
                                        className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-bold text-sm outline-none focus:border-blue-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-slate-700 mb-1.5">Bill No.</label>
                                    <input
                                        type="text"
                                        value={editBillNumber}
                                        onChange={e => setEditBillNumber(e.target.value)}
                                        placeholder="Auto"
                                        className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-bold font-mono text-sm outline-none focus:border-blue-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-slate-700 mb-1.5">Due Date</label>
                                    <input
                                        type="date"
                                        value={editDueDate}
                                        onChange={e => setEditDueDate(e.target.value)}
                                        className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-bold font-mono text-sm outline-none focus:border-blue-500"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                                <div>
                                    <label className="block text-sm font-bold text-slate-700 mb-1.5">Bill Date &amp; Time</label>
                                    <input
                                        type="datetime-local"
                                        value={editDate}
                                        onChange={e => setEditDate(e.target.value)}
                                        className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-bold font-mono text-sm outline-none focus:border-blue-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-slate-700 mb-1.5">Payment Type</label>
                                    <select
                                        value={editPaymentMode}
                                        onChange={e => setEditPaymentMode(e.target.value as any)}
                                        className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-bold text-sm outline-none focus:border-blue-500"
                                    >
                                        <option value="CASH">Cash</option>
                                        <option value="UPI">UPI / Online</option>
                                        <option value="CREDIT">Credit (Due)</option>
                                        <option value="WHOLESALE">Wholesale</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-slate-700 mb-1.5">Delivery Status</label>
                                    <select
                                        value={editDispatchStatus}
                                        onChange={e => setEditDispatchStatus(e.target.value as any)}
                                        className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-bold text-sm outline-none focus:border-blue-500"
                                    >
                                        <option value="DELIVERED">Delivered</option>
                                        <option value="PENDING">Pending Delivery</option>
                                    </select>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
                                <div>
                                    <label className="block text-sm font-bold text-slate-700 mb-1.5">City</label>
                                    <input
                                        type="text"
                                        value={editLocation}
                                        onChange={e => setEditLocation(e.target.value)}
                                        placeholder="City / Town"
                                        className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-bold text-sm outline-none focus:border-blue-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-slate-700 mb-1.5">Delivery Mode</label>
                                    <select
                                        value={editTransportMode}
                                        onChange={e => {
                                            const nextMode = e.target.value as 'NONE' | 'BUS' | 'TRANSPORT';
                                            const nextRate = getDefaultCartonRate(nextMode);
                                            setEditTransportMode(nextMode);
                                            setEditPackingRatePerCarton(nextRate);
                                            if (editCartonCount > 0) {
                                                setEditPackingCharge(editCartonCount * nextRate);
                                            }
                                        }}
                                        className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-bold text-sm outline-none focus:border-blue-500"
                                    >
                                        <option value="NONE">Hand Delivery (₹0)</option>
                                        <option value="TRANSPORT">Transport (₹150/ctn)</option>
                                        <option value="BUS">Bus (₹250/ctn)</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-slate-700 mb-1.5">Bus / Transport Name</label>
                                    <input
                                        type="text"
                                        value={editBusName}
                                        onChange={e => {
                                            setEditBusName(e.target.value);
                                            if (e.target.value && editTransportMode === 'NONE') {
                                                setEditTransportMode('TRANSPORT');
                                                setEditPackingRatePerCarton(150);
                                                if (editCartonCount > 0) setEditPackingCharge(editCartonCount * 150);
                                            }
                                        }}
                                        placeholder="Name"
                                        className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-bold text-sm outline-none focus:border-blue-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-slate-700 mb-1.5">Phone / WhatsApp</label>
                                    <input
                                        type="text"
                                        value={editPhone}
                                        onChange={e => setEditPhone(e.target.value)}
                                        placeholder="10-digit number"
                                        className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-bold font-mono text-sm outline-none focus:border-blue-500"
                                    />
                                </div>
                            </div>

                            <div className="space-y-2.5">
                                <h4 className="font-black text-slate-900 text-sm">Items ({editItems.length})</h4>
                                {editItems.map((item, idx) => (
                                    <div key={idx} className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-200 gap-2.5">
                                        <div className="font-bold text-slate-900 text-sm flex-1">{item.productName}</div>
                                        <div className="flex items-center gap-2">
                                            <input
                                                type="number"
                                                value={item.quantity}
                                                onChange={e => {
                                                    const copy = [...editItems];
                                                    copy[idx] = { ...copy[idx], quantity: parseInt(e.target.value, 10) || 0 };
                                                    setEditItems(copy);
                                                }}
                                                className="w-24 p-2 bg-white border border-slate-300 rounded-lg font-bold font-mono text-center text-sm"
                                            />
                                            <input
                                                type="number"
                                                step="0.01"
                                                value={item.unitPrice}
                                                onChange={e => {
                                                    const copy = [...editItems];
                                                    copy[idx] = { ...copy[idx], unitPrice: parseFloat(e.target.value) || 0 };
                                                    setEditItems(copy);
                                                }}
                                                className="w-24 p-2 bg-white border border-slate-300 rounded-lg font-bold font-mono text-center text-sm"
                                            />
                                            <div className="w-24 text-right font-mono font-black text-sm text-slate-900 tabular-nums">
                                                ₹{((item.quantity / 1000) * item.unitPrice).toFixed(2)}
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => setEditItems(editItems.filter((_, i) => i !== idx))}
                                                className="p-1.5 text-rose-500 hover:bg-rose-50 rounded cursor-pointer"
                                            >
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    </div>
                                ))}

                                <div className="p-3 bg-blue-50/60 rounded-xl border border-blue-200 grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                                    <select
                                        value={addItemId}
                                        onChange={e => {
                                            setAddItemId(e.target.value);
                                            const p = products.find(pr => pr.id === e.target.value);
                                            if (p) setAddItemPrice(String(p.price || 0));
                                        }}
                                        className="sm:col-span-2 p-2.5 bg-white border border-blue-200 rounded-lg text-sm font-bold"
                                    >
                                        <option value="">-- Select Product --</option>
                                        {products.map(p => (
                                            <option key={p.id} value={p.id}>
                                                {p.name} ({p.size}) - ₹{p.price}/1k
                                            </option>
                                        ))}
                                    </select>
                                    <input
                                        type="number"
                                        placeholder="Qty (pcs)"
                                        value={addItemQty}
                                        onChange={e => setAddItemQty(e.target.value)}
                                        className="p-2.5 bg-white border border-blue-200 rounded-lg text-sm font-bold font-mono text-center"
                                    />
                                    <button
                                        type="button"
                                        onClick={handleAddEditItem}
                                        disabled={!addItemId || !addItemQty}
                                        className="py-2.5 bg-blue-600 text-white font-bold rounded-lg text-sm hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                                    >
                                        + Add Item
                                    </button>
                                </div>
                            </div>

                            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3 text-sm font-bold">
                                <div className="flex justify-between text-slate-600">
                                    <span>Items Total</span>
                                    <span className="font-mono tabular-nums">₹{editSubtotal.toFixed(2)}</span>
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                                    <div>
                                        <label className="block text-xs font-bold text-slate-600 mb-1">Cartons</label>
                                        <input
                                            type="number"
                                            min="0"
                                            value={editCartonCount || ''}
                                            onChange={e => {
                                                const c = Math.max(0, Number(e.target.value) || 0);
                                                setEditCartonCount(c);
                                                setEditPackingCharge(c * (Number(editPackingRatePerCarton) || 0));
                                            }}
                                            placeholder="0"
                                            className="w-full p-2 bg-white border border-slate-300 rounded-lg text-right font-mono text-sm"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-slate-600 mb-1">Rate / Carton (₹)</label>
                                        <input
                                            type="number"
                                            min="0"
                                            value={editPackingRatePerCarton || ''}
                                            onChange={e => {
                                                const r = Math.max(0, Number(e.target.value) || 0);
                                                setEditPackingRatePerCarton(r);
                                                setEditPackingCharge((Number(editCartonCount) || 0) * r);
                                            }}
                                            placeholder="0"
                                            className="w-full p-2 bg-white border border-slate-300 rounded-lg text-right font-mono text-sm"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-slate-600 mb-1">Packing Cost (₹)</label>
                                        <input
                                            type="number"
                                            value={editPackingCharge}
                                            onChange={e => setEditPackingCharge(Number(e.target.value) || 0)}
                                            className="w-full p-2 bg-white border border-slate-300 rounded-lg text-right font-mono text-sm"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-slate-600 mb-1">Token (₹ Optional)</label>
                                        <input
                                            type="number"
                                            min="0"
                                            value={editTokenAmount || ''}
                                            onChange={e => setEditTokenAmount(Math.max(0, Number(e.target.value) || 0))}
                                            placeholder="0"
                                            className="w-full p-2 bg-white border border-slate-300 rounded-lg text-right font-mono text-sm"
                                        />
                                    </div>
                                </div>
                                <div className="flex justify-between text-lg font-black text-slate-900 border-t border-slate-200 pt-2.5">
                                    <span>Grand Total</span>
                                    <span className="font-mono tabular-nums text-blue-700">₹{editGrandTotal.toFixed(2)}</span>
                                </div>
                            </div>
                        </div>

                        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex gap-3 justify-end shrink-0">
                            <button
                                type="button"
                                disabled={isSavingEdit}
                                onClick={() => setEditingSale(null)}
                                className="px-4 py-2.5 bg-white border border-slate-300 text-slate-700 rounded-xl text-sm font-bold cursor-pointer disabled:opacity-50"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={isSavingEdit}
                                onClick={handleSaveEdit}
                                className="px-5 py-2.5 bg-slate-900 hover:bg-black text-white rounded-xl text-sm font-black cursor-pointer disabled:opacity-50"
                            >
                                {isSavingEdit ? 'Saving...' : 'Save & Close'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default BillsHistory;
