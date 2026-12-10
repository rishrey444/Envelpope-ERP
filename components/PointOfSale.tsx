import React, { useState, useMemo, useEffect, useRef } from 'react';
import { getProductColorClass, normalizeCategory, getCategoryDisplayName, getQualityLabel, getDisplaySize } from '../utils';
import { ShoppingCart, CheckCircle2, Search, X, RotateCcw, ChevronLeft, Printer, Upload, Trash2, FileText, History, Building2, Clock, Receipt, Truck, AlertTriangle, MapPin, Phone, UserCheck, UserPlus } from 'lucide-react';
import { Product, Customer, Sale, SaleItem, Transfer, TransferStatus, BillBuyer, BuyerPaymentRecord, PaymentFollowUp } from '../types';
import { InventoryService } from '../services/inventoryService';
import { BillModal } from './BillModal';
import { BillsHistory } from './BillsHistory';
import { BuyerAccountSummary, computeBuyerAccountSummary, addDaysYmd, todayYmd } from './BuyerModals';

export interface CompletedSaleData {
    items: SaleItem[];
    customerName: string;
    date: string;
    id: string;
    billNumber?: string;
    paymentMode: 'CASH' | 'CREDIT' | 'WHOLESALE' | 'UPI' | 'QUOTATION';
    total: number;
    subtotal: number;
    customerPhone?: string;
    billType?: 'NORMAL' | 'DETAILED';
    customerLocation?: string;
    transportPersonNumber?: string;
    transportMode?: 'NONE' | 'BUS' | 'TRANSPORT';
    busName?: string;
    packingCharge?: number;
    cartonCount?: number;
    packingRatePerCarton?: number;
    tokenAmount?: number;
    dispatchStatus?: 'DELIVERED' | 'PENDING';
    paymentStatus?: 'PAID' | 'PARTIAL' | 'PENDING';
    amountPaid?: number;
    balanceDue?: number;
    packStatus?: 'PACK_NOW' | 'PACK_LATER' | 'NOT_APPLICABLE' | 'PACKED';
}

const getDefaultCartonRate = (mode?: string): number => {
    if (mode === 'TRANSPORT') return 150;
    if (mode === 'BUS') return 250;
    return 0;
};


enum POSStage {
    MODE_SELECT,
    CUSTOMER_SELECT,
    WIZARD
}

enum WizardStep {
    CATEGORY = 0,
    QUALITY = 1,
    SIZE = 2,
    COLOUR = 3,
    QUANTITY = 4
}

interface PointOfSaleProps {
    onOpenBillsHistory?: () => void;
}

const PointOfSale: React.FC<PointOfSaleProps> = ({ onOpenBillsHistory }) => {

const isQualityExcluded = (cat: string | null) => {
    if (!cat) return false;
    const lower = normalizeCategory(cat).toLowerCase();
    return lower.includes('lamination') || lower.includes('laminated') || lower.includes('colour') || lower.includes('color') || lower.includes('clothlined') || lower.includes('polynet');
};

const getRemainingStock = (p: Product) => {
    return p.current_stock_office || 0;
};







    const [mode, setMode] = useState<'CASH' | 'RETAIL' | 'PENDING'>('CASH');
    const [stage, setStage] = useState<POSStage>(POSStage.MODE_SELECT);
    const [step, setStep] = useState<WizardStep>(WizardStep.CATEGORY);
    const [cart, setCart] = useState<SaleItem[]>([]);
    
    const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
    const [customerSearch, setCustomerSearch] = useState('');
    
    const [sizeSearch, setSizeSearch] = useState('');
    const [selectedSizeDisplay, setSelectedSizeDisplay] = useState<string | null>(null);
    const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
    const [selectedQuality, setSelectedQuality] = useState<string | null>(null);
    const [selectedColor, setSelectedColor] = useState<string | null>(null);
    const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
    const [qtyInput, setQtyInput] = useState('');
    
    const [isCheckingOut, setIsCheckingOut] = useState(false);
    const [showReceipt, setShowReceipt] = useState(false);
    const [previewBill, setPreviewBill] = useState(false);
    const [isQuotation, setIsQuotation] = useState(false);
    
    // Checkout Workflow State
    type CheckoutStep = 'NONE' | 'BILL_TYPE' | 'NORMAL_PAY' | 'DETAILED_FORM' | 'DETAILED_PAY_CHOICE' | 'DETAILED_PAY_NOW_METHOD' | 'DETAILED_PAY_LATER_PACKING';
    const [checkoutStep, setCheckoutStep] = useState<CheckoutStep>('NONE');
    const [normalMemoName, setNormalMemoName] = useState('');
    const [normalMemoPhone, setNormalMemoPhone] = useState('');
    const [normalPaymentMode, setNormalPaymentMode] = useState<'CASH' | 'UPI'>('CASH');
    const [detailedPayNowMode, setDetailedPayNowMode] = useState<'CASH' | 'UPI'>('CASH');
    const [cashBillAction, setCashBillAction] = useState<'PREVIEW'|'COMPLETE'|'QUOTATION'>('COMPLETE');
    const [detailedBillActive, setDetailedBillActive] = useState(false);
    const [detailedBillInfo, setDetailedBillInfo] = useState({
        customerName: '',
        customerPhone: '',
        customerLocation: '',
        transportPersonNumber: '',
        transportMode: 'NONE' as 'NONE' | 'BUS' | 'TRANSPORT',
        busName: '',
        cartonCount: 0,
        packingRatePerCarton: 0,
        packingCharge: 0,
        tokenAmount: 0
    });
    const [lastSale, setLastSale] = useState<CompletedSaleData | null>(null);
    
    
    const [wholesaleRef, setWholesaleRef] = useState('');
    const [wholesaleBuyer, setWholesaleBuyer] = useState('');
    const [wholesaleAmount, setWholesaleAmount] = useState('');
    const [receiptFile, setReceiptFile] = useState<File>();
    
    const [products, setProducts] = useState<Product[]>([]);
    const [customers, setCustomers] = useState<Customer[]>([]);
    const [allSales, setAllSales] = useState<Sale[]>([]);
    const [transfers, setTransfers] = useState<Transfer[]>([]);
    const [billBuyers, setBillBuyers] = useState<BillBuyer[]>([]);
    const [buyerPayments, setBuyerPayments] = useState<BuyerPaymentRecord[]>([]);
    const [paymentFollowUps, setPaymentFollowUps] = useState<PaymentFollowUp[]>([]);
    const [selectedBuyerId, setSelectedBuyerId] = useState<string | undefined>(undefined);
    const [detailedDropdownOpen, setDetailedDropdownOpen] = useState(false);
    const [detailedHighlightIdx, setDetailedHighlightIdx] = useState(0);
    const [normalDropdownOpen, setNormalDropdownOpen] = useState(false);
    const [normalHighlightIdx, setNormalHighlightIdx] = useState(0);
    const [buyerAutoFilledNotice, setBuyerAutoFilledNotice] = useState<string | null>(null);
    const [posError, setPosError] = useState<string | null>(null);
    const normalPaymentRef = useRef<HTMLDivElement | null>(null);
    const [viewingHistory, setViewingHistory] = useState(false);
    const [collectionRun, setCollectionRun] = useState<{
        isPersonOut: boolean;
        leftAt: string | null;
    }>({ isPersonOut: false, leftAt: null });

    const loadData = async () => {
        const [p, c, s, colRun, tr, buyers, bPayments, fUps] = await Promise.all([
            InventoryService.getProducts(),
            InventoryService.getCustomers(),
            InventoryService.getSales(),
            InventoryService.getCollectionRun(),
            InventoryService.getTransfers(),
            InventoryService.getBillBuyers(),
            InventoryService.getBuyerPayments(),
            InventoryService.getPaymentFollowUps()
        ]);
        setProducts(p); // Show all products
        setCustomers(c);
        setAllSales(s || []);
        if (colRun) setCollectionRun(colRun);
        setTransfers(tr || []);
        setBillBuyers(buyers || []);
        setBuyerPayments(bPayments || []);
        setPaymentFollowUps(fUps || []);
    };

    useEffect(() => {
        loadData();
        const handleSync = () => loadData();
        window.addEventListener('storage-update', handleSync);
        return () => window.removeEventListener('storage-update', handleSync);
    }, []);

    const buyerSummaries = useMemo(() => {
        return billBuyers.map(b => computeBuyerAccountSummary(b, allSales, buyerPayments, paymentFollowUps));
    }, [billBuyers, allSales, buyerPayments, paymentFollowUps]);

    const matchBuyersByQuery = (query: string): BuyerAccountSummary[] => {
        const clean = query.trim().toLowerCase();
        if (!clean) {
            return [...buyerSummaries]
                .sort((a, b) => (b.netDue || 0) - (a.netDue || 0) || a.buyer.name.localeCompare(b.buyer.name))
                .slice(0, 8);
        }
        const words = clean.split(/\s+/).filter(Boolean);
        return buyerSummaries
            .map(summary => {
                const b = summary.buyer;
                const nameLower = (b.name || '').toLowerCase();
                const haystack = `${nameLower} ${(b.location || '').toLowerCase()} ${(b.phone || '').toLowerCase()} ${(b.busName || '').toLowerCase()}`;
                const allMatch = words.every(w => haystack.includes(w));
                if (!allMatch) return null;
                let rank = 3;
                if (nameLower === clean) rank = 0;
                else if (nameLower.startsWith(clean)) rank = 1;
                else if (words.every(w => nameLower.includes(w))) rank = 2;
                return { summary, rank };
            })
            .filter((item): item is { summary: BuyerAccountSummary; rank: number } => item !== null)
            .sort((a, b) => a.rank - b.rank || a.summary.buyer.name.localeCompare(b.summary.buyer.name))
            .slice(0, 10)
            .map(item => item.summary);
    };

    const detailedMatchedBuyers = useMemo(
        () => matchBuyersByQuery(detailedBillInfo.customerName),
        [buyerSummaries, detailedBillInfo.customerName]
    );

    const normalMatchedBuyers = useMemo(
        () => matchBuyersByQuery(normalMemoName),
        [buyerSummaries, normalMemoName]
    );

    const exactMatchedDetailedBuyer = useMemo(() => {
        const clean = detailedBillInfo.customerName.trim().replace(/\s+/g, ' ').toLowerCase();
        if (!clean) return null;
        return buyerSummaries.find(
            s => (s.buyer.name || '').trim().replace(/\s+/g, ' ').toLowerCase() === clean
        ) || null;
    }, [buyerSummaries, detailedBillInfo.customerName]);

    const exactMatchedNormalBuyer = useMemo(() => {
        const clean = normalMemoName.trim().replace(/\s+/g, ' ').toLowerCase();
        if (!clean) return null;
        return buyerSummaries.find(
            s => (s.buyer.name || '').trim().replace(/\s+/g, ' ').toLowerCase() === clean
        ) || null;
    }, [buyerSummaries, normalMemoName]);

    const handleSelectBuyerForDetailed = (summary: BuyerAccountSummary) => {
        const b = summary.buyer;
        const nextTransportMode = (b.transportMode || 'NONE') as 'NONE' | 'BUS' | 'TRANSPORT';
        const nextRate = getDefaultCartonRate(nextTransportMode);
        const existingCartons = detailedBillInfo.cartonCount || 0;
        const nextPackingCharge = existingCartons > 0 ? existingCartons * nextRate : (detailedBillInfo.packingCharge || 0);
        const nextInfo = {
            ...detailedBillInfo,
            customerName: b.name,
            customerPhone: b.phone || '',
            customerLocation: b.location || '',
            transportMode: nextTransportMode,
            busName: b.busName || '',
            transportPersonNumber: b.transportPhone || '',
            packingRatePerCarton: nextRate,
            packingCharge: nextPackingCharge
        };
        setDetailedBillInfo(nextInfo);
        setSelectedBuyerId(b.id);
        setDetailedDropdownOpen(false);
        setDetailedHighlightIdx(0);
        setBuyerAutoFilledNotice(b.name);

        if (cashBillAction === 'PREVIEW') {
            const grandTotal = subtotal + (nextInfo.packingCharge || 0) + (nextInfo.tokenAmount || 0);
            setLastSale({
                id: 'PREVIEW-' + Date.now(),
                customerName: nextInfo.customerName,
                customerPhone: nextInfo.customerPhone || nextInfo.transportPersonNumber || undefined,
                date: new Date().toISOString(),
                items: [...cart],
                paymentMode: 'CASH',
                total: grandTotal,
                subtotal: subtotal,
                billType: 'DETAILED',
                customerLocation: nextInfo.customerLocation,
                transportMode: nextInfo.transportMode,
                busName: nextInfo.busName,
                transportPersonNumber: nextInfo.transportPersonNumber,
                packingCharge: nextInfo.packingCharge || 0,
                cartonCount: nextInfo.cartonCount || undefined,
                packingRatePerCarton: nextInfo.packingRatePerCarton || undefined,
                tokenAmount: nextInfo.tokenAmount || undefined,
                dispatchStatus: 'PENDING',
                paymentStatus: 'PAID',
                amountPaid: grandTotal,
                balanceDue: 0
            });
            setCheckoutStep('NONE');
            setPreviewBill(true);
        } else {
            setCheckoutStep('DETAILED_PAY_CHOICE');
        }
    };

    const handleSelectBuyerForNormal = (summary: BuyerAccountSummary) => {
        const b = summary.buyer;
        setNormalMemoName(b.name);
        setNormalMemoPhone(b.phone || '');
        setSelectedBuyerId(b.id);
        setNormalDropdownOpen(false);
        setNormalHighlightIdx(0);
        setBuyerAutoFilledNotice(b.name);
        setTimeout(() => {
            normalPaymentRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }, 50);
    };

    // Helper: calculate stock in transit to Office
    const getInboundOfficeStock = (productId: string) => {
        return (transfers || [])
            .filter(t => (t.status === TransferStatus.IN_TRANSIT || (t.status as any) === 'In Transit' || (t.status as any) === 'IN_TRANSIT') && 
                         (t.destination?.toLowerCase() === 'office'))
            .flatMap(t => t.items || [])
            .filter(item => item.productId === productId)
            .reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
    };

    
    const availableSizes = useMemo(() => {
        if (!selectedCategory) return [];
        let matching = products.filter(p => normalizeCategory(p.category) === normalizeCategory(selectedCategory));
        if (!isQualityExcluded(selectedCategory) && selectedQuality) {
            matching = matching.filter(p => getQualityLabel(p) === selectedQuality);
        }
        return Array.from(new Set<string>(matching.map(p => getDisplaySize(p)))).sort((a: string, b: string) => {
            const numA = parseFloat(a) || 0;
            const numB = parseFloat(b) || 0;
            return numA - numB;
        });
    }, [products, selectedCategory, selectedQuality]);

    const filteredSizes = useMemo(() => {
        if (!sizeSearch) return availableSizes;
        return availableSizes.filter(s => s.toLowerCase().includes(sizeSearch.toLowerCase()));
    }, [availableSizes, sizeSearch]);

    const availableCategories = useMemo(() => {
        return Array.from(new Set(products.map(p => normalizeCategory(p.category))));
    }, [products]);

    const availableColors = useMemo(() => {
        if (!selectedCategory || !selectedSizeDisplay) return [];
        const matching = products.filter(p => normalizeCategory(p.category) === normalizeCategory(selectedCategory) && getDisplaySize(p) === selectedSizeDisplay && p.variantColor);
        return Array.from(new Set(matching.map(p => p.variantColor as string)));
    }, [products, selectedCategory, selectedSizeDisplay]);

    const availableQualities = useMemo(() => {
        if (!selectedCategory || isQualityExcluded(selectedCategory)) return [];
        const matching = products.filter(p => normalizeCategory(p.category) === normalizeCategory(selectedCategory));
        return Array.from(new Set(matching.map(p => getQualityLabel(p))));
    }, [products, selectedCategory]);

      
    const handleSizeSelect = (sizeDisplay: string) => {
        setSelectedSizeDisplay(sizeDisplay);
        let matching = products.filter(p => normalizeCategory(p.category) === normalizeCategory(selectedCategory) && getDisplaySize(p) === sizeDisplay);
        if (!isQualityExcluded(selectedCategory) && selectedQuality) {
            matching = matching.filter(p => getQualityLabel(p) === selectedQuality);
        }
        
        const catLower = (selectedCategory || '').toLowerCase();
        if (catLower.includes('colour') || catLower.includes('color')) {
            setStep(WizardStep.COLOUR);
        } else {
            if (matching.length > 0) {
                setSelectedProduct(matching[0]);
                setStep(WizardStep.QUANTITY);
            }
        }
    };

    const handleQualitySelect = (qualityStr: string) => {
        setSelectedQuality(qualityStr);
        setStep(WizardStep.SIZE);
    };

    
    const handleModeSelect = (m: 'CASH' | 'RETAIL') => {
        setMode(m);
        if (m === 'RETAIL') {
            setStage(POSStage.CUSTOMER_SELECT);
        } else {
            setStage(POSStage.WIZARD);
        }
    };

    const handleCustomerSelect = (customer: Customer) => {
        setSelectedCustomer(customer);
        setStage(POSStage.WIZARD);
    };

    const handleCategorySelect = (cat: string) => {
        const norm = normalizeCategory(cat);
        setSelectedCategory(norm);
        if (isQualityExcluded(norm)) {
            // Laminated, Colour, Clothlined, Polynet have no quality standard - directly go to Size!
            setSelectedQuality(null);
            setStep(WizardStep.SIZE);
        } else {
            setSelectedQuality(null);
            setStep(WizardStep.QUALITY);
        }
    };

    const handleColorSelect = (color: string) => {
        setSelectedColor(color);
        const matching = products.filter(p => normalizeCategory(p.category) === normalizeCategory(selectedCategory) && getDisplaySize(p) === selectedSizeDisplay && p.variantColor === color);
        if (matching.length > 0) {
            setSelectedProduct(matching[0]);
            setStep(WizardStep.QUANTITY);
        }
    };

    const addToCartDirectly = (product: Product) => {
        const qty = parseInt(qtyInput);
        if (isNaN(qty) || qty <= 0) return;
        
        const existing = cart.find(i => i.productId === product.id);
        const proposedQty = existing ? existing.quantity + qty : qty;

        if (existing) {
            setCart(cart.map(i => i.productId === product.id ? { ...i, quantity: proposedQty } : i));
        } else {
            setCart([...cart, { 
                productId: product.id, 
                productName: `${qty} pcs ${product.name}`, 
                quantity: qty, 
                unitPrice: product.price 
            }]);
        }
        
        setStep(WizardStep.CATEGORY);
        setQtyInput('');
        setSelectedCategory(null);
        setSelectedSizeDisplay(null);
        setSelectedColor(null);
        setSelectedQuality(null);
        setSelectedProduct(null);
    };

    const handleNumpadPress = (val: string) => {
        if (val === 'backspace') setQtyInput(prev => prev.slice(0, -1));
        else if (val === 'clear') setQtyInput('');
        else setQtyInput(prev => prev + val);
    };

    const handleAddToCart = () => {
        const qty = parseInt(qtyInput);
        if (isNaN(qty) || qty <= 0 || !selectedProduct) return;
        
        const existing = cart.find(i => i.productId === selectedProduct.id);

        if (existing) {
            setCart(cart.map(i => i.productId === selectedProduct.id ? { ...i, quantity: i.quantity + qty } : i));
        } else {
            setCart([...cart, { 
                productId: selectedProduct.id, 
                productName: selectedProduct.name, 
                quantity: qty, 
                unitPrice: selectedProduct.price 
            }]);
        }
        
        setStep(WizardStep.CATEGORY);
        setSelectedCategory(null);
        setSelectedSizeDisplay(null);
        setSelectedColor(null);
        setSelectedProduct(null);
        setQtyInput('');
    };

    const handleRemoveItem = (id: string) => {
        setCart(cart.filter(i => i.productId !== id));
    };

    const handleUpdateItemPrice = (id: string, newPrice: number) => {
        setCart(cart.map(i => i.productId === id ? { ...i, unitPrice: newPrice } : i));
    };

    const resetCheckoutDrafts = () => {
        setSelectedBuyerId(undefined);
        setBuyerAutoFilledNotice(null);
        setDetailedDropdownOpen(false);
        setNormalDropdownOpen(false);
        setDetailedHighlightIdx(0);
        setNormalHighlightIdx(0);
        setPosError(null);
        setNormalMemoName('');
        setNormalMemoPhone('');
        setDetailedBillInfo({
            customerName: '',
            customerPhone: '',
            customerLocation: '',
            transportPersonNumber: '',
            transportMode: 'NONE',
            busName: '',
            cartonCount: 0,
            packingRatePerCarton: 0,
            packingCharge: 0,
            tokenAmount: 0
        });
    };

    const resetToStart = () => {
        setStage(POSStage.MODE_SELECT);
        setStep(WizardStep.CATEGORY);
        setSelectedCategory(null);
        setSelectedSizeDisplay(null);
        setSelectedColor(null);
        setSelectedQuality(null);
        setSelectedProduct(null);
        setSelectedCustomer(null);
        setCart([]);
        setQtyInput('');
        setCheckoutStep('NONE');
        resetCheckoutDrafts();
    };

    const handleBack = () => {
        if (step === WizardStep.QUANTITY) {
            const catLower = (selectedCategory || '').toLowerCase();
            if (catLower.includes('colour') || catLower.includes('color')) setStep(WizardStep.COLOUR);
            else setStep(WizardStep.SIZE);
        } else if (step === WizardStep.COLOUR) {
            setStep(WizardStep.SIZE);
            setSelectedColor(null);
        } else if (step === WizardStep.SIZE) {
            if (isQualityExcluded(selectedCategory)) {
                setStep(WizardStep.CATEGORY);
                setSelectedCategory(null);
                setSelectedSizeDisplay(null);
            } else {
                setStep(WizardStep.QUALITY);
                setSelectedSizeDisplay(null);
            }
        } else if (step === WizardStep.QUALITY) {
            setStep(WizardStep.CATEGORY);
            setSelectedQuality(null);
        }
    };

    const calculateTotal = (items: SaleItem[]) => {
        return items.reduce((sum, item) => sum + ((item.quantity / 1000) * item.unitPrice), 0);
    };

    const subtotal = calculateTotal(cart);

    interface SaleConfig {
        billType: 'NORMAL' | 'DETAILED';
        buyerId?: string;
        customerName: string;
        customerPhone?: string;
        paymentMode: 'CASH' | 'UPI' | 'CREDIT';
        dispatchStatus: 'DELIVERED' | 'PENDING';
        packStatus: 'PACK_NOW' | 'PACK_LATER' | 'NOT_APPLICABLE';
        paymentStatus: 'PAID' | 'PARTIAL' | 'PENDING';
        amountPaid: number;
        balanceDue: number;
        packingCharge?: number;
        cartonCount?: number;
        packingRatePerCarton?: number;
        tokenAmount?: number;
        customerLocation?: string;
        transportMode?: 'NONE' | 'BUS' | 'TRANSPORT';
        busName?: string;
        transportPersonNumber?: string;
    }

    const processSale = async (config?: SaleConfig) => {
        if (cart.length === 0) return;

        setIsCheckingOut(true);
        setPosError(null);
        try {
            const customerNameToUse = config?.customerName 
                ? config.customerName.trim()
                : (mode === 'RETAIL'
                    ? (selectedCustomer?.name || 'Walk-in Customer')
                    : (detailedBillActive && detailedBillInfo.customerName.trim()
                        ? detailedBillInfo.customerName.trim()
                        : 'Counter Cash'));

            const isCredit = config ? config.paymentMode === 'CREDIT' : (mode === 'RETAIL');
            const paymentMode = config ? config.paymentMode : (mode === 'RETAIL' ? 'CREDIT' : 'CASH');
            const dispatchStatus = config ? config.dispatchStatus : (mode === 'RETAIL' ? 'DELIVERED' : 'DELIVERED');
            const packingCharge = config ? (config.packingCharge || 0) : (detailedBillActive ? (detailedBillInfo.packingCharge || 0) : 0);
            const cartonCountVal = config ? (config.cartonCount || 0) : (detailedBillActive ? (detailedBillInfo.cartonCount || 0) : 0);
            const packingRateVal = config ? (config.packingRatePerCarton || 0) : (detailedBillActive ? (detailedBillInfo.packingRatePerCarton || 0) : 0);
            const tokenAmountVal = config ? (config.tokenAmount || 0) : (detailedBillActive ? (detailedBillInfo.tokenAmount || 0) : 0);
            const finalTotal = subtotal + packingCharge + tokenAmountVal;
            const customerPhoneInput = config?.customerPhone || selectedCustomer?.phone || (detailedBillActive ? detailedBillInfo.customerPhone : '') || undefined;
            const locationInput = config ? config.customerLocation : (detailedBillActive ? detailedBillInfo.customerLocation : undefined);
            const transportModeInput = config ? config.transportMode : (detailedBillActive ? detailedBillInfo.transportMode : undefined);
            const busNameInput = config ? config.busName : (detailedBillActive ? detailedBillInfo.busName : undefined);
            const transportPhoneInput = config ? config.transportPersonNumber : (detailedBillActive ? detailedBillInfo.transportPersonNumber : undefined);

            let resolvedBuyer: BillBuyer | undefined;
            if (mode === 'RETAIL' && selectedCustomer) {
                const nameLower = (selectedCustomer.name || '').trim().toLowerCase();
                resolvedBuyer = billBuyers.find(
                    b => b.linkedRetailCustomerId === selectedCustomer.id || (b.name || '').trim().toLowerCase() === nameLower
                );
            } else {
                const ensured = await InventoryService.ensureBillBuyerFromPos({
                    buyerId: config?.buyerId ?? selectedBuyerId,
                    name: customerNameToUse,
                    phone: customerPhoneInput,
                    location: locationInput,
                    transportMode: transportModeInput,
                    busName: busNameInput,
                    transportPhone: transportPhoneInput
                });
                if (ensured) {
                    resolvedBuyer = ensured.buyer;
                }
            }

            const balanceDueVal = config ? config.balanceDue : 0;
            const creditDays = resolvedBuyer?.creditDays ?? 15;
            const computedDueDate = balanceDueVal > 0 ? addDaysYmd(todayYmd(), creditDays) : undefined;
            const effectivePhone = customerPhoneInput || resolvedBuyer?.phone || transportPhoneInput || undefined;

            const extraDetails: Partial<Sale> = {
                buyerId: resolvedBuyer?.id,
                customerPhone: effectivePhone,
                dueDate: computedDueDate,
                billType: config ? config.billType : (detailedBillActive ? 'DETAILED' : 'NORMAL'),
                customerLocation: locationInput || resolvedBuyer?.location,
                transportMode: transportModeInput || resolvedBuyer?.transportMode,
                busName: busNameInput || resolvedBuyer?.busName,
                transportPersonNumber: transportPhoneInput || resolvedBuyer?.transportPhone,
                packingCharge: packingCharge,
                ...(cartonCountVal > 0 ? { cartonCount: cartonCountVal } : {}),
                ...(packingRateVal > 0 ? { packingRatePerCarton: packingRateVal } : {}),
                ...(tokenAmountVal > 0 ? { tokenAmount: tokenAmountVal } : {}),
                subtotal: subtotal,
                packStatus: config ? config.packStatus : 'NOT_APPLICABLE',
                paymentStatus: config ? config.paymentStatus : 'PAID',
                amountPaid: config ? config.amountPaid : finalTotal,
                balanceDue: balanceDueVal
            };

            const createdSale = await InventoryService.createSale(
                resolvedBuyer ? resolvedBuyer.name : customerNameToUse,
                cart,
                mode === 'RETAIL' ? selectedCustomer?.id : undefined,
                isCredit,
                '',
                finalTotal,
                undefined,
                dispatchStatus,
                paymentMode,
                'OFFICE',
                extraDetails
            );

            setLastSale({
                id: createdSale.id,
                billNumber: createdSale.billNumber,
                customerName: createdSale.customerName,
                customerPhone: effectivePhone,
                date: createdSale.date || new Date().toISOString(),
                items: [...cart],
                paymentMode: paymentMode as any,
                total: finalTotal,
                subtotal: subtotal,
                billType: extraDetails.billType,
                customerLocation: extraDetails.customerLocation,
                transportMode: extraDetails.transportMode,
                busName: extraDetails.busName,
                transportPersonNumber: extraDetails.transportPersonNumber,
                packingCharge: extraDetails.packingCharge,
                cartonCount: extraDetails.cartonCount,
                packingRatePerCarton: extraDetails.packingRatePerCarton,
                tokenAmount: extraDetails.tokenAmount,
                dispatchStatus: dispatchStatus,
                paymentStatus: extraDetails.paymentStatus,
                amountPaid: extraDetails.amountPaid,
                balanceDue: extraDetails.balanceDue,
                packStatus: extraDetails.packStatus
            });

            setCart([]);
            setCheckoutStep('NONE');
            resetCheckoutDrafts();
            setShowReceipt(true);
            await loadData();
        } catch (error: any) {
            console.error(error);
            setPosError(error.message || "Error processing sale");
        } finally {
            setIsCheckingOut(false);
        }
    };

    const initiateCheckout = () => {
        if (cart.length === 0) return;
        setPosError(null);
        if (mode === 'CASH') {
            resetCheckoutDrafts();
            setCashBillAction('COMPLETE');
            setCheckoutStep('BILL_TYPE');
            return;
        }
        processSale();
    };

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            setReceiptFile(e.target.files[0]);
        }
    };

    if (viewingHistory) {
        return (
            <BillsHistory
                sales={allSales}
                products={products}
                onRefresh={loadData}
                onClose={() => setViewingHistory(false)}
            />
        );
    }

    if ((showReceipt && lastSale) || previewBill) {
        const rawTotal = subtotal;
        const finalTotal = detailedBillActive
            ? rawTotal + (detailedBillInfo.packingCharge || 0) + (detailedBillInfo.tokenAmount || 0)
            : rawTotal;

        const renderSale = lastSale ? lastSale : {
            id: 'PREVIEW',
            customerName: mode === 'RETAIL' && selectedCustomer
                ? selectedCustomer.name
                : (detailedBillActive && detailedBillInfo.customerName.trim()
                    ? detailedBillInfo.customerName.trim()
                    : 'Walk-in Customer'),
            customerPhone: mode === 'RETAIL' && selectedCustomer
                ? selectedCustomer.phone
                : (detailedBillInfo.customerPhone || normalMemoPhone || detailedBillInfo.transportPersonNumber),
            date: new Date().toISOString(),
            paymentMode: (isQuotation ? 'QUOTATION' : (mode === 'RETAIL' ? 'CREDIT' : normalPaymentMode)) as any,
            total: finalTotal,
            subtotal: rawTotal,
            items: cart,
            billType: detailedBillActive ? ('DETAILED' as const) : ('NORMAL' as const),
            customerLocation: detailedBillInfo.customerLocation,
            transportPersonNumber: detailedBillInfo.transportPersonNumber,
            transportMode: detailedBillInfo.transportMode,
            busName: detailedBillInfo.busName,
            packingCharge: detailedBillInfo.packingCharge,
            cartonCount: detailedBillInfo.cartonCount || undefined,
            packingRatePerCarton: detailedBillInfo.packingRatePerCarton || undefined,
            tokenAmount: detailedBillInfo.tokenAmount || undefined,
            dispatchStatus: 'DELIVERED' as const
        };

        return (
            <BillModal
                sale={renderSale}
                isPreview={previewBill}
                onWhatsAppSent={async () => {
                    if (lastSale?.id && !lastSale.id.startsWith('PREVIEW')) {
                        await InventoryService.markSaleWhatsAppSent(lastSale.id);
                        await loadData();
                    }
                }}
                onClose={() => {
                    if (previewBill) {
                        setPreviewBill(false);
                        setLastSale(null);
                        setDetailedBillActive(false);
                        setIsQuotation(false);
                    } else {
                        setShowReceipt(false);
                        setLastSale(null);
                        setDetailedBillActive(false);
                        resetToStart();
                    }
                }}
            />
        );
    }

    if (stage === POSStage.MODE_SELECT) {
        return (
            <div className="h-full flex flex-col items-center justify-center bg-gray-50 p-6">
                <div className="text-center mb-8">
                    <h1 className="text-4xl font-black text-gray-900 tracking-tight">Point of Sale & Billing</h1>
                    <p className="text-gray-500 font-bold mt-1 text-base">Select sale mode or manage and reprint past bills</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full max-w-5xl">
                    <button onClick={() => handleModeSelect('CASH')} className="flex flex-col items-center justify-center p-12 bg-emerald-600 text-white rounded-3xl shadow-xl hover:bg-emerald-700 transition-all active:scale-95 group">
                        <div className="bg-white/20 p-4 rounded-full mb-4 group-hover:scale-110 transition-transform"><CheckCircle2 size={48} /></div>
                        <span className="text-3xl font-black">CASH</span>
                        <span className="text-emerald-100 font-bold mt-2">Counter Sale</span>
                    </button>
                    <button onClick={() => handleModeSelect('RETAIL')} className="flex flex-col items-center justify-center p-12 bg-blue-600 text-white rounded-3xl shadow-xl hover:bg-blue-700 transition-all active:scale-95 group">
                        <div className="bg-white/20 p-4 rounded-full mb-4 group-hover:scale-110 transition-transform"><Search size={48} /></div>
                        <span className="text-3xl font-black">RETAIL</span>
                        <span className="text-blue-100 font-bold mt-2">Daily Account</span>
                    </button>
                    <button onClick={() => (onOpenBillsHistory ? onOpenBillsHistory() : setViewingHistory(true))} className="flex flex-col items-center justify-center p-12 bg-indigo-600 text-white rounded-3xl shadow-xl hover:bg-indigo-700 transition-all active:scale-95 group">
                        <div className="bg-white/20 p-4 rounded-full mb-4 group-hover:scale-110 transition-transform"><FileText size={48} /></div>
                        <span className="text-3xl font-black">BILLS HISTORY</span>
                        <span className="text-indigo-100 font-bold mt-2">Search, View & Edit ({allSales.length})</span>
                    </button>
                </div>
            </div>
        );
    }

    if (stage === POSStage.CUSTOMER_SELECT) {
        return (
            <div className="h-full flex flex-col bg-gray-50">
                <div className="p-6 bg-white border-b border-gray-200 flex items-center gap-4">
                    <button onClick={resetToStart} className="p-3 bg-gray-100 rounded-full hover:bg-gray-200 transition-colors"><ChevronLeft size={32} className="text-gray-700" /></button>
                    <h2 className="text-3xl font-black text-gray-900">Select Retail Customer</h2>
                </div>
                <div className="p-6 flex-1 overflow-y-auto max-w-4xl w-full mx-auto">
                    <div className="relative mb-6">
                        <Search size={28} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input 
                            type="text" 
                            inputMode="search"
                            autoCapitalize="none"
                            autoCorrect="off"
                            placeholder="Search customer name..." 
                            className="w-full pl-14 pr-6 py-5 text-xl font-bold rounded-2xl border-2 border-gray-200 focus:border-blue-500 outline-none shadow-sm" 
                            value={customerSearch} 
                            onChange={(e) => setCustomerSearch(e.target.value)} 
                        />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {customers.filter(c => (c.name || '').toLowerCase().includes((customerSearch || '').toLowerCase())).map(c => (
                            <button key={c.id} onClick={() => handleCustomerSelect(c)} className="p-6 bg-white border-2 border-gray-100 hover:border-blue-500 rounded-2xl shadow-sm text-left group transition-all">
                                <div className="font-black text-2xl text-gray-900 group-hover:text-blue-600">{c.name}</div>
                                <div className="text-gray-500 font-bold mt-1">{c.phone}</div>
                            </button>
                        ))}
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="h-full flex flex-col lg:flex-row bg-gray-100 overflow-hidden">
            <div className="flex-1 flex flex-col border-r border-gray-200 z-10 bg-white">
                <div className="p-6 bg-gray-50 border-b border-gray-200 flex items-center space-x-4">
                    {step > WizardStep.CATEGORY && (
                        <button onClick={handleBack} className="p-3 bg-gray-200 rounded-full hover:bg-gray-300 transition-colors"><ChevronLeft size={32} className="text-gray-700"/></button>
                    )}
                    {step === WizardStep.CATEGORY && (
                        <button onClick={resetToStart} className="p-3 bg-red-100 rounded-full hover:bg-red-200 text-red-600 transition-colors"><X size={32}/></button>
                    )}
                    <div className="flex-1">
                        <h2 className="text-2xl font-black text-gray-800 uppercase tracking-wide">
                            {step === WizardStep.CATEGORY && '1. Select Category'}
                            {step === WizardStep.QUALITY && `2. Select Quality (${selectedCategory})`}
                            {step === WizardStep.SIZE && `3. Select Size (${selectedQuality})`}
                            {step === WizardStep.COLOUR && `4. Select Colour (${selectedSizeDisplay})`}
                            {step === WizardStep.QUANTITY && '5. Enter Quantity'}
                        </h2>
                    </div>
                    <button
                        onClick={() => (onOpenBillsHistory ? onOpenBillsHistory() : setViewingHistory(true))}
                        className="px-4 py-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-xl font-bold text-xs flex items-center gap-1.5 transition shrink-0 shadow-sm"
                        title="Search, View, and Edit Past Bills"
                    >
                        <FileText size={16} /> Bills History ({allSales.length})
                    </button>
                </div>

                <div className="flex-1 p-6 overflow-y-auto bg-gray-50/50">
                    {step === WizardStep.SIZE && (
                        <div className="flex flex-col h-full">
                            <div className="mb-6 relative">
                                <Search size={32} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                                <input 
                                    type="text" 
                                    inputMode="text"
                                    placeholder="Search Size..." 
                                    className="w-full pl-16 pr-6 py-6 text-2xl font-bold rounded-2xl border-2 border-gray-300 bg-gray-900 text-white placeholder-gray-400 focus:border-blue-500 outline-none shadow-sm" 
                                    value={sizeSearch} 
                                    onChange={(e) => setSizeSearch(e.target.value)} 
                                />
                                {sizeSearch && (<button onClick={() => setSizeSearch('')} className="absolute right-4 top-1/2 -translate-y-1/2 p-2 bg-gray-200 rounded-full"><X size={24} /></button>)}
                            </div>
                            <div className="grid grid-cols-2 md:grid-cols-3 gap-4 overflow-y-auto pb-4">
                                {filteredSizes.map(size => (
                                    <button key={size} onClick={() => handleSizeSelect(size)} className="bg-white border-2 border-gray-200 text-gray-800 p-6 rounded-2xl shadow-sm hover:border-blue-500 hover:bg-blue-50 hover:text-blue-700 transition-all active:scale-95 min-h-[120px] flex items-center justify-center text-center">
                                        <span className="text-2xl font-black">{size}</span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {step === WizardStep.CATEGORY && (
                        <div className="grid grid-cols-2 gap-6 h-full content-start">
                            {availableCategories.map(cat => {
                                const safeCat = String(cat || 'Unknown');
                                const isNull = safeCat === 'null' || safeCat === 'Unknown';
                                const displayCat = isNull ? 'Unknown' : safeCat.replace(' Envelope', '');
                                return (
                                    <button key={safeCat} onClick={() => handleCategorySelect(safeCat)} className={`${getProductColorClass('', safeCat, '')} border-b-8 p-6 rounded-3xl shadow-lg transform transition-all active:scale-95 active:border-b-0 active:translate-y-2 flex flex-col items-center justify-center min-h-[160px]`}>
                                        <span className="text-2xl lg:text-3xl font-black uppercase text-center leading-tight">{displayCat}</span>
                                        <span className="text-lg opacity-70 font-bold mt-2">Envelope</span>
                                    </button>
                                )
                            })}
                        </div>
                    )}

                    {step === WizardStep.COLOUR && (
                        <div className="grid grid-cols-2 gap-6 h-full content-start">
                            {availableColors.map(color => (
                                <button key={color} onClick={() => handleColorSelect(color)} className={`bg-${color.toLowerCase()}-100 text-${color.toLowerCase()}-900 border-${color.toLowerCase()}-300 border-b-8 p-6 rounded-3xl shadow-lg transform transition-all active:scale-95 active:border-b-0 active:translate-y-2 flex flex-col items-center justify-center min-h-[160px]`}>
                                    <span className="text-2xl lg:text-3xl font-black uppercase text-center leading-tight">{color}</span>
                                </button>
                            ))}
                        </div>
                    )}

                    {step === WizardStep.QUALITY && (
                        <div className="grid grid-cols-2 lg:grid-cols-3 gap-6 h-full content-start">
                            {availableQualities.map((qStr, idx) => (
                                <button key={idx} onClick={() => handleQualitySelect(qStr as string)} className="bg-white border-b-8 border-gray-300 p-8 rounded-3xl shadow-lg transform transition-all active:scale-95 active:border-b-0 active:translate-y-2 flex flex-col items-center justify-center min-h-[160px] hover:border-blue-400 relative">
                                    <div className="text-2xl font-black text-center text-gray-900 leading-tight mb-2">{qStr as string}</div>
                                </button>
                            ))}
                        </div>
                    )}

                    {step === WizardStep.QUANTITY && (
                        <div className="flex flex-col h-full max-w-2xl mx-auto justify-center">
                            <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-gray-200">
                                {selectedProduct && (() => {
                                    const officeStock = selectedProduct.current_stock_office || 0;
                                    const inboundStock = getInboundOfficeStock(selectedProduct.id);

                                    return (
                                        <div className="mb-6">
                                            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-4 border-b border-gray-100 gap-3">
                                                <div>
                                                    <h3 className="text-xl font-black text-gray-900 leading-tight">{selectedProduct.name}</h3>
                                                    <p className="text-xs text-gray-500 font-bold mt-0.5">{selectedProduct.size} • {selectedProduct.category}</p>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <div className={`px-3 py-1.5 rounded-xl border flex flex-col items-end ${
                                                        officeStock > 0 ? 'bg-emerald-50 border-emerald-200 text-emerald-950' : 'bg-gray-50 border-gray-200 text-gray-950'
                                                    }`}>
                                                        <span className="text-[10px] font-black uppercase tracking-wider text-gray-500">Available In Office</span>
                                                        <span className="text-base font-black font-mono leading-none mt-0.5">
                                                             {officeStock.toLocaleString()} pcs
                                                        </span>
                                                    </div>
                                                    <div className="px-3 py-1.5 rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-950 flex flex-col items-end">
                                                        <span className="text-[10px] font-black uppercase tracking-wider text-indigo-600 flex items-center gap-1">
                                                            <Truck size={12} /> Inbound (In-Transit)
                                                        </span>
                                                        <span className="text-base font-black font-mono leading-none mt-0.5">
                                                            {inboundStock.toLocaleString()} pcs
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })()}
                                <div className="text-center mb-8">
                                    <div className="text-gray-500 font-bold uppercase mb-2">Quantity (Pieces)</div>
                                    <div className="text-6xl font-black text-gray-900 tracking-tight">{qtyInput || '0'}</div>
                                </div>
                                <div className="grid grid-cols-3 gap-4 mb-8">
                                    {['1','2','3','4','5','6','7','8','9','0','00','000'].map(num => (
                                        <button key={num} onClick={() => handleNumpadPress(num)} className="bg-gray-100 hover:bg-gray-200 text-gray-900 text-3xl font-black py-6 rounded-2xl active:scale-95 transition-all">{num}</button>
                                    ))}
                                    <button onClick={() => handleNumpadPress('clear')} className="bg-red-100 hover:bg-red-200 text-red-600 text-xl font-black py-6 rounded-2xl active:scale-95 transition-all">CLR</button>
                                    <button onClick={() => handleNumpadPress('backspace')} className="bg-gray-200 hover:bg-gray-300 text-gray-700 text-xl font-black py-6 rounded-2xl active:scale-95 transition-all flex items-center justify-center col-span-2">DEL</button>
                                </div>
                                <button 
                                    onClick={handleAddToCart} 
                                    disabled={!qtyInput || parseInt(qtyInput) === 0} 
                                    className="w-full bg-blue-600 hover:bg-blue-700 text-white text-2xl font-black py-6 rounded-2xl shadow-lg active:scale-95 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                                >
                                    Add to List
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            <div className="w-full lg:w-96 bg-white flex flex-col shadow-2xl z-20">
                <div className="p-6 bg-gray-900 text-white flex justify-between items-center">
                    <div>
                        <h2 className="text-xl font-black flex items-center gap-2"><ShoppingCart size={24}/> {mode} LIST</h2>
                        <div className="text-gray-400 text-sm font-bold mt-1">
                            {mode === 'RETAIL' && selectedCustomer ? selectedCustomer.name : 'Walk-in'}
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => (onOpenBillsHistory ? onOpenBillsHistory() : setViewingHistory(true))}
                            className="bg-gray-800 hover:bg-gray-700 text-gray-300 p-2 rounded-lg font-bold text-xs border border-gray-700 transition"
                            title="Bills History"
                        >
                            <History size={16} />
                        </button>
                        <span className="bg-gray-800 text-gray-300 px-3 py-1 rounded-full font-bold text-sm border border-gray-700">{cart.length} items</span>
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gray-50">
                    {cart.length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center text-gray-400 opacity-50"><ShoppingCart size={64} strokeWidth={1} /><p className="mt-4 text-lg font-bold">List is Empty</p></div>
                    ) : (
                        cart.map(item => {
                            const prod = products.find(p => p.id === item.productId);
                            const officeStock = prod ? (prod.current_stock_office || 0) : 0;
                            const inboundStock = prod ? getInboundOfficeStock(prod.id) : 0;

                            return (
                                <div key={item.productId} className={`p-3 rounded-xl border shadow-sm flex flex-col justify-between ${getProductColorClass(item.productName, prod?.category || "")}`}>
                                    <div className="flex justify-between items-start">
                                        <div className="flex-1 pr-2">
                                            <div className="font-bold text-gray-900 text-sm leading-tight">{item.productName}</div>
                                            <div className="text-xs text-gray-500 mt-2 flex items-center gap-2">
                                                <span className="px-2 py-1 rounded font-bold bg-gray-100">
                                                    {item.quantity} pcs
                                                </span>
                                                <div className="flex items-center bg-blue-50 text-blue-800 rounded px-2 py-1 border border-blue-200">
                                                    <span className="font-bold">@ ₹</span>
                                                    <input 
                                                        type="number" 
                                                        inputMode="decimal"
                                                        pattern="[0-9]*"
                                                        className="w-16 ml-1 bg-white border border-blue-300 rounded px-1 text-center font-bold text-blue-900 focus:outline-none focus:border-blue-500" 
                                                        value={item.unitPrice === 0 ? '' : item.unitPrice}
                                                        onChange={(e) => handleUpdateItemPrice(item.productId, Number(e.target.value))} 
                                                    />
                                                    <span className="ml-1">/1k</span>
                                                </div>
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <div className="font-bold text-gray-900">₹{((item.quantity / 1000) * item.unitPrice).toFixed(2)}</div>
                                            <button onClick={() => handleRemoveItem(item.productId)} className="text-red-400 hover:text-red-600 mt-1"><Trash2 size={16} /></button>
                                        </div>
                                    </div>
                                    {/* Office & Inbound Stock indicators */}
                                    <div className="mt-2 pt-2 border-t border-gray-200/60 flex items-center justify-between text-[11px]">
                                        <span className="font-bold flex items-center gap-1 text-emerald-700">
                                            Office: {officeStock.toLocaleString()} pcs
                                        </span>
                                        <span className="text-indigo-700 font-bold flex items-center gap-1">
                                            <Truck size={12} /> Inbound: {inboundStock.toLocaleString()}
                                        </span>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>

                <div className="p-6 bg-white border-t border-gray-200">
                    {mode === 'RETAIL' && collectionRun.isPersonOut && (
                        <div className="mb-3 p-2.5 rounded-xl border border-amber-300 bg-amber-50 text-xs flex items-center gap-2.5 text-amber-950">
                            <Clock size={18} className="text-amber-700 shrink-0" />
                            <div className="flex-1">
                                <div className="font-bold">
                                    🚶‍♂️ Payment Person is Out Collecting
                                </div>
                                <div className="text-[11px] text-amber-800 mt-0.5">
                                    This sale will not be added to today's collection bill. It will be added to the next collection bill.
                                </div>
                            </div>
                        </div>
                    )}

                    {true && (
                        <div className="flex justify-between items-center mb-4">
                            <span className="text-gray-500 font-bold text-lg">Total Amount</span>
                            <span className="text-gray-900 font-mono text-3xl font-black">₹{subtotal.toFixed(2)}</span>
                        </div>
                    )}
                    
                    <div className="flex gap-3">
                        {cart.length > 0 && (
                            <>
                                <button onClick={() => {
                                    setPosError(null);
                                    if (mode === 'CASH') {
                                        resetCheckoutDrafts();
                                        setCashBillAction('PREVIEW');
                                        setCheckoutStep('BILL_TYPE');
                                    } else {
                                        setPreviewBill(true);
                                    }
                                }} className="flex-[0.8] py-4 rounded-xl font-bold text-lg border-2 border-gray-900 text-gray-900 flex items-center justify-center gap-2 hover:bg-gray-100 transition-colors shadow-sm">
                                    <Printer size={20} /> Print
                                </button>
                                
                            </>
                        )}
                        <button 
                            onClick={initiateCheckout} 
                            disabled={cart.length === 0 || isCheckingOut} 
                            className={`flex-[1.2] py-4 rounded-xl font-bold text-xl shadow-lg transition-all disabled:opacity-50 flex items-center justify-center gap-2 ${
                                mode === 'RETAIL' ? 'bg-blue-600 hover:bg-blue-700 text-white' : 
                                'bg-emerald-600 hover:bg-emerald-700 text-white'
                            }`}
                        >
                            {isCheckingOut ? 'Processing...' : mode === 'RETAIL' ? 'Add to Account' : 'Complete Sale'}
                        </button>
                    </div>
                </div>
            </div>

            {/* Step-by-Step Billing & Packing Checkout Modal */}
            {checkoutStep !== 'NONE' && (
                <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-3xl w-full max-w-xl shadow-2xl overflow-hidden border border-gray-100 animate-in zoom-in-95 duration-200">
                        {/* Header */}
                        <div className="px-6 py-5 bg-gradient-to-r from-gray-900 to-gray-800 text-white flex justify-between items-center">
                            <div>
                                <h3 className="text-xl font-black flex items-center gap-2">
                                    <Receipt className="text-emerald-400" size={22} />
                                    {cashBillAction === 'PREVIEW' ? 'Preview Invoice / Memo' : 'Complete Sale & Billing'}
                                </h3>
                                <p className="text-xs text-gray-300 mt-0.5 font-medium">
                                    Total Amount: <span className="font-bold text-white font-mono">₹{subtotal.toFixed(2)}</span> ({cart.reduce((s,i)=>s+i.quantity,0).toLocaleString()} pcs)
                                </p>
                            </div>
                            <button 
                                onClick={() => setCheckoutStep('NONE')} 
                                className="p-2 bg-white/10 hover:bg-white/20 rounded-full transition text-gray-300 hover:text-white"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        {/* Modal Body */}
                        <div className="p-6 max-h-[82vh] overflow-y-auto">
                            {posError && (
                                <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-center justify-between gap-2">
                                    <span className="flex items-center gap-2">
                                        <AlertTriangle size={15} className="shrink-0" />
                                        {posError}
                                    </span>
                                    <button onClick={() => setPosError(null)} className="text-red-500 hover:text-red-700">
                                        <X size={14} />
                                    </button>
                                </div>
                            )}

                            {/* STEP 1: BILL TYPE */}
                            {checkoutStep === 'BILL_TYPE' && (
                                <div className="space-y-4">
                                    <div className="text-center mb-6">
                                        <h4 className="text-lg font-black text-gray-900">Choose Invoice Type</h4>
                                        <p className="text-xs text-gray-500 font-medium mt-1">Select whether this is a quick counter cash memo or a detailed customer invoice</p>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        {/* Normal Memo Card */}
                                        <button
                                            onClick={() => setCheckoutStep('NORMAL_PAY')}
                                            className="p-5 border-2 border-gray-200 hover:border-blue-600 hover:bg-blue-50/50 rounded-2xl text-left transition group flex flex-col justify-between min-h-[170px] shadow-sm hover:shadow-md"
                                        >
                                            <div>
                                                <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-black mb-3 group-hover:scale-110 transition">
                                                    <FileText size={20} />
                                                </div>
                                                <h5 className="font-black text-gray-900 text-base">Normal Memo</h5>
                                                <p className="text-xs text-gray-500 mt-1 font-medium leading-relaxed">
                                                    Quick cash counter memo handed directly to customer.
                                                </p>
                                            </div>
                                            <div className="mt-4 pt-3 border-t border-gray-100 text-[11px] font-bold text-blue-600 flex items-center justify-between">
                                                <span>No Packing Order</span>
                                                <span>→</span>
                                            </div>
                                        </button>

                                        {/* Detailed Bill Card */}
                                        <button
                                            onClick={() => setCheckoutStep('DETAILED_FORM')}
                                            className="p-5 border-2 border-indigo-200 hover:border-indigo-600 hover:bg-indigo-50/50 rounded-2xl text-left transition group flex flex-col justify-between min-h-[170px] shadow-sm hover:shadow-md bg-indigo-50/20"
                                        >
                                            <div>
                                                <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center font-black mb-3 group-hover:scale-110 transition">
                                                    <Building2 size={20} />
                                                </div>
                                                <h5 className="font-black text-gray-900 text-base">Detailed Bill</h5>
                                                <p className="text-xs text-gray-500 mt-1 font-medium leading-relaxed">
                                                    Customer name, location, transport details, and payment/packing tracking.
                                                </p>
                                            </div>
                                            <div className="mt-4 pt-3 border-t border-indigo-100 text-[11px] font-bold text-indigo-600 flex items-center justify-between">
                                                <span>Pay Now / Later</span>
                                                <span>→</span>
                                            </div>
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* STEP 2A: NORMAL MEMO PAYMENT */}
                            {checkoutStep === 'NORMAL_PAY' && (
                                <div className="space-y-5">
                                    <div>
                                        <span className="text-[11px] font-black uppercase text-blue-600 tracking-wider">Normal Counter Memo</span>
                                        <h4 className="text-lg font-black text-gray-900">Select Payment Mode</h4>
                                        <p className="text-xs text-gray-500 font-medium mt-0.5">
                                            Total: <strong className="text-gray-900 font-mono">₹{subtotal.toFixed(2)}</strong> (Handed at counter, no packing orders)
                                        </p>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div className="relative">
                                            <label className="block text-xs font-bold text-gray-600 mb-1">Customer / Party Name (Optional)</label>
                                            <input
                                                type="text"
                                                value={normalMemoName}
                                                onFocus={() => {
                                                    setNormalDropdownOpen(true);
                                                    setNormalHighlightIdx(0);
                                                }}
                                                onBlur={() => setTimeout(() => setNormalDropdownOpen(false), 180)}
                                                onChange={e => {
                                                    const val = e.target.value;
                                                    setNormalMemoName(val);
                                                    setSelectedBuyerId(undefined);
                                                    setBuyerAutoFilledNotice(null);
                                                    setNormalDropdownOpen(true);
                                                    setNormalHighlightIdx(0);
                                                }}
                                                onKeyDown={e => {
                                                    if (!normalDropdownOpen || normalMatchedBuyers.length === 0) return;
                                                    if (e.key === 'ArrowDown') {
                                                        e.preventDefault();
                                                        setNormalHighlightIdx(i => (i + 1) % normalMatchedBuyers.length);
                                                    } else if (e.key === 'ArrowUp') {
                                                        e.preventDefault();
                                                        setNormalHighlightIdx(i => (i - 1 + normalMatchedBuyers.length) % normalMatchedBuyers.length);
                                                    } else if (e.key === 'Enter') {
                                                        const chosen = normalMatchedBuyers[normalHighlightIdx];
                                                        if (chosen) {
                                                            e.preventDefault();
                                                            handleSelectBuyerForNormal(chosen);
                                                        }
                                                    } else if (e.key === 'Escape') {
                                                        setNormalDropdownOpen(false);
                                                    }
                                                }}
                                                placeholder="Counter Cash or type party name..."
                                                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-300 rounded-xl text-sm font-bold focus:bg-white focus:border-blue-500 outline-none"
                                            />
                                            {normalDropdownOpen && normalMatchedBuyers.length > 0 && (
                                                <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-gray-200 rounded-xl shadow-2xl z-40 max-h-56 overflow-y-auto divide-y divide-gray-100">
                                                    {normalMatchedBuyers.map((summary, idx) => {
                                                        const b = summary.buyer;
                                                        const isHighlighted = idx === normalHighlightIdx;
                                                        return (
                                                            <button
                                                                key={b.id}
                                                                type="button"
                                                                onMouseDown={ev => {
                                                                    ev.preventDefault();
                                                                    handleSelectBuyerForNormal(summary);
                                                                }}
                                                                className={`w-full px-3 py-2.5 text-left transition flex items-center justify-between gap-2 ${
                                                                    isHighlighted ? 'bg-blue-50' : 'hover:bg-gray-50'
                                                                }`}
                                                            >
                                                                <div className="min-w-0">
                                                                    <div className="text-xs font-black text-gray-900 truncate">{b.name}</div>
                                                                    <div className="text-[11px] text-gray-500 truncate">
                                                                        {[b.location, b.phone].filter(Boolean).join(' • ') || 'Saved buyer'}
                                                                    </div>
                                                                </div>
                                                                {summary.netDue > 0 ? (
                                                                    <span className="text-[10px] font-black text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded shrink-0">
                                                                        Due ₹{summary.netDue.toLocaleString('en-IN')}
                                                                    </span>
                                                                ) : (
                                                                    <span className="text-[10px] font-bold text-blue-600 shrink-0">Select →</span>
                                                                )}
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            )}
                                            {normalMemoName.trim() && (
                                                <div className="mt-1 text-[11px] font-bold flex items-center gap-1">
                                                    {exactMatchedNormalBuyer ? (
                                                        <span className="text-emerald-700 flex items-center gap-1">
                                                            <UserCheck size={12} /> Existing buyer matched
                                                        </span>
                                                    ) : (
                                                        <span className="text-indigo-700 flex items-center gap-1">
                                                            <UserPlus size={12} /> Will save as new buyer in Bills & Due Tracker
                                                        </span>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold text-gray-600 mb-1">WhatsApp Phone (Optional)</label>
                                            <input
                                                type="tel"
                                                value={normalMemoPhone}
                                                onChange={e => setNormalMemoPhone(e.target.value)}
                                                placeholder="For sending Cash Voucher image"
                                                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-300 rounded-xl text-sm font-bold font-mono focus:bg-white focus:border-blue-500 outline-none"
                                            />
                                        </div>
                                    </div>

                                    <div ref={normalPaymentRef} className="grid grid-cols-2 gap-3">
                                        <button
                                            type="button"
                                            onClick={() => setNormalPaymentMode('CASH')}
                                            className={`p-4 rounded-xl border-2 text-left transition ${
                                                normalPaymentMode === 'CASH'
                                                    ? 'border-emerald-600 bg-emerald-50 text-emerald-950'
                                                    : 'border-gray-200 hover:border-gray-300 text-gray-700'
                                            }`}
                                        >
                                            <div className="font-black text-sm">💵 Cash</div>
                                            <p className="text-[11px] text-gray-500 mt-1 font-medium leading-tight">
                                                Received in physical cash drawer & cashbook
                                            </p>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => setNormalPaymentMode('UPI')}
                                            className={`p-4 rounded-xl border-2 text-left transition ${
                                                normalPaymentMode === 'UPI'
                                                    ? 'border-blue-600 bg-blue-50 text-blue-950'
                                                    : 'border-gray-200 hover:border-gray-300 text-gray-700'
                                            }`}
                                        >
                                            <div className="font-black text-sm">📱 UPI / Online</div>
                                            <p className="text-[11px] text-gray-500 mt-1 font-medium leading-tight">
                                                Online transfer. Recorded as sale, NOT in cash drawer
                                            </p>
                                        </button>
                                    </div>

                                    <div className="flex gap-3 pt-3 border-t border-gray-100">
                                        <button
                                            onClick={() => setCheckoutStep('BILL_TYPE')}
                                            className="px-4 py-3 border border-gray-300 rounded-xl text-xs font-bold text-gray-600 hover:bg-gray-100 transition"
                                        >
                                            Back
                                        </button>
                                        <button
                                            onClick={() => {
                                                const resolvedName = normalMemoName.trim() || 'Counter Cash';
                                                const matchedId = selectedBuyerId || exactMatchedNormalBuyer?.buyer.id;
                                                if (cashBillAction === 'PREVIEW') {
                                                    setLastSale({
                                                        id: 'PREVIEW-' + Date.now(),
                                                        customerName: resolvedName,
                                                        customerPhone: normalMemoPhone.trim() || undefined,
                                                        date: new Date().toISOString(),
                                                        items: [...cart],
                                                        paymentMode: normalPaymentMode,
                                                        total: subtotal,
                                                        subtotal: subtotal,
                                                        billType: 'NORMAL',
                                                        dispatchStatus: 'DELIVERED',
                                                        paymentStatus: 'PAID',
                                                        amountPaid: subtotal,
                                                        balanceDue: 0,
                                                        packStatus: 'NOT_APPLICABLE'
                                                    });
                                                    setCheckoutStep('NONE');
                                                    setPreviewBill(true);
                                                } else {
                                                    processSale({
                                                        billType: 'NORMAL',
                                                        buyerId: matchedId,
                                                        customerName: resolvedName,
                                                        customerPhone: normalMemoPhone.trim() || undefined,
                                                        paymentMode: normalPaymentMode,
                                                        dispatchStatus: 'DELIVERED',
                                                        packStatus: 'NOT_APPLICABLE',
                                                        paymentStatus: 'PAID',
                                                        amountPaid: subtotal,
                                                        balanceDue: 0
                                                    });
                                                }
                                            }}
                                            className="flex-1 py-3 bg-gray-900 hover:bg-black text-white font-black rounded-xl text-sm transition shadow-lg flex items-center justify-center gap-2"
                                        >
                                            {cashBillAction === 'PREVIEW' ? 'Preview Normal Memo' : `Complete Normal Memo (₹${subtotal.toFixed(2)})`}
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* STEP 2B: DETAILED BILL FORM */}
                            {checkoutStep === 'DETAILED_FORM' && (
                                <div className="space-y-4">
                                    <div className="flex justify-between items-start">
                                        <div>
                                            <span className="text-[11px] font-black uppercase text-indigo-600 tracking-wider">Detailed Customer Invoice</span>
                                            <h4 className="text-lg font-black text-gray-900">Customer & Delivery Info</h4>
                                        </div>
                                        <span className="text-xs font-mono font-black text-gray-900 bg-gray-100 px-2 py-1 rounded">
                                            Items: ₹{subtotal.toFixed(2)}
                                        </span>
                                    </div>

                                    <div className="space-y-3">
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            <div className="relative sm:col-span-2">
                                                <label className="block text-xs font-black text-gray-700 mb-1">
                                                    Customer / Party Name <span className="text-red-500">*</span>
                                                    <span className="ml-2 text-[11px] font-semibold text-gray-400">
                                                        (Type to match saved buyers — click to auto-fill & continue)
                                                    </span>
                                                </label>
                                                <div className="relative">
                                                    <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                                                    <input
                                                        type="text"
                                                        required
                                                        autoFocus
                                                        value={detailedBillInfo.customerName}
                                                        onFocus={() => {
                                                            setDetailedDropdownOpen(true);
                                                            setDetailedHighlightIdx(0);
                                                        }}
                                                        onBlur={() => setTimeout(() => setDetailedDropdownOpen(false), 180)}
                                                        onChange={e => {
                                                            const val = e.target.value;
                                                            setDetailedBillInfo({ ...detailedBillInfo, customerName: val });
                                                            setSelectedBuyerId(undefined);
                                                            setBuyerAutoFilledNotice(null);
                                                            setDetailedDropdownOpen(true);
                                                            setDetailedHighlightIdx(0);
                                                        }}
                                                        onKeyDown={e => {
                                                            if (!detailedDropdownOpen || detailedMatchedBuyers.length === 0) return;
                                                            if (e.key === 'ArrowDown') {
                                                                e.preventDefault();
                                                                setDetailedHighlightIdx(i => (i + 1) % detailedMatchedBuyers.length);
                                                            } else if (e.key === 'ArrowUp') {
                                                                e.preventDefault();
                                                                setDetailedHighlightIdx(i => (i - 1 + detailedMatchedBuyers.length) % detailedMatchedBuyers.length);
                                                            } else if (e.key === 'Enter') {
                                                                const chosen = detailedMatchedBuyers[detailedHighlightIdx];
                                                                if (chosen) {
                                                                    e.preventDefault();
                                                                    handleSelectBuyerForDetailed(chosen);
                                                                }
                                                            } else if (e.key === 'Escape') {
                                                                setDetailedDropdownOpen(false);
                                                            }
                                                        }}
                                                        placeholder="Search saved party or type new buyer name..."
                                                        className="w-full pl-10 pr-8 py-2.5 bg-gray-50 border-2 border-gray-300 rounded-xl text-sm font-bold focus:bg-white focus:border-indigo-500 outline-none"
                                                    />
                                                    {detailedBillInfo.customerName && (
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setDetailedBillInfo({ ...detailedBillInfo, customerName: '' });
                                                                setSelectedBuyerId(undefined);
                                                                setBuyerAutoFilledNotice(null);
                                                                setDetailedDropdownOpen(true);
                                                            }}
                                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 p-1"
                                                        >
                                                            <X size={14} />
                                                        </button>
                                                    )}
                                                </div>

                                                {detailedDropdownOpen && detailedMatchedBuyers.length > 0 && (
                                                    <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-indigo-200 rounded-2xl shadow-2xl z-40 max-h-60 overflow-y-auto divide-y divide-gray-100">
                                                        <div className="px-3.5 py-1.5 bg-indigo-50/70 text-[10px] font-black uppercase tracking-wider text-indigo-700 flex items-center justify-between">
                                                            <span>Saved Buyers ({detailedMatchedBuyers.length})</span>
                                                            <span>Click to fill info & move to next step</span>
                                                        </div>
                                                        {detailedMatchedBuyers.map((summary, idx) => {
                                                            const b = summary.buyer;
                                                            const isHighlighted = idx === detailedHighlightIdx;
                                                            const transportLabel =
                                                                b.transportMode === 'BUS'
                                                                    ? `Bus: ${b.busName || 'Bus'}`
                                                                    : b.transportMode === 'TRANSPORT'
                                                                    ? `Transport: ${b.busName || 'Agency'}`
                                                                    : '';
                                                            return (
                                                                <button
                                                                    key={b.id}
                                                                    type="button"
                                                                    onMouseDown={ev => {
                                                                        ev.preventDefault();
                                                                        handleSelectBuyerForDetailed(summary);
                                                                    }}
                                                                    className={`w-full px-3.5 py-2.5 text-left transition flex items-center justify-between gap-3 ${
                                                                        isHighlighted ? 'bg-indigo-50' : 'hover:bg-gray-50'
                                                                    }`}
                                                                >
                                                                    <div className="min-w-0 flex-1">
                                                                        <div className="text-sm font-black text-gray-900 truncate">{b.name}</div>
                                                                        <div className="text-[11px] text-gray-500 font-medium flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-0.5">
                                                                            {b.location && (
                                                                                <span className="flex items-center gap-1">
                                                                                    <MapPin size={11} className="text-gray-400" />
                                                                                    {b.location}
                                                                                </span>
                                                                            )}
                                                                            {b.phone && (
                                                                                <span className="flex items-center gap-1 font-mono">
                                                                                    <Phone size={11} className="text-gray-400" />
                                                                                    {b.phone}
                                                                                </span>
                                                                            )}
                                                                            {transportLabel && (
                                                                                <span className="flex items-center gap-1 text-indigo-600 font-bold">
                                                                                    <Truck size={11} />
                                                                                    {transportLabel}
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                    <div className="text-right shrink-0">
                                                                        {summary.netDue > 0 ? (
                                                                            <span className="inline-block text-[11px] font-black text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-lg">
                                                                                Due ₹{summary.netDue.toLocaleString('en-IN')}
                                                                            </span>
                                                                        ) : (
                                                                            <span className="inline-block text-[11px] font-bold text-indigo-600">
                                                                                Fill & Next →
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                )}

                                                {detailedBillInfo.customerName.trim() && (
                                                    <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] font-bold">
                                                        {exactMatchedDetailedBuyer ? (
                                                            <div className="flex items-center gap-2 text-emerald-700">
                                                                <span className="flex items-center gap-1">
                                                                    <UserCheck size={13} />
                                                                    Existing buyer matched ({exactMatchedDetailedBuyer.buyer.name})
                                                                </span>
                                                                {!selectedBuyerId && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleSelectBuyerForDetailed(exactMatchedDetailedBuyer)}
                                                                        className="px-2 py-0.5 bg-emerald-600 text-white rounded text-[10px] font-black hover:bg-emerald-700"
                                                                    >
                                                                        Fill Info & Next →
                                                                    </button>
                                                                )}
                                                            </div>
                                                        ) : (
                                                            <span className="text-indigo-700 flex items-center gap-1">
                                                                <UserPlus size={13} />
                                                                New party — enter details below; will be added as a new buyer when bill completes
                                                            </span>
                                                        )}
                                                    </div>
                                                )}
                                            </div>

                                            <div>
                                                <label className="block text-xs font-bold text-gray-600 mb-1">Customer WhatsApp Phone (Optional)</label>
                                                <input
                                                    type="tel"
                                                    value={detailedBillInfo.customerPhone}
                                                    onChange={e => setDetailedBillInfo({ ...detailedBillInfo, customerPhone: e.target.value })}
                                                    placeholder="10-digit WhatsApp number"
                                                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-300 rounded-xl text-sm font-bold font-mono focus:bg-white focus:border-indigo-500 outline-none"
                                                />
                                            </div>

                                            <div>
                                                <label className="block text-xs font-bold text-gray-600 mb-1">Customer Location / City</label>
                                                <input
                                                    type="text"
                                                    value={detailedBillInfo.customerLocation}
                                                    onChange={e => setDetailedBillInfo({ ...detailedBillInfo, customerLocation: e.target.value })}
                                                    placeholder="City / Town (e.g. Surat)"
                                                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-300 rounded-xl text-sm font-bold focus:bg-white focus:border-indigo-500 outline-none"
                                                />
                                            </div>
                                        </div>

                                        <div>
                                            <label className="block text-xs font-bold text-gray-600 mb-1">Transport Mode</label>
                                            <select
                                                value={detailedBillInfo.transportMode}
                                                onChange={e => {
                                                    const nextMode = e.target.value as 'NONE' | 'BUS' | 'TRANSPORT';
                                                    const nextRate = getDefaultCartonRate(nextMode);
                                                    const cartons = detailedBillInfo.cartonCount || 0;
                                                    const nextPacking = cartons > 0 ? cartons * nextRate : (nextMode === 'NONE' && cartons === 0 ? 0 : detailedBillInfo.packingCharge);
                                                    setDetailedBillInfo({
                                                        ...detailedBillInfo,
                                                        transportMode: nextMode,
                                                        packingRatePerCarton: nextRate,
                                                        packingCharge: nextPacking
                                                    });
                                                }}
                                                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-300 rounded-xl text-sm font-bold focus:bg-white focus:border-indigo-500 outline-none"
                                            >
                                                <option value="NONE">Hand Delivery / None (₹0/ctn)</option>
                                                <option value="TRANSPORT">Transport Agency (₹150/ctn)</option>
                                                <option value="BUS">Bus Transport (₹250/ctn)</option>
                                            </select>
                                        </div>

                                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-amber-50/50 border border-amber-200/80 p-3 rounded-xl">
                                            <div>
                                                <label className="block text-[11px] font-black text-gray-700 mb-1">Total Cartons</label>
                                                <input
                                                    type="number"
                                                    inputMode="numeric"
                                                    min="0"
                                                    step="1"
                                                    value={detailedBillInfo.cartonCount || ''}
                                                    onChange={e => {
                                                        const cartons = Math.max(0, Math.round(Number(e.target.value) || 0));
                                                        const rate = detailedBillInfo.packingRatePerCarton || getDefaultCartonRate(detailedBillInfo.transportMode);
                                                        setDetailedBillInfo({
                                                            ...detailedBillInfo,
                                                            cartonCount: cartons,
                                                            packingRatePerCarton: rate,
                                                            packingCharge: cartons > 0 ? cartons * rate : 0
                                                        });
                                                    }}
                                                    placeholder="0"
                                                    className="w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-sm font-black font-mono focus:border-indigo-500 outline-none"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-[11px] font-black text-gray-700 mb-1">P&F Rate / Ctn (₹)</label>
                                                <input
                                                    type="number"
                                                    inputMode="decimal"
                                                    min="0"
                                                    value={detailedBillInfo.packingRatePerCarton || ''}
                                                    onChange={e => {
                                                        const rate = Math.max(0, Number(e.target.value) || 0);
                                                        const cartons = detailedBillInfo.cartonCount || 0;
                                                        setDetailedBillInfo({
                                                            ...detailedBillInfo,
                                                            packingRatePerCarton: rate,
                                                            packingCharge: cartons > 0 ? cartons * rate : detailedBillInfo.packingCharge
                                                        });
                                                    }}
                                                    placeholder={String(getDefaultCartonRate(detailedBillInfo.transportMode))}
                                                    className="w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-sm font-bold font-mono focus:border-indigo-500 outline-none"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-[11px] font-black text-gray-700 mb-1">Packing & Fwd (₹)</label>
                                                <input
                                                    type="number"
                                                    inputMode="decimal"
                                                    min="0"
                                                    value={detailedBillInfo.packingCharge || ''}
                                                    onChange={e => setDetailedBillInfo({ ...detailedBillInfo, packingCharge: Math.max(0, Number(e.target.value) || 0) })}
                                                    placeholder="0"
                                                    className="w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-sm font-black font-mono text-indigo-900 focus:border-indigo-500 outline-none"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-[11px] font-black text-gray-700 mb-1">Token Charge (₹ Opt.)</label>
                                                <input
                                                    type="number"
                                                    inputMode="decimal"
                                                    min="0"
                                                    value={detailedBillInfo.tokenAmount || ''}
                                                    onChange={e => setDetailedBillInfo({ ...detailedBillInfo, tokenAmount: Math.max(0, Number(e.target.value) || 0) })}
                                                    placeholder="0"
                                                    className="w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-sm font-bold font-mono focus:border-indigo-500 outline-none"
                                                />
                                            </div>
                                        </div>

                                        {detailedBillInfo.transportMode !== 'NONE' && (
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-indigo-50/50 p-3 rounded-xl border border-indigo-100">
                                                <div>
                                                    <label className="block text-[11px] font-bold text-indigo-900 mb-1">
                                                        {detailedBillInfo.transportMode === 'BUS' ? 'Bus Name' : 'Transport Name'}
                                                    </label>
                                                    <input
                                                        type="text"
                                                        value={detailedBillInfo.busName}
                                                        onChange={e => setDetailedBillInfo({ ...detailedBillInfo, busName: e.target.value })}
                                                        placeholder={detailedBillInfo.transportMode === 'BUS' ? 'e.g. Gujarat Travels' : 'e.g. Patel Roadways'}
                                                        className="w-full px-3 py-2 bg-white border border-indigo-200 rounded-lg text-xs font-bold outline-none"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-[11px] font-bold text-indigo-900 mb-1">Contact Phone</label>
                                                    <input
                                                        type="tel"
                                                        inputMode="tel"
                                                        value={detailedBillInfo.transportPersonNumber}
                                                        onChange={e => setDetailedBillInfo({ ...detailedBillInfo, transportPersonNumber: e.target.value })}
                                                        placeholder="Driver / Agency Phone"
                                                        className="w-full px-3 py-2 bg-white border border-indigo-200 rounded-lg text-xs font-bold outline-none"
                                                    />
                                                </div>
                                            </div>
                                        )}

                                        <div className="flex flex-wrap justify-between items-center gap-2 bg-gray-100 px-4 py-2.5 rounded-xl text-xs font-bold text-gray-700">
                                            <div>
                                                <span>Grand Total (Items + P&amp;F + Token):</span>
                                                {(detailedBillInfo.cartonCount > 0 || detailedBillInfo.tokenAmount > 0) && (
                                                    <span className="ml-2 text-[11px] text-indigo-700 font-black">
                                                        {detailedBillInfo.cartonCount > 0 ? `${detailedBillInfo.cartonCount} Ctns` : ''}
                                                        {detailedBillInfo.cartonCount > 0 && detailedBillInfo.tokenAmount > 0 ? ' • ' : ''}
                                                        {detailedBillInfo.tokenAmount > 0 ? `Token ₹${detailedBillInfo.tokenAmount}` : ''}
                                                    </span>
                                                )}
                                            </div>
                                            <span className="text-base font-black font-mono text-indigo-900">
                                                ₹{(subtotal + (detailedBillInfo.packingCharge || 0) + (detailedBillInfo.tokenAmount || 0)).toFixed(2)}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="flex gap-3 pt-3 border-t border-gray-100">
                                        <button
                                            onClick={() => setCheckoutStep('BILL_TYPE')}
                                            className="px-4 py-3 border border-gray-300 rounded-xl text-xs font-bold text-gray-600 hover:bg-gray-100 transition"
                                        >
                                            Back
                                        </button>
                                        <button
                                            disabled={!detailedBillInfo.customerName.trim()}
                                            onClick={() => {
                                                if (cashBillAction === 'PREVIEW') {
                                                    const grandTotal = subtotal + (detailedBillInfo.packingCharge || 0) + (detailedBillInfo.tokenAmount || 0);
                                                    setLastSale({
                                                        id: 'PREVIEW-' + Date.now(),
                                                        customerName: detailedBillInfo.customerName.trim(),
                                                        customerPhone: detailedBillInfo.customerPhone.trim() || detailedBillInfo.transportPersonNumber || undefined,
                                                        date: new Date().toISOString(),
                                                        items: [...cart],
                                                        paymentMode: 'CASH',
                                                        total: grandTotal,
                                                        subtotal: subtotal,
                                                        billType: 'DETAILED',
                                                        customerLocation: detailedBillInfo.customerLocation,
                                                        transportMode: detailedBillInfo.transportMode,
                                                        busName: detailedBillInfo.busName,
                                                        transportPersonNumber: detailedBillInfo.transportPersonNumber,
                                                        packingCharge: detailedBillInfo.packingCharge || 0,
                                                        cartonCount: detailedBillInfo.cartonCount || undefined,
                                                        packingRatePerCarton: detailedBillInfo.packingRatePerCarton || undefined,
                                                        tokenAmount: detailedBillInfo.tokenAmount || undefined,
                                                        dispatchStatus: 'PENDING',
                                                        paymentStatus: 'PAID',
                                                        amountPaid: grandTotal,
                                                        balanceDue: 0
                                                    });
                                                    setCheckoutStep('NONE');
                                                    setPreviewBill(true);
                                                } else {
                                                    setCheckoutStep('DETAILED_PAY_CHOICE');
                                                }
                                            }}
                                            className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-black rounded-xl text-sm transition shadow-lg flex items-center justify-center gap-2"
                                        >
                                            Continue to Payment & Packing →
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* STEP 3B: DETAILED BILL - PAY NOW OR PAY LATER */}
                            {checkoutStep === 'DETAILED_PAY_CHOICE' && (
                                <div className="space-y-4">
                                    <div className="text-center mb-2">
                                        <span className="text-[11px] font-black uppercase text-indigo-600 tracking-wider">Payment Timing</span>
                                        <h4 className="text-lg font-black text-gray-900">
                                            {detailedBillInfo.customerName} (₹{(subtotal + (detailedBillInfo.packingCharge || 0) + (detailedBillInfo.tokenAmount || 0)).toFixed(2)})
                                        </h4>
                                        <p className="text-xs text-gray-500 font-medium mt-0.5">Is the customer paying now or paying later?</p>
                                    </div>

                                    {/* Auto-filled saved buyer summary + quick cartons / P&F / token adjustment */}
                                    <div className="bg-indigo-50/60 border border-indigo-200 rounded-2xl p-3 text-xs space-y-2.5">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-gray-700 font-bold">
                                                {buyerAutoFilledNotice && (
                                                    <span className="text-emerald-700 font-black flex items-center gap-1">
                                                        <UserCheck size={13} /> Saved Info Filled
                                                    </span>
                                                )}
                                                {detailedBillInfo.customerLocation && (
                                                    <span className="flex items-center gap-1">
                                                        <MapPin size={12} className="text-indigo-600" /> {detailedBillInfo.customerLocation}
                                                    </span>
                                                )}
                                                {detailedBillInfo.customerPhone && (
                                                    <span className="flex items-center gap-1 font-mono">
                                                        <Phone size={12} className="text-indigo-600" /> {detailedBillInfo.customerPhone}
                                                    </span>
                                                )}
                                                {detailedBillInfo.transportMode !== 'NONE' && (
                                                    <span className="flex items-center gap-1 text-indigo-800">
                                                        <Truck size={12} /> {detailedBillInfo.busName || detailedBillInfo.transportMode}
                                                    </span>
                                                )}
                                            </div>
                                            {exactMatchedDetailedBuyer && exactMatchedDetailedBuyer.netDue > 0 && (
                                                <span className="text-[11px] font-black text-amber-800 bg-amber-100 px-2 py-0.5 rounded">
                                                    Prev Due: ₹{exactMatchedDetailedBuyer.netDue.toLocaleString('en-IN')}
                                                </span>
                                            )}
                                        </div>
                                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-indigo-200/60">
                                            <div>
                                                <label className="block text-[10px] font-black text-indigo-950 mb-0.5">Cartons</label>
                                                <input
                                                    type="number"
                                                    inputMode="numeric"
                                                    min="0"
                                                    step="1"
                                                    value={detailedBillInfo.cartonCount || ''}
                                                    onChange={e => {
                                                        const cartons = Math.max(0, Math.round(Number(e.target.value) || 0));
                                                        const rate = detailedBillInfo.packingRatePerCarton || getDefaultCartonRate(detailedBillInfo.transportMode);
                                                        setDetailedBillInfo({
                                                            ...detailedBillInfo,
                                                            cartonCount: cartons,
                                                            packingRatePerCarton: rate,
                                                            packingCharge: cartons > 0 ? cartons * rate : 0
                                                        });
                                                    }}
                                                    placeholder="0"
                                                    className="w-full px-2 py-1 bg-white border border-indigo-300 rounded-lg text-xs font-black font-mono text-right outline-none focus:border-indigo-600"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-black text-indigo-950 mb-0.5">Rate/Ctn (₹)</label>
                                                <input
                                                    type="number"
                                                    inputMode="decimal"
                                                    min="0"
                                                    value={detailedBillInfo.packingRatePerCarton || ''}
                                                    onChange={e => {
                                                        const rate = Math.max(0, Number(e.target.value) || 0);
                                                        const cartons = detailedBillInfo.cartonCount || 0;
                                                        setDetailedBillInfo({
                                                            ...detailedBillInfo,
                                                            packingRatePerCarton: rate,
                                                            packingCharge: cartons > 0 ? cartons * rate : detailedBillInfo.packingCharge
                                                        });
                                                    }}
                                                    placeholder={String(getDefaultCartonRate(detailedBillInfo.transportMode))}
                                                    className="w-full px-2 py-1 bg-white border border-indigo-300 rounded-lg text-xs font-bold font-mono text-right outline-none focus:border-indigo-600"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-black text-indigo-950 mb-0.5">P&amp;F Charge (₹)</label>
                                                <input
                                                    type="number"
                                                    inputMode="decimal"
                                                    min="0"
                                                    value={detailedBillInfo.packingCharge || ''}
                                                    onChange={e => setDetailedBillInfo({ ...detailedBillInfo, packingCharge: Math.max(0, Number(e.target.value) || 0) })}
                                                    placeholder="0"
                                                    className="w-full px-2 py-1 bg-white border border-indigo-300 rounded-lg text-xs font-black font-mono text-right outline-none focus:border-indigo-600"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-black text-indigo-950 mb-0.5">Token (₹ Opt.)</label>
                                                <input
                                                    type="number"
                                                    inputMode="decimal"
                                                    min="0"
                                                    value={detailedBillInfo.tokenAmount || ''}
                                                    onChange={e => setDetailedBillInfo({ ...detailedBillInfo, tokenAmount: Math.max(0, Number(e.target.value) || 0) })}
                                                    placeholder="0"
                                                    className="w-full px-2 py-1 bg-white border border-indigo-300 rounded-lg text-xs font-bold font-mono text-right outline-none focus:border-indigo-600"
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <button
                                            onClick={() => setCheckoutStep('DETAILED_PAY_NOW_METHOD')}
                                            className="p-5 border-2 border-emerald-200 hover:border-emerald-600 bg-emerald-50/40 rounded-2xl text-left transition group flex flex-col justify-between min-h-[160px] shadow-sm hover:shadow-md"
                                        >
                                            <div>
                                                <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-black mb-3 group-hover:scale-110 transition">
                                                    <CheckCircle2 size={22} />
                                                </div>
                                                <h5 className="font-black text-gray-900 text-base">Pay Now</h5>
                                                <p className="text-xs text-gray-500 mt-1 font-medium leading-relaxed">
                                                    Cash or UPI received now. Automatically added to Packing Orders to get packed.
                                                </p>
                                            </div>
                                            <div className="mt-4 pt-3 border-t border-emerald-100 text-[11px] font-bold text-emerald-700 flex items-center justify-between">
                                                <span>Added to Packing Orders</span>
                                                <span>→</span>
                                            </div>
                                        </button>

                                        <button
                                            onClick={() => setCheckoutStep('DETAILED_PAY_LATER_PACKING')}
                                            className="p-5 border-2 border-amber-200 hover:border-amber-600 bg-amber-50/40 rounded-2xl text-left transition group flex flex-col justify-between min-h-[160px] shadow-sm hover:shadow-md"
                                        >
                                            <div>
                                                <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center font-black mb-3 group-hover:scale-110 transition">
                                                    <Clock size={22} />
                                                </div>
                                                <h5 className="font-black text-gray-900 text-base">Pay Later</h5>
                                                <p className="text-xs text-gray-500 mt-1 font-medium leading-relaxed">
                                                    Payment is pending. Choose to Pack Now or Pack Later when payment is received.
                                                </p>
                                            </div>
                                            <div className="mt-4 pt-3 border-t border-amber-100 text-[11px] font-bold text-amber-700 flex items-center justify-between">
                                                <span>Choose Packing Mode</span>
                                                <span>→</span>
                                            </div>
                                        </button>
                                    </div>

                                    <div className="pt-3 border-t border-gray-100">
                                        <button
                                            onClick={() => setCheckoutStep('DETAILED_FORM')}
                                            className="px-4 py-2 text-xs font-bold text-gray-500 hover:text-gray-900 transition"
                                        >
                                            ← Back to Customer Details
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* STEP 4B-1: PAY NOW METHOD */}
                            {checkoutStep === 'DETAILED_PAY_NOW_METHOD' && (
                                <div className="space-y-4">
                                    <div>
                                        <span className="text-[11px] font-black uppercase text-emerald-600 tracking-wider">Pay Now</span>
                                        <h4 className="text-lg font-black text-gray-900">Select Payment Method</h4>
                                        <p className="text-xs text-gray-500 font-medium">
                                            Total to receive: <strong className="text-emerald-700 font-mono">₹{(subtotal + (detailedBillInfo.packingCharge || 0) + (detailedBillInfo.tokenAmount || 0)).toFixed(2)}</strong>
                                        </p>
                                    </div>

                                    <div className="grid grid-cols-2 gap-3">
                                        <button
                                            type="button"
                                            onClick={() => setDetailedPayNowMode('CASH')}
                                            className={`p-4 rounded-xl border-2 text-left transition ${
                                                detailedPayNowMode === 'CASH'
                                                    ? 'border-emerald-600 bg-emerald-50 text-emerald-950'
                                                    : 'border-gray-200 hover:border-gray-300 text-gray-700'
                                            }`}
                                        >
                                            <div className="font-black text-sm">💵 Cash</div>
                                            <p className="text-[11px] text-gray-500 mt-1 font-medium leading-tight">
                                                Adds to physical drawer cashbook
                                            </p>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => setDetailedPayNowMode('UPI')}
                                            className={`p-4 rounded-xl border-2 text-left transition ${
                                                detailedPayNowMode === 'UPI'
                                                    ? 'border-blue-600 bg-blue-50 text-blue-950'
                                                    : 'border-gray-200 hover:border-gray-300 text-gray-700'
                                            }`}
                                        >
                                            <div className="font-black text-sm">📱 UPI / Online</div>
                                            <p className="text-[11px] text-gray-500 mt-1 font-medium leading-tight">
                                                Online transfer, not in cash drawer
                                            </p>
                                        </button>
                                    </div>

                                    <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-800 font-bold flex items-center gap-2">
                                        <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                                        <span>This order will automatically be added to Packing Orders to get packed.</span>
                                    </div>

                                    <div className="flex gap-3 pt-3 border-t border-gray-100">
                                        <button
                                            onClick={() => setCheckoutStep('DETAILED_PAY_CHOICE')}
                                            className="px-4 py-3 border border-gray-300 rounded-xl text-xs font-bold text-gray-600 hover:bg-gray-100 transition"
                                        >
                                            Back
                                        </button>
                                        <button
                                            onClick={() => {
                                                const finalTotal = subtotal + (detailedBillInfo.packingCharge || 0) + (detailedBillInfo.tokenAmount || 0);
                                                processSale({
                                                    billType: 'DETAILED',
                                                    buyerId: selectedBuyerId || exactMatchedDetailedBuyer?.buyer.id,
                                                    customerName: detailedBillInfo.customerName.trim(),
                                                    customerPhone: detailedBillInfo.customerPhone.trim() || detailedBillInfo.transportPersonNumber || undefined,
                                                    customerLocation: detailedBillInfo.customerLocation,
                                                    transportMode: detailedBillInfo.transportMode,
                                                    busName: detailedBillInfo.busName,
                                                    transportPersonNumber: detailedBillInfo.transportPersonNumber,
                                                    packingCharge: detailedBillInfo.packingCharge || 0,
                                                    cartonCount: detailedBillInfo.cartonCount || undefined,
                                                    packingRatePerCarton: detailedBillInfo.packingRatePerCarton || undefined,
                                                    tokenAmount: detailedBillInfo.tokenAmount || undefined,
                                                    paymentMode: detailedPayNowMode,
                                                    dispatchStatus: 'PENDING',
                                                    packStatus: 'PACK_NOW',
                                                    paymentStatus: 'PAID',
                                                    amountPaid: finalTotal,
                                                    balanceDue: 0
                                                });
                                            }}
                                            className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl text-sm transition shadow-lg flex items-center justify-center gap-2"
                                        >
                                            Complete Sale & Send to Packing Orders
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* STEP 4B-2: PAY LATER - PACK NOW OR PACK LATER */}
                            {checkoutStep === 'DETAILED_PAY_LATER_PACKING' && (
                                <div className="space-y-4">
                                    <div>
                                        <span className="text-[11px] font-black uppercase text-amber-600 tracking-wider">Pay Later (Payment Pending)</span>
                                        <h4 className="text-lg font-black text-gray-900">Choose Packing Preference</h4>
                                        <p className="text-xs text-gray-500 font-medium">
                                            Pending Amount: <strong className="text-amber-700 font-mono">₹{(subtotal + (detailedBillInfo.packingCharge || 0) + (detailedBillInfo.tokenAmount || 0)).toFixed(2)}</strong>
                                        </p>
                                    </div>

                                    <div className="space-y-3">
                                        {/* Option 1: Pack Now */}
                                        <button
                                            onClick={() => {
                                                const finalTotal = subtotal + (detailedBillInfo.packingCharge || 0) + (detailedBillInfo.tokenAmount || 0);
                                                processSale({
                                                    billType: 'DETAILED',
                                                    buyerId: selectedBuyerId || exactMatchedDetailedBuyer?.buyer.id,
                                                    customerName: detailedBillInfo.customerName.trim(),
                                                    customerPhone: detailedBillInfo.customerPhone.trim() || detailedBillInfo.transportPersonNumber || undefined,
                                                    customerLocation: detailedBillInfo.customerLocation,
                                                    transportMode: detailedBillInfo.transportMode,
                                                    busName: detailedBillInfo.busName,
                                                    transportPersonNumber: detailedBillInfo.transportPersonNumber,
                                                    packingCharge: detailedBillInfo.packingCharge || 0,
                                                    cartonCount: detailedBillInfo.cartonCount || undefined,
                                                    packingRatePerCarton: detailedBillInfo.packingRatePerCarton || undefined,
                                                    tokenAmount: detailedBillInfo.tokenAmount || undefined,
                                                    paymentMode: 'CREDIT',
                                                    dispatchStatus: 'PENDING',
                                                    packStatus: 'PACK_NOW',
                                                    paymentStatus: 'PENDING',
                                                    amountPaid: 0,
                                                    balanceDue: finalTotal
                                                });
                                            }}
                                            className="w-full p-4 border-2 border-emerald-300 hover:border-emerald-600 bg-emerald-50/50 rounded-2xl text-left transition group flex items-start justify-between"
                                        >
                                            <div>
                                                <div className="font-black text-gray-900 text-base flex items-center gap-2">
                                                    <Truck size={18} className="text-emerald-600" /> Pack Now
                                                </div>
                                                <p className="text-xs text-gray-600 mt-1 font-medium">
                                                    Send to Packing Orders right now. Goods get packed immediately while payment is tracked as pending.
                                                </p>
                                            </div>
                                            <span className="text-emerald-700 font-bold text-xs bg-emerald-100 px-2.5 py-1 rounded-md shrink-0 ml-3">
                                                Send to Packing →
                                            </span>
                                        </button>

                                        {/* Option 2: Pack Later */}
                                        <button
                                            onClick={() => {
                                                const finalTotal = subtotal + (detailedBillInfo.packingCharge || 0) + (detailedBillInfo.tokenAmount || 0);
                                                processSale({
                                                    billType: 'DETAILED',
                                                    buyerId: selectedBuyerId || exactMatchedDetailedBuyer?.buyer.id,
                                                    customerName: detailedBillInfo.customerName.trim(),
                                                    customerPhone: detailedBillInfo.customerPhone.trim() || detailedBillInfo.transportPersonNumber || undefined,
                                                    customerLocation: detailedBillInfo.customerLocation,
                                                    transportMode: detailedBillInfo.transportMode,
                                                    busName: detailedBillInfo.busName,
                                                    transportPersonNumber: detailedBillInfo.transportPersonNumber,
                                                    packingCharge: detailedBillInfo.packingCharge || 0,
                                                    cartonCount: detailedBillInfo.cartonCount || undefined,
                                                    packingRatePerCarton: detailedBillInfo.packingRatePerCarton || undefined,
                                                    tokenAmount: detailedBillInfo.tokenAmount || undefined,
                                                    paymentMode: 'CREDIT',
                                                    dispatchStatus: 'PENDING',
                                                    packStatus: 'PACK_LATER',
                                                    paymentStatus: 'PENDING',
                                                    amountPaid: 0,
                                                    balanceDue: finalTotal
                                                });
                                            }}
                                            className="w-full p-4 border-2 border-amber-300 hover:border-amber-600 bg-amber-50/50 rounded-2xl text-left transition group flex items-start justify-between"
                                        >
                                            <div>
                                                <div className="font-black text-gray-900 text-base flex items-center gap-2">
                                                    <Clock size={18} className="text-amber-600" /> Pack Later (Awaiting Payment)
                                                </div>
                                                <p className="text-xs text-gray-600 mt-1 font-medium">
                                                    Do NOT add to Packing Orders yet. Waits in "Pack Later" section. Moves to packing orders only when payment is made.
                                                </p>
                                            </div>
                                            <span className="text-amber-700 font-bold text-xs bg-amber-100 px-2.5 py-1 rounded-md shrink-0 ml-3">
                                                Save as Pack Later →
                                            </span>
                                        </button>
                                    </div>

                                    <div className="pt-3 border-t border-gray-100">
                                        <button
                                            onClick={() => setCheckoutStep('DETAILED_PAY_CHOICE')}
                                            className="px-4 py-2 text-xs font-bold text-gray-500 hover:text-gray-900 transition"
                                        >
                                            ← Back to Payment Timing
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            
        </div>
    );
};

export default PointOfSale;
