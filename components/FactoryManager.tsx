import React, { useState, useEffect, useMemo } from 'react';
import { getProductColorClass, normalizeCategory, getDisplaySize, getCategoryDisplayName } from '../utils';
import { Staff, Product, ProductionEntry, MakerIssueBatch, MakerHoldingData } from '../types';
import { InventoryService } from '../services/inventoryService';
import { 
    Scissors, Hammer, PackageCheck, CheckCircle2, X, Boxes, Truck, User, ArrowRight, 
    ChevronLeft, Check, Edit2, RotateCcw, Package, AlertTriangle, Search, Pencil, 
    Trash, Calendar, Clock, Filter, Layers, Sparkles, Tag, ChevronRight, Hash, Printer, FileSpreadsheet
} from 'lucide-react';

interface FactoryManagerProps {
    products: Product[];
    mode: 'CUTTING' | 'MAKING' | 'RECEIVING';
    onUpdate?: () => void;
}

type MakerHolding = { name: string, items: Record<string, { qty: number, isSpecial: boolean }> };

const CATEGORIES = [
  "White Envelope", 
  "Kraft Envelope", 
  "Colour Envelope", 
  "Lamination Envelope", 
  "Clothlined Envelope",
  "Sticker"
];

const CATEGORY_COLORS: Record<string, string> = {
    "White Envelope": "bg-white text-gray-900 border-gray-300",
    "Kraft Envelope": "bg-[#C26510] text-white border-[#9A4604] font-bold shadow-sm",
    "Brown Envelope": "bg-[#4A2511] text-amber-50 border-[#2D1407] font-bold shadow-sm",
    "Colour Envelope": "bg-purple-100 text-purple-900 border-purple-300",
    "Lamination Envelope": "bg-yellow-400 text-yellow-950 border-yellow-600 font-bold shadow-sm",
    "Clothlined Envelope": "bg-[#d0f0c0] text-emerald-900 border-emerald-400",
    "Sticker": "bg-purple-700 text-white border-purple-900 font-bold shadow-sm",
};

const FactoryManager: React.FC<FactoryManagerProps> = ({ products, mode, onUpdate }) => {
  const [wipSearch, setWipSearch] = useState("");
    const [staff, setStaff] = useState<Staff[]>([]);
    const [productionLog, setProductionLog] = useState<ProductionEntry[]>([]);
    
    // Modals
    const [activeModal, setActiveModal] = useState<'NONE' | 'WORKER' | 'PRODUCT' | 'AVAILABLE_CUTS' | 'BOX_CHECK'>('NONE');

    // Wizard State (Cutting only)
    const [wizardStep, setWizardStep] = useState<0 | 1 | 2>(0); 
    const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
    const [selectedSize, setSelectedSize] = useState<string | null>(null);

    // Inputs (Cutting/Making)
    const [workerId, setWorkerId] = useState('');
    const [productId, setProductId] = useState('');
    const [issueType, setIssueType] = useState<'NORMAL' | 'SPECIAL'>('NORMAL');
    const [qty, setQty] = useState('');
    
    // Box Check Inputs
    const [actualBoxesGiven, setActualBoxesGiven] = useState('');

    // Receiving State & Date Wise Categorization
    const [receivingStep, setReceivingStep] = useState<'SELECT_MAKER' | 'SELECT_ITEM' | 'CONFIRM_QTY'>('SELECT_MAKER');
    const [receiveMakerId, setReceiveMakerId] = useState<string | null>(null);
    const [receiveItemId, setReceiveItemId] = useState<string | null>(null);
    const [selectedBatch, setSelectedBatch] = useState<MakerIssueBatch | null>(null);
    const [receiveQty, setReceiveQty] = useState<string>('');
    const [isPartialReceive, setIsPartialReceive] = useState(false); 
    const [holdings, setHoldings] = useState<Record<string, MakerHolding>>({});
    const [dateWiseHoldings, setDateWiseHoldings] = useState<Record<string, MakerHoldingData>>({});
    const [selectedDateCategory, setSelectedDateCategory] = useState<string>('TODAY'); // Default strictly to TODAY
    const [selectedMakerDateFilter, setSelectedMakerDateFilter] = useState<string>('TODAY');
    const [receivingViewMode, setReceivingViewMode] = useState<'DATE_GROUPED' | 'FLAT'>('DATE_GROUPED');
    const [returnsLogDateFilter, setReturnsLogDateFilter] = useState<string>('TODAY'); // Default strictly to TODAY
    const [receivingSearch, setReceivingSearch] = useState<string>('');
    const [makerListSearch, setMakerListSearch] = useState<string>('');
    const [inlinePartialBatchId, setInlinePartialBatchId] = useState<string | null>(null);
    const [inlinePartialQty, setInlinePartialQty] = useState<string>('');

    // Distribution Edit/Delete
    const [makingRightTab, setMakingRightTab] = useState<'PENDING_WIP' | 'DIST_LOG'>('PENDING_WIP');
    const [wipMakerFilter, setWipMakerFilter] = useState<string>('ALL');
    const [wipDateFilter, setWipDateFilter] = useState<'TODAY' | 'YESTERDAY' | 'ALL'>('TODAY');
    const [editingDist, setEditingDist] = useState<ProductionEntry | null>(null);
    const [editDistStaffId, setEditDistStaffId] = useState('');
    const [editDistQty, setEditDistQty] = useState('');
    const [editDistBoxes, setEditDistBoxes] = useState('');
    const [deletingDist, setDeletingDist] = useState<ProductionEntry | null>(null);

    // Finishing Edit/Delete
    const [editingFinishing, setEditingFinishing] = useState<ProductionEntry | null>(null);
    const [editFinishingQty, setEditFinishingQty] = useState('');
    const [deletingFinishing, setDeletingFinishing] = useState<ProductionEntry | null>(null);

    const [availableCutsFilter, setAvailableCutsFilter] = useState<string>("All");

    // Cutter Filter for Cut Stock & Maker Allocation Print
    const [cutterStockFilter, setCutterStockFilter] = useState<'ALL' | 'AASHIQ' | 'SABIR'>('ALL');
    const [selectedCutLot, setSelectedCutLot] = useState<{
        cardId: string;
        cutterName: string;
        cutterStaffId?: string;
        qty: number;
    } | null>(null);
    const [showAllocationPrintModal, setShowAllocationPrintModal] = useState<boolean>(false);
    const [allocationDateType, setAllocationDateType] = useState<'TODAY' | 'YESTERDAY' | 'CUSTOM'>('TODAY');
    const [allocationCustomDate, setAllocationCustomDate] = useState<string>(() => new Date().toISOString().split('T')[0]);

    useEffect(() => {
        refreshData();

        const handleSync = () => {
            refreshData();
        };
        window.addEventListener('storage-update', handleSync);
        return () => {
            window.removeEventListener('storage-update', handleSync);
        };
    }, []);

    const refreshData = async () => {
        const s = await InventoryService.getStaff();
        const p = await InventoryService.getProductionLog();
        setStaff(s);
        setProductionLog(p);
        
        const h = await InventoryService.getMakerHoldings();
        setHoldings(h);

        const dwh = await InventoryService.getMakerDateWiseHoldings();
        setDateWiseHoldings(dwh);

        if(onUpdate) onUpdate();
    };

    // Filtered Lists
    const cutters = useMemo(() => staff.filter(s => s.role === 'CUTTER'), [staff]);
    const makers = useMemo(() => staff.filter(s => s.role === 'MAKER_INHOUSE' || s.role === 'MAKER_OUTSIDE'), [staff]);
    const sortedProducts = useMemo(() => {
        const seen = new Set<string>();
        const unique = (products || []).filter(p => p?.id && !seen.has(p.id) ? (seen.add(p.id), true) : false);
        return [...unique].sort((a,b) => a.name.localeCompare(b.name));
    }, [products]);

    // Derived Selection Data
    const activeProduct = products.find(p => p.id === productId);
    const selectedWorker = staff.find(s => s.id === workerId);
    
    const pendingMakers = Object.entries(holdings).map(([staffId, h]: [string, any]) => ({
        id: staffId,
        name: h.name,
        items: h.items
    })).filter(h => Object.keys(h.items).length > 0);

    // WIP Edit/Delete states
    const [editingWip, setEditingWip] = useState<{ makerId: string; makerName: string; productId: string; productName: string; currentQty: number; isSpecial: boolean } | null>(null);
    const [editWipQty, setEditWipQty] = useState('');
    const [editWipTargetProductId, setEditWipTargetProductId] = useState('');
    const [editWipTargetMakerId, setEditWipTargetMakerId] = useState('');
    const [deletingWip, setDeletingWip] = useState<{ makerId: string; makerName: string; productId: string; productName: string; currentQty: number; isSpecial: boolean } | null>(null);

    const handleSaveEditWip = async () => {
        if (!editingWip) return;
        const newQ = parseInt(editWipQty);
        if (isNaN(newQ) || newQ <= 0) {
            alert("Please enter a valid positive quantity.");
            return;
        }
        try {
            await InventoryService.updateMakerWip(
                editingWip.makerId, 
                editingWip.productId, 
                editingWip.isSpecial, 
                newQ,
                editWipTargetProductId || editingWip.productId,
                editWipTargetMakerId || editingWip.makerId
            );
            setEditingWip(null);
            refreshData();
        } catch (err: any) {
            alert(err.message || "Failed to update WIP.");
        }
    };

    const handleConfirmDeleteWip = async () => {
        if (!deletingWip) return;
        try {
            await InventoryService.deleteMakerWip(deletingWip.makerId, deletingWip.productId, deletingWip.isSpecial);
            setDeletingWip(null);
            refreshData();
        } catch (err: any) {
            alert(err.message || "Failed to remove WIP item.");
        }
    };

    // Stats for Visualizer
    const totalCut = products.reduce((acc, p) => acc + p.current_stock_cut, 0);
    const totalWip = products.reduce((acc, p) => acc + p.current_stock_wip, 0);
    const totalFactory = products.reduce((acc, p) => acc + p.current_stock_factory, 0);

    // Box Logic for Modal
    const calculatedBoxes = useMemo(() => {
        if (!activeProduct || !qty || activeProduct.boxType === 'NONE' || !activeProduct.boxCapacity) return 0;
        const q = parseInt(qty);
        if (isNaN(q)) return 0;
        return Math.ceil(q / activeProduct.boxCapacity);
    }, [activeProduct, qty]);

    const boxStockAvailable = activeProduct?.current_stock_boxes || 0;

    // --- ACTIONS ---

    const handlePreSubmitCheck = (e: React.FormEvent) => {
        e.preventDefault();
        if (!workerId) {
            alert("Please select a Maker to assign this material.");
            setActiveModal('WORKER');
            return;
        }
        if (!productId) {
            alert("Please select a Product to issue.");
            setActiveModal('AVAILABLE_CUTS');
            return;
        }
        if (!qty) {
            alert("Please enter the quantity to issue.");
            return;
        }
        const q = parseInt(qty);
        if (isNaN(q) || q <= 0) {
            alert("Please enter a valid positive quantity.");
            return;
        }

        if (mode === 'CUTTING') {
            executeCuttingLog(q);
        } else if (mode === 'MAKING') {
            // Cut stock availability verification
            const maxAllowedCutStock = selectedCutLot ? selectedCutLot.qty : (activeProduct?.current_stock_cut || 0);
            if (activeProduct && q > maxAllowedCutStock) {
                const proceed = confirm(
                    `⚠️ Cut Stock Notice:\nAvailable cut stock for "${activeProduct.name}" ${selectedCutLot ? `(✂️ ${selectedCutLot.cutterName})` : ''} is ${maxAllowedCutStock.toLocaleString()} pcs.\nYou entered ${q.toLocaleString()} pcs.\n\nDo you want to proceed with issuing this quantity?`
                );
                if (!proceed) return;
            }

            // IF Product needs boxes, open Box Modal first
            if (activeProduct?.boxType !== 'NONE' && activeProduct?.boxCapacity && calculatedBoxes > 0) {
                const maxAllowed = Math.min(calculatedBoxes, boxStockAvailable);
                setActualBoxesGiven(maxAllowed.toString());
                setActiveModal('BOX_CHECK');
            } else {
                // No boxes needed (e.g. Lamination), proceed directly
                executeMakingLog(q, 0, issueType === 'SPECIAL');
            }
        }
    };

    const executeCuttingLog = async (q: number) => {
        try {
            await InventoryService.logCutting(workerId, productId, q);
            const targetStaff = staff.find(s => s.id === workerId);
            alert(`✅ Cutting Recorded Successfully for ${targetStaff?.name || 'Cutter'}!`);
            resetInputs();
        } catch (err: any) { alert(err.message); }
    };

    const executeMakingLog = async (q: number, boxesIssued: number, isSpecial: boolean = false) => {
        try {
            await InventoryService.logDistribution(
                workerId, 
                productId, 
                q, 
                boxesIssued, 
                isSpecial,
                selectedCutLot?.cutterStaffId,
                selectedCutLot?.cutterName
            );
            const targetStaff = staff.find(s => s.id === workerId);
            alert(`✅ Successfully issued ${q.toLocaleString()} pcs of "${activeProduct?.name || 'Product'}" to ${targetStaff?.name || 'Maker'}! ${boxesIssued > 0 ? `Issued ${boxesIssued} Boxes.` : ''}`);
            resetInputs();
        } catch (err: any) { alert(err.message); }
    };

    const resetInputs = () => {
        setQty('');
        setProductId('');
        setWorkerId('');
        setSelectedCutLot(null);
        setActiveModal('NONE');
        refreshData();
        if (onUpdate) onUpdate();
        window.dispatchEvent(new Event('storage-update'));
    };

    const handleReceiveSubmit = async (
        overrideQty?: number, 
        specificBatch?: MakerIssueBatch, 
        specificMakerId?: string,
        specificItemId?: string
    ) => {
        const makerId = specificMakerId || receiveMakerId;
        if (!makerId) return;
        
        const batch = specificBatch || selectedBatch;
        const itemId = specificItemId || receiveItemId;
        let actualProductId = '';
        let maxAllowed = 0;
        let isSpecial = false;

        if (batch) {
            actualProductId = batch.productId;
            maxAllowed = batch.pendingQty;
            isSpecial = batch.isSpecial;
        } else if (itemId) {
            let holdingObj = holdings[makerId]?.items[itemId];
            if (!holdingObj) {
                const staffObj = staff.find(s => s.id === makerId || s.name === makerId);
                if (staffObj && holdings[staffObj.id]?.items[itemId]) {
                    holdingObj = holdings[staffObj.id].items[itemId];
                }
            }
            if (holdingObj) {
                actualProductId = itemId.split('_')[0];
                maxAllowed = holdingObj.qty;
                isSpecial = holdingObj.isSpecial;
            } else {
                actualProductId = itemId.split('_')[0];
                maxAllowed = overrideQty || 0;
            }
        } else if (makerId) {
            const mData = dateWiseHoldings[makerId] || Object.values(dateWiseHoldings).find((d: any) => d.name === makerId);
            if (mData && mData.batches && mData.batches.length > 0) {
                const firstBatch = mData.batches.find(b => b.pendingQty > 0) || mData.batches[0];
                actualProductId = firstBatch.productId;
                maxAllowed = overrideQty || firstBatch.pendingQty;
                isSpecial = firstBatch.isSpecial;
            } else if (mData && mData.items && Object.keys(mData.items).length > 0) {
                const [firstKey, firstItem] = Object.entries(mData.items)[0];
                actualProductId = firstKey.split('_')[0];
                maxAllowed = overrideQty || (firstItem as any).qty;
                isSpecial = (firstItem as any).isSpecial;
            }
        }

        if (!actualProductId || maxAllowed <= 0) return;

        const q = overrideQty !== undefined ? overrideQty : parseInt(receiveQty);
        
        if (isNaN(q) || q <= 0) {
            alert("Please enter a valid quantity.");
            return;
        }

        if (q > maxAllowed) {
            alert(`⚠️ ERROR: You cannot receive ${q.toLocaleString()} pcs.\nOnly ${maxAllowed.toLocaleString()} pcs were pending.`);
            return;
        }

        const targetProduct = products.find(p => p.id === actualProductId);
        const isSticker = targetProduct && (
            targetProduct.isSpecialProduct ||
            targetProduct.category === 'Sticker' ||
            (targetProduct.name && targetProduct.name.toLowerCase().includes('sticker'))
        );
        const effectiveIsSpecial = Boolean(isSpecial || isSticker || targetProduct?.isSpecialProduct);

        try {
            await InventoryService.logFinishing(makerId, actualProductId, q, effectiveIsSpecial);
            setReceiveQty('');
            setReceiveItemId(null);
            setSelectedBatch(null);
            setIsPartialReceive(false);
            setInlinePartialBatchId(null);
            setInlinePartialQty('');
            refreshData();
            if (onUpdate) onUpdate();
            window.dispatchEvent(new Event('storage-update'));
        } catch (e: any) {
            alert(e.message);
        }
    };

    // Robust date matchers for today and yesterday
    const isSameDayOrToday = (dateStrOrBatch: string | MakerIssueBatch | ProductionEntry | undefined | null): boolean => {
        if (!dateStrOrBatch) return false;
        const dateStr = typeof dateStrOrBatch === 'string' 
            ? dateStrOrBatch 
            : (dateStrOrBatch as any).date || (dateStrOrBatch as any).dateKey || '';
        if (!dateStr) return false;
        const dt = new Date(dateStr);
        const now = new Date();
        const todayISO = now.toISOString().split('T')[0];
        const todayLocal = now.toLocaleDateString('en-CA');
        return dt.toDateString() === now.toDateString() ||
               dateStr.startsWith(todayISO) ||
               dateStr.startsWith(todayLocal) ||
               (typeof dateStrOrBatch !== 'string' && (dateStrOrBatch as any).relativeDate === 'Today');
    };

    const isSameDayYesterday = (dateStrOrBatch: string | MakerIssueBatch | ProductionEntry | undefined | null): boolean => {
        if (!dateStrOrBatch) return false;
        const dateStr = typeof dateStrOrBatch === 'string' 
            ? dateStrOrBatch 
            : (dateStrOrBatch as any).date || (dateStrOrBatch as any).dateKey || '';
        if (!dateStr) return false;
        const dt = new Date(dateStr);
        const yest = new Date();
        yest.setDate(yest.getDate() - 1);
        const yestISO = yest.toISOString().split('T')[0];
        const yestLocal = yest.toLocaleDateString('en-CA');
        return dt.toDateString() === yest.toDateString() ||
               dateStr.startsWith(yestISO) ||
               dateStr.startsWith(yestLocal) ||
               (typeof dateStrOrBatch !== 'string' && (dateStrOrBatch as any).relativeDate === 'Yesterday');
    };

    const batchMatchesDateFilter = (b: MakerIssueBatch, filter: string): boolean => {
        if (filter === 'ALL') return true;
        if (filter === 'TODAY') return isSameDayOrToday(b);
        if (filter === 'YESTERDAY') return isSameDayYesterday(b);
        return b.dateKey === filter;
    };

    // Global Date Categories across all makers with pending WIP
    const globalDateCategories = useMemo(() => {
        const map: Record<string, { dateKey: string; formattedDate: string; relativeDate: string; totalPendingQty: number; makerIds: Set<string>; batchCount: number }> = {};
        
        Object.entries(dateWiseHoldings).forEach(([mId, hData]: [string, MakerHoldingData]) => {
            (hData.batches || []).forEach(b => {
                if (b.pendingQty > 0) {
                    if (!map[b.dateKey]) {
                        map[b.dateKey] = {
                            dateKey: b.dateKey,
                            formattedDate: b.formattedDate,
                            relativeDate: b.relativeDate,
                            totalPendingQty: 0,
                            makerIds: new Set(),
                            batchCount: 0
                        };
                    }
                    map[b.dateKey].totalPendingQty += b.pendingQty;
                    map[b.dateKey].makerIds.add(mId);
                    map[b.dateKey].batchCount += 1;
                }
            });
        });

        return Object.values(map)
            .map(d => ({ ...d, makerCount: d.makerIds.size }))
            .sort((a, b) => b.dateKey.localeCompare(a.dateKey));
    }, [dateWiseHoldings]);

    const todayDateKey = useMemo(() => new Date().toISOString().split('T')[0], []);

    const todayPendingTotal = useMemo(() => {
        let sum = 0;
        Object.values(dateWiseHoldings).forEach((h: MakerHoldingData) => {
            (h.batches || []).forEach(b => {
                if (b.pendingQty > 0 && isSameDayOrToday(b)) {
                    sum += b.pendingQty;
                }
            });
        });
        return sum;
    }, [dateWiseHoldings]);

    const yesterdayPendingTotal = useMemo(() => {
        let sum = 0;
        Object.values(dateWiseHoldings).forEach((h: MakerHoldingData) => {
            (h.batches || []).forEach(b => {
                if (b.pendingQty > 0 && isSameDayYesterday(b)) {
                    sum += b.pendingQty;
                }
            });
        });
        return sum;
    }, [dateWiseHoldings]);

    const todayPendingMakersCount = useMemo(() => {
        let count = 0;
        Object.values(dateWiseHoldings).forEach((h: MakerHoldingData) => {
            const hasToday = (h.batches || []).some(b => b.pendingQty > 0 && isSameDayOrToday(b));
            if (hasToday) count++;
        });
        return count;
    }, [dateWiseHoldings]);

    // Makers matching current date category and search
    const displayedMakerIds = useMemo(() => {
        return Object.keys(dateWiseHoldings).filter(mId => {
            const mData = dateWiseHoldings[mId];
            if (!mData || Object.keys(mData.items).length === 0) return false;

            // Search filter
            if (makerListSearch.trim()) {
                const q = makerListSearch.toLowerCase();
                const matchesSearch = (mData?.name || '').toLowerCase().includes(q) ||
                    (mData?.batches || []).some(b => (b.productName || '').toLowerCase().includes(q) || (b.size || '').toLowerCase().includes(q));
                if (!matchesSearch) return false;
            }

            // Date category filter
            if (selectedDateCategory === 'ALL') {
                return mData.batches.some(b => b.pendingQty > 0) || Object.values(mData.items).some((it: any) => it.qty > 0);
            } else {
                return mData.batches.some(b => b.pendingQty > 0 && batchMatchesDateFilter(b, selectedDateCategory));
            }
        });
    }, [dateWiseHoldings, selectedDateCategory, makerListSearch]);

    // Active maker data in Receiving Station
    const activeReceiveMakerData = useMemo(() => {
        if (!receiveMakerId) return null;
        return dateWiseHoldings[receiveMakerId] || null;
    }, [dateWiseHoldings, receiveMakerId]);

    // Filtered batches for currently selected maker
    const activeMakerBatches = useMemo(() => {
        if (!activeReceiveMakerData) return [];
        let list = activeReceiveMakerData.batches.filter(b => b.pendingQty > 0);
        
        if (selectedMakerDateFilter !== 'ALL') {
            list = list.filter(b => batchMatchesDateFilter(b, selectedMakerDateFilter));
        }
        
        if (receivingSearch.trim()) {
            const q = receivingSearch.toLowerCase();
            list = list.filter(b => 
                (b.productName || '').toLowerCase().includes(q) || 
                (b.size || '').toLowerCase().includes(q) || 
                (b.category || '').toLowerCase().includes(q) ||
                (b.formattedDate || '').toLowerCase().includes(q)
            );
        }
        
        return list;
    }, [activeReceiveMakerData, selectedMakerDateFilter, receivingSearch]);

    // Group batches by date for Date-Wise sectioning
    const activeMakerBatchesByDate = useMemo(() => {
        const groups: Record<string, { dateKey: string; formattedDate: string; relativeDate: string; totalQty: number; batches: MakerIssueBatch[] }> = {};
        
        activeMakerBatches.forEach(b => {
            if (!groups[b.dateKey]) {
                groups[b.dateKey] = {
                    dateKey: b.dateKey,
                    formattedDate: b.formattedDate,
                    relativeDate: b.relativeDate,
                    totalQty: 0,
                    batches: []
                };
            }
            groups[b.dateKey].totalQty += b.pendingQty;
            groups[b.dateKey].batches.push(b);
        });

        return Object.values(groups).sort((a, b) => b.dateKey.localeCompare(a.dateKey));
    }, [activeMakerBatches]);

    // --- RENDER HELPERS ---

    const getDisplaySize = (p: Product) => {
        let s = p.size || '';
        const name = (p.name || '').toLowerCase();
        if (name.includes("top open")) s += " Top";
        else if (name.includes("side open")) s += " Side";
        return s;
    };

    const cleanCutterName = (name: string) => {
        if (/aashiq/i.test(name)) return 'Aashiq';
        if (/sabir|shabbir/i.test(name)) return 'Sabir';
        return name.replace(/\(Cutter\)/i, '').trim() || 'Cutter Master';
    };

    // Helper to find cutter attributed to a product
    const isLogForProduct = (log: ProductionEntry, p: Product) => {
        if (log.productId === p.id) return true;
        if (log.productName && p.name && log.productName.trim().toLowerCase() === p.name.trim().toLowerCase()) return true;
        if (p.name && /11x5.*sticker.*white|11x5.*white.*sticker/i.test(p.name)) {
            return /11x5.*sticker.*white|11x5.*white.*sticker/i.test(log.productName || '');
        }
        return false;
    };

    const getProductCutter = (p: Product) => {
        const lastCut = productionLog.slice().reverse().find(l => isLogForProduct(l, p) && l.type === 'CUTTING');
        const cutterName = lastCut ? cleanCutterName(lastCut.staffName || '') : 'General Cut';
        const isAashiq = /aashiq/i.test(lastCut?.staffName || '') || (lastCut?.staffId === 'ST-CUT-1');
        const isSabir = /sabir|shabbir/i.test(lastCut?.staffName || '') || (lastCut?.staffId === 'ST-CUT-2');
        return {
            name: cutterName || 'General Cut',
            isAashiq,
            isSabir,
            key: isAashiq ? 'AASHIQ' : isSabir ? 'SABIR' : 'OTHER'
        };
    };

    // Helper to find all distinct cutters who cut this product with remaining available cut stock
    const getProductCuttersBreakdown = (p: Product) => {
        if (!p.current_stock_cut || p.current_stock_cut <= 0) return [];

        // Special handling for 11x5 White 90GSM Sticker where Aashiq (40,000) and Sabir (112,500) are explicitly defined orders
        const is11x5Sticker = p.id === 'PROD-225' || (p.name && p.name.toLowerCase().includes('11x5') && p.name.toLowerCase().includes('sticker'));
        if (is11x5Sticker) {
            const relevantDistLogs = (productionLog || []).filter(l => 
                isLogForProduct(l, p) && l.type === 'DISTRIBUTION' && l.quantity > 0
            );
            let aashiqDist = 0;
            let sabirDist = 0;
            let generalDist = 0;
            relevantDistLogs.forEach(dl => {
                const isAash = dl.cutterStaffId === 'ST-CUT-1' || /aashiq/i.test(dl.cutterStaffName || '') || /aashiq/i.test(dl.notes || '');
                const isSab = dl.cutterStaffId === 'ST-CUT-2' || /sabir|shabbir/i.test(dl.cutterStaffName || '') || /sabir|shabbir/i.test(dl.notes || '');
                if (isAash) aashiqDist += dl.quantity;
                else if (isSab) sabirDist += dl.quantity;
                else generalDist += dl.quantity;
            });
            let aashiqRem = Math.max(0, 40000 - aashiqDist);
            let sabirRem = Math.max(0, 112500 - sabirDist);
            if (generalDist > 0) {
                const takeSab = Math.min(sabirRem, generalDist);
                sabirRem -= takeSab;
                generalDist -= takeSab;
                if (generalDist > 0) {
                    aashiqRem = Math.max(0, aashiqRem - generalDist);
                }
            }
            const currentTotal = aashiqRem + sabirRem;
            if (currentTotal !== p.current_stock_cut) {
                let diff = currentTotal - p.current_stock_cut;
                if (diff > 0) {
                    const take = Math.min(sabirRem, diff);
                    sabirRem -= take;
                    diff -= take;
                    if (diff > 0) aashiqRem = Math.max(0, aashiqRem - diff);
                } else if (diff < 0) {
                    sabirRem += (-diff);
                }
            }
            const res = [];
            if (aashiqRem > 0) {
                res.push({
                    name: 'Aashiq',
                    qty: aashiqRem,
                    cutTotal: 40000,
                    distTotal: aashiqDist,
                    date: '',
                    isAashiq: true,
                    isSabir: false,
                    staffId: 'ST-CUT-1'
                });
            }
            if (sabirRem > 0) {
                res.push({
                    name: 'Sabir',
                    qty: sabirRem,
                    cutTotal: 112500,
                    distTotal: sabirDist,
                    date: '',
                    isAashiq: false,
                    isSabir: true,
                    staffId: 'ST-CUT-2'
                });
            }
            return res;
        }

        // For all other products: walk through CUTTING logs NEWEST to OLDEST
        // So that only the actual cutter who cut active stock is shown, preserving whole numbers in 500s/1000s
        const relevantCutLogs = (productionLog || [])
            .filter(l => isLogForProduct(l, p) && l.type === 'CUTTING' && l.quantity > 0)
            .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

        if (relevantCutLogs.length === 0) {
            return [{
                name: 'General Cut',
                qty: p.current_stock_cut,
                cutTotal: p.current_stock_cut,
                distTotal: 0,
                date: '',
                isAashiq: false,
                isSabir: false,
                staffId: 'GENERAL'
            }];
        }

        let remainingNeeded = p.current_stock_cut;
        const cutterMap: Record<string, { 
            name: string; 
            qty: number; 
            cutTotal: number;
            distTotal: number;
            date: string; 
            isAashiq: boolean; 
            isSabir: boolean;
            staffId: string;
        }> = {};

        for (const l of relevantCutLogs) {
            if (remainingNeeded <= 0) break;
            const isAash = /aashiq/i.test(l.staffName || '') || l.staffId === 'ST-CUT-1';
            const isSab = /sabir|shabbir/i.test(l.staffName || '') || l.staffId === 'ST-CUT-2';
            const cKey = isAash ? 'ST-CUT-1' : isSab ? 'ST-CUT-2' : (l.staffId || l.staffName || 'OTHER');
            const cName = isAash ? 'Aashiq' : isSab ? 'Sabir' : cleanCutterName(l.staffName || staff.find(s => s.id === l.staffId)?.name || 'Cutter Master');

            const take = Math.min(l.quantity, remainingNeeded);
            if (!cutterMap[cKey]) {
                cutterMap[cKey] = {
                    name: cName,
                    qty: 0,
                    cutTotal: l.quantity,
                    distTotal: 0,
                    date: l.date,
                    isAashiq: isAash,
                    isSabir: isSab,
                    staffId: cKey
                };
            }
            cutterMap[cKey].qty += take;
            remainingNeeded -= take;
        }

        let list = Object.values(cutterMap);
        if (remainingNeeded > 0) {
            if (list.length > 0) {
                list[0].qty += remainingNeeded;
            } else {
                list = [{
                    name: 'General Cut',
                    qty: p.current_stock_cut,
                    cutTotal: p.current_stock_cut,
                    distTotal: 0,
                    date: '',
                    isAashiq: false,
                    isSabir: false,
                    staffId: 'GENERAL'
                }];
            }
        }

        return list.filter(item => item.qty > 0);
    };

    // Metrics for Cuttings: Combined, Sabir, Aashiq
    const cuttingMetrics = useMemo(() => {
        let aashiqStock = 0;
        let sabirStock = 0;
        let otherStock = 0;
        let totalStock = 0;

        products.forEach(p => {
            const cut = p.current_stock_cut || 0;
            if (cut > 0) {
                totalStock += cut;
                const breakdown = getProductCuttersBreakdown(p);
                if (breakdown.length === 0) {
                    otherStock += cut;
                } else {
                    breakdown.forEach(b => {
                        if (b.isAashiq) aashiqStock += b.qty;
                        else if (b.isSabir) sabirStock += b.qty;
                        else otherStock += b.qty;
                    });
                }
            }
        });

        const totalLoggedAashiq = productionLog
            .filter(l => l.type === 'CUTTING' && (/aashiq/i.test(l.staffName || '') || l.staffId === 'ST-CUT-1'))
            .reduce((sum, l) => sum + (l.quantity || 0), 0);

        const totalLoggedSabir = productionLog
            .filter(l => l.type === 'CUTTING' && (/sabir|shabbir/i.test(l.staffName || '') || l.staffId === 'ST-CUT-2'))
            .reduce((sum, l) => sum + (l.quantity || 0), 0);

        const totalLoggedTogether = productionLog
            .filter(l => l.type === 'CUTTING')
            .reduce((sum, l) => sum + (l.quantity || 0), 0);

        return {
            totalStock,
            aashiqStock,
            sabirStock,
            otherStock,
            totalLoggedAashiq,
            totalLoggedSabir,
            totalLoggedTogether
        };
    }, [products, productionLog]);

    // Distinct individual cutting lots / cards across all products (each cutting has EXACTLY ONE cutter!)
    const allCutStockCards = useMemo(() => {
        const cards: {
            cardId: string;
            productId: string;
            product: Product;
            cutterName: string;
            cutterStaffId?: string;
            isAashiq: boolean;
            isSabir: boolean;
            quantity: number;
        }[] = [];

        sortedProducts.forEach(p => {
            if (!p.current_stock_cut || p.current_stock_cut <= 0) return;
            const breakdown = getProductCuttersBreakdown(p);
            if (breakdown.length === 0) {
                cards.push({
                    cardId: `${p.id}_GENERAL`,
                    productId: p.id,
                    product: p,
                    cutterName: 'General Cut',
                    isAashiq: false,
                    isSabir: false,
                    quantity: p.current_stock_cut
                });
            } else {
                breakdown.forEach(b => {
                    const tagKey = b.isAashiq ? 'AASHIQ' : b.isSabir ? 'SABIR' : b.staffId;
                    cards.push({
                        cardId: `${p.id}_${tagKey}`,
                        productId: p.id,
                        product: p,
                        cutterName: b.name,
                        cutterStaffId: b.isAashiq ? 'ST-CUT-1' : b.isSabir ? 'ST-CUT-2' : b.staffId,
                        isAashiq: b.isAashiq,
                        isSabir: b.isSabir,
                        quantity: b.qty
                    });
                });
            }
        });

        const seenCardIds = new Set<string>();
        return cards.filter(c => {
            if (seenCardIds.has(c.cardId)) return false;
            seenCardIds.add(c.cardId);
            return true;
        });
    }, [sortedProducts, productionLog]);

    // Target Date Key for Outside Maker Allocation Sheet
    const getTargetAllocationDateKey = () => {
        if (allocationDateType === 'TODAY') return new Date().toISOString().split('T')[0];
        if (allocationDateType === 'YESTERDAY') {
            const d = new Date();
            d.setDate(d.getDate() - 1);
            return d.toISOString().split('T')[0];
        }
        return allocationCustomDate || new Date().toISOString().split('T')[0];
    };

    const getFormattedAllocationDate = () => {
        const dk = getTargetAllocationDateKey();
        try {
            const d = new Date(dk + 'T00:00:00');
            return d.toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' });
        } catch {
            return dk;
        }
    };

    // Outside Maker assigned cutting list for printing (excl. in-house team)
    const outsideMakerAllocations = useMemo(() => {
        const targetDate = getTargetAllocationDateKey();
        
        const entries = productionLog.filter(l => {
            if (l.type !== 'DISTRIBUTION') return false;
            const dStr = (l.date || '').split('T')[0] || (l.date || '').slice(0, 10);
            if (dStr !== targetDate) return false;
            
            const makerStaff = staff.find(s => s.id === l.staffId);
            if (makerStaff) {
                if (makerStaff.role === 'MAKER_INHOUSE' || makerStaff.role === 'LABOUR') return false;
                if (makerStaff.name.toLowerCase().includes('inhouse') || makerStaff.name.toLowerCase().includes('in-house')) return false;
            } else if (l.staffName && (l.staffName.toLowerCase().includes('inhouse') || l.staffName.toLowerCase().includes('in-house'))) {
                return false;
            }
            return true;
        });

        // Group entries by maker and product to compute NET quantities and NET boxes
        const makerGroups: Record<string, {
            makerId: string;
            makerName: string;
            productMap: Record<string, {
                id: string;
                productId: string;
                productName: string;
                size: string;
                cutterName: string;
                netQty: number;
                netBoxes: number;
                boxType: string;
                boxCapacity: number | null;
                isSpecial: boolean;
            }>;
        }> = {};

        entries.forEach(entry => {
            const mId = entry.staffId || 'UNKNOWN';
            const mName = entry.staffName || staff.find(s => s.id === mId)?.name || 'Outside Maker';
            
            if (!makerGroups[mId]) {
                makerGroups[mId] = {
                    makerId: mId,
                    makerName: mName,
                    productMap: {}
                };
            }

            const p = products.find(prod => prod.id === entry.productId);
            const cutterInfo = p ? getProductCutter(p) : { name: 'General Cutting' };
            const bType = p?.boxType || 'NONE';
            const pKey = entry.productId + (entry.isSpecial ? '_SPECIAL' : '');

            if (!makerGroups[mId].productMap[pKey]) {
                makerGroups[mId].productMap[pKey] = {
                    id: entry.id,
                    productId: entry.productId,
                    productName: entry.productName || p?.name || 'Envelope Product',
                    size: p?.size || '',
                    cutterName: cutterInfo.name,
                    netQty: 0,
                    netBoxes: 0,
                    boxType: bType,
                    boxCapacity: p?.boxCapacity || null,
                    isSpecial: !!entry.isSpecial
                };
            }

            makerGroups[mId].productMap[pKey].netQty += (entry.quantity || 0);
            makerGroups[mId].productMap[pKey].netBoxes += (entry.boxesIssued || 0);
        });

        const result: Array<{
            makerId: string;
            makerName: string;
            totalPieces: number;
            totalBoxes: number;
            items: Array<{
                id: string;
                productId: string;
                productName: string;
                size: string;
                cutterName: string;
                qty: number;
                boxType: string;
                boxesIssued: number;
                boxCapacity: number | null;
                boxInstruction: string;
            }>;
        }> = [];

        Object.values(makerGroups).forEach(group => {
            const validItems: Array<{
                id: string;
                productId: string;
                productName: string;
                size: string;
                cutterName: string;
                qty: number;
                boxType: string;
                boxesIssued: number;
                boxCapacity: number | null;
                boxInstruction: string;
            }> = [];

            let totalPieces = 0;
            let totalBoxes = 0;

            Object.values(group.productMap).forEach(item => {
                // If net quantity <= 0 (e.g. cancelled out completely or negative removal), omit it!
                if (item.netQty <= 0) return;

                const finalBoxes = item.boxType === 'NONE'
                    ? 0
                    : Math.max(0, item.netBoxes > 0 ? item.netBoxes : (item.boxCapacity ? Math.ceil(item.netQty / item.boxCapacity) : 0));
                
                let boxInstruction = '🚫 NO BOXES NEEDED';
                if (item.boxType === 'BROWN') {
                    boxInstruction = finalBoxes > 0 ? `📦 TAKE ${finalBoxes} BROWN BOX${finalBoxes > 1 ? 'ES' : ''}` : '📦 BROWN BOXES';
                } else if (item.boxType === 'PRINTED') {
                    boxInstruction = finalBoxes > 0 ? `✨ TAKE ${finalBoxes} PRINTED BOX${finalBoxes > 1 ? 'ES' : ''}` : '✨ PRINTED BOXES';
                }

                totalPieces += item.netQty;
                totalBoxes += finalBoxes;

                validItems.push({
                    id: item.id,
                    productId: item.productId,
                    productName: item.productName,
                    size: item.size,
                    cutterName: item.cutterName,
                    qty: item.netQty,
                    boxType: item.boxType,
                    boxesIssued: finalBoxes,
                    boxCapacity: item.boxCapacity,
                    boxInstruction
                });
            });

            if (validItems.length > 0) {
                result.push({
                    makerId: group.makerId,
                    makerName: group.makerName,
                    totalPieces,
                    totalBoxes,
                    items: validItems
                });
            }
        });

        return result.sort((a, b) => a.makerName.localeCompare(b.makerName));
    }, [productionLog, staff, products, allocationDateType, allocationCustomDate]);

    const availableCuttings = useMemo(() => {
        const cuts: { product: Product, type: 'NORMAL' | 'SPECIAL', stock: number }[] = [];
        products.forEach(p => {
            if (p.current_stock_cut > 0) {
                cuts.push({ product: p, type: p.isSpecialProduct ? 'SPECIAL' : 'NORMAL', stock: p.current_stock_cut });
            }
        });
        return cuts.sort((a,b) => a.product.name.localeCompare(b.product.name));
    }, [products]);

    // --- COMPONENTS ---

    const WorkflowVisualizer = () => {
        return (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 mb-6 p-4 shrink-0">
                <div className="flex items-center justify-between relative">
                    <div className="absolute top-1/2 left-0 w-full h-2 bg-gray-100 -z-0"></div>
                    
                    <div className={`relative z-10 flex flex-col items-center gap-2 transition-all ${mode === 'CUTTING' ? 'scale-110' : 'opacity-70'}`}>
                        <div className={`w-16 h-16 rounded-full flex items-center justify-center border-4 shadow-sm ${mode === 'CUTTING' ? 'bg-blue-600 border-blue-200 text-white' : 'bg-white border-blue-600 text-blue-600'}`}>
                            <Scissors size={28} />
                        </div>
                        <div className="text-center bg-white px-2">
                            <p className="font-black text-blue-900 uppercase text-xs tracking-wider">Step 1: Cut</p>
                            <p className="font-mono font-bold text-gray-500 text-xs">Stock: {totalCut.toLocaleString()}</p>
                        </div>
                    </div>

                    <div className={`z-10 bg-white px-2 ${mode === 'MAKING' ? 'animate-pulse' : ''}`}>
                        <ArrowRight size={24} className="text-gray-300" />
                    </div>

                    <div className={`relative z-10 flex flex-col items-center gap-2 transition-all ${mode === 'MAKING' ? 'scale-110' : 'opacity-70'}`}>
                        <div className={`w-16 h-16 rounded-full flex items-center justify-center border-4 shadow-sm ${mode === 'MAKING' ? 'bg-orange-600 border-orange-200 text-white' : 'bg-white border-orange-600 text-orange-600'}`}>
                            <Hammer size={28} />
                        </div>
                        <div className="text-center bg-white px-2">
                            <p className="font-black text-orange-900 uppercase text-xs tracking-wider">Step 2: Make (WIP)</p>
                            <p className="font-mono font-bold text-gray-500 text-xs">Issued: {totalWip.toLocaleString()}</p>
                        </div>
                    </div>

                    <div className={`z-10 bg-white px-2 ${mode === 'RECEIVING' ? 'animate-pulse' : ''}`}>
                        <ArrowRight size={24} className="text-gray-300" />
                    </div>

                    <div className={`relative z-10 flex flex-col items-center gap-2 transition-all ${mode === 'RECEIVING' ? 'scale-110' : 'opacity-70'}`}>
                        <div className={`w-16 h-16 rounded-full flex items-center justify-center border-4 shadow-sm ${mode === 'RECEIVING' ? 'bg-green-600 border-green-200 text-white' : 'bg-white border-green-600 text-green-600'}`}>
                            <PackageCheck size={28} />
                        </div>
                        <div className="text-center bg-white px-2">
                            <p className="font-black text-green-900 uppercase text-xs tracking-wider">Step 3: Finish</p>
                            <p className="font-mono font-bold text-gray-500 text-xs">Ready: {totalFactory.toLocaleString()}</p>
                        </div>
                    </div>
                </div>
            </div>
        )
    }


    const [cuttingCategory, setCuttingCategory] = useState<string>("All");

    const isStickerProduct = (p: Product) => {
        return (
            p.category === 'Sticker' ||
            p.category === 'Sticker Envelope' ||
            Boolean(p.isSpecialProduct) ||
            Boolean(p.name && p.name.toLowerCase().includes('sticker'))
        );
    };

    const LargeStockGrid = ({ type }: { type: 'CUTTING' | 'FACTORY' }) => {
        const relevantFactoryProducts = sortedProducts.filter(p => p.current_stock_factory > 0);
        
        const filteredFactoryProducts = cuttingCategory !== 'All' 
            ? relevantFactoryProducts.filter(p => {
                if (cuttingCategory === 'Sticker') {
                    return isStickerProduct(p);
                }
                return normalizeCategory(p.category) === normalizeCategory(cuttingCategory) && !isStickerProduct(p);
              })
            : relevantFactoryProducts;

        let filteredCutCards = allCutStockCards.filter(c => {
            if (cuttingCategory === 'All') return true;
            if (cuttingCategory === 'Sticker') return isStickerProduct(c.product);
            return normalizeCategory(c.product.category) === normalizeCategory(cuttingCategory) && !isStickerProduct(c.product);
        });

        if (cutterStockFilter === 'AASHIQ') {
            filteredCutCards = filteredCutCards.filter(c => c.isAashiq);
        } else if (cutterStockFilter === 'SABIR') {
            filteredCutCards = filteredCutCards.filter(c => c.isSabir);
        }

        // Deduplicate factory products by id to ensure no duplicate keys
        const seenFactoryProductIds = new Set<string>();
        const uniqueFactoryProducts = filteredFactoryProducts.filter(p => {
            if (seenFactoryProductIds.has(p.id)) return false;
            seenFactoryProductIds.add(p.id);
            return true;
        });

        const isCutEmpty = type === 'CUTTING' && filteredCutCards.length === 0;
        const isFactoryEmpty = type === 'FACTORY' && uniqueFactoryProducts.length === 0;

        return (
            <div className="flex flex-col h-full">
                {type === 'CUTTING' && (
                    <div className="shrink-0 border-b border-blue-100 bg-blue-50/40 p-3 space-y-2.5">
                        {/* 1. TOP STAT ROW: TOGETHER, SABIR, AASHIQ */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            {/* Together */}
                            <div className="bg-white p-3 rounded-2xl border-2 border-blue-200 shadow-2xs flex flex-col justify-between">
                                <div className="flex items-center justify-between text-[11px] font-black uppercase text-blue-900">
                                    <span className="flex items-center gap-1.5"><Scissors size={14} className="text-blue-600"/> Total Cut Stock</span>
                                    <span className="bg-blue-100 text-blue-800 text-[10px] px-2 py-0.5 rounded-full font-mono font-black">Together</span>
                                </div>
                                <div className="mt-1.5 flex items-baseline justify-between">
                                    <span className="text-2xl font-black font-mono text-blue-700">
                                        {cuttingMetrics.totalStock.toLocaleString()} <span className="text-xs font-sans text-gray-500 font-bold">pcs</span>
                                    </span>
                                    <span className="text-[10px] font-bold text-gray-400">Total Logged: {cuttingMetrics.totalLoggedTogether.toLocaleString()}</span>
                                </div>
                            </div>

                            {/* Sabir */}
                            <div className="bg-white p-3 rounded-2xl border-2 border-amber-200 shadow-2xs flex flex-col justify-between">
                                <div className="flex items-center justify-between text-[11px] font-black uppercase text-amber-900">
                                    <span className="flex items-center gap-1.5">✂️ Sabir (Shabbir)</span>
                                    <span className="bg-amber-100 text-amber-900 text-[10px] px-2 py-0.5 rounded-full font-mono font-black">Cutter</span>
                                </div>
                                <div className="mt-1.5 flex items-baseline justify-between">
                                    <span className="text-2xl font-black font-mono text-amber-700">
                                        {cuttingMetrics.sabirStock.toLocaleString()} <span className="text-xs font-sans text-gray-500 font-bold">pcs</span>
                                    </span>
                                    <span className="text-[10px] font-bold text-gray-400">Total Logged: {cuttingMetrics.totalLoggedSabir.toLocaleString()}</span>
                                </div>
                            </div>

                            {/* Aashiq */}
                            <div className="bg-white p-3 rounded-2xl border-2 border-indigo-200 shadow-2xs flex flex-col justify-between">
                                <div className="flex items-center justify-between text-[11px] font-black uppercase text-indigo-900">
                                    <span className="flex items-center gap-1.5">✂️ Aashiq</span>
                                    <span className="bg-indigo-100 text-indigo-900 text-[10px] px-2 py-0.5 rounded-full font-mono font-black">Cutter</span>
                                </div>
                                <div className="mt-1.5 flex items-baseline justify-between">
                                    <span className="text-2xl font-black font-mono text-indigo-700">
                                        {cuttingMetrics.aashiqStock.toLocaleString()} <span className="text-xs font-sans text-gray-500 font-bold">pcs</span>
                                    </span>
                                    <span className="text-[10px] font-bold text-gray-400">Total Logged: {cuttingMetrics.totalLoggedAashiq.toLocaleString()}</span>
                                </div>
                            </div>
                        </div>

                        {/* 2. FILTER ROW: CUTTER PILLS + PRINT BUTTON */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                            {/* Cutter Filters */}
                            <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-gray-200 shadow-2xs">
                                <span className="text-[10px] font-black uppercase text-gray-400 px-2 flex items-center gap-1">
                                    <Filter size={12}/> Cutter Filter:
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setCutterStockFilter('ALL')}
                                    className={`px-3 py-1 rounded-lg text-xs font-black transition-all cursor-pointer ${
                                        cutterStockFilter === 'ALL' ? 'bg-gray-900 text-white shadow-xs' : 'text-gray-600 hover:bg-gray-100'
                                    }`}
                                >
                                    All ({cuttingMetrics.totalStock})
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setCutterStockFilter('SABIR')}
                                    className={`px-3 py-1 rounded-lg text-xs font-black transition-all cursor-pointer ${
                                        cutterStockFilter === 'SABIR' ? 'bg-amber-600 text-white shadow-xs' : 'text-amber-800 hover:bg-amber-50'
                                    }`}
                                >
                                    ✂️ Sabir ({cuttingMetrics.sabirStock})
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setCutterStockFilter('AASHIQ')}
                                    className={`px-3 py-1 rounded-lg text-xs font-black transition-all cursor-pointer ${
                                        cutterStockFilter === 'AASHIQ' ? 'bg-indigo-600 text-white shadow-xs' : 'text-indigo-800 hover:bg-indigo-50'
                                    }`}
                                >
                                    ✂️ Aashiq ({cuttingMetrics.aashiqStock})
                                </button>
                            </div>

                            {/* Print Outside Maker Allocation Button */}
                            <button
                                type="button"
                                onClick={() => setShowAllocationPrintModal(true)}
                                className="px-3.5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-xl text-xs font-black shadow-sm hover:shadow transition-all flex items-center gap-1.5 cursor-pointer"
                                title="Print Outside Maker Cutting Allocation & Box Pickup Sheet"
                            >
                                <Printer size={15} /> 🖨️ Print Maker Allocation Sheet
                            </button>
                        </div>

                        {/* Category Filter Pills */}
                        <div className="flex gap-1.5 overflow-x-auto pt-0.5 pb-0.5">
                            {["All", ...CATEGORIES].map(c => {
                                const isSelected = cuttingCategory === c;
                                const isStk = c === 'Sticker';
                                return (
                                    <button 
                                        key={c} 
                                        onClick={() => setCuttingCategory(c)} 
                                        className={`px-3 py-1 rounded-full text-xs font-black whitespace-nowrap transition-all flex items-center gap-1 cursor-pointer ${
                                            isSelected 
                                                ? (isStk ? 'bg-purple-700 text-white shadow-md ring-2 ring-purple-400' : 'bg-blue-600 text-white shadow-md') 
                                                : (isStk ? 'bg-purple-50 text-purple-700 border border-purple-300 hover:bg-purple-100' : 'bg-white text-blue-600 border border-blue-200 hover:bg-blue-50')
                                        }`}
                                    >
                                        {isStk ? '🏷️ Sticker' : c.replace(' Envelope', '')}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}

                {isCutEmpty || isFactoryEmpty ? (
                    <div className="flex flex-col items-center justify-center flex-1 h-64 text-gray-400 bg-gray-50 rounded-2xl border-2 border-dashed border-gray-200 m-3">
                        <Boxes size={48} className="mb-4 opacity-20"/>
                        <p className="text-xl font-bold">No {type === 'CUTTING' ? 'Cut' : 'Factory'} Stock {cuttingCategory !== 'All' ? `(${cuttingCategory})` : ''} {cutterStockFilter !== 'ALL' ? `for ${cutterStockFilter}` : ''}</p>
                    </div>
                ) : type === 'CUTTING' ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 auto-rows-max content-start items-start overflow-y-auto p-4 flex-1">
                        {filteredCutCards.map((c, idx) => {
                            const p = c.product;
                            const isSticker = isStickerProduct(p);
                            let bgColor = 'bg-white';
                            let borderColor = 'border-gray-200';

                            if (isSticker) { 
                                bgColor = 'bg-purple-50/80'; 
                                borderColor = 'border-purple-300 ring-1 ring-purple-200'; 
                            }
                            else if (p.category.includes('White')) { bgColor = 'bg-white'; }
                            else if (p.category.includes('Brown')) { bgColor = 'bg-[#F7F2EE]'; borderColor = 'border-[#7A3E1D]'; }
                            else if (p.category.includes('Kraft')) { bgColor = 'bg-[#FAF3EB]'; borderColor = 'border-[#D97706]'; }
                            else if (p.category.includes('Colour')) { bgColor = 'bg-purple-50'; borderColor = 'border-purple-200'; }
                            else if (p.category.includes('Lamination')) { bgColor = 'bg-yellow-50'; borderColor = 'border-yellow-400'; }
                            else if (p.category.includes('Clothlined')) { bgColor = 'bg-green-50'; borderColor = 'border-green-200'; }

                            const isSelected = mode === 'MAKING' && productId === p.id && selectedCutLot?.cardId === c.cardId;

                            return (
                                <button 
                                    key={`${c.cardId}_${idx}`} 
                                    onClick={() => {
                                        if (mode === 'MAKING') {
                                            setProductId(p.id);
                                            setSelectedCutLot({
                                                cardId: c.cardId,
                                                cutterName: c.cutterName,
                                                cutterStaffId: c.cutterStaffId,
                                                qty: c.quantity
                                            });
                                            setIssueType(isSticker ? 'SPECIAL' : 'NORMAL');
                                        }
                                    }} 
                                    className={`${bgColor} border-2 ${isSelected ? 'border-orange-500 ring-2 ring-orange-400 shadow-md scale-[1.01]' : borderColor} rounded-2xl p-3.5 shadow-xs flex flex-col justify-between h-auto min-h-[155px] text-left hover:shadow-md active:scale-95 transition-all w-full cursor-pointer group`}
                                >
                                    <div>
                                        <div className="flex items-center gap-1.5 flex-wrap mb-1.5">
                                            {isSticker && (
                                                <span className="bg-purple-700 text-white text-[10px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider inline-flex items-center gap-1 shadow-sm">
                                                    🏷️ STICKER CUTTING
                                                </span>
                                            )}
                                            {/* ONLY ONE CUTTER TAG PER CUTTING CARD - NEVER MULTIPLE */}
                                            <span className={`text-[10px] font-black inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md shadow-2xs ${
                                                c.isAashiq 
                                                    ? 'bg-indigo-100 text-indigo-900 border border-indigo-200 ring-1 ring-indigo-200' 
                                                    : c.isSabir 
                                                        ? 'bg-amber-100 text-amber-900 border border-amber-200 ring-1 ring-amber-200' 
                                                        : 'bg-blue-100 text-blue-800 border border-blue-200'
                                            }`}>
                                                ✂️ {c.cutterName}
                                            </span>
                                        </div>
                                        <div className="font-black text-lg leading-tight text-gray-900 line-clamp-2 group-hover:text-blue-900">{p.name}</div>
                                        <div className="text-sm font-bold text-gray-500 mt-1">{p.size}</div>
                                    </div>
                                    <div className="text-right mt-3 w-full flex items-baseline justify-end gap-1.5">
                                        <span className={`text-4xl font-black font-mono ${isSticker ? 'text-purple-700' : 'text-blue-600'}`}>
                                            {c.quantity.toLocaleString()}
                                        </span>
                                        <span className="text-xs font-bold text-gray-400">pcs</span>
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 auto-rows-max content-start items-start overflow-y-auto p-4 flex-1">
                        {uniqueFactoryProducts.map((p, idx) => {
                            const count = p.current_stock_factory;
                            const isSticker = isStickerProduct(p);
                            let bgColor = 'bg-white';
                            let borderColor = 'border-gray-200';

                            if (isSticker) { 
                                bgColor = 'bg-purple-50/80'; 
                                borderColor = 'border-purple-300 ring-1 ring-purple-200'; 
                            }
                            else if (p.category.includes('White')) { bgColor = 'bg-white'; }
                            else if (p.category.includes('Brown')) { bgColor = 'bg-[#F7F2EE]'; borderColor = 'border-[#7A3E1D]'; }
                            else if (p.category.includes('Kraft')) { bgColor = 'bg-[#FAF3EB]'; borderColor = 'border-[#D97706]'; }
                            else if (p.category.includes('Colour')) { bgColor = 'bg-purple-50'; borderColor = 'border-purple-200'; }
                            else if (p.category.includes('Lamination')) { bgColor = 'bg-yellow-50'; borderColor = 'border-yellow-400'; }
                            else if (p.category.includes('Clothlined')) { bgColor = 'bg-green-50'; borderColor = 'border-green-200'; }

                            return (
                                <div key={`${p.id}_${idx}`} className={`${bgColor} border-2 ${borderColor} rounded-2xl p-4 shadow-sm flex flex-col justify-between h-[180px] text-left hover:shadow-md transition-all w-full`}>
                                    <div>
                                        <div className="flex items-center gap-1.5 flex-wrap mb-1.5">
                                            {isSticker && (
                                                <span className="bg-purple-700 text-white text-[10px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider inline-flex items-center gap-1 shadow-sm">
                                                    🏷️ STICKER
                                                </span>
                                            )}
                                        </div>
                                        <div className="font-black text-lg leading-tight text-gray-900 line-clamp-2">{p.name}</div>
                                        <div className="text-sm font-bold text-gray-500 mt-1">{p.size}</div>
                                    </div>
                                    <div className="text-right mt-3 w-full">
                                        <span className="text-4xl font-black font-mono text-emerald-600">
                                            {count.toLocaleString()}
                                        </span>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        );
    };

    // Validation for Modal
    const boxInput = parseInt(actualBoxesGiven);
    const isBoxInputValid = !isNaN(boxInput) && boxInput >= 0 && boxInput <= calculatedBoxes && boxInput <= boxStockAvailable;

    return (
        <div className="w-full flex flex-col gap-6 animate-in fade-in duration-300">
            
            <div className={showAllocationPrintModal ? "print:hidden flex flex-col gap-6" : "flex flex-col gap-6"}>
            {mode !== 'MAKING' && <WorkflowVisualizer />}

            {/* --- VIEW 1: CUTTING STATION --- */}
            {mode === 'CUTTING' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    <div className="lg:col-span-4 flex flex-col gap-4">
                        <div className="bg-white border-2 border-gray-100 rounded-2xl shadow-lg p-6">
                            <h3 className="text-lg font-black text-gray-800 mb-6 border-b pb-2">Record New Cutting</h3>
                            <div className="space-y-6 flex flex-col items-center justify-center text-center p-8 bg-gray-50 rounded-xl border-2 border-dashed border-gray-200">
                                <Boxes size={48} className="text-gray-300 mb-4" />
                                <p className="text-xl font-bold text-gray-500">Click on a product in the CUT STOCK grid to issue materials.</p>
                            </div>
                        </div>
                    </div>
                    {/* Cutting Stock Display */}
                    <div className="lg:col-span-8 flex flex-col bg-white border-2 border-blue-100 rounded-2xl shadow-sm overflow-hidden">
                        <div className="bg-blue-50 p-4 border-b border-blue-100 flex justify-between items-center shrink-0">
                            <h3 className="font-black text-blue-900 flex items-center gap-2"><Scissors size={20}/> CUTTING STOCK (Available for Makers)</h3>
                        </div>
                        <LargeStockGrid type="CUTTING" />
                    </div>
                </div>
            )}

            {/* --- VIEW 2: MAKING STATION (Horizontal Top Bar + Two Equal Side-by-Side Boxes) --- */}
            {mode === 'MAKING' && (
                <div className="w-full flex flex-col gap-6">
                    {/* Top Horizontal Box: Issue Material to Maker */}
                    <div className="bg-white border-2 border-gray-200 rounded-2xl p-4 shadow-sm shrink-0">
                        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-3">
                            <h3 className="text-lg font-black text-gray-800 flex items-center gap-2">
                                <Hammer className="text-orange-600" size={22}/> Issue Material to Maker
                            </h3>
                            {activeProduct && (
                                <span className="text-xs font-bold px-3 py-1 rounded-full bg-blue-100 text-blue-800 border border-blue-200">
                                    Available Cut Stock: <strong className="font-mono">{(selectedCutLot ? selectedCutLot.qty : activeProduct.current_stock_cut).toLocaleString()}</strong> pcs
                                    {selectedCutLot && (
                                        <span className="ml-1.5 font-black text-indigo-900 bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-200">
                                            ✂️ {selectedCutLot.cutterName}
                                        </span>
                                    )}
                                </span>
                            )}
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                            {/* Product to Make (Select from Cuttings) */}
                            <div 
                                onClick={() => setActiveModal('AVAILABLE_CUTS')}
                                className={`md:col-span-4 border-2 rounded-xl p-3 cursor-pointer transition-all flex items-center gap-3 ${activeProduct ? 'border-blue-500 bg-blue-50/60 shadow-sm' : 'border-gray-200 hover:border-blue-400 hover:bg-gray-50'}`}
                            >
                                <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${activeProduct ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-400'}`}>
                                    <Boxes size={20}/>
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-1.5">
                                        <span className="block text-[10px] font-black text-gray-400 uppercase tracking-wider">Product to Make</span>
                                        {activeProduct && (activeProduct.category === 'Sticker' || activeProduct.category === 'Sticker Envelope' || activeProduct.isSpecialProduct || (activeProduct.name && activeProduct.name.toLowerCase().includes('sticker'))) && (
                                            <span className="bg-purple-700 text-white text-[9px] font-black px-1.5 py-0.5 rounded uppercase tracking-wider shadow-xs">
                                                🏷️ STICKER
                                            </span>
                                        )}
                                    </div>
                                    <div className="font-black text-sm text-gray-900 truncate">
                                        {activeProduct ? activeProduct.name : "Select Product from Cuttings..."}
                                    </div>
                                    {activeProduct && (
                                        <span className="text-[11px] font-bold text-blue-700">
                                            {activeProduct.size} • {(selectedCutLot ? selectedCutLot.qty : activeProduct.current_stock_cut).toLocaleString()} in cut stock {selectedCutLot ? `(✂️ ${selectedCutLot.cutterName})` : ''}
                                        </span>
                                    )}
                                </div>
                            </div>

                            {/* Assign to Maker */}
                            <div 
                                onClick={() => setActiveModal('WORKER')}
                                className={`md:col-span-4 border-2 rounded-xl p-3 cursor-pointer transition-all flex items-center gap-3 ${selectedWorker ? 'border-orange-500 bg-orange-50/60 shadow-sm' : 'border-gray-200 hover:border-orange-400 hover:bg-gray-50'}`}
                            >
                                <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${selectedWorker ? 'bg-orange-600 text-white' : 'bg-gray-100 text-gray-400'}`}>
                                    <User size={20}/>
                                </div>
                                <div className="flex-1 min-w-0">
                                    <span className="block text-[10px] font-black text-gray-400 uppercase tracking-wider">Assign to Maker</span>
                                    <div className="font-black text-sm text-gray-900 truncate">
                                        {selectedWorker ? selectedWorker.name : "Select Maker..."}
                                    </div>
                                    {selectedWorker && (
                                        <span className="text-[11px] font-bold text-orange-700 uppercase">{selectedWorker.role}</span>
                                    )}
                                </div>
                            </div>

                            {/* Quantity input & Issue Button */}
                            <div className="md:col-span-4 flex items-center gap-2">
                                <div className="relative flex-1">
                                    <input
                                        type="number"
                                        placeholder="Qty to issue"
                                        value={qty}
                                        onChange={e => setQty(e.target.value)}
                                        className="w-full p-3 border-2 border-gray-200 rounded-xl font-mono font-black text-base outline-none focus:border-orange-500 text-gray-900"
                                    />
                                    {activeProduct && (selectedCutLot ? selectedCutLot.qty > 0 : activeProduct.current_stock_cut > 0) && (
                                        <button
                                            type="button"
                                            onClick={() => setQty(String(selectedCutLot ? selectedCutLot.qty : activeProduct.current_stock_cut))}
                                            className="absolute right-2 top-1/2 -translate-y-1/2 bg-gray-200 hover:bg-gray-300 text-gray-700 text-xs font-black px-2 py-1 rounded"
                                        >
                                            MAX
                                        </button>
                                    )}
                                </div>
                                <button
                                    type="button"
                                    onClick={handlePreSubmitCheck}
                                    className="py-3 px-5 bg-orange-600 hover:bg-orange-700 active:bg-orange-800 text-white font-black text-xs uppercase rounded-xl shadow-md hover:shadow-lg shrink-0 transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer"
                                    title="Issue cut material to selected maker"
                                >
                                    <Hammer size={16}/> Issue
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Two equal-sized horizontal boxes */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 flex-1 min-h-[500px]">
                        {/* Box 1: CUT STOCK (Available for Makers) */}
                        <div className="bg-white border-2 border-blue-100 rounded-2xl shadow-sm flex flex-col h-full overflow-hidden">
                            <div className="bg-blue-50 p-4 border-b border-blue-100 shrink-0 flex justify-between items-center">
                                <h3 className="font-black text-blue-900 flex items-center gap-2">
                                    <Scissors size={20}/> CUT STOCK (Available for Makers)
                                </h3>
                                <span className="text-xs font-bold text-blue-700 bg-blue-100/70 px-2.5 py-1 rounded-full">
                                    {totalCut.toLocaleString()} pcs in stock
                                </span>
                            </div>
                            <LargeStockGrid type="CUTTING" />
                        </div>

                        {/* Box 2: Pending Returns & Assigned Cutting Log */}
                        <div className="bg-white border-2 border-purple-100 rounded-2xl shadow-sm flex flex-col h-full overflow-hidden">
                            <div className="bg-purple-50 p-4 border-b border-purple-100 shrink-0 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setMakingRightTab('PENDING_WIP')}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 ${makingRightTab === 'PENDING_WIP' ? 'bg-purple-600 text-white shadow-sm' : 'bg-white text-purple-700 hover:bg-purple-100'}`}
                                    >
                                        <Truck size={14}/> PENDING WIP
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setMakingRightTab('DIST_LOG')}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 ${makingRightTab === 'DIST_LOG' ? 'bg-purple-600 text-white shadow-sm' : 'bg-white text-purple-700 hover:bg-purple-100'}`}
                                    >
                                        <Scissors size={14}/> ASSIGNED CUTTING LOG
                                        <span className="bg-purple-200 text-purple-800 text-[10px] px-1.5 py-0.2 rounded-full font-bold ml-1">
                                            {productionLog.filter(l => l.type === 'DISTRIBUTION').length}
                                        </span>
                                    </button>
                                </div>
                                {makingRightTab === 'PENDING_WIP' && (
                                    <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                                        {/* Maker Filter Dropdown */}
                                        <div className="flex items-center gap-1.5 bg-white border border-purple-200 rounded-lg px-2 py-1">
                                            <User size={13} className="text-purple-600 shrink-0" />
                                            <select
                                                value={wipMakerFilter}
                                                onChange={e => setWipMakerFilter(e.target.value)}
                                                className="text-xs font-bold text-gray-800 bg-transparent outline-none cursor-pointer"
                                            >
                                                <option value="ALL">All Makers ({pendingMakers.length})</option>
                                                {pendingMakers.map(m => (
                                                    <option key={m.id} value={m.id}>{m.name}</option>
                                                ))}
                                            </select>
                                        </div>

                                        {/* Date Filter Pills */}
                                        <div className="flex items-center gap-1 bg-white border border-purple-200 p-0.5 rounded-lg">
                                            <button
                                                type="button"
                                                onClick={() => setWipDateFilter('TODAY')}
                                                className={`px-2 py-1 rounded text-[11px] font-black transition-all cursor-pointer ${wipDateFilter === 'TODAY' ? 'bg-purple-600 text-white shadow-2xs' : 'text-purple-700 hover:bg-purple-50'}`}
                                                title="Show WIP issued TODAY only"
                                            >
                                                🌟 Today's WIP
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setWipDateFilter('YESTERDAY')}
                                                className={`px-2 py-1 rounded text-[11px] font-black transition-all cursor-pointer ${wipDateFilter === 'YESTERDAY' ? 'bg-purple-600 text-white shadow-2xs' : 'text-purple-700 hover:bg-purple-50'}`}
                                            >
                                                Yesterday
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setWipDateFilter('ALL')}
                                                className={`px-2 py-1 rounded text-[11px] font-black transition-all cursor-pointer ${wipDateFilter === 'ALL' ? 'bg-purple-600 text-white shadow-2xs' : 'text-purple-700 hover:bg-purple-50'}`}
                                            >
                                                All Dates
                                            </button>
                                        </div>

                                        {/* Clear Pre-Today WIP Button */}
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                if (confirm(`Clear all unreturned maker WIP issued BEFORE today?\n\nThis returns remaining cut stock to inventory and keeps only today's clean allotments.`)) {
                                                    const res = await InventoryService.clearPreTodayMakerWip();
                                                    alert(`Cleared ${res.clearedCount} old batches totaling ${res.clearedQty.toLocaleString()} envelopes.`);
                                                    refreshData();
                                                }
                                            }}
                                            className="px-2 py-1 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-lg text-[11px] font-bold cursor-pointer transition-colors"
                                            title="Clear older WIP entries prior to today"
                                        >
                                            🧹 Clear Pre-Today
                                        </button>
                                    </div>
                                )}
                            </div>

                            {makingRightTab === 'PENDING_WIP' ? (
                                <div className="flex-1 overflow-y-auto p-4">
                                    <table className="w-full text-left">
                                        <thead className="bg-gray-100 text-gray-600 font-bold text-xs uppercase sticky top-0 z-10">
                                            <tr>
                                                <th className="p-3 rounded-l-lg">Maker Name</th>
                                                <th className="p-3">Product</th>
                                                <th className="p-3 text-right">Quantity (WIP)</th>
                                                <th className="p-3 text-right rounded-r-lg">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100">
                                            {pendingMakers
                                                .filter(m => wipMakerFilter === 'ALL' || m.id === wipMakerFilter || m.name === wipMakerFilter)
                                                .map((maker, idx) => (
                                                <React.Fragment key={idx}>
                                                    {Object.entries(maker.items).map(([key, holdingObj]: [string, any], itemIdx) => {
                                                        const pid = key.split('_')[0];
                                                        const p = products.find(prod => prod.id === pid);
                                                        const allBatches = dateWiseHoldings[maker.id]?.batches || [];
                                                        const filteredBatches = allBatches.filter(b => {
                                                            if (b.productId !== pid || b.isSpecial !== holdingObj.isSpecial || b.pendingQty <= 0) return false;
                                                            if (wipDateFilter === 'TODAY') return b.relativeDate === 'Today' || b.dateKey === todayDateKey;
                                                            if (wipDateFilter === 'YESTERDAY') return b.relativeDate === 'Yesterday';
                                                            return true;
                                                        });

                                                        const displayQty = wipDateFilter === 'ALL' 
                                                            ? holdingObj.qty 
                                                            : filteredBatches.reduce((sum, b) => sum + b.pendingQty, 0);

                                                        if (displayQty <= 0) return null;

                                                        return (
                                                            <tr key={`${idx}-${itemIdx}`} className="hover:bg-gray-50">
                                                                <td className="p-3 font-bold text-gray-800">{itemIdx === 0 ? maker.name : ''}</td>
                                                                <td className="p-3 font-bold text-gray-600">
                                                                    <div className="flex items-center gap-1.5 flex-wrap">
                                                                        <span>{p?.name || 'Unknown'}</span>
                                                                        {holdingObj.isSpecial && <span className="bg-purple-100 text-purple-700 text-xs px-2 py-0.5 rounded uppercase">Special</span>}
                                                                    </div>
                                                                    {filteredBatches.length > 0 && (
                                                                        <div className="flex flex-wrap gap-1 mt-1">
                                                                            {filteredBatches.map(b => (
                                                                                <span key={b.id} className="text-[10px] bg-purple-50 text-purple-800 px-1.5 py-0.5 rounded border border-purple-100 font-medium">
                                                                                    📅 {b.formattedDate}: <strong className="font-mono">{b.pendingQty}</strong> pcs
                                                                                </span>
                                                                            ))}
                                                                        </div>
                                                                    )}
                                                                </td>
                                                                <td className="p-3 text-right font-black font-mono text-purple-600 text-lg">{displayQty.toLocaleString()}</td>
                                                                <td className="p-3 text-right">
                                                                    <div className="flex items-center justify-end gap-1.5">
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                setEditingWip({
                                                                                    makerId: maker.id,
                                                                                    makerName: maker.name,
                                                                                    productId: pid,
                                                                                    productName: p?.name || 'Envelope',
                                                                                    currentQty: displayQty,
                                                                                    isSpecial: holdingObj.isSpecial
                                                                                });
                                                                                setEditWipQty(String(displayQty));
                                                                                setEditWipTargetProductId(pid);
                                                                                setEditWipTargetMakerId(maker.id);
                                                                            }}
                                                                            className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg border border-blue-200 bg-white cursor-pointer"
                                                                            title="Edit WIP Quantity"
                                                                        >
                                                                            <Pencil size={13}/>
                                                                        </button>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                setDeletingWip({
                                                                                    makerId: maker.id,
                                                                                    makerName: maker.name,
                                                                                    productId: pid,
                                                                                    productName: p?.name || 'Envelope',
                                                                                    currentQty: displayQty,
                                                                                    isSpecial: holdingObj.isSpecial
                                                                                });
                                                                            }}
                                                                            className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg border border-red-200 bg-white cursor-pointer"
                                                                            title="Remove from WIP (Refund to Cut Stock)"
                                                                        >
                                                                            <Trash size={13}/>
                                                                        </button>
                                                                    </div>
                                                                </td>
                                                            </tr>
                                                        );
                                                    })}
                                                </React.Fragment>
                                            ))}
                                            {pendingMakers.filter(m => wipMakerFilter === 'ALL' || m.id === wipMakerFilter || m.name === wipMakerFilter).length === 0 && (
                                                <tr><td colSpan={4} className="text-center text-gray-400 py-10 font-bold text-xl">No pending WIP found for selected filter.</td></tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            ) : (
                                <div className="flex-1 overflow-y-auto p-4">
                                    <table className="w-full text-left">
                                        <thead className="bg-gray-100 text-gray-600 font-bold text-xs uppercase sticky top-0 z-10">
                                            <tr>
                                                <th className="p-3 rounded-l-lg">Date</th>
                                                <th className="p-3">Maker</th>
                                                <th className="p-3">Product</th>
                                                <th className="p-3 text-right">Qty</th>
                                                <th className="p-3 text-center">Boxes</th>
                                                <th className="p-3 text-right rounded-r-lg">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100">
                                            {productionLog.filter(l => l.type === 'DISTRIBUTION').map(log => {
                                                const prod = products.find(p => p.id === log.productId);
                                                const dt = new Date(log.date);
                                                return (
                                                    <tr key={log.id} className="hover:bg-gray-50">
                                                        <td className="p-3 text-xs font-bold text-gray-500 whitespace-nowrap">
                                                            {dt.toLocaleDateString()} {dt.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                                                        </td>
                                                        <td className="p-3 font-bold text-gray-800">{log.staffName}</td>
                                                        <td className="p-3 font-bold text-gray-700 text-sm">
                                                            {prod?.name || log.productName}
                                                            {log.isSpecial && <span className="ml-1 bg-purple-100 text-purple-700 text-[10px] px-1.5 py-0.5 rounded font-black uppercase">Special</span>}
                                                        </td>
                                                        <td className="p-3 text-right font-mono font-black text-purple-700">{log.quantity}</td>
                                                        <td className="p-3 text-center font-mono font-bold text-xs text-gray-500">{log.boxesIssued || 0}</td>
                                                        <td className="p-3 text-right">
                                                            <div className="flex items-center justify-end gap-1">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        setEditingDist(log);
                                                                        setEditDistStaffId(log.staffId);
                                                                        setEditDistQty(String(log.quantity));
                                                                        setEditDistBoxes(String(log.boxesIssued || 0));
                                                                    }}
                                                                    className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg border border-blue-200"
                                                                    title="Edit Issue"
                                                                >
                                                                    <Pencil size={13}/>
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setDeletingDist(log)}
                                                                    className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg border border-red-200"
                                                                    title="Delete Issue"
                                                                >
                                                                    <Trash size={13}/>
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                            {productionLog.filter(l => l.type === 'DISTRIBUTION').length === 0 && (
                                                <tr><td colSpan={6} className="text-center text-gray-400 py-10 font-bold">No distribution logs found.</td></tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* --- VIEW 3: RECEIVING STATION (WITH DATE-WISE CATEGORIZATION) --- */}
            {mode === 'RECEIVING' && (
                <div className="space-y-6">
                    {/* Top Global Category Summary Strip */}
                    <div className="bg-gradient-to-r from-emerald-900 via-teal-900 to-green-950 rounded-2xl p-5 text-white shadow-lg flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                        <div className="flex items-center gap-3">
                            <div className="w-12 h-12 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-400">
                                <PackageCheck size={28} />
                            </div>
                            <div>
                                <div className="flex items-center gap-2">
                                    <h2 className="text-xl font-black uppercase tracking-tight text-white">Maker Envelopes Receiving Station</h2>
                                    <span className="bg-emerald-500/30 text-emerald-300 text-[10px] font-black px-2 py-0.5 rounded-full border border-emerald-400/30 uppercase">Date-Wise Tracking</span>
                                </div>
                                <p className="text-xs text-emerald-200/80 font-medium">Receive finished envelopes from makers differentiated by material issue date</p>
                            </div>
                        </div>

                        {/* Summary Badges */}
                        <div className="flex flex-wrap items-center gap-2.5">
                            <div className="bg-emerald-950/40 border border-emerald-400/30 px-3.5 py-1.5 rounded-xl text-center shadow-xs">
                                <span className="block text-[10px] uppercase font-bold text-emerald-300">
                                    {selectedDateCategory === 'TODAY' ? "Today's Pending Makers" : selectedDateCategory === 'YESTERDAY' ? "Yesterday's Makers" : "Pending Makers"}
                                </span>
                                <span className="text-lg font-black font-mono text-white">
                                    {selectedDateCategory === 'TODAY' ? todayPendingMakersCount : (selectedDateCategory === 'ALL' ? pendingMakers.length : (globalDateCategories.find(c => c.dateKey === selectedDateCategory)?.makerCount || 0))}
                                </span>
                            </div>
                            <div className="bg-emerald-950/40 border border-emerald-400/30 px-3.5 py-1.5 rounded-xl text-center shadow-xs">
                                <span className="block text-[10px] uppercase font-bold text-emerald-300">
                                    {selectedDateCategory === 'TODAY' ? "Today's Envelopes WIP" : selectedDateCategory === 'YESTERDAY' ? "Yesterday's WIP" : "Total Envelopes WIP"}
                                </span>
                                <span className="text-lg font-black font-mono text-emerald-300">
                                    {selectedDateCategory === 'TODAY' ? todayPendingTotal.toLocaleString() : (selectedDateCategory === 'YESTERDAY' ? yesterdayPendingTotal.toLocaleString() : (selectedDateCategory === 'ALL' ? totalWip.toLocaleString() : (globalDateCategories.find(c => c.dateKey === selectedDateCategory)?.totalPendingQty || 0).toLocaleString()))}
                                </span>
                            </div>
                            <div className="bg-white/10 backdrop-blur-xs border border-white/15 px-3.5 py-1.5 rounded-xl text-center">
                                <span className="block text-[10px] uppercase font-bold text-emerald-300">Issue Date Lots</span>
                                <span className="text-lg font-black font-mono text-white">{globalDateCategories.length}</span>
                            </div>
                        </div>
                    </div>

                    {/* Main Grid: Left Flow / Right Recent Log */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                        <div className="lg:col-span-7 bg-white border-2 border-green-100 rounded-3xl shadow-xl flex flex-col overflow-hidden min-h-[600px] relative">
                            {/* Step 1: Select Maker */}
                            {receivingStep === 'SELECT_MAKER' && (
                                <div className="flex-1 flex flex-col p-6 animate-in slide-in-from-right overflow-y-auto">
                                    <div className="text-center mb-6">
                                        <h3 className="text-2xl font-black text-green-900 uppercase">1. Who is returning envelopes?</h3>
                                        <p className="text-xs text-gray-500 font-bold mt-1">Select maker to view their envelopes categorized by issue date</p>
                                    </div>

                                    {/* Global Date Wise Category Filter Bar */}
                                    <div className="mb-6 bg-green-50/70 border border-green-200 rounded-2xl p-3">
                                        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-2 px-1">
                                            <div className="flex items-center gap-2 text-xs font-black text-green-800 uppercase tracking-wider">
                                                <Calendar size={14} className="text-green-600" />
                                                <span>Filter by Material Issue Date:</span>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={async () => {
                                                    if (confirm(`Do you want to clear/archive all pending maker envelopes issued BEFORE today?\n\nThis removes older unreturned lots from previous days so makers only hold the clean cuttings/materials issued TODAY.\n\nEverything you logged today will be preserved.`)) {
                                                        const res = await InventoryService.clearPreTodayMakerWip();
                                                        alert(`Cleaned up ${res.clearedCount} old batches totaling ${res.clearedQty.toLocaleString()} envelopes.`);
                                                        refreshData();
                                                    }
                                                }}
                                                className="text-[11px] font-black text-red-700 hover:text-red-800 bg-red-50 hover:bg-red-100 border border-red-200 px-2.5 py-1 rounded-xl cursor-pointer transition-all flex items-center gap-1 shadow-2xs"
                                                title="Clear older unreturned batches prior to today"
                                            >
                                                <RotateCcw size={12} />
                                                <span>Clear Old Pre-Today WIP</span>
                                            </button>
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            {/* Today Button - Default and Primary */}
                                            <button
                                                type="button"
                                                onClick={() => setSelectedDateCategory('TODAY')}
                                                className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
                                                    selectedDateCategory === 'TODAY'
                                                        ? 'bg-emerald-700 text-white shadow-md ring-2 ring-emerald-400 scale-102'
                                                        : 'bg-white text-emerald-900 border border-emerald-300 hover:bg-emerald-50'
                                                }`}
                                            >
                                                <Sparkles size={13} className={selectedDateCategory === 'TODAY' ? 'text-yellow-300' : 'text-emerald-600'} />
                                                <span>🌟 Today's Issues Only</span>
                                                <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-mono font-bold ${selectedDateCategory === 'TODAY' ? 'bg-emerald-900 text-white' : 'bg-emerald-100 text-emerald-900'}`}>
                                                    {todayPendingTotal.toLocaleString()} pcs
                                                </span>
                                            </button>

                                            {/* Yesterday Button if any exist */}
                                            {yesterdayPendingTotal > 0 && (
                                                <button
                                                    type="button"
                                                    onClick={() => setSelectedDateCategory('YESTERDAY')}
                                                    className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
                                                        selectedDateCategory === 'YESTERDAY'
                                                            ? 'bg-green-700 text-white shadow-md ring-2 ring-green-400'
                                                            : 'bg-white text-gray-800 border border-green-200 hover:bg-green-50'
                                                    }`}
                                                >
                                                    <Clock size={13} className={selectedDateCategory === 'YESTERDAY' ? 'text-white' : 'text-green-600'} />
                                                    <span>Yesterday</span>
                                                    <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-mono font-bold ${selectedDateCategory === 'YESTERDAY' ? 'bg-green-800 text-white' : 'bg-gray-100 text-gray-700'}`}>
                                                        {yesterdayPendingTotal.toLocaleString()} pcs
                                                    </span>
                                                </button>
                                            )}

                                            {/* All Dates Button */}
                                            <button
                                                type="button"
                                                onClick={() => setSelectedDateCategory('ALL')}
                                                className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
                                                    selectedDateCategory === 'ALL'
                                                        ? 'bg-green-800 text-white shadow-md'
                                                        : 'bg-white text-gray-700 border border-green-200 hover:bg-green-50'
                                                }`}
                                            >
                                                <Layers size={13} />
                                                <span>All Issue Dates</span>
                                                <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-mono font-bold ${selectedDateCategory === 'ALL' ? 'bg-green-900 text-white' : 'bg-green-100 text-green-900'}`}>
                                                    {totalWip.toLocaleString()} pcs
                                                </span>
                                            </button>

                                            {/* Individual past date pills */}
                                            {globalDateCategories
                                                .filter(cat => cat.dateKey !== todayDateKey && cat.relativeDate !== 'Today' && cat.relativeDate !== 'Yesterday')
                                                .map(cat => {
                                                    const isSelected = selectedDateCategory === cat.dateKey;
                                                    return (
                                                        <button
                                                            key={cat.dateKey}
                                                            type="button"
                                                            onClick={() => setSelectedDateCategory(cat.dateKey)}
                                                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                                                                isSelected
                                                                    ? 'bg-green-700 text-white shadow-md scale-102 ring-2 ring-green-400'
                                                                    : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-100 hover:text-gray-900'
                                                            }`}
                                                        >
                                                            <Calendar size={12} className={isSelected ? 'text-white' : 'text-gray-500'} />
                                                            <span>{cat.formattedDate}</span>
                                                            <span className="text-[10px] opacity-75 font-normal">({cat.relativeDate})</span>
                                                            <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono font-bold ml-0.5 ${isSelected ? 'bg-green-800 text-white' : 'bg-gray-100 text-gray-700'}`}>
                                                                {cat.totalPendingQty.toLocaleString()} pcs
                                                            </span>
                                                        </button>
                                                    );
                                                })}
                                        </div>
                                    </div>

                                    {/* Maker Search Filter */}
                                    <div className="mb-5 relative flex items-center">
                                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                                        <input
                                            type="text"
                                            placeholder="Search maker name, envelope product, or size..."
                                            value={makerListSearch}
                                            onChange={e => setMakerListSearch(e.target.value)}
                                            className="w-full pl-10 pr-10 py-2.5 text-sm rounded-2xl border-2 border-green-200 bg-white font-bold text-gray-800 focus:border-green-600 outline-none shadow-xs"
                                        />
                                        {makerListSearch && (
                                            <button
                                                type="button"
                                                onClick={() => setMakerListSearch('')}
                                                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1 cursor-pointer"
                                                title="Clear search"
                                            >
                                                <X size={16} />
                                            </button>
                                        )}
                                    </div>

                                    {/* Maker List Filtered by selected date category and search */}
                                    {displayedMakerIds.length === 0 ? (
                                        <div className="flex-1 flex flex-col items-center justify-center text-gray-400 font-bold py-16 px-4 text-center">
                                            <PackageCheck size={48} className="text-gray-300 mb-3" />
                                            <p className="text-xl text-gray-700 font-black">
                                                {selectedDateCategory === 'TODAY' 
                                                    ? "No Pending Envelopes for Today" 
                                                    : selectedDateCategory === 'YESTERDAY'
                                                    ? "No Pending Envelopes for Yesterday"
                                                    : "No Active Materials Issued"}
                                            </p>
                                            <p className="text-xs text-gray-400 mt-1 max-w-sm">
                                                {selectedDateCategory === 'TODAY' 
                                                    ? "All envelopes issued today have already been returned, or no materials were issued to makers today."
                                                    : "All makers have completed and returned their envelopes."}
                                            </p>
                                            {selectedDateCategory !== 'ALL' && totalWip > 0 && (
                                                <button
                                                    type="button"
                                                    onClick={() => setSelectedDateCategory('ALL')}
                                                    className="mt-4 px-4 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded-xl text-xs font-black border border-emerald-300 transition-all cursor-pointer flex items-center gap-1.5"
                                                >
                                                    <Layers size={13} />
                                                    <span>View All Issue Dates ({totalWip.toLocaleString()} pcs)</span>
                                                </button>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            {displayedMakerIds.map(mId => {
                                                const makerData = dateWiseHoldings[mId];
                                                if (!makerData || Object.keys(makerData.items).length === 0) return null;

                                                const makerStaff = staff.find(s => s.id === mId);
                                                const totalMakerQty: number = Object.values(makerData.items).reduce<number>((sum: number, it: any) => sum + (it.qty || 0), 0);
                                                
                                                // Filter batches for this maker based on selected date category
                                                const matchingBatches = selectedDateCategory === 'ALL'
                                                    ? makerData.batches.filter(b => b.pendingQty > 0)
                                                    : makerData.batches.filter(b => b.pendingQty > 0 && batchMatchesDateFilter(b, selectedDateCategory));

                                                if (selectedDateCategory !== 'ALL' && matchingBatches.length === 0) {
                                                    return null;
                                                }

                                                const displayMakerPendingQty = selectedDateCategory === 'ALL'
                                                    ? (totalMakerQty > 0 ? totalMakerQty : matchingBatches.reduce((sum, b) => sum + b.pendingQty, 0))
                                                    : matchingBatches.reduce((sum, b) => sum + b.pendingQty, 0);

                                                if (displayMakerPendingQty <= 0) return null;

                                                return (
                                                    <div
                                                        key={mId}
                                                        className="bg-white border-2 border-green-200 hover:border-green-400 rounded-3xl p-5 flex flex-col justify-between gap-4 transition-all shadow-sm text-left"
                                                    >
                                                        <div className="flex items-start justify-between">
                                                            <div className="flex items-center gap-3">
                                                                <div className="w-12 h-12 rounded-2xl bg-green-100 flex items-center justify-center text-green-700 transition-colors shrink-0 shadow-xs">
                                                                    <User size={24} strokeWidth={2.5} />
                                                                </div>
                                                                <div>
                                                                    <span className="font-black text-lg text-gray-900 leading-tight block">
                                                                        {makerData.name}
                                                                    </span>
                                                                    <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                                                                        {makerStaff?.role === 'MAKER_OUTSIDE' ? '🏭 Outside Maker' : '🏠 In-House Maker'}
                                                                    </span>
                                                                </div>
                                                            </div>
                                                            <div className="text-right">
                                                                <span className="text-[10px] font-black uppercase text-emerald-800 font-bold block">
                                                                    {selectedDateCategory === 'TODAY' ? "Today's Envelopes" : "Envelopes to Return"}
                                                                </span>
                                                                <span className="font-mono font-black text-2xl text-green-700">
                                                                    {displayMakerPendingQty.toLocaleString()} <span className="text-xs text-gray-500 font-normal">pcs</span>
                                                                </span>
                                                            </div>
                                                        </div>

                                                        {/* Date Wise Category Badges on Maker Card */}
                                                        {makerData.dateCategories.length > 0 && (
                                                            <div className="pt-2 border-t border-gray-100 flex flex-col gap-1">
                                                                <div className="text-[10px] font-black text-gray-400 uppercase flex items-center gap-1">
                                                                    <Calendar size={11} className="text-green-600" />
                                                                    <span>Issued Date Lots:</span>
                                                                </div>
                                                                <div className="flex flex-wrap gap-1.5">
                                                                    {makerData.dateCategories.map(dCat => (
                                                                        <span
                                                                            key={dCat.dateKey}
                                                                            className={`text-[10px] font-bold px-2 py-0.5 rounded-lg flex items-center gap-1 ${
                                                                                selectedDateCategory === dCat.dateKey
                                                                                    ? 'bg-green-600 text-white font-black shadow-xs'
                                                                                    : 'bg-green-50 text-green-900 border border-green-200'
                                                                            }`}
                                                                        >
                                                                            <span>{dCat.formattedDate}</span>
                                                                            <span className="font-mono font-black opacity-80">({dCat.totalPendingQty.toLocaleString()} pcs)</span>
                                                                        </span>
                                                                    ))}
                                                                </div>
                                                            </div>
                                                        )}

                                                        {/* Direct Envelopes Left to Return Breakdown with Receive All and Partial Buttons on Card */}
                                                        <div className="pt-3 border-t border-gray-100 flex flex-col gap-2.5">
                                                            <div className="flex items-center justify-between">
                                                                <span className="text-[11px] font-black text-gray-700 uppercase tracking-wider flex items-center gap-1">
                                                                    <PackageCheck size={14} className="text-green-600" />
                                                                    Envelopes to Return ({matchingBatches.length > 0 ? matchingBatches.length : Object.keys(makerData.items).length} {matchingBatches.length === 1 ? 'lot' : 'lots'})
                                                                </span>
                                                                {matchingBatches.length > 1 && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={async () => {
                                                                            if (confirm(`Receive all ${displayMakerPendingQty.toLocaleString()} envelopes from ${makerData.name}?`)) {
                                                                                for (const b of matchingBatches) {
                                                                                    await handleReceiveSubmit(b.pendingQty, b, mId);
                                                                                }
                                                                            }
                                                                        }}
                                                                        className="text-[10px] font-black text-green-700 bg-green-50 hover:bg-green-100 px-2 py-1 rounded-lg border border-green-200 cursor-pointer transition-all"
                                                                        title="Receive all items for this maker at once"
                                                                    >
                                                                        ⚡ Receive All ({displayMakerPendingQty.toLocaleString()} pcs)
                                                                    </button>
                                                                )}
                                                            </div>

                                                            <div className="space-y-2">
                                                                {matchingBatches.length > 0 ? (
                                                                    matchingBatches.map(b => {
                                                                        const isInlineEditing = inlinePartialBatchId === b.id;

                                                                        return (
                                                                            <div key={b.id} className="p-3 bg-gray-50/90 rounded-2xl border border-gray-200 flex flex-col gap-2">
                                                                                <div className="flex items-start justify-between gap-2">
                                                                                    <div className="flex-1 min-w-0">
                                                                                        <div className="flex items-center gap-1.5 flex-wrap">
                                                                                            <span className="font-black text-sm text-gray-900 leading-snug">
                                                                                                {b.productName}
                                                                                            </span>
                                                                                            {b.size && <span className="font-mono text-xs font-bold text-gray-600 bg-white px-1.5 py-0.2 rounded border border-gray-200">{b.size}</span>}
                                                                                            {b.isSpecial && (
                                                                                                <span className="bg-purple-100 text-purple-700 px-1.5 py-0.2 rounded text-[9px] font-black uppercase">
                                                                                                    🏷️ Sticker
                                                                                                </span>
                                                                                            )}
                                                                                        </div>
                                                                                        <div className="text-[11px] text-gray-500 font-bold flex items-center gap-1 mt-0.5">
                                                                                            <Calendar size={11} className="text-gray-400" />
                                                                                            <span>Issued: {b.formattedDate}</span>
                                                                                        </div>
                                                                                    </div>
                                                                                    <div className="text-right shrink-0">
                                                                                        <span className="font-mono font-black text-base text-green-700 block">
                                                                                            {b.pendingQty.toLocaleString()} <span className="text-[10px] text-gray-500 font-normal">pcs</span>
                                                                                        </span>
                                                                                    </div>
                                                                                </div>

                                                                                {/* Card Actions: Receive All & Partial */}
                                                                                {!isInlineEditing ? (
                                                                                    <div className="flex items-center gap-2 pt-1 border-t border-gray-200/60">
                                                                                        <button
                                                                                            type="button"
                                                                                            onClick={() => handleReceiveSubmit(b.pendingQty, b, mId)}
                                                                                            className="flex-1 py-1.5 px-3 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white rounded-xl text-xs font-black shadow-xs flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                                                                                            title={`Receive full ${b.pendingQty.toLocaleString()} pcs directly into factory stock`}
                                                                                        >
                                                                                            <Check size={14} strokeWidth={3} />
                                                                                            <span>Receive All ({b.pendingQty.toLocaleString()})</span>
                                                                                        </button>
                                                                                        <button
                                                                                            type="button"
                                                                                            onClick={() => {
                                                                                                setInlinePartialBatchId(b.id);
                                                                                                setInlinePartialQty('');
                                                                                            }}
                                                                                            className="py-1.5 px-3 bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 rounded-xl text-xs font-black shadow-2xs flex items-center justify-center gap-1 cursor-pointer transition-all"
                                                                                            title="Enter partial received quantity"
                                                                                        >
                                                                                            <Edit2 size={13} />
                                                                                            <span>Partial</span>
                                                                                        </button>
                                                                                    </div>
                                                                                ) : (
                                                                                    <div className="pt-2 border-t border-blue-200 bg-blue-50/70 p-2.5 rounded-xl flex flex-col gap-2 animate-in zoom-in-95">
                                                                                        <div className="flex items-center justify-between text-xs font-black text-blue-900">
                                                                                            <span>Partial Return Qty (max: {b.pendingQty.toLocaleString()} pcs):</span>
                                                                                            <button
                                                                                                type="button"
                                                                                                onClick={() => {
                                                                                                    setInlinePartialBatchId(null);
                                                                                                    setInlinePartialQty('');
                                                                                                }}
                                                                                                className="text-gray-400 hover:text-gray-600 p-0.5 cursor-pointer"
                                                                                            >
                                                                                                <X size={14} />
                                                                                            </button>
                                                                                        </div>
                                                                                        <div className="flex items-center gap-2">
                                                                                            <input
                                                                                                type="number"
                                                                                                autoFocus
                                                                                                min="1"
                                                                                                max={b.pendingQty}
                                                                                                placeholder="Enter pcs"
                                                                                                value={inlinePartialQty}
                                                                                                onChange={e => setInlinePartialQty(e.target.value)}
                                                                                                className="flex-1 p-2 bg-white border-2 border-blue-300 rounded-lg text-sm font-mono font-black text-gray-900 outline-none focus:border-blue-600"
                                                                                            />
                                                                                            <button
                                                                                                type="button"
                                                                                                onClick={() => {
                                                                                                    const q = parseInt(inlinePartialQty);
                                                                                                    if (!q || isNaN(q) || q <= 0) {
                                                                                                        alert('Please enter a valid quantity');
                                                                                                        return;
                                                                                                    }
                                                                                                    handleReceiveSubmit(q, b, mId);
                                                                                                }}
                                                                                                disabled={!inlinePartialQty || parseInt(inlinePartialQty) <= 0 || parseInt(inlinePartialQty) > b.pendingQty}
                                                                                                className="py-2 px-3.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white rounded-lg text-xs font-black flex items-center gap-1 cursor-pointer"
                                                                                            >
                                                                                                <Check size={14} strokeWidth={3} /> Confirm
                                                                                            </button>
                                                                                        </div>
                                                                                    </div>
                                                                                )}
                                                                            </div>
                                                                        );
                                                                    })
                                                                ) : (
                                                                    Object.entries(makerData.items).map(([itemKey, itemObj]: [string, any]) => {
                                                                        const pid = itemKey.split('_')[0];
                                                                        const p = products.find(prod => prod.id === pid);
                                                                        const isInlineEditing = inlinePartialBatchId === `${mId}-${itemKey}`;

                                                                        return (
                                                                            <div key={itemKey} className="p-3 bg-gray-50/90 rounded-2xl border border-gray-200 flex flex-col gap-2">
                                                                                <div className="flex items-start justify-between gap-2">
                                                                                    <div className="flex-1 min-w-0">
                                                                                        <span className="font-black text-sm text-gray-900 leading-snug block">
                                                                                            {p?.name || itemObj.productName || 'Envelope'}
                                                                                        </span>
                                                                                        {itemObj.isSpecial && (
                                                                                            <span className="bg-purple-100 text-purple-700 px-1.5 py-0.2 rounded text-[9px] font-black uppercase">
                                                                                                🏷️ Sticker
                                                                                            </span>
                                                                                        )}
                                                                                    </div>
                                                                                    <div className="text-right shrink-0">
                                                                                        <span className="font-mono font-black text-base text-green-700 block">
                                                                                            {itemObj.qty.toLocaleString()} pcs
                                                                                        </span>
                                                                                    </div>
                                                                                </div>

                                                                                {!isInlineEditing ? (
                                                                                    <div className="flex items-center gap-2 pt-1 border-t border-gray-200/60">
                                                                                        <button
                                                                                            type="button"
                                                                                            onClick={() => {
                                                                                                setReceiveItemId(itemKey);
                                                                                                handleReceiveSubmit(itemObj.qty, undefined, mId, itemKey);
                                                                                            }}
                                                                                            className="flex-1 py-1.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                                                                                        >
                                                                                            <Check size={14} strokeWidth={3} />
                                                                                            <span>Receive All ({itemObj.qty.toLocaleString()})</span>
                                                                                        </button>
                                                                                        <button
                                                                                            type="button"
                                                                                            onClick={() => {
                                                                                                setInlinePartialBatchId(`${mId}-${itemKey}`);
                                                                                                setInlinePartialQty('');
                                                                                            }}
                                                                                            className="py-1.5 px-3 bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 rounded-xl text-xs font-black shadow-2xs flex items-center justify-center gap-1 cursor-pointer"
                                                                                        >
                                                                                            <Edit2 size={13} />
                                                                                            <span>Partial</span>
                                                                                        </button>
                                                                                    </div>
                                                                                ) : (
                                                                                    <div className="pt-2 border-t border-blue-200 bg-blue-50/70 p-2.5 rounded-xl flex flex-col gap-2 animate-in zoom-in-95">
                                                                                        <div className="flex items-center justify-between text-xs font-black text-blue-900">
                                                                                            <span>Partial Return Qty (max: {itemObj.qty.toLocaleString()} pcs):</span>
                                                                                            <button
                                                                                                type="button"
                                                                                                onClick={() => {
                                                                                                    setInlinePartialBatchId(null);
                                                                                                    setInlinePartialQty('');
                                                                                                }}
                                                                                                className="text-gray-400 hover:text-gray-600 p-0.5 cursor-pointer"
                                                                                            >
                                                                                                <X size={14} />
                                                                                            </button>
                                                                                        </div>
                                                                                        <div className="flex items-center gap-2">
                                                                                            <input
                                                                                                type="number"
                                                                                                autoFocus
                                                                                                min="1"
                                                                                                max={itemObj.qty}
                                                                                                placeholder="Enter pieces"
                                                                                                value={inlinePartialQty}
                                                                                                onChange={e => setInlinePartialQty(e.target.value)}
                                                                                                className="flex-1 p-2 bg-white border-2 border-blue-300 rounded-lg text-sm font-mono font-black text-gray-900 outline-none focus:border-blue-600"
                                                                                            />
                                                                                            <button
                                                                                                type="button"
                                                                                                onClick={() => {
                                                                                                    const q = parseInt(inlinePartialQty);
                                                                                                    if (!q || isNaN(q) || q <= 0) {
                                                                                                        alert('Please enter a valid quantity');
                                                                                                        return;
                                                                                                    }
                                                                                                    setReceiveItemId(itemKey);
                                                                                                    handleReceiveSubmit(q, undefined, mId, itemKey);
                                                                                                }}
                                                                                                disabled={!inlinePartialQty || parseInt(inlinePartialQty) <= 0 || parseInt(inlinePartialQty) > itemObj.qty}
                                                                                                className="py-2 px-3.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white rounded-lg text-xs font-black flex items-center gap-1 cursor-pointer"
                                                                                            >
                                                                                                <Check size={14} strokeWidth={3} /> Confirm
                                                                                            </button>
                                                                                        </div>
                                                                                    </div>
                                                                                )}
                                                                            </div>
                                                                        );
                                                                    })
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Step 2: Select Item (Date-Wise Categorized) */}
                            {receivingStep === 'SELECT_ITEM' && receiveMakerId && activeReceiveMakerData && (
                                <div className="flex-1 flex flex-col p-6 animate-in slide-in-from-right overflow-y-auto">
                                    {/* Step 2 Header */}
                                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-5 pb-4 border-b border-gray-100">
                                        <div className="flex items-center gap-3">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setReceivingStep('SELECT_MAKER');
                                                    setSelectedBatch(null);
                                                    setReceiveItemId(null);
                                                }}
                                                className="bg-gray-100 p-2.5 rounded-xl hover:bg-gray-200 text-gray-700 transition-colors cursor-pointer"
                                                title="Back to Makers"
                                            >
                                                <ChevronLeft size={22} />
                                            </button>
                                            <div>
                                                <h3 className="text-lg font-black text-green-900 uppercase leading-tight">
                                                    2. What is {activeReceiveMakerData.name} returning?
                                                </h3>
                                                <p className="text-xs text-gray-500 font-bold">Select the issued product/date lot to confirm receipt</p>
                                            </div>
                                        </div>

                                        {/* View Mode Toggle */}
                                        <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-xl shrink-0 self-end sm:self-auto">
                                            <button
                                                type="button"
                                                onClick={() => setReceivingViewMode('DATE_GROUPED')}
                                                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                                                    receivingViewMode === 'DATE_GROUPED' ? 'bg-white text-green-800 shadow-xs font-black' : 'text-gray-500 hover:text-gray-900'
                                                }`}
                                            >
                                                <Calendar size={13} /> Group by Date
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setReceivingViewMode('FLAT')}
                                                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                                                    receivingViewMode === 'FLAT' ? 'bg-white text-green-800 shadow-xs font-black' : 'text-gray-500 hover:text-gray-900'
                                                }`}
                                            >
                                                <Layers size={13} /> Flat List
                                            </button>
                                        </div>
                                    </div>

                                    {/* Maker Date Categories Bar */}
                                    <div className="mb-5 flex flex-col gap-2 bg-green-50/50 p-3 rounded-2xl border border-green-100">
                                        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                                            <div className="flex items-center gap-1.5 text-xs font-black text-green-900 uppercase">
                                                <Clock size={14} className="text-green-600" />
                                                <span>Filter Issue Dates for {activeReceiveMakerData.name}:</span>
                                            </div>
                                            <div className="relative w-full sm:w-48">
                                                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
                                                <input
                                                    type="text"
                                                    placeholder="Search envelope..."
                                                    value={receivingSearch}
                                                    onChange={e => setReceivingSearch(e.target.value)}
                                                    className="w-full pl-8 pr-3 py-1 text-xs rounded-lg border border-green-200 bg-white font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-green-500"
                                                />
                                            </div>
                                        </div>

                                        <div className="flex flex-wrap gap-1.5 pt-1">
                                            {/* Today Button in Step 2 */}
                                            <button
                                                type="button"
                                                onClick={() => setSelectedMakerDateFilter('TODAY')}
                                                className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
                                                    selectedMakerDateFilter === 'TODAY'
                                                        ? 'bg-emerald-700 text-white shadow-xs ring-2 ring-emerald-400'
                                                        : 'bg-white text-emerald-900 border border-emerald-300 hover:bg-emerald-50'
                                                }`}
                                            >
                                                <Sparkles size={12} className={selectedMakerDateFilter === 'TODAY' ? 'text-yellow-300' : 'text-emerald-600'} />
                                                <span>🌟 Today Only</span>
                                                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono font-bold ${selectedMakerDateFilter === 'TODAY' ? 'bg-emerald-900 text-white' : 'bg-emerald-100 text-emerald-900'}`}>
                                                    {(activeReceiveMakerData.batches || []).filter(b => b.pendingQty > 0 && isSameDayOrToday(b)).reduce((s, b) => s + b.pendingQty, 0).toLocaleString()} pcs
                                                </span>
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => setSelectedMakerDateFilter('ALL')}
                                                className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
                                                    selectedMakerDateFilter === 'ALL'
                                                        ? 'bg-green-700 text-white shadow-xs'
                                                        : 'bg-white text-green-800 border border-green-200 hover:bg-green-100'
                                                }`}
                                            >
                                                <span>All Dates</span>
                                                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono font-bold ${selectedMakerDateFilter === 'ALL' ? 'bg-green-800 text-white' : 'bg-green-100 text-green-900'}`}>
                                                    {Object.values(activeReceiveMakerData.items).reduce((s: number, i: any) => s + (i.qty || 0), 0).toLocaleString()} pcs
                                                </span>
                                            </button>

                                            {activeReceiveMakerData.dateCategories
                                                .filter(dCat => dCat.dateKey !== todayDateKey && dCat.relativeDate !== 'Today')
                                                .map(dCat => {
                                                    const isSel = selectedMakerDateFilter === dCat.dateKey;
                                                    return (
                                                        <button
                                                            key={dCat.dateKey}
                                                            type="button"
                                                            onClick={() => setSelectedMakerDateFilter(dCat.dateKey)}
                                                            className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
                                                                isSel
                                                                    ? 'bg-green-700 text-white shadow-xs scale-102 ring-2 ring-green-400'
                                                                    : 'bg-white text-gray-800 border border-green-200 hover:bg-green-100'
                                                            }`}
                                                        >
                                                            <Calendar size={12} className={isSel ? 'text-white' : 'text-green-600'} />
                                                            <span>{dCat.formattedDate}</span>
                                                            <span className="text-[10px] opacity-75 font-normal">({dCat.relativeDate})</span>
                                                            <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono font-bold ${isSel ? 'bg-green-800 text-white' : 'bg-gray-100 text-gray-700'}`}>
                                                                {dCat.totalPendingQty.toLocaleString()} pcs
                                                            </span>
                                                        </button>
                                                    );
                                                })}
                                        </div>
                                    </div>

                                    {/* Items List (Grouped or Flat) */}
                                    {activeMakerBatches.length === 0 ? (
                                        <div className="flex-1 flex flex-col items-center justify-center text-gray-400 font-bold py-16">
                                            <p className="text-lg">No matching issued envelopes found.</p>
                                        </div>
                                    ) : receivingViewMode === 'DATE_GROUPED' ? (
                                        <div className="space-y-6">
                                            {activeMakerBatchesByDate.map(dateGroup => (
                                                <div key={dateGroup.dateKey} className="bg-gray-50/70 border border-gray-200 rounded-2xl p-4">
                                                    {/* Date Group Header */}
                                                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3 pb-2 border-b border-gray-200">
                                                        <div className="flex items-center gap-2">
                                                            <div className="w-8 h-8 rounded-lg bg-green-600 text-white flex items-center justify-center shadow-xs">
                                                                <Calendar size={16} />
                                                            </div>
                                                            <div>
                                                                <span className="text-sm font-black text-gray-900 block leading-tight">
                                                                    ISSUED ON: {dateGroup.formattedDate}
                                                                </span>
                                                                <span className="text-[11px] font-bold text-green-700">
                                                                    {dateGroup.relativeDate} • {dateGroup.batches.length} item{dateGroup.batches.length > 1 ? 's' : ''}
                                                                </span>
                                                            </div>
                                                        </div>
                                                        <div className="bg-green-100 text-green-900 px-3 py-1 rounded-xl text-xs font-black font-mono">
                                                            {dateGroup.totalQty.toLocaleString()} pcs pending
                                                        </div>
                                                    </div>

                                                    {/* Cards in this Date Group */}
                                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                                        {dateGroup.batches.map(batch => {
                                                            const p = products.find(prod => prod.id === batch.productId);
                                                            const colorClass = p ? getProductColorClass(p.name, p.category, p.variantColor) : 'bg-white text-gray-900 border-gray-300';
                                                            return (
                                                                <button
                                                                    key={batch.id}
                                                                    type="button"
                                                                    onClick={() => {
                                                                        setSelectedBatch(batch);
                                                                        setReceiveItemId(batch.productId + (batch.isSpecial ? '_SPECIAL' : ''));
                                                                        setReceivingStep('CONFIRM_QTY');
                                                                        setIsPartialReceive(false);
                                                                    }}
                                                                    className="bg-white border-2 border-gray-200 hover:border-green-600 rounded-2xl p-4 text-left shadow-xs transition-all hover:shadow-md active:scale-98 group cursor-pointer flex flex-col justify-between gap-3"
                                                                >
                                                                    <div>
                                                                        <div className="flex justify-between items-start gap-2 mb-1.5">
                                                                            <span className={`text-[11px] font-black px-2 py-0.5 rounded-md border ${colorClass}`}>
                                                                                {p?.category || 'Envelope'}
                                                                            </span>
                                                                            {batch.isSpecial && (
                                                                                <span className="bg-purple-100 text-purple-700 px-2 py-0.5 rounded text-[10px] font-black uppercase">
                                                                                    Special
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                        <h4 className="font-black text-base text-gray-900 group-hover:text-green-700 transition-colors line-clamp-2">
                                                                            {batch.productName}
                                                                        </h4>
                                                                        <div className="flex items-center gap-2 text-[11px] text-gray-500 font-bold mt-1">
                                                                            {batch.formattedTime && <span>⏰ {batch.formattedTime}</span>}
                                                                            {batch.boxesIssued > 0 && <span className="bg-amber-50 text-amber-800 px-1.5 py-0.2 rounded border border-amber-200">📦 {batch.boxesIssued} boxes</span>}
                                                                        </div>
                                                                    </div>

                                                                    <div className="pt-2 border-t border-gray-100 flex items-center justify-between">
                                                                        <div>
                                                                            <span className="text-[10px] font-bold text-gray-400 uppercase block">Pending to Receive</span>
                                                                            <span className="text-2xl font-mono font-black text-green-700">
                                                                                {batch.pendingQty.toLocaleString()} <span className="text-xs text-gray-500 font-normal">pcs</span>
                                                                            </span>
                                                                        </div>
                                                                        <div className="px-3 py-1.5 bg-green-50 text-green-700 font-black text-xs rounded-xl group-hover:bg-green-600 group-hover:text-white transition-colors flex items-center gap-1">
                                                                            <span>Receive</span>
                                                                            <ChevronRight size={14} />
                                                                        </div>
                                                                    </div>
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            {activeMakerBatches.map(batch => {
                                                const p = products.find(prod => prod.id === batch.productId);
                                                const colorClass = p ? getProductColorClass(p.name, p.category, p.variantColor) : 'bg-white text-gray-900 border-gray-300';
                                                return (
                                                    <button
                                                        key={batch.id}
                                                        type="button"
                                                        onClick={() => {
                                                            setSelectedBatch(batch);
                                                            setReceiveItemId(batch.productId + (batch.isSpecial ? '_SPECIAL' : ''));
                                                            setReceivingStep('CONFIRM_QTY');
                                                            setIsPartialReceive(false);
                                                        }}
                                                        className="bg-white border-2 border-gray-200 hover:border-green-600 rounded-2xl p-4 text-left shadow-xs transition-all hover:shadow-md active:scale-98 group cursor-pointer flex flex-col justify-between gap-3"
                                                    >
                                                        <div>
                                                            <div className="flex justify-between items-start gap-2 mb-1.5">
                                                                <span className="bg-green-100 text-green-900 text-[10px] font-black px-2 py-0.5 rounded-full flex items-center gap-1">
                                                                    <Calendar size={11} /> {batch.formattedDate}
                                                                </span>
                                                                {batch.isSpecial && (
                                                                    <span className="bg-purple-100 text-purple-700 px-2 py-0.5 rounded text-[10px] font-black uppercase">
                                                                        Special
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <h4 className="font-black text-base text-gray-900 group-hover:text-green-700 transition-colors">
                                                                {batch.productName}
                                                            </h4>
                                                            <div className="flex items-center gap-2 text-[11px] text-gray-500 font-bold mt-1">
                                                                <span className="text-gray-400">Original: {batch.issuedQty.toLocaleString()} pcs</span>
                                                                {batch.boxesIssued > 0 && <span>• 📦 {batch.boxesIssued} boxes</span>}
                                                            </div>
                                                        </div>

                                                        <div className="pt-2 border-t border-gray-100 flex items-center justify-between">
                                                            <div>
                                                                <span className="text-[10px] font-bold text-gray-400 uppercase block">Pending</span>
                                                                <span className="text-2xl font-mono font-black text-green-700">
                                                                    {batch.pendingQty.toLocaleString()} <span className="text-xs text-gray-500 font-normal">pcs</span>
                                                                </span>
                                                            </div>
                                                            <div className="px-3 py-1.5 bg-green-50 text-green-700 font-black text-xs rounded-xl group-hover:bg-green-600 group-hover:text-white transition-colors flex items-center gap-1">
                                                                <span>Receive</span>
                                                                <ChevronRight size={14} />
                                                            </div>
                                                        </div>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Step 3: Confirm Qty */}
                            {receivingStep === 'CONFIRM_QTY' && (receiveItemId || selectedBatch) && (
                                <div className="flex-1 flex flex-col p-6 animate-in slide-in-from-right overflow-y-auto">
                                    <div className="flex items-center justify-between mb-4 pb-3 border-b border-gray-100">
                                        <button
                                            type="button"
                                            onClick={() => setReceivingStep('SELECT_ITEM')}
                                            className="bg-gray-100 p-2.5 rounded-xl hover:bg-gray-200 text-gray-700 cursor-pointer"
                                            title="Back to item selection"
                                        >
                                            <ChevronLeft size={22} />
                                        </button>
                                        <h3 className="text-xl font-black text-green-800 uppercase">3. Confirm Receipt</h3>
                                        <div className="w-10"></div>
                                    </div>
                                    
                                    <div className="flex-1 flex flex-col items-center justify-center gap-6 max-w-lg mx-auto w-full py-2">
                                        {/* Product & Date Details Card */}
                                        <div className="w-full bg-green-50/70 border-2 border-green-200 rounded-3xl p-5 text-center">
                                            <span className="text-xs font-bold text-green-700 uppercase tracking-wider block mb-1">
                                                Returning from {activeReceiveMakerData?.name || 'Maker'}
                                            </span>
                                            <h2 className="text-2xl font-black text-gray-900 mb-3">
                                                {selectedBatch?.productName || products.find(p => p.id === (receiveItemId || '').split('_')[0])?.name}
                                            </h2>

                                            {/* Prominent Date Category Badge */}
                                            {selectedBatch && (
                                                <div className="bg-white border border-green-200 rounded-2xl p-3.5 space-y-1.5 text-xs text-gray-700">
                                                    <div className="flex justify-between items-center">
                                                        <span className="font-bold text-gray-500">📅 Material Issued Date:</span>
                                                        <span className="font-black text-green-900 bg-green-100 px-2 py-0.5 rounded-md">
                                                            {selectedBatch.formattedDate} ({selectedBatch.relativeDate})
                                                        </span>
                                                    </div>
                                                    {selectedBatch.formattedTime && (
                                                        <div className="flex justify-between items-center">
                                                            <span className="font-bold text-gray-500">⏰ Issue Time:</span>
                                                            <span className="font-bold text-gray-800">{selectedBatch.formattedTime}</span>
                                                        </div>
                                                    )}
                                                    <div className="flex justify-between items-center">
                                                        <span className="font-bold text-gray-500">📦 Total Issued in this Lot:</span>
                                                        <span className="font-mono font-bold text-gray-800">{selectedBatch.issuedQty.toLocaleString()} pcs</span>
                                                    </div>
                                                    {selectedBatch.boxesIssued > 0 && (
                                                        <div className="flex justify-between items-center">
                                                            <span className="font-bold text-gray-500">📦 Boxes Issued:</span>
                                                            <span className="font-mono font-bold text-amber-700">{selectedBatch.boxesIssued} boxes</span>
                                                        </div>
                                                    )}
                                                    <div className="flex justify-between items-center pt-1.5 border-t border-gray-100 font-bold">
                                                        <span className="text-gray-900">⚡ Remaining Pending:</span>
                                                        <span className="font-mono font-black text-base text-green-700">{selectedBatch.pendingQty.toLocaleString()} pcs</span>
                                                    </div>
                                                </div>
                                            )}
                                        </div>

                                        {/* Actions */}
                                        {(() => {
                                            const maxQty = selectedBatch 
                                                ? selectedBatch.pendingQty 
                                                : (receiveMakerId && receiveItemId ? holdings[receiveMakerId]?.items[receiveItemId]?.qty || 0 : 0);

                                            return !isPartialReceive ? (
                                                <div className="flex flex-col sm:flex-row items-center justify-center gap-5 w-full">
                                                    <button 
                                                        type="button"
                                                        onClick={() => handleReceiveSubmit(maxQty)}
                                                        className="w-full sm:w-56 h-44 rounded-3xl bg-green-600 hover:bg-green-700 text-white shadow-xl flex flex-col items-center justify-center gap-2 transition-all transform hover:scale-102 active:scale-95 cursor-pointer group"
                                                    >
                                                        <Check size={48} strokeWidth={3.5} />
                                                        <div className="text-center">
                                                            <span className="block text-xs font-black opacity-90 uppercase tracking-wider">Receive All</span>
                                                            <span className="block text-3xl font-black font-mono">{maxQty.toLocaleString()}</span>
                                                            <span className="block text-[10px] opacity-75 font-bold">Pieces (Complete Lot)</span>
                                                        </div>
                                                    </button>

                                                    <button 
                                                        type="button"
                                                        onClick={() => { setIsPartialReceive(true); setReceiveQty(''); }}
                                                        className="w-full sm:w-auto px-6 py-5 rounded-3xl bg-gray-100 text-gray-700 shadow-md border-2 border-gray-200 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-300 transition-all flex flex-col items-center justify-center gap-2 cursor-pointer font-black text-xs uppercase"
                                                        title="Receive partial quantity"
                                                    >
                                                        <Edit2 size={24} className="text-blue-600" />
                                                        <span>Partial Return</span>
                                                        <span className="text-[10px] text-gray-400 font-normal">Enter custom qty</span>
                                                    </button>
                                                </div>
                                            ) : (
                                                <div className="flex flex-col items-center gap-4 w-full animate-in zoom-in duration-200">
                                                    <div className="w-full relative">
                                                        <p className="text-center text-xs font-black text-gray-500 uppercase mb-2">Enter Partial Received Quantity (pcs)</p>
                                                        <input 
                                                            type="number" 
                                                            autoFocus
                                                            min="1"
                                                            max={maxQty}
                                                            className="w-full text-center text-5xl font-mono font-black border-4 border-green-300 rounded-3xl py-4 focus:border-green-600 outline-none text-gray-900 bg-white"
                                                            placeholder="0"
                                                            value={receiveQty}
                                                            onChange={e => setReceiveQty(e.target.value)}
                                                        />
                                                        <button 
                                                            type="button"
                                                            onClick={() => setIsPartialReceive(false)} 
                                                            className="absolute right-3 top-10 p-2.5 bg-gray-100 rounded-2xl hover:bg-gray-200 text-gray-600"
                                                            title="Back to full receive"
                                                        >
                                                            <RotateCcw size={18}/>
                                                        </button>
                                                    </div>

                                                    {/* Quick percentage helper pills */}
                                                    <div className="flex items-center gap-2">
                                                        {[0.25, 0.5, 0.75, 1].map(pct => {
                                                            const val = Math.round(maxQty * pct);
                                                            return (
                                                                <button
                                                                    key={pct}
                                                                    type="button"
                                                                    onClick={() => setReceiveQty(String(val))}
                                                                    className="px-2.5 py-1 bg-gray-100 hover:bg-green-100 hover:text-green-900 text-gray-700 text-xs font-bold rounded-lg"
                                                                >
                                                                    {pct * 100}% ({val.toLocaleString()})
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                    
                                                    <div className="text-center text-xs text-gray-500 font-bold">
                                                        Maximum Allowed: <span className="text-gray-900 font-mono font-black">{maxQty.toLocaleString()} pcs</span>
                                                    </div>

                                                    <button 
                                                        type="button"
                                                        onClick={() => handleReceiveSubmit()}
                                                        disabled={!receiveQty || parseInt(receiveQty) <= 0 || parseInt(receiveQty) > maxQty}
                                                        className="w-full bg-green-600 text-white text-xl font-black py-4 rounded-2xl shadow-xl hover:bg-green-700 active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-40 cursor-pointer"
                                                    >
                                                        <CheckCircle2 size={24} /> Confirm & Receive {receiveQty ? parseInt(receiveQty).toLocaleString() : 0} pcs
                                                    </button>
                                                </div>
                                            );
                                        })()}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* RIGHT: RECENT RETURNS LOG (WITH DATE CATEGORIES) */}
                        <div className="lg:col-span-5 flex flex-col bg-white border-2 border-gray-200 rounded-3xl shadow-sm overflow-hidden min-h-[600px]">
                            <div className="bg-gray-50 p-4 border-b border-gray-200 flex flex-col gap-2 shrink-0">
                                <div className="flex justify-between items-center">
                                    <h3 className="font-black text-gray-900 flex items-center gap-2 text-sm">
                                        <RotateCcw size={18} className="text-green-700" /> RECENT RETURNS LOG
                                    </h3>
                                    <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded-full font-mono">
                                        {returnsLogDateFilter === 'TODAY'
                                            ? `${productionLog.filter(l => l.type === 'FINISHING' && isSameDayOrToday(l)).length} Today`
                                            : returnsLogDateFilter === 'YESTERDAY'
                                            ? `${productionLog.filter(l => l.type === 'FINISHING' && isSameDayYesterday(l)).length} Yesterday`
                                            : `${productionLog.filter(l => l.type === 'FINISHING').length} Total`}
                                    </span>
                                </div>

                                {/* Returns Date Filter */}
                                <div className="flex flex-wrap gap-1 pt-1">
                                    {['TODAY', 'YESTERDAY', 'ALL'].map(f => (
                                        <button
                                            key={f}
                                            type="button"
                                            onClick={() => setReturnsLogDateFilter(f)}
                                            className={`px-2.5 py-1 rounded-lg text-[11px] font-black transition-all cursor-pointer ${
                                                returnsLogDateFilter === f
                                                    ? 'bg-emerald-700 text-white shadow-xs'
                                                    : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-100'
                                            }`}
                                        >
                                            {f === 'TODAY' ? "🌟 Today's Returns" : f === 'YESTERDAY' ? 'Yesterday' : 'All Returns'}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3 max-h-[580px]">
                                {productionLog
                                    .filter(l => l.type === 'FINISHING')
                                    .filter(log => {
                                        if (returnsLogDateFilter === 'ALL') return true;
                                        if (returnsLogDateFilter === 'TODAY') {
                                            return isSameDayOrToday(log);
                                        }
                                        if (returnsLogDateFilter === 'YESTERDAY') {
                                            return isSameDayYesterday(log);
                                        }
                                        return true;
                                    })
                                    .slice()
                                    .reverse()
                                    .slice(0, 50)
                                    .map((log, idx) => {
                                        const prod = products.find(p => p.id === log.productId);
                                        const dt = new Date(log.date);
                                        const isToday = new Date().toDateString() === dt.toDateString();
                                        return (
                                            <div key={idx} className="bg-white border-2 border-gray-100 rounded-2xl p-3 flex justify-between items-center shadow-xs hover:border-green-300 transition-all">
                                                <div className="flex flex-col min-w-0 pr-2">
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        <span className="font-black text-sm text-gray-900">{log.staffName}</span>
                                                        <span className="text-[10px] text-gray-500 font-bold bg-gray-100 px-2 py-0.5 rounded-full">
                                                            {isToday ? `Today, ${dt.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}` : dt.toLocaleDateString()}
                                                        </span>
                                                    </div>
                                                    <div className="text-xs font-bold text-gray-800 mt-1 flex items-center gap-1.5 truncate">
                                                        <span className="truncate">{prod?.name || log.productName || 'Envelope'}</span>
                                                        {log.isSpecial && <span className="bg-purple-100 text-purple-700 px-1.5 py-0.2 rounded text-[9px] font-black uppercase shrink-0">Special</span>}
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-3 shrink-0">
                                                    <div className="text-right">
                                                        <div className="text-[10px] text-gray-400 font-bold uppercase">Received</div>
                                                        <div className="font-mono font-black text-lg text-green-600">+{log.quantity.toLocaleString()}</div>
                                                    </div>
                                                    <div className="flex flex-col gap-1 pl-2 border-l border-gray-100">
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setEditingFinishing(log);
                                                                setEditFinishingQty(String(log.quantity));
                                                            }}
                                                            className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg border border-blue-200"
                                                            title="Edit Returned Qty"
                                                        >
                                                            <Pencil size={12}/>
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setDeletingFinishing(log)}
                                                            className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg border border-red-200"
                                                            title="Delete Return"
                                                        >
                                                            <Trash size={12}/>
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                {productionLog.filter(l => l.type === 'FINISHING').length === 0 && (
                                    <div className="text-center py-16 text-gray-400 font-bold text-sm">
                                        No recent returns recorded yet.
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* --- MODAL 1: WORKER SELECTION --- */}
            {activeModal === 'WORKER' && (
                <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-3xl w-full max-w-4xl shadow-2xl animate-in zoom-in duration-200 overflow-hidden flex flex-col max-h-[80vh]">
                        <div className="p-6 border-b flex justify-between items-center bg-gray-50">
                            <div>
                                <h3 className="font-black text-2xl text-gray-800">Select {mode === 'CUTTING' ? 'Cutting Master' : 'Maker'}</h3>
                                <p className="text-xs text-gray-500 font-bold mt-0.5">Click on a worker to assign material</p>
                            </div>
                            <button onClick={() => setActiveModal('NONE')} className="p-2 hover:bg-gray-200 rounded-full cursor-pointer"><X size={24}/></button>
                        </div>
                        <div className="p-6 overflow-y-auto grid grid-cols-2 md:grid-cols-3 gap-4 bg-gray-100/50">
                            {(mode === 'CUTTING' ? cutters : [...makers].sort((a,b) => {
                                if (a.role === 'MAKER_INHOUSE') return -1;
                                if (b.role === 'MAKER_INHOUSE') return 1;
                                return a.name.localeCompare(b.name);
                            })).map(s => {
                                const isSelected = workerId === s.id;
                                return (
                                    <button 
                                        key={s.id} 
                                        onClick={() => { setWorkerId(s.id); setActiveModal('NONE'); }}
                                        className={`p-5 rounded-2xl shadow-sm border-2 transition-all flex flex-col items-center justify-center gap-2 group active:scale-95 cursor-pointer relative ${
                                            isSelected 
                                                ? 'bg-orange-50 border-orange-600 ring-2 ring-orange-400' 
                                                : 'bg-white border-gray-200 hover:border-black'
                                        }`}
                                    >
                                        {isSelected && (
                                            <span className="absolute top-2 right-2 bg-orange-600 text-white text-[10px] font-black px-2 py-0.5 rounded-full uppercase">
                                                Selected
                                            </span>
                                        )}
                                        <div className={`w-14 h-14 rounded-full flex items-center justify-center transition-colors ${
                                            isSelected ? 'bg-orange-600 text-white' : 'bg-gray-100 group-hover:bg-black group-hover:text-white text-gray-700'
                                        }`}>
                                            <User size={28}/>
                                        </div>
                                        <span className="font-black text-base text-gray-900 text-center leading-tight">{s.name}</span>
                                        <span className={`text-[10px] px-2 py-0.5 rounded font-black uppercase ${
                                            s.role === 'MAKER_INHOUSE' ? 'bg-blue-100 text-blue-800' : 'bg-gray-200 text-gray-700'
                                        }`}>{s.role === 'MAKER_INHOUSE' ? 'In-House' : 'Outside Maker'}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}

            {/* --- MODAL 2: PRODUCT SELECTION WIZARD (CUTTING ONLY) --- */}
            {activeModal === 'PRODUCT' && (
                <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-3xl w-full max-w-5xl shadow-2xl animate-in zoom-in duration-200 overflow-hidden flex flex-col h-[80vh]">
                        
                        {/* Wizard Header */}
                        <div className="p-6 border-b bg-gray-50 flex items-center gap-4">
                            {wizardStep > 0 && <button onClick={() => setWizardStep(prev => Math.max(0, prev - 1) as any)} className="p-2 bg-gray-200 rounded-full hover:bg-gray-300"><ChevronLeft/></button>}
                            <h3 className="font-black text-2xl text-gray-800 uppercase flex-1">
                                {wizardStep === 0 ? "Select Category" : wizardStep === 1 ? "Select Size" : "Select Quality"}
                            </h3>
                            <button onClick={() => setActiveModal('NONE')} className="p-2 hover:bg-gray-200 rounded-full"><X size={24}/></button>
                        </div>

                        {/* Wizard Content */}
                        <div className="flex-1 overflow-y-auto p-6 bg-gray-50/50">
                            
                            {/* Step 0: Category */}
                            {wizardStep === 0 && (
                                <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                                    {CATEGORIES.map(cat => (
                                        <button 
                                            key={cat} 
                                            onClick={() => { setSelectedCategory(cat); setWizardStep(1); }}
                                            className={`${CATEGORY_COLORS[cat]} border-b-8 p-8 rounded-3xl shadow-lg active:scale-95 transition-all text-2xl font-black uppercase flex flex-col items-center justify-center min-h-[160px]`}
                                        >
                                            {cat.replace(' Envelope', '')}
                                        </button>
                                    ))}
                                </div>
                            )}

                            {/* Step 1: Size */}
                            {wizardStep === 1 && selectedCategory && (
                                <div className="grid grid-cols-3 md:grid-cols-4 gap-4">
                                    {Array.from(new Set(products.filter(p => normalizeCategory(p.category) === normalizeCategory(selectedCategory)).map(getDisplaySize))).sort().map(size => (
                                        <button 
                                            key={size} 
                                            onClick={() => { setSelectedSize(size); setWizardStep(2); }}
                                            className="bg-white p-6 rounded-2xl shadow border-2 border-gray-200 hover:border-blue-500 font-black text-2xl text-gray-800 active:scale-95 transition-all"
                                        >
                                            {size}
                                        </button>
                                    ))}
                                </div>
                            )}

                            {/* Step 2: Quality/Variant */}
                            {wizardStep === 2 && selectedCategory && selectedSize && (
                                <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                                    {products.filter(p => normalizeCategory(p.category) === normalizeCategory(selectedCategory) && getDisplaySize(p) === selectedSize).map(p => (
                                        <button 
                                            key={p.id} 
                                            onClick={() => { setProductId(p.id); setActiveModal('NONE'); setWizardStep(0); setSelectedCategory(null); setSelectedSize(null); }}
                                            className="bg-white p-8 rounded-2xl shadow border-b-4 border-gray-200 active:scale-95 transition-all hover:border-blue-400 group"
                                        >
                                            <div className="text-xl text-gray-500 font-bold mb-2">{selectedSize}</div>
                                            <div className="text-2xl font-black text-gray-900 group-hover:text-blue-600">{p.name}</div>
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* --- MODAL 3: AVAILABLE CUTS (MAKING ONLY) --- */}
            {activeModal === 'AVAILABLE_CUTS' && (
                <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-3xl w-full max-w-5xl shadow-2xl animate-in zoom-in duration-200 overflow-hidden flex flex-col max-h-[85vh]">
                        <div className="p-6 border-b flex justify-between items-center bg-gray-50">
                            <div>
                                <h3 className="font-black text-2xl text-gray-800 flex items-center gap-2">
                                    <Scissors size={24}/> Select Cut Material
                                </h3>
                                <p className="text-xs text-gray-500 font-bold mt-0.5">Filter by category or sticker cuttings</p>
                            </div>
                            <button onClick={() => setActiveModal('NONE')} className="p-2 hover:bg-gray-200 rounded-full"><X size={24}/></button>
                        </div>
                        <div className="p-3 bg-gray-100/70 border-b flex gap-2 overflow-x-auto shrink-0">
                            {["All", ...CATEGORIES].map(cat => {
                                const isSel = availableCutsFilter === cat;
                                const isStkBtn = cat === 'Sticker';
                                return (
                                    <button
                                        key={cat}
                                        onClick={() => setAvailableCutsFilter(cat)}
                                        className={`px-3 py-1 rounded-full text-xs font-black whitespace-nowrap transition-all flex items-center gap-1 ${
                                            isSel 
                                                 ? (isStkBtn ? 'bg-purple-700 text-white shadow-sm' : 'bg-blue-600 text-white shadow-sm')
                                                 : (isStkBtn ? 'bg-purple-50 text-purple-700 border border-purple-300' : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50')
                                        }`}
                                    >
                                        {isStkBtn ? '🏷️ Sticker' : cat.replace(' Envelope', '')}
                                    </button>
                                );
                            })}
                        </div>
                        <div className="p-6 overflow-y-auto bg-gray-50/50">
                            {(() => {
                                const modalFiltered = allCutStockCards.filter(c => {
                                    if (availableCutsFilter === 'All') return true;
                                    const isStk = isStickerProduct(c.product);
                                    if (availableCutsFilter === 'Sticker') return isStk;
                                    return normalizeCategory(c.product.category) === normalizeCategory(availableCutsFilter) && !isStk;
                                });

                                if (modalFiltered.length === 0) {
                                    return (
                                        <div className="text-center py-20">
                                            <Scissors size={48} className="mx-auto text-gray-300 mb-4"/>
                                            <p className="text-gray-500 text-xl font-bold">No Cut Material Found {availableCutsFilter !== 'All' ? `for ${availableCutsFilter}` : ''}</p>
                                        </div>
                                    );
                                }

                                return (
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                        {modalFiltered.map((c, idx) => {
                                            const isStk = isStickerProduct(c.product);
                                            return (
                                                <button 
                                                    key={`${c.cardId}_modal_${idx}`} 
                                                    onClick={() => { 
                                                        setProductId(c.product.id); 
                                                        setSelectedCutLot({
                                                            cardId: c.cardId,
                                                            cutterName: c.cutterName,
                                                            cutterStaffId: c.cutterStaffId,
                                                            qty: c.quantity
                                                        });
                                                        setIssueType(isStk ? 'SPECIAL' : 'NORMAL'); 
                                                        setActiveModal('NONE'); 
                                                    }}
                                                    className={`p-6 rounded-2xl shadow-sm border-2 text-left transition-all group ${
                                                        isStk 
                                                            ? 'bg-purple-50/70 border-purple-300 hover:border-purple-600 hover:shadow-md' 
                                                            : 'bg-white border-gray-200 hover:border-blue-500'
                                                    }`}
                                                >
                                                    <div className="flex justify-between items-start mb-2 gap-2">
                                                        <div className="flex flex-col gap-1">
                                                            <span className="font-bold text-gray-500 text-xs uppercase">{c.product.size}</span>
                                                            {isStk && (
                                                                <span className="bg-purple-700 text-white text-[10px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider inline-flex items-center gap-1 shadow-xs">
                                                                    🏷️ STICKER CUTTING
                                                                </span>
                                                            )}
                                                        </div>
                                                        <span className={`px-2.5 py-1 rounded-lg text-xs font-black font-mono shrink-0 ${isStk ? 'bg-purple-100 text-purple-800' : 'bg-blue-100 text-blue-700'}`}>
                                                            Stock: {c.quantity.toLocaleString()} pcs
                                                        </span>
                                                    </div>
                                                    <div className="font-black text-lg text-gray-900 group-hover:text-blue-600 leading-tight mt-1">{c.product.name}</div>
                                                    <div className="mt-2.5 pt-2 border-t border-gray-200/60 flex items-center gap-1.5">
                                                        <span className="text-[10px] font-black uppercase text-gray-400">✂️ Cutter:</span>
                                                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[10px] font-black shadow-2xs ${
                                                            c.isAashiq 
                                                                ? 'bg-indigo-100 text-indigo-900 border border-indigo-200' 
                                                                : c.isSabir 
                                                                    ? 'bg-amber-100 text-amber-900 border border-amber-200' 
                                                                    : 'bg-blue-100 text-blue-800 border border-blue-200'
                                                        }`}>
                                                            ✂️ {c.cutterName}
                                                        </span>
                                                    </div>
                                                </button>
                                            );
                                        })}
                                    </div>
                                );
                            })()}
                        </div>
                    </div>
                </div>
            )}

            {/* --- MODAL 4: BOX ALLOCATION FOR MAKING ORDER --- */}
            {activeModal === 'BOX_CHECK' && activeProduct && (
                <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl animate-in zoom-in duration-200 overflow-hidden flex flex-col">
                        <div className="p-6 border-b flex justify-between items-center bg-orange-50 text-orange-950">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 bg-orange-100 rounded-2xl text-orange-600">
                                    <Package size={26} />
                                </div>
                                <div>
                                    <h3 className="font-black text-xl leading-tight">Box Allocation for Maker</h3>
                                    <p className="text-xs text-orange-800 font-bold mt-0.5">{activeProduct.name} ({activeProduct.size})</p>
                                </div>
                            </div>
                            <button onClick={() => setActiveModal('NONE')} className="p-2 hover:bg-orange-100 rounded-full text-gray-500 hover:text-gray-800 transition-colors">
                                <X size={20}/>
                            </button>
                        </div>

                        <div className="p-6 flex flex-col gap-4">
                            <div className="bg-gray-50 border border-gray-200 p-4 rounded-2xl space-y-2.5">
                                <div className="flex justify-between items-center text-sm">
                                    <span className="text-gray-500 font-bold">Assigned Maker:</span>
                                    <span className="font-black text-gray-900">{selectedWorker?.name || 'Selected Maker'}</span>
                                </div>
                                <div className="flex justify-between items-center text-sm">
                                    <span className="text-gray-500 font-bold">Material to Issue:</span>
                                    <span className="font-mono font-black text-blue-700 text-base">{parseInt(qty || '0').toLocaleString()} pcs</span>
                                </div>
                                <div className="flex justify-between items-center text-sm">
                                    <span className="text-gray-500 font-bold">Box Packaging Capacity:</span>
                                    <span className="font-bold text-gray-700">{activeProduct.boxCapacity} pcs per box</span>
                                </div>
                                <div className="flex justify-between items-center text-sm pt-2 border-t border-gray-200">
                                    <span className="text-gray-800 font-bold">Recommended Boxes:</span>
                                    <span className="font-mono font-black text-orange-700 text-base">{calculatedBoxes} Boxes</span>
                                </div>
                                <div className="flex justify-between items-center text-sm">
                                    <span className="text-gray-500 font-bold">Available Box Inventory:</span>
                                    <span className={`font-mono font-bold ${boxStockAvailable < calculatedBoxes ? 'text-amber-600' : 'text-green-700'}`}>
                                        {boxStockAvailable} Boxes currently in stock
                                    </span>
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-black text-gray-700 uppercase mb-1.5">
                                    Boxes to Issue with Material
                                </label>
                                <div className="flex gap-2">
                                    <input
                                        type="number"
                                        min="0"
                                        max={boxStockAvailable}
                                        value={actualBoxesGiven}
                                        onChange={e => setActualBoxesGiven(e.target.value)}
                                        className="w-full p-3 border-2 border-gray-200 rounded-xl font-mono font-black text-xl text-gray-900 outline-none focus:border-orange-500"
                                        placeholder="0"
                                        autoFocus
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setActualBoxesGiven(String(Math.min(calculatedBoxes, boxStockAvailable)))}
                                        className="px-3.5 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs rounded-xl whitespace-nowrap"
                                        title="Auto-fill with available boxes"
                                    >
                                        Auto ({Math.min(calculatedBoxes, boxStockAvailable)})
                                    </button>
                                </div>
                                {boxStockAvailable < calculatedBoxes && (
                                    <div className="mt-2.5 p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 font-semibold flex items-start gap-2">
                                        <AlertTriangle size={16} className="text-amber-600 shrink-0 mt-0.5" />
                                        <span>
                                            Current box stock ({boxStockAvailable}) is lower than recommended ({calculatedBoxes}). You can issue available boxes now, or issue material without boxes.
                                        </span>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="p-4 bg-gray-50 border-t flex flex-col sm:flex-row gap-2.5">
                            <button
                                type="button"
                                onClick={() => setActiveModal('NONE')}
                                className="py-3 px-4 bg-white border border-gray-300 rounded-xl font-bold text-gray-600 hover:bg-gray-100 text-sm"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    const q = parseInt(qty);
                                    executeMakingLog(q, 0, issueType === 'SPECIAL');
                                }}
                                className="py-3 px-4 bg-gray-200 hover:bg-gray-300 rounded-xl font-bold text-gray-800 text-xs uppercase transition-colors"
                                title="Issue material only without deducting boxes"
                            >
                                Issue Without Boxes
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    const q = parseInt(qty);
                                    const b = parseInt(actualBoxesGiven) || 0;
                                    executeMakingLog(q, b, issueType === 'SPECIAL');
                                }}
                                className="flex-1 py-3 px-4 bg-orange-600 hover:bg-orange-700 text-white font-black text-xs uppercase rounded-xl shadow-md flex items-center justify-center gap-1.5 transition-all active:scale-95"
                            >
                                <Hammer size={16} /> Confirm & Issue
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* --- MODAL: EDIT DISTRIBUTION LOG --- */}
            {editingDist && (
                <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl animate-in zoom-in duration-200 overflow-hidden flex flex-col">
                        <div className="p-6 border-b flex justify-between items-center bg-gray-50">
                            <div>
                                <h3 className="font-black text-xl text-gray-900">Edit Assigned to Maker</h3>
                                <p className="text-xs text-gray-500 font-bold mt-0.5">{editingDist.productName}</p>
                            </div>
                            <button onClick={() => setEditingDist(null)} className="p-2 hover:bg-gray-200 rounded-full"><X size={20}/></button>
                        </div>
                        <div className="p-6 flex flex-col gap-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Maker</label>
                                <select 
                                    value={editDistStaffId} 
                                    onChange={e => setEditDistStaffId(e.target.value)}
                                    className="w-full p-3 border-2 border-gray-200 rounded-xl font-bold text-gray-900 outline-none focus:border-purple-500"
                                >
                                    {makers.map(m => (
                                        <option key={m.id} value={m.id}>{m.name}</option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Quantity Issued (pcs)</label>
                                <input 
                                    type="number"
                                    value={editDistQty}
                                    onChange={e => setEditDistQty(e.target.value)}
                                    className="w-full p-3 border-2 border-gray-200 rounded-xl font-mono font-black text-xl text-purple-700 outline-none focus:border-purple-500"
                                />
                                <p className="text-[11px] text-gray-400 mt-1">Changing quantity automatically reconciles Cut Stock and Maker WIP.</p>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Boxes Issued</label>
                                <input 
                                    type="number"
                                    value={editDistBoxes}
                                    onChange={e => setEditDistBoxes(e.target.value)}
                                    className="w-full p-3 border-2 border-gray-200 rounded-xl font-mono font-bold text-gray-900 outline-none focus:border-purple-500"
                                />
                            </div>
                        </div>
                        <div className="p-4 bg-gray-50 flex gap-3">
                            <button onClick={() => setEditingDist(null)} className="flex-1 py-3 bg-white border border-gray-300 rounded-xl font-bold text-gray-600 hover:bg-gray-100">Cancel</button>
                            <button 
                                onClick={async () => {
                                    const q = parseInt(editDistQty);
                                    const b = parseInt(editDistBoxes) || 0;
                                    if (isNaN(q) || q <= 0) {
                                        alert('Please enter a valid quantity');
                                        return;
                                    }
                                    try {
                                        await InventoryService.updateDistribution(editingDist.id, editDistStaffId, q, b);
                                        setEditingDist(null);
                                        refreshData();
                                    } catch (e: any) {
                                        alert(e.message);
                                    }
                                }}
                                className="flex-1 py-3 bg-purple-600 text-white rounded-xl font-black hover:bg-purple-700 shadow-md"
                            >
                                Save Changes
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* --- MODAL: DELETE DISTRIBUTION LOG --- */}
            {deletingDist && (
                <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl animate-in zoom-in duration-200 overflow-hidden flex flex-col">
                        <div className="p-6 border-b flex justify-between items-center bg-red-50 text-red-900">
                            <div className="flex items-center gap-2">
                                <AlertTriangle size={24} className="text-red-600" />
                                <h3 className="font-black text-xl">Cancel Assigned Cutting</h3>
                            </div>
                            <button onClick={() => setDeletingDist(null)} className="p-2 hover:bg-red-100 rounded-full"><X size={20}/></button>
                        </div>
                        <div className="p-6 flex flex-col gap-3">
                            <p className="text-gray-700 text-sm">
                                Are you sure you want to delete this issue to maker?
                            </p>
                            <div className="bg-gray-50 border border-gray-200 p-3 rounded-xl text-sm">
                                <div><span className="text-gray-500 font-bold">Maker:</span> <span className="font-bold text-gray-900">{deletingDist.staffName}</span></div>
                                <div><span className="text-gray-500 font-bold">Product:</span> <span className="font-bold text-gray-900">{deletingDist.productName}</span></div>
                                <div><span className="text-gray-500 font-bold">Quantity:</span> <span className="font-bold text-purple-700">{deletingDist.quantity} pcs</span></div>
                                {deletingDist.boxesIssued ? <div><span className="text-gray-500 font-bold">Boxes:</span> <span className="font-bold text-gray-800">{deletingDist.boxesIssued}</span></div> : null}
                            </div>
                            <div className="bg-blue-50 text-blue-900 p-3 rounded-xl text-xs font-bold border border-blue-200">
                                ✓ <span className="font-mono">{deletingDist.quantity}</span> pcs will be returned to Cut Stock.
                                <br />
                                ✓ Maker WIP will be reduced by <span className="font-mono">{deletingDist.quantity}</span> pcs.
                                {deletingDist.boxesIssued ? <><br />✓ <span className="font-mono">{deletingDist.boxesIssued}</span> boxes will be refunded to Box Stock.</> : null}
                            </div>
                        </div>
                        <div className="p-4 bg-gray-50 flex gap-3">
                            <button onClick={() => setDeletingDist(null)} className="flex-1 py-3 bg-white border border-gray-300 rounded-xl font-bold text-gray-600 hover:bg-gray-100">Cancel</button>
                            <button 
                                onClick={async () => {
                                    try {
                                        await InventoryService.deleteDistribution(deletingDist.id);
                                        setDeletingDist(null);
                                        refreshData();
                                    } catch (e: any) {
                                        alert(e.message);
                                    }
                                }}
                                className="flex-1 py-3 bg-red-600 text-white rounded-xl font-black hover:bg-red-700 shadow-md"
                            >
                                Confirm Delete
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* --- MODAL: EDIT FINISHING LOG --- */}
            {editingFinishing && (
                <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl animate-in zoom-in duration-200 overflow-hidden flex flex-col">
                        <div className="p-6 border-b flex justify-between items-center bg-gray-50">
                            <div>
                                <h3 className="font-black text-xl text-gray-900">Edit Returned Quantity</h3>
                                <p className="text-xs text-gray-500 font-bold mt-0.5">{editingFinishing.productName} ({editingFinishing.staffName})</p>
                            </div>
                            <button onClick={() => setEditingFinishing(null)} className="p-2 hover:bg-gray-200 rounded-full"><X size={20}/></button>
                        </div>
                        <div className="p-6 flex flex-col gap-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Returned Quantity (pcs)</label>
                                <input 
                                    type="number"
                                    value={editFinishingQty}
                                    onChange={e => setEditFinishingQty(e.target.value)}
                                    className="w-full p-3 border-2 border-gray-200 rounded-xl font-mono font-black text-xl text-green-700 outline-none focus:border-green-500"
                                    autoFocus
                                />
                                <p className="text-[11px] text-gray-400 mt-1">Adjusting this quantity automatically reconciles Factory Ready Stock and Maker WIP.</p>
                            </div>
                        </div>
                        <div className="p-4 bg-gray-50 flex gap-3">
                            <button onClick={() => setEditingFinishing(null)} className="flex-1 py-3 bg-white border border-gray-300 rounded-xl font-bold text-gray-600 hover:bg-gray-100">Cancel</button>
                            <button 
                                onClick={async () => {
                                    const q = parseInt(editFinishingQty);
                                    if (isNaN(q) || q <= 0) {
                                        alert('Please enter a valid quantity');
                                        return;
                                    }
                                    try {
                                        await (InventoryService as any).updateFinishing(editingFinishing.id, q);
                                        setEditingFinishing(null);
                                        refreshData();
                                    } catch (e: any) {
                                        alert(e.message);
                                    }
                                }}
                                className="flex-1 py-3 bg-green-600 text-white rounded-xl font-black hover:bg-green-700 shadow-md"
                            >
                                Save Changes
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* --- MODAL: DELETE FINISHING LOG --- */}
            {deletingFinishing && (
                <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl animate-in zoom-in duration-200 overflow-hidden flex flex-col">
                        <div className="p-6 border-b flex justify-between items-center bg-red-50 text-red-900">
                            <div className="flex items-center gap-2">
                                <AlertTriangle size={24} className="text-red-600" />
                                <h3 className="font-black text-xl">Cancel Return</h3>
                            </div>
                            <button onClick={() => setDeletingFinishing(null)} className="p-2 hover:bg-red-100 rounded-full"><X size={20}/></button>
                        </div>
                        <div className="p-6 flex flex-col gap-3">
                            <p className="text-gray-700 text-sm">
                                Are you sure you want to revert this returned goods entry?
                            </p>
                            <div className="bg-gray-50 border border-gray-200 p-3 rounded-xl text-sm">
                                <div><span className="text-gray-500 font-bold">Maker:</span> <span className="font-bold text-gray-900">{deletingFinishing.staffName}</span></div>
                                <div><span className="text-gray-500 font-bold">Product:</span> <span className="font-bold text-gray-900">{deletingFinishing.productName}</span></div>
                                <div><span className="text-gray-500 font-bold">Quantity:</span> <span className="font-bold text-green-700">+{deletingFinishing.quantity} pcs</span></div>
                            </div>
                            <div className="bg-amber-50 text-amber-900 p-3 rounded-xl text-xs font-bold border border-amber-200">
                                ⚠ <span className="font-mono">{deletingFinishing.quantity}</span> pcs will be deducted from Factory Stock and restored back to Maker WIP.
                            </div>
                        </div>
                        <div className="p-4 bg-gray-50 flex gap-3">
                            <button onClick={() => setDeletingFinishing(null)} className="flex-1 py-3 bg-white border border-gray-300 rounded-xl font-bold text-gray-600 hover:bg-gray-100">Cancel</button>
                            <button 
                                onClick={async () => {
                                    try {
                                        await InventoryService.deleteFinishing(deletingFinishing.id);
                                        setDeletingFinishing(null);
                                        refreshData();
                                    } catch (e: any) {
                                        alert(e.message);
                                    }
                                }}
                                className="flex-1 py-3 bg-red-600 text-white rounded-xl font-black hover:bg-red-700 shadow-md"
                            >
                                Confirm Delete
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* --- MODAL: EDIT ASSIGNED WIP MATERIAL --- */}
            {editingWip && (
                <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl animate-in zoom-in duration-200 overflow-hidden flex flex-col">
                        <div className="p-5 border-b flex justify-between items-center bg-purple-50 text-purple-950">
                            <div>
                                <h3 className="font-black text-lg">Edit Assigned Cut Material (Maker WIP)</h3>
                                <p className="text-xs text-purple-700 font-bold mt-0.5">
                                    Reassign maker, change product, or add/adjust quantity
                                </p>
                            </div>
                            <button onClick={() => setEditingWip(null)} className="p-2 hover:bg-purple-100 rounded-full text-purple-900 transition-colors"><X size={20}/></button>
                        </div>
                        
                        <div className="p-5 flex flex-col gap-4 overflow-y-auto max-h-[75vh]">
                            {/* 1. Maker selection */}
                            <div>
                                <label className="block text-xs font-black text-gray-600 uppercase mb-1.5 flex items-center gap-1.5">
                                    <User size={14} className="text-purple-600" /> Assigned Maker
                                </label>
                                <select
                                    value={editWipTargetMakerId}
                                    onChange={e => setEditWipTargetMakerId(e.target.value)}
                                    className="w-full p-2.5 bg-gray-50 border-2 border-gray-200 rounded-xl text-sm font-bold text-gray-800 focus:border-purple-500 focus:bg-white outline-none"
                                >
                                    {staff.map(s => (
                                        <option key={s.id} value={s.id}>
                                            {s.name} ({s.role})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* 2. Product selection */}
                            <div>
                                <label className="block text-xs font-black text-gray-600 uppercase mb-1.5 flex items-center gap-1.5">
                                    <Boxes size={14} className="text-purple-600" /> Product to Make
                                </label>
                                <select
                                    value={editWipTargetProductId}
                                    onChange={e => setEditWipTargetProductId(e.target.value)}
                                    className="w-full p-2.5 bg-gray-50 border-2 border-gray-200 rounded-xl text-sm font-bold text-gray-800 focus:border-purple-500 focus:bg-white outline-none"
                                >
                                    {products.map(p => (
                                        <option key={p.id} value={p.id}>
                                            {p.name} ({p.size}) — Cut Stock: {p.current_stock_cut.toLocaleString()} pcs
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* 3. Quantity & Quick Add */}
                            <div>
                                <div className="flex justify-between items-center mb-1.5">
                                    <label className="text-xs font-black text-gray-600 uppercase">
                                        Assigned Quantity (pcs)
                                    </label>
                                    <span className="text-xs font-bold text-gray-500">
                                        Previously: <strong className="text-purple-700 font-mono">{editingWip.currentQty.toLocaleString()}</strong> pcs
                                    </span>
                                </div>
                                <input 
                                    type="number"
                                    value={editWipQty}
                                    onChange={e => setEditWipQty(e.target.value)}
                                    className="w-full p-3 border-2 border-purple-200 bg-purple-50/40 rounded-xl font-mono font-black text-2xl text-purple-900 outline-none focus:border-purple-600 focus:bg-white"
                                    autoFocus
                                />
                                
                                {/* Quick Add Buttons */}
                                <div className="mt-2.5 flex items-center gap-1.5 flex-wrap">
                                    <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider mr-1">Quick Add:</span>
                                    {[200, 500, 1000, 2000, 5000].map(addVal => (
                                        <button
                                            key={addVal}
                                            type="button"
                                            onClick={() => {
                                                const current = parseInt(editWipQty) || 0;
                                                setEditWipQty(String(current + addVal));
                                            }}
                                            className="px-2.5 py-1 text-xs font-black bg-purple-100 hover:bg-purple-200 text-purple-800 rounded-lg transition-colors border border-purple-200"
                                        >
                                            +{addVal.toLocaleString()}
                                        </button>
                                    ))}
                                    <button
                                        type="button"
                                        onClick={() => setEditWipQty(String(editingWip.currentQty))}
                                        className="px-2.5 py-1 text-xs font-bold bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-lg transition-colors ml-auto"
                                    >
                                        Reset
                                    </button>
                                </div>
                            </div>

                            {/* Summary info box */}
                            {(() => {
                                const newQ = parseInt(editWipQty) || 0;
                                const isSameProd = (editWipTargetProductId || editingWip.productId) === editingWip.productId;
                                const diff = newQ - editingWip.currentQty;
                                const targetP = products.find(p => p.id === (editWipTargetProductId || editingWip.productId));
                                
                                return (
                                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium space-y-1">
                                        <div className="font-bold text-slate-700 flex items-center justify-between">
                                            <span>Stock Reconciliation Preview:</span>
                                            {isSameProd ? (
                                                diff > 0 ? (
                                                    <span className="text-amber-600 font-bold">Deduct {diff.toLocaleString()} from Cut Stock</span>
                                                ) : diff < 0 ? (
                                                    <span className="text-emerald-600 font-bold">Refund {Math.abs(diff).toLocaleString()} to Cut Stock</span>
                                                ) : (
                                                    <span className="text-slate-500 font-bold">No change in quantity</span>
                                                )
                                            ) : (
                                                <span className="text-indigo-600 font-bold">Switching product</span>
                                            )}
                                        </div>
                                        {!isSameProd && (
                                            <p className="text-slate-500">
                                                Will refund <strong className="text-emerald-700">{editingWip.currentQty.toLocaleString()} pcs</strong> back to "{editingWip.productName}" cut stock, and deduct <strong className="text-amber-700">{newQ.toLocaleString()} pcs</strong> from "{targetP?.name}" cut stock.
                                            </p>
                                        )}
                                        {targetP && (
                                            <p className="text-slate-500 text-[11px]">
                                                Current Cut Stock for "{targetP.name}": <strong className="text-slate-800">{targetP.current_stock_cut.toLocaleString()} pcs</strong>
                                            </p>
                                        )}
                                    </div>
                                );
                            })()}
                        </div>

                        <div className="p-4 bg-gray-50 border-t flex items-center gap-2">
                            <button 
                                type="button"
                                onClick={() => {
                                    setDeletingWip(editingWip);
                                    setEditingWip(null);
                                }}
                                className="px-3 py-2.5 text-xs font-bold text-red-600 hover:bg-red-50 rounded-xl transition-colors flex items-center gap-1 border border-red-200"
                                title="Delete this assignment and refund all cut stock"
                            >
                                <Trash size={14}/> Delete WIP
                            </button>
                            <button 
                                type="button"
                                onClick={() => setEditingWip(null)} 
                                className="ml-auto px-4 py-2.5 bg-white border border-gray-300 rounded-xl font-bold text-sm text-gray-700 hover:bg-gray-100 transition-colors"
                            >
                                Cancel
                            </button>
                            <button 
                                type="button"
                                onClick={handleSaveEditWip}
                                className="px-5 py-2.5 bg-purple-600 text-white rounded-xl font-black text-sm hover:bg-purple-700 shadow-md transition-all active:scale-95 flex items-center gap-1.5"
                            >
                                <Check size={16}/> Save Changes
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* --- MODAL: DELETE WIP ITEM --- */}
            {deletingWip && (
                <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl animate-in zoom-in duration-200 overflow-hidden flex flex-col">
                        <div className="p-6 border-b flex justify-between items-center bg-red-50 text-red-900">
                            <div className="flex items-center gap-2">
                                <AlertTriangle size={24} className="text-red-600" />
                                <h3 className="font-black text-xl">Remove from WIP</h3>
                            </div>
                            <button onClick={() => setDeletingWip(null)} className="p-2 hover:bg-red-100 rounded-full"><X size={20}/></button>
                        </div>
                        <div className="p-6 flex flex-col gap-3">
                            <p className="text-gray-700 text-sm">
                                Are you sure you want to remove this product from the maker's pending WIP?
                            </p>
                            <div className="bg-gray-50 border border-gray-200 p-3 rounded-xl text-sm">
                                <div><span className="text-gray-500 font-bold">Maker:</span> <span className="font-bold text-gray-900">{deletingWip.makerName}</span></div>
                                <div><span className="text-gray-500 font-bold">Product:</span> <span className="font-bold text-gray-900">{deletingWip.productName}</span></div>
                                <div><span className="text-gray-500 font-bold">Pending Qty:</span> <span className="font-bold text-purple-700">{deletingWip.currentQty} pcs</span></div>
                            </div>
                            <div className="bg-blue-50 text-blue-900 p-3 rounded-xl text-xs font-bold border border-blue-200">
                                ✓ <span className="font-mono">{deletingWip.currentQty}</span> pcs will be safely returned to Cut Stock.
                                <br />
                                ✓ Maker WIP will be cleared for this item.
                            </div>
                        </div>
                        <div className="p-4 bg-gray-50 flex gap-3">
                            <button onClick={() => setDeletingWip(null)} className="flex-1 py-3 bg-white border border-gray-300 rounded-xl font-bold text-gray-600 hover:bg-gray-100">Cancel</button>
                            <button 
                                onClick={handleConfirmDeleteWip}
                                className="flex-1 py-3 bg-red-600 text-white rounded-xl font-black hover:bg-red-700 shadow-md"
                            >
                                Confirm Remove
                            </button>
                        </div>
                    </div>
                </div>
            )}

            </div>

            {/* --- MODAL: OUTSIDE MAKER ALLOCATION & BOX PICKUP PRINT SHEET --- */}
            {showAllocationPrintModal && (
                <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-2 sm:p-4 print:p-0 print:static print:bg-white">
                    <div className="bg-white rounded-3xl w-full max-w-5xl shadow-2xl overflow-hidden flex flex-col max-h-[95vh] print:max-h-none print:shadow-none print:rounded-none print:w-full print:max-w-none">
                        {/* Modal Header (Hidden on print) */}
                        <div className="no-print print:hidden p-4 sm:p-5 bg-gradient-to-r from-emerald-800 via-teal-800 to-slate-900 text-white flex flex-wrap justify-between items-center gap-3 shrink-0">
                            <div className="flex items-center gap-2.5">
                                <div className="w-10 h-10 rounded-xl bg-emerald-500/30 border border-emerald-400/50 flex items-center justify-center text-white">
                                    <Printer size={22} />
                                </div>
                                <div>
                                    <h3 className="font-black text-lg sm:text-xl leading-tight">Outside Maker Cutting Allocation & Box Sheet</h3>
                                    <p className="text-emerald-200 text-xs font-medium">Simple, high-visibility pickup sheet for outside envelope makers</p>
                                </div>
                            </div>

                            {/* Date Selector & Action Buttons */}
                            <div className="flex items-center gap-2 flex-wrap ml-auto">
                                <div className="flex items-center bg-white/10 backdrop-blur-xs p-1 rounded-xl border border-white/20">
                                    <button
                                        type="button"
                                        onClick={() => setAllocationDateType('TODAY')}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all ${
                                            allocationDateType === 'TODAY' ? 'bg-white text-emerald-900 shadow-xs' : 'text-white/80 hover:text-white'
                                        }`}
                                    >
                                        Today
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setAllocationDateType('YESTERDAY')}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all ${
                                            allocationDateType === 'YESTERDAY' ? 'bg-white text-emerald-900 shadow-xs' : 'text-white/80 hover:text-white'
                                        }`}
                                    >
                                        Yesterday
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setAllocationDateType('CUSTOM')}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all ${
                                            allocationDateType === 'CUSTOM' ? 'bg-white text-emerald-900 shadow-xs' : 'text-white/80 hover:text-white'
                                        }`}
                                    >
                                        Custom Date
                                    </button>
                                </div>

                                {allocationDateType === 'CUSTOM' && (
                                    <input 
                                        type="date"
                                        value={allocationCustomDate}
                                        onChange={e => setAllocationCustomDate(e.target.value)}
                                        className="bg-white text-gray-900 text-xs font-bold px-3 py-1.5 rounded-xl border border-emerald-300 outline-none"
                                    />
                                )}

                                <button
                                    type="button"
                                    onClick={() => window.print()}
                                    className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-gray-950 rounded-xl font-black text-xs flex items-center gap-1.5 shadow-md active:scale-95 transition-all cursor-pointer"
                                >
                                    <Printer size={16}/> Print Sheet (Ctrl+P)
                                </button>
                                
                                <button
                                    type="button"
                                    onClick={() => setShowAllocationPrintModal(false)}
                                    className="p-2 text-white/70 hover:text-white hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
                                >
                                    <X size={20} />
                                </button>
                            </div>
                        </div>

                        {/* Modal Body / Printable Content */}
                        <div className="printable-area p-6 overflow-y-auto flex-1 bg-gray-100 print:bg-white print:p-0 space-y-6">
                            {outsideMakerAllocations.length === 0 ? (
                                <div className="bg-white p-12 rounded-3xl text-center border-2 border-dashed border-gray-300 max-w-lg mx-auto print:border-none">
                                    <div className="w-16 h-16 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center mx-auto mb-4">
                                        <Calendar size={32} />
                                    </div>
                                    <h4 className="text-xl font-black text-gray-800 mb-2">No Outside Maker Allocations Found</h4>
                                    <p className="text-gray-500 text-sm mb-4">
                                        There are no cutting distributions logged for outside makers on <strong className="text-gray-800">{getFormattedAllocationDate()}</strong>.
                                    </p>
                                    <p className="text-xs text-gray-400">
                                        Note: In-house factory workers are intentionally excluded from this outside pickup list.
                                    </p>
                                </div>
                            ) : (
                                outsideMakerAllocations.map((makerGroup, mIdx) => (
                                    <div 
                                        key={makerGroup.makerId || mIdx} 
                                        className="bg-white rounded-2xl border-2 border-gray-900 p-6 shadow-md break-inside-avoid print:shadow-none print:border-2 print:border-black print:rounded-none print:p-6 mb-6 print:mb-4"
                                        style={{ breakInside: 'avoid', pageBreakInside: 'avoid', pageBreakAfter: 'avoid' }}
                                    >
                                        {/* TOP TITLE HEADER (LARGE: MAKER NAME AS HEADING) */}
                                        <div className="border-b-4 border-black pb-3 mb-4 flex flex-col sm:flex-row justify-between items-start sm:items-end gap-3">
                                            <div>
                                                <div className="text-xs font-bold text-gray-600 uppercase tracking-wider mb-1">
                                                    Outside Maker Material &amp; Cutting Issue Sheet
                                                </div>
                                                <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-black uppercase">
                                                    {makerGroup.makerName}
                                                </h1>
                                            </div>

                                            <div className="text-left sm:text-right border-l-4 sm:border-l-0 border-black pl-3 sm:pl-0">
                                                <span className="text-xs font-black uppercase tracking-wider text-gray-500 block">Date of Issue:</span>
                                                <span className="text-2xl sm:text-3xl font-black text-black tracking-tight font-mono">
                                                    {getFormattedAllocationDate()}
                                                </span>
                                            </div>
                                        </div>

                                        {/* INSTRUCTION NOTE FOR MAKER */}
                                        <div className="bg-amber-50 border-2 border-amber-300 rounded-xl p-3 mb-5 flex items-center justify-between gap-4 text-xs font-bold text-amber-950 print:bg-white print:border-2 print:border-black">
                                            <div className="flex items-center gap-2">
                                                <span className="text-lg">📢</span>
                                                <span>Please check your items, cutter name, cutting pieces, and take the required boxes listed below before leaving.</span>
                                            </div>
                                            <span className="text-[11px] uppercase tracking-wider font-mono text-gray-500 shrink-0">Total Items: {makerGroup.items.length}</span>
                                        </div>

                                        {/* TABLE OF ALLOCATED ITEMS */}
                                        <div className="overflow-x-auto">
                                            <table className="w-full text-left border-collapse border-2 border-black">
                                                <thead>
                                                    <tr className="bg-gray-100 text-black border-b-2 border-black text-sm uppercase font-black">
                                                        <th className="p-3 border-r-2 border-black w-12 text-center">#</th>
                                                        <th className="p-3 border-r-2 border-black">PRODUCT &amp; SIZE</th>
                                                        <th className="p-3 border-r-2 border-black text-center w-36">CUTTER</th>
                                                        <th className="p-3 border-r-2 border-black text-right w-36">CUTTING QTY</th>
                                                        <th className="p-3 border-r-2 border-black">BOX TYPE &amp; BOXES TO TAKE</th>
                                                        <th className="p-3 text-center w-28 border-black">CHECK / SIGN</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y-2 divide-gray-300 text-gray-900">
                                                    {makerGroup.items.map((it, itemIdx) => (
                                                        <tr key={it.id || itemIdx} className="hover:bg-blue-50/30 print:hover:bg-transparent">
                                                            <td className="p-3 border-r-2 border-black font-mono font-black text-center text-base">
                                                                {itemIdx + 1}
                                                            </td>
                                                            <td className="p-3 border-r-2 border-black">
                                                                <div className="text-lg font-black text-black leading-tight">
                                                                    {it.productName}
                                                                </div>
                                                                {it.size && (
                                                                    <div className="text-xs font-black text-gray-600 font-mono mt-0.5">
                                                                        Size: {it.size}
                                                                    </div>
                                                                )}
                                                            </td>
                                                            <td className="p-3 border-r-2 border-black text-center">
                                                                <span className="inline-block font-black text-sm px-2.5 py-1 rounded-md bg-gray-100 border border-gray-300 text-gray-900 uppercase">
                                                                    ✂️ {it.cutterName}
                                                                </span>
                                                            </td>
                                                            <td className="p-3 border-r-2 border-black text-right">
                                                                <span className="text-2xl font-black font-mono text-black">
                                                                    {it.qty.toLocaleString()}
                                                                </span>
                                                                <span className="text-xs font-bold text-gray-600 block uppercase">pieces</span>
                                                            </td>
                                                            <td className="p-3 border-r-2 border-black">
                                                                {it.boxType === 'NONE' ? (
                                                                    <span className="inline-flex items-center gap-1 text-xs font-black px-2.5 py-1 rounded bg-gray-100 text-gray-500 border border-gray-200">
                                                                        🚫 NO BOXES
                                                                    </span>
                                                                ) : it.boxType === 'BROWN' ? (
                                                                    <div className="space-y-1">
                                                                        <div className="inline-flex items-center gap-1.5 text-sm font-black px-3 py-1 rounded-lg bg-amber-100 text-amber-950 border-2 border-amber-300">
                                                                            📦 BROWN BOXES: <span className="text-base font-black font-mono underline">{it.boxesIssued > 0 ? it.boxesIssued : 'Take required'}</span>
                                                                        </div>
                                                                        <div className="text-[11px] font-bold text-amber-900">
                                                                            👉 Take <strong className="text-sm font-mono font-black">{it.boxesIssued}</strong> Brown Box{it.boxesIssued > 1 ? 'es' : ''} for packing
                                                                        </div>
                                                                    </div>
                                                                ) : (
                                                                    <div className="space-y-1">
                                                                        <div className="inline-flex items-center gap-1.5 text-sm font-black px-3 py-1 rounded-lg bg-indigo-100 text-indigo-950 border-2 border-indigo-300">
                                                                            ✨ PRINTED BOXES: <span className="text-base font-black font-mono underline">{it.boxesIssued > 0 ? it.boxesIssued : 'Take required'}</span>
                                                                        </div>
                                                                        <div className="text-[11px] font-bold text-indigo-900">
                                                                            👉 Take <strong className="text-sm font-mono font-black">{it.boxesIssued}</strong> Printed Box{it.boxesIssued > 1 ? 'es' : ''} for packing
                                                                        </div>
                                                                    </div>
                                                                )}
                                                            </td>
                                                            <td className="p-3 text-center border-black">
                                                                <div className="w-8 h-8 border-2 border-black rounded-md mx-auto flex items-center justify-center font-bold text-gray-300">
                                                                    [ ]
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>

                                        {/* SUMMARY & SIGNATURE FOOTER */}
                                        <div className="mt-5 pt-4 border-t-4 border-black flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-4 bg-gray-50 p-4 rounded-xl print:bg-white print:border-2 print:border-black">
                                            <div className="flex flex-wrap items-center gap-6">
                                                <div>
                                                    <span className="text-xs font-black uppercase text-gray-500 block">TOTAL CUTTINGS TAKEN:</span>
                                                    <span className="text-3xl font-black font-mono text-black">
                                                        {makerGroup.totalPieces.toLocaleString()} <span className="text-sm font-sans font-bold text-gray-600">PCS</span>
                                                    </span>
                                                </div>

                                                <div className="border-l-2 border-gray-300 pl-6 print:border-black">
                                                    <span className="text-xs font-black uppercase text-gray-500 block">TOTAL BOXES TO TAKE:</span>
                                                    <span className="text-3xl font-black font-mono text-amber-900">
                                                        {makerGroup.totalBoxes.toLocaleString()} <span className="text-sm font-sans font-bold text-gray-600">BOXES</span>
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-8 justify-end text-xs font-black uppercase text-gray-700">
                                                <div className="text-center">
                                                    <div className="w-32 border-b-2 border-black mb-1 h-6"></div>
                                                    <span>Factory Incharge</span>
                                                </div>
                                                <div className="text-center">
                                                    <div className="w-32 border-b-2 border-black mb-1 h-6"></div>
                                                    <span>Maker Signature</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>
            )}

        </div>
    );
};

export default FactoryManager;