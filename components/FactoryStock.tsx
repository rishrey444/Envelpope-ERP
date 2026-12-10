import React, { useState, useMemo, useEffect } from 'react';
import { getProductColorClass } from '../utils';
import { Product, GummingEntry, GummingPayment, WindowEntry, WindowPayment } from '../types';
import { Boxes, Building2, Store, Truck, X, IndianRupee, Calendar, Trash2, Plus, Users, Clock, CheckCircle2, AlertCircle, Scissors, ArrowRight, Pencil } from 'lucide-react';
import { InventoryService } from '../services/inventoryService';

const CATEGORIES = [
  "White Envelope", 
  "Kraft Envelope", 
  "Colour Envelope", 
  "Lamination Envelope", 
  "Clothlined Envelope",
  "Window Envelope",
  "Sticker"
];

interface FactoryStockItem {
  id: string;
  productId: string;
  name: string;
  category: string;
  size: string;
  sourceType: 'INHOUSE' | 'OUTSIDE' | 'LEGACY';
  qty: number;
}

export const FactoryStock = ({ 
    products: initialProducts, 
    onUpdate,
    initialMode = 'ENVELOPES'
}: { 
    products: Product[]; 
    onUpdate?: () => void;
    initialMode?: 'ENVELOPES' | 'BOXES' | 'SPECIAL' | 'WINDOW';
}) => {
    const [products, setProducts] = useState<Product[]>(initialProducts);
    const [viewMode, setViewMode] = useState<'ENVELOPES' | 'BOXES' | 'SPECIAL' | 'WINDOW'>(initialMode);
    const [windowFilterActiveOnly, setWindowFilterActiveOnly] = useState<boolean>(true);

    useEffect(() => {
        setProducts(initialProducts);
    }, [initialProducts]);

    useEffect(() => {
        if (initialMode) {
            setViewMode(initialMode);
        }
    }, [initialMode]);
    const [showDirectReceive, setShowDirectReceive] = useState(false);
    const [isAddingNewReadymadeGood, setIsAddingNewReadymadeGood] = useState(false);
    const [receiveType, setReceiveType] = useState('Green Clothlined');
    const [receiveSize, setReceiveSize] = useState('');
    const [customReceiveSize, setCustomReceiveSize] = useState('');
    const [receiveQty, setReceiveQty] = useState('');
    const [newReadymadeCategory, setNewReadymadeCategory] = useState('');
    const [newReadymadeSize, setNewReadymadeSize] = useState('');
    const [newReadymadeName, setNewReadymadeName] = useState('');
    const [newReadymadePrice, setNewReadymadePrice] = useState('');

    const [category, setCategory] = useState<string>("All");
    const [makerFilter, setMakerFilter] = useState<'ALL' | 'INHOUSE' | 'OUTSIDE'>('ALL');
    
    // Gumming Send Modal State
    const [gummingModalItem, setGummingModalItem] = useState<FactoryStockItem | null>(null);
    const [gummingQty, setGummingQty] = useState('');
    const [gummingPerson, setGummingPerson] = useState<'KAMRAN' | 'GOPU'>('KAMRAN');
    const [gummingRate, setGummingRate] = useState('100');

    // Gumming Ledger & Payments State
    const [gummingEntries, setGummingEntries] = useState<GummingEntry[]>([]);
    const [gummingPayments, setGummingPayments] = useState<GummingPayment[]>([]);
    const [gummingFilterPerson, setGummingFilterPerson] = useState<'ALL' | 'KAMRAN' | 'GOPU'>('ALL');
    const [gummingLedgerTab, setGummingLedgerTab] = useState<'ENTRIES' | 'PAYMENTS'>('ENTRIES');
    
    // Record Payment Modal State (Gumming)
    const [showPaymentModal, setShowPaymentModal] = useState(false);
    const [payPerson, setPayPerson] = useState<'KAMRAN' | 'GOPU'>('KAMRAN');
    const [payAmount, setPayAmount] = useState('');
    const [payMode, setPayMode] = useState<'CASH' | 'UPI'>('CASH');
    const [payDate, setPayDate] = useState(new Date().toISOString().slice(0, 10));
    const [payNotes, setPayNotes] = useState('');
    
    // Window Envelopes & Plastic Man Hub State
    const [windowEntries, setWindowEntries] = useState<WindowEntry[]>([]);
    const [windowPayments, setWindowPayments] = useState<WindowPayment[]>([]);
    const [windowLedgerTab, setWindowLedgerTab] = useState<'PIPELINE' | 'ENTRIES' | 'PAYMENTS'>('PIPELINE');

    // Window Send to Plastic Man Modal
    const [showWindowSendModal, setShowWindowSendModal] = useState(false);
    const [windowSendProduct, setWindowSendProduct] = useState<Product | null>(null);
    const [windowSendQty, setWindowSendQty] = useState('');
    const [windowSendVendor, setWindowSendVendor] = useState('Window Plastic Man');
    const [windowSendRate, setWindowSendRate] = useState('70');
    const [windowSendNotes, setWindowSendNotes] = useState('');

    // Window Receive from Plastic Man Modal
    const [showWindowReceiveModal, setShowWindowReceiveModal] = useState(false);
    const [windowReceiveProduct, setWindowReceiveProduct] = useState<Product | null>(null);
    const [windowReceiveQty, setWindowReceiveQty] = useState('');
    const [windowReceiveVendor, setWindowReceiveVendor] = useState('Window Plastic Man');
    const [windowReceiveNotes, setWindowReceiveNotes] = useState('');

    // Window Payment Modal
    const [showWindowPaymentModal, setShowWindowPaymentModal] = useState(false);
    const [winPayVendor, setWinPayVendor] = useState('Window Plastic Man');
    const [winPayAmount, setWinPayAmount] = useState('');
    const [winPayDate, setWinPayDate] = useState(new Date().toISOString().slice(0, 10));
    const [winPayMode, setWinPayMode] = useState<'CASH' | 'UPI'>('CASH');
    const [winPayNotes, setWinPayNotes] = useState('');

    // Window Entry Edit Modal
    const [editingWindowEntry, setEditingWindowEntry] = useState<WindowEntry | null>(null);
    const [editWinVendor, setEditWinVendor] = useState('');
    const [editWinQty, setEditWinQty] = useState('');
    const [editWinRate, setEditWinRate] = useState('');
    const [editWinNotes, setEditWinNotes] = useState('');
    const [editWinDate, setEditWinDate] = useState('');

    // Window Payment Edit Modal
    const [editingWindowPayment, setEditingWindowPayment] = useState<WindowPayment | null>(null);
    const [editWinPayVendor, setEditWinPayVendor] = useState('');
    const [editWinPayAmount, setEditWinPayAmount] = useState('');
    const [editWinPayMode, setEditWinPayMode] = useState<'CASH' | 'UPI'>('CASH');
    const [editWinPayNotes, setEditWinPayNotes] = useState('');
    const [editWinPayDate, setEditWinPayDate] = useState('');

    // Window Product Stock Direct Adjustment Modal
    const [editingProductStock, setEditingProductStock] = useState<Product | null>(null);
    const [editProductWinCut, setEditProductWinCut] = useState('0');
    const [editProductWinPasting, setEditProductWinPasting] = useState('0');
    const [editProductCutStock, setEditProductCutStock] = useState('0');
    const [editProductFactoryStock, setEditProductFactoryStock] = useState('0');

    const [boxCategoryFilter, setBoxCategoryFilter] = useState<string>("All");
    const [boxSizeFilter, setBoxSizeFilter] = useState<string>("All");

    // Load gumming and window data
    const loadGummingData = async () => {
        try {
            const entries = await InventoryService.getGummingEntries();
            const payments = await InventoryService.getGummingPayments();
            setGummingEntries(entries);
            setGummingPayments(payments);
        } catch (e) {
            console.error('Error loading gumming data', e);
        }
    };

    const loadWindowData = async () => {
        try {
            const entries = await InventoryService.getWindowEntries();
            const payments = await InventoryService.getWindowPayments();
            setWindowEntries(entries);
            setWindowPayments(payments);
        } catch (e) {
            console.error('Error loading window data', e);
        }
    };

    useEffect(() => {
        loadGummingData();
        loadWindowData();

        const handleSync = async () => {
            loadGummingData();
            loadWindowData();
            const freshProducts = await InventoryService.getProducts();
            setProducts(freshProducts);
        };
        window.addEventListener('storage-update', handleSync);
        return () => {
            window.removeEventListener('storage-update', handleSync);
        };
    }, []);
    
    // Derived values for boxes filter dropdowns
    const printedBoxProducts = useMemo(() => products.filter(p => p.boxType === 'PRINTED'), [products]);
    const allBoxSizes = useMemo(() => ["All", ...Array.from(new Set(printedBoxProducts.map(p => p.size)))], [printedBoxProducts]);
    const allBoxCategories = useMemo(() => ["All", ...Array.from(new Set(printedBoxProducts.map(p => p.category)))], [printedBoxProducts]);

    // Window Envelopes and Metrics
    const windowProducts = useMemo(() => {
        return products.filter(p => p.isWindow || (p.category && p.category.toLowerCase().includes('window')) || (p.name && p.name.toLowerCase().includes('window')));
    }, [products]);

    // Show only products with active window workflow cuts or stock (punched cut, with plastic man, or ready for making)
    const displayedWindowProducts = useMemo(() => {
        return windowProducts.filter(p => 
            (p.current_stock_window_cut || 0) > 0 || 
            (p.current_stock_window_pasting || 0) > 0 || 
            (p.current_stock_cut || 0) > 0
        );
    }, [windowProducts]);

    const sendableWindowProducts = useMemo(() => {
        return windowProducts.filter(p => (p.current_stock_window_cut || 0) > 0);
    }, [windowProducts]);

    const receivableWindowProducts = useMemo(() => {
        return windowProducts.filter(p => (p.current_stock_window_pasting || 0) > 0);
    }, [windowProducts]);

    const windowMetrics = useMemo(() => {
        let totalWindowCut = 0;
        let totalWindowPasting = 0;
        let totalCutReady = 0;
        let totalFactory = 0;

        windowProducts.forEach(p => {
            totalWindowCut += (p.current_stock_window_cut || 0);
            totalWindowPasting += (p.current_stock_window_pasting || 0);
            totalCutReady += (p.current_stock_cut || 0);
            totalFactory += (p.current_stock_factory || 0);
        });

        const totalAccrued = windowEntries
            .filter(e => e.type === 'SENT_TO_PLASTIC_MAN')
            .reduce((sum, e) => sum + (e.totalCost || 0), 0);
        
        const totalPaid = windowPayments.reduce((sum, p) => sum + p.amount, 0);
        const balanceDue = Math.max(0, totalAccrued - totalPaid);

        return {
            totalWindowCut,
            totalWindowPasting,
            totalCutReady,
            totalFactory,
            totalAccrued,
            totalPaid,
            balanceDue
        };
    }, [windowProducts, windowEntries, windowPayments]);

    const handleSendToWindowPlastic = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!windowSendProduct || !windowSendQty) return;
        const q = parseInt(windowSendQty);
        const rate = parseFloat(windowSendRate) || 70;
        if (isNaN(q) || q <= 0) {
            alert('Please enter a valid quantity');
            return;
        }
        const availablePunched = windowSendProduct.current_stock_window_cut || 0;
        if (availablePunched <= 0) {
            alert(`Cannot dispatch: There are 0 window punched cuts for "${windowSendProduct.name}".`);
            return;
        }
        if (q > availablePunched) {
            alert(`Cannot dispatch ${q.toLocaleString()} pcs. Only ${availablePunched.toLocaleString()} punched cuts are in stock.`);
            return;
        }

        try {
            await InventoryService.sendToWindowPlasticMan(windowSendProduct.id, windowSendVendor, q, rate, windowSendNotes);
            setShowWindowSendModal(false);
            setWindowSendProduct(null);
            setWindowSendQty('');
            setWindowSendNotes('');
            const freshProducts = await InventoryService.getProducts();
            setProducts(freshProducts);
            await loadWindowData();
            if (onUpdate) onUpdate();
        } catch (err: any) {
            alert(err.message || 'Error sending to plastic man');
        }
    };

    const handleReceiveFromWindowPlastic = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!windowReceiveProduct || !windowReceiveQty) return;
        const q = parseInt(windowReceiveQty);
        if (isNaN(q) || q <= 0) {
            alert('Please enter a valid quantity');
            return;
        }
        const availableWithPlastic = windowReceiveProduct.current_stock_window_pasting || 0;
        if (availableWithPlastic <= 0) {
            alert(`Cannot receive: There are 0 cuts with plastic man for "${windowReceiveProduct.name}". Cannot add to ready for making.`);
            return;
        }
        if (q > availableWithPlastic) {
            alert(`Cannot receive ${q.toLocaleString()} pcs. Only ${availableWithPlastic.toLocaleString()} pcs are with plastic man.`);
            return;
        }

        try {
            await InventoryService.receiveFromWindowPlasticMan(windowReceiveProduct.id, windowReceiveVendor, q, windowReceiveNotes);
            setShowWindowReceiveModal(false);
            setWindowReceiveProduct(null);
            setWindowReceiveQty('');
            setWindowReceiveNotes('');
            const freshProducts = await InventoryService.getProducts();
            setProducts(freshProducts);
            await loadWindowData();
            if (onUpdate) onUpdate();
        } catch (err: any) {
            alert(err.message || 'Error receiving from plastic man');
        }
    };

    const handleRecordWindowPayment = async (e: React.FormEvent) => {
        e.preventDefault();
        const amt = parseFloat(winPayAmount);
        if (isNaN(amt) || amt <= 0) {
            alert('Please enter a valid payment amount');
            return;
        }

        try {
            await InventoryService.addWindowPayment({
                vendorName: winPayVendor,
                amount: amt,
                date: winPayDate ? new Date(winPayDate).toISOString() : new Date().toISOString(),
                paymentMode: winPayMode,
                notes: winPayNotes
            });
            setShowWindowPaymentModal(false);
            setWinPayAmount('');
            setWinPayNotes('');
            await loadWindowData();
            if (onUpdate) onUpdate();
        } catch (err: any) {
            alert(err.message || 'Error recording payment');
        }
    };

    const handleDeleteWindowEntry = async (id: string) => {
        if (!window.confirm('Are you sure you want to delete this window entry? Reverting this will restore the associated stocks.')) return;
        try {
            await InventoryService.deleteWindowEntry(id);
            const freshProducts = await InventoryService.getProducts();
            setProducts(freshProducts);
            await loadWindowData();
            if (onUpdate) onUpdate();
        } catch (err: any) {
            alert(err.message || 'Error deleting entry');
        }
    };

    const handleStartEditWindowEntry = (entry: WindowEntry) => {
        setEditingWindowEntry(entry);
        setEditWinVendor(entry.vendorName);
        setEditWinQty(String(entry.quantity));
        setEditWinRate(String(entry.ratePerThousand || '70'));
        setEditWinNotes(entry.notes || '');
        setEditWinDate(entry.date ? new Date(entry.date).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10));
    };

    const handleSaveEditWindowEntry = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingWindowEntry) return;
        const q = parseInt(editWinQty);
        const rate = parseFloat(editWinRate) || 0;
        if (isNaN(q) || q <= 0) {
            alert('Please enter a valid quantity');
            return;
        }

        try {
            await (InventoryService as any).updateWindowEntry(editingWindowEntry.id, {
                vendorName: editWinVendor.trim() || 'Window Plastic Man',
                quantity: q,
                ratePerThousand: rate,
                notes: editWinNotes.trim(),
                date: editWinDate ? new Date(editWinDate).toISOString() : new Date().toISOString()
            });
            setEditingWindowEntry(null);
            const freshProducts = await InventoryService.getProducts();
            setProducts(freshProducts);
            await loadWindowData();
            if (onUpdate) onUpdate();
        } catch (err: any) {
            alert(err.message || 'Error updating entry');
        }
    };

    const handleDeleteWindowPayment = async (id: string) => {
        if (!window.confirm('Are you sure you want to delete this payment record?')) return;
        try {
            await InventoryService.deleteWindowPayment(id);
            await loadWindowData();
            if (onUpdate) onUpdate();
        } catch (err: any) {
            alert(err.message || 'Error deleting payment');
        }
    };

    const handleStartEditWindowPayment = (p: WindowPayment) => {
        setEditingWindowPayment(p);
        setEditWinPayVendor(p.vendorName);
        setEditWinPayAmount(String(p.amount));
        setEditWinPayMode(p.paymentMode || 'CASH');
        setEditWinPayNotes(p.notes || '');
        setEditWinPayDate(p.date ? new Date(p.date).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10));
    };

    const handleSaveEditWindowPayment = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingWindowPayment) return;
        const amt = parseFloat(editWinPayAmount);
        if (isNaN(amt) || amt <= 0) {
            alert('Please enter a valid amount');
            return;
        }

        try {
            await (InventoryService as any).updateWindowPayment(editingWindowPayment.id, {
                vendorName: editWinPayVendor.trim() || 'Window Plastic Man',
                amount: amt,
                paymentMode: editWinPayMode,
                notes: editWinPayNotes.trim(),
                date: editWinPayDate ? new Date(editWinPayDate).toISOString() : new Date().toISOString()
            });
            setEditingWindowPayment(null);
            await loadWindowData();
            if (onUpdate) onUpdate();
        } catch (err: any) {
            alert(err.message || 'Error updating payment');
        }
    };

    const handleStartEditProductStock = (product: Product) => {
        setEditingProductStock(product);
        setEditProductWinCut(String(product.current_stock_window_cut || 0));
        setEditProductWinPasting(String(product.current_stock_window_pasting || 0));
        setEditProductCutStock(String(product.current_stock_cut || 0));
        setEditProductFactoryStock(String(product.current_stock_factory || 0));
    };

    const handleSaveProductStock = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingProductStock) return;
        const winCut = Math.max(0, parseInt(editProductWinCut) || 0);
        const winPasting = Math.max(0, parseInt(editProductWinPasting) || 0);
        const cut = Math.max(0, parseInt(editProductCutStock) || 0);
        const factory = Math.max(0, parseInt(editProductFactoryStock) || 0);

        if (winCut === 0 && winPasting === 0 && (editingProductStock.current_stock_cut || 0) === 0 && cut > 0) {
            alert(`Cannot add Ready for Making: There are 0 window punched cuts and 0 cuts with plastic man for "${editingProductStock.name}". Window envelopes must first be cut and pasted with plastic film before they can be added to ready for making.`);
            return;
        }

        try {
            const allProducts = await InventoryService.getProducts();
            const updated = allProducts.map(p => {
                if (p.id === editingProductStock.id) {
                    return {
                        ...p,
                        current_stock_window_cut: winCut,
                        current_stock_window_pasting: winPasting,
                        current_stock_cut: cut,
                        current_stock_factory: factory
                    };
                }
                return p;
            });
            await InventoryService.saveProducts(updated);
            setEditingProductStock(null);
            const freshProducts = await InventoryService.getProducts();
            setProducts(freshProducts);
            if (onUpdate) onUpdate();
        } catch (err: any) {
            alert(err.message || 'Error updating stock levels');
        }
    };
    
    const handleDirectReceive = async (e: React.FormEvent) => {
        e.preventDefault();
        const q = parseInt(receiveQty);
        if (isNaN(q) || q <= 0) {
            alert('Please enter a valid quantity');
            return;
        }

        let effectiveType = receiveType;
        let effectiveSize = (receiveSize === 'CUSTOM' ? customReceiveSize : receiveSize).trim();
        let effectiveName = '';

        if (isAddingNewReadymadeGood) {
            effectiveType = newReadymadeCategory.trim() || 'Clothlined';
            effectiveSize = newReadymadeSize.trim();
            effectiveName = newReadymadeName.trim().replace(/readymade\s+/gi, '') || `${effectiveSize} ${effectiveType}`;
            if (!effectiveSize) {
                alert('Please enter a size for the product');
                return;
            }
        }

        if (!effectiveType || !effectiveSize) {
            alert('Please select or enter both type and size');
            return;
        }

        // Search for existing product or create one
        let targetProduct = products.find(p => {
            const catLower = (p.category || '').toLowerCase();
            const typeLower = effectiveType.toLowerCase();
            const matchesType = catLower.includes(typeLower) || typeLower.includes(catLower) || (p.name || '').toLowerCase().includes(typeLower);
            return matchesType && (p.size === effectiveSize || (p.size || '').toLowerCase() === effectiveSize.toLowerCase());
        });

        if (!targetProduct) {
            // Auto create product in catalog
            const catToUse = effectiveType.toLowerCase().includes('cloth') ? 'Clothlined Envelope' : effectiveType;
            const prodName = (effectiveName || `${effectiveSize} ${effectiveType}`).replace(/readymade\s+/gi, '').trim();
            const priceVal = parseFloat(newReadymadePrice) || 0;
            targetProduct = await InventoryService.addProduct(prodName, catToUse, effectiveSize, priceVal);
        }

        await (InventoryService as any).directReceiveFactory(targetProduct.id, q);
        setShowDirectReceive(false);
        setIsAddingNewReadymadeGood(false);
        setReceiveType('Green Clothlined');
        setReceiveSize('');
        setCustomReceiveSize('');
        setReceiveQty('');
        setNewReadymadeCategory('');
        setNewReadymadeSize('');
        setNewReadymadeName('');
        setNewReadymadePrice('');

        const freshProducts = await InventoryService.getProducts();
        setProducts(freshProducts);
        if (onUpdate) onUpdate();
    };

    const stockItems = useMemo(() => {
        const items: FactoryStockItem[] = [];
        
        [...products].sort((a,b) => a.name.localeCompare(b.name)).forEach(p => {
            if (viewMode === 'SPECIAL') {
                // Strictly only items that are genuine sticker products (never normal envelopes)
                const isActuallySticker = (p.category === 'Sticker') || 
                                          (Boolean(p.name) && p.name.toLowerCase().includes('sticker')) ||
                                          (p.id && p.id.includes('STICKER'));
                if (!isActuallySticker) return;

                const availableQty = (p.current_stock_sticker_received || 0) + (p.current_stock_factory || 0);
                if (availableQty > 0) {
                    let inhouse = (p.current_stock_sticker_inhouse || 0) + (p.current_stock_factory_inhouse || 0);
                    let outside = (p.current_stock_sticker_outside || 0) + (p.current_stock_factory_outside || 0);
                    
                    // Reconcile breakdown if total available is less than inhouse + outside (from prior runs)
                    if (inhouse + outside > availableQty) {
                        const ratio = availableQty / (inhouse + outside);
                        inhouse = Math.round(inhouse * ratio);
                        outside = Math.max(0, availableQty - inhouse);
                    }

                    if (inhouse > 0) {
                        items.push({
                            id: `${p.id}-STICKER-INHOUSE`,
                            productId: p.id,
                            name: p.name,
                            category: p.category,
                            size: p.size,
                            sourceType: 'INHOUSE',
                            qty: inhouse
                        });
                    }
                    if (outside > 0) {
                        items.push({
                            id: `${p.id}-STICKER-OUTSIDE`,
                            productId: p.id,
                            name: p.name,
                            category: p.category,
                            size: p.size,
                            sourceType: 'OUTSIDE',
                            qty: outside
                        });
                    }
                    if (inhouse === 0 && outside === 0) {
                        items.push({
                            id: `${p.id}-SPECIAL`,
                            productId: p.id,
                            name: p.name,
                            category: p.category,
                            size: p.size,
                            sourceType: 'INHOUSE',
                            qty: availableQty
                        });
                    }
                }
            } else if (viewMode === 'BOXES') {
                if (p.current_stock_boxes > 0) {
                    items.push({
                        id: `${p.id}-BOXES`,
                        productId: p.id,
                        name: p.name,
                        category: p.category,
                        size: p.size,
                        sourceType: 'INHOUSE',
                        qty: p.current_stock_boxes
                    });
                }
            } else if (p.current_stock_factory > 0 || (p.current_stock_factory_inhouse || 0) + (p.current_stock_factory_outside || 0) > 0) {
                if (p.isSpecialProduct) return; // Special products don't show in regular factory stock
                let effectiveFactory = p.current_stock_factory || 0;
                let inhouse = p.current_stock_factory_inhouse || 0;
                let outside = p.current_stock_factory_outside || 0;
                
                if (effectiveFactory <= 0 && inhouse + outside > 0) {
                    effectiveFactory = inhouse + outside;
                }
                
                // If inhouse + outside don't sum to effectiveFactory, prioritize factory stock total
                if (inhouse + outside !== effectiveFactory) {
                    inhouse = Math.max(0, effectiveFactory - outside);
                }
                
                if (inhouse > 0) {
                    items.push({
                        id: `${p.id}-INHOUSE`,
                        productId: p.id,
                        name: p.name,
                        category: p.category,
                        size: p.size,
                        sourceType: 'INHOUSE',
                        qty: inhouse
                    });
                }
                
                if (outside > 0) {
                    items.push({
                        id: `${p.id}-OUTSIDE`,
                        productId: p.id,
                        name: p.name,
                        category: p.category,
                        size: p.size,
                        sourceType: 'OUTSIDE',
                        qty: outside
                    });
                }

                if (inhouse === 0 && outside === 0 && effectiveFactory > 0) {
                    items.push({
                        id: `${p.id}-LEGACY`,
                        productId: p.id,
                        name: p.name,
                        category: p.category,
                        size: p.size,
                        sourceType: 'INHOUSE',
                        qty: effectiveFactory
                    });
                }
            }
        });
        return items;
    }, [products, viewMode]);

    const dynamicCategories = useMemo(() => {
        const set = new Set<string>();
        CATEGORIES.forEach(c => set.add(c));
        (products || []).forEach(p => {
            if (p.category && !p.isSpecialProduct) {
                set.add(p.category);
            }
        });
        return ["All", ...Array.from(set)];
    }, [products]);

    const gummingItems = useMemo(() => {
        if (viewMode !== 'SPECIAL') return [];
        const items: (FactoryStockItem & { gummingKamran: number, gummingGopu: number })[] = [];
        [...products].sort((a,b) => a.name.localeCompare(b.name)).forEach(p => {
            const isStickerOrSpecial = p.isSpecialProduct || p.category === 'Sticker' || (p.name && p.name.toLowerCase().includes('sticker'));
            if (!isStickerOrSpecial) return;
            const kamran = (p as any).current_stock_gumming_kamran || 0;
            const gopu = (p as any).current_stock_gumming_gopu || 0;
            if (kamran > 0 || gopu > 0) {
                if (category !== 'All') {
                    const itemCat = (p.category || '').toLowerCase().trim();
                    const selCat = category.toLowerCase().trim();
                    const matches = itemCat === selCat || itemCat.includes(selCat.replace(' envelope', '')) || selCat.includes(itemCat.replace(' envelope', ''));
                    if (!matches) return;
                }
                items.push({
                    id: `${p.id}-GUMMING`,
                    productId: p.id,
                    name: p.name,
                    category: p.category,
                    size: p.size,
                    sourceType: 'INHOUSE',
                    qty: kamran + gopu,
                    gummingKamran: kamran,
                    gummingGopu: gopu
                });
            }
        });
        return items;
    }, [products, viewMode, category]);

    const filteredItems = useMemo(() => {
        return stockItems.filter(item => {
            if (category !== 'All') {
                const itemCat = (item.category || '').toLowerCase().trim();
                const selCat = category.toLowerCase().trim();
                const strippedSel = selCat.replace(' envelope', '').replace('lined', 'line');
                const strippedItem = itemCat.replace(' envelope', '').replace('lined', 'line');
                const matches = itemCat === selCat || 
                    strippedItem === strippedSel ||
                    itemCat.includes(strippedSel) || 
                    selCat.includes(strippedItem) ||
                    ((item.name || '').toLowerCase().replace('lined', 'line').includes(strippedSel));
                if (!matches) return false;
            }
            if (makerFilter === 'INHOUSE' && item.sourceType !== 'INHOUSE' && item.sourceType !== 'LEGACY') return false;
            if (makerFilter === 'OUTSIDE' && item.sourceType !== 'OUTSIDE') return false;
            return true;
        });
    }, [stockItems, category, makerFilter]);

    // Envelope Total Sum Metrics for the Available Stock Section
    const envelopeStats = useMemo(() => {
        let totalAll = 0;
        let totalInhouse = 0;
        let totalOutside = 0;
        let totalFiltered = 0;

        stockItems.forEach(item => {
            totalAll += item.qty;
            if (item.sourceType === 'OUTSIDE') {
                totalOutside += item.qty;
            } else {
                totalInhouse += item.qty;
            }
        });

        filteredItems.forEach(item => {
            totalFiltered += item.qty;
        });

        return { totalAll, totalInhouse, totalOutside, totalFiltered };
    }, [stockItems, filteredItems]);

    // Financial Metrics for Gumming
    const gummingMetrics = useMemo(() => {
        const calculateFor = (targetPerson?: 'KAMRAN' | 'GOPU') => {
            const entries = targetPerson 
                ? gummingEntries.filter(e => e.person === targetPerson)
                : gummingEntries;
            const payments = targetPerson
                ? gummingPayments.filter(p => p.person === targetPerson)
                : gummingPayments;

            const totalQty = entries.reduce((s, e) => s + (e.quantity || 0), 0);
            const totalAccrued = entries.reduce((s, e) => s + (e.totalCost || 0), 0);
            const totalPaid = payments.reduce((s, p) => s + (p.amount || 0), 0);
            const balanceDue = totalAccrued - totalPaid;

            return { totalQty, totalAccrued, totalPaid, balanceDue };
        };

        return {
            overall: calculateFor(),
            kamran: calculateFor('KAMRAN'),
            gopu: calculateFor('GOPU')
        };
    }, [gummingEntries, gummingPayments]);

    const handleSendToGumming = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!gummingModalItem || !gummingQty) return;
        const q = parseInt(gummingQty);
        const rate = parseFloat(gummingRate) || 100;
        if (isNaN(q) || q <= 0 || q > gummingModalItem.qty) {
            alert("Invalid quantity");
            return;
        }
        await InventoryService.sendSpecialToGumming(gummingModalItem.productId, q, gummingPerson, rate, gummingModalItem.sourceType);
        const freshProducts = await InventoryService.getProducts();
        setProducts(freshProducts);
        await loadGummingData();
        setGummingModalItem(null);
        setGummingQty('');
        if (onUpdate) onUpdate();
    };

    const handleRecordPayment = async (e: React.FormEvent) => {
        e.preventDefault();
        const amount = parseFloat(payAmount);
        if (isNaN(amount) || amount <= 0) {
            alert("Please enter a valid payment amount");
            return;
        }

        await InventoryService.addGummingPayment({
            date: payDate ? new Date(payDate).toISOString() : new Date().toISOString(),
            person: payPerson,
            amount,
            paymentMode: payMode,
            notes: payNotes
        });

        await loadGummingData();
        setShowPaymentModal(false);
        setPayAmount('');
        setPayNotes('');
    };

    const handleDeleteGummingEntry = async (id: string) => {
        if (!window.confirm("Are you sure you want to delete this gumming record? Stock will be restored.")) return;
        await InventoryService.deleteGummingEntry(id);
        const freshProducts = await InventoryService.getProducts();
        setProducts(freshProducts);
        await loadGummingData();
        if (onUpdate) onUpdate();
    };

    const handleDeleteGummingPayment = async (id: string) => {
        if (!window.confirm("Are you sure you want to delete this payment record?")) return;
        await InventoryService.deleteGummingPayment(id);
        await loadGummingData();
    };

    // Filtered lists for the ledger
    const displayedGummingEntries = useMemo(() => {
        if (gummingFilterPerson === 'ALL') return gummingEntries;
        return gummingEntries.filter(e => e.person === gummingFilterPerson);
    }, [gummingEntries, gummingFilterPerson]);

    const displayedGummingPayments = useMemo(() => {
        if (gummingFilterPerson === 'ALL') return gummingPayments;
        return gummingPayments.filter(p => p.person === gummingFilterPerson);
    }, [gummingPayments, gummingFilterPerson]);

    return (
        <div className="flex-1 flex flex-col p-6 overflow-hidden">
            <div className="flex items-center justify-between mb-6 shrink-0">
                <h2 className="text-3xl font-black text-gray-800 flex items-center gap-3">
                    <Boxes size={32} className="text-emerald-600"/> {viewMode === 'ENVELOPES' ? 'Factory Stock (Ready for Van)' : viewMode === 'SPECIAL' ? 'Sticker Envelopes & Gumming Hub' : viewMode === 'WINDOW' ? 'Window Envelopes & Plastic Man Hub' : 'Printed Boxes Stock'}
                </h2>
                
                <div className="flex items-center gap-3">
                    {viewMode === 'SPECIAL' && (
                        <button 
                            onClick={() => setShowPaymentModal(true)}
                            className="px-4 py-2 bg-purple-600 text-white rounded-xl font-bold shadow flex items-center gap-2 hover:bg-purple-700 transition"
                        >
                            <IndianRupee size={18}/> Record Payment to Maker
                        </button>
                    )}

                    {viewMode === 'WINDOW' && (
                        <div className="flex items-center gap-2">
                            <button
                                onClick={() => {
                                    setWindowSendProduct(windowProducts.find(p => (p.current_stock_window_cut || 0) > 0) || windowProducts[0] || null);
                                    setShowWindowSendModal(true);
                                }}
                                className="px-3.5 py-2 bg-amber-600 text-white rounded-xl font-bold shadow flex items-center gap-1.5 hover:bg-amber-700 text-xs transition"
                            >
                                <Truck size={15}/> Send Cuttings
                            </button>
                            <button
                                onClick={() => {
                                    setWindowReceiveProduct(windowProducts.find(p => (p.current_stock_window_pasting || 0) > 0) || windowProducts[0] || null);
                                    setShowWindowReceiveModal(true);
                                }}
                                className="px-3.5 py-2 bg-emerald-600 text-white rounded-xl font-bold shadow flex items-center gap-1.5 hover:bg-emerald-700 text-xs transition"
                            >
                                <CheckCircle2 size={15}/> Receive Cuts
                            </button>
                            <button
                                onClick={() => setShowWindowPaymentModal(true)}
                                className="px-3.5 py-2 bg-cyan-700 text-white rounded-xl font-bold shadow flex items-center gap-1.5 hover:bg-cyan-800 text-xs transition"
                            >
                                <IndianRupee size={15}/> Log Payment
                            </button>
                        </div>
                    )}

                    <button 
                        onClick={() => setShowDirectReceive(true)}
                        className="px-4 py-2 bg-indigo-600 text-white rounded-xl font-bold shadow flex items-center gap-2 hover:bg-indigo-700 transition"
                    >
                        <Truck size={18}/> Direct Goods Inward
                    </button>
                </div>

                <div className="flex gap-4">
                    <div className="flex bg-gray-200 p-1 rounded-xl">
                        <button onClick={() => setViewMode('ENVELOPES')} className={`px-5 py-2 rounded-lg font-bold text-sm transition-all ${viewMode === 'ENVELOPES' ? 'bg-white shadow text-gray-900' : 'text-gray-500 hover:text-gray-900'}`}>Envelopes</button>
                        <button onClick={() => setViewMode('BOXES')} className={`px-5 py-2 rounded-lg font-bold text-sm transition-all ${viewMode === 'BOXES' ? 'bg-blue-600 shadow text-white' : 'text-gray-500 hover:text-gray-900'}`}>Printed Boxes</button>
                        <button onClick={() => setViewMode('SPECIAL')} className={`px-5 py-2 rounded-lg font-bold text-sm transition-all ${viewMode === 'SPECIAL' ? 'bg-purple-600 shadow text-white' : 'text-gray-500 hover:text-gray-900'}`}>Sticker & Gumming</button>
                        <button onClick={() => setViewMode('WINDOW')} className={`px-5 py-2 rounded-lg font-bold text-sm transition-all flex items-center gap-1.5 ${viewMode === 'WINDOW' ? 'bg-cyan-700 shadow text-white' : 'text-gray-600 hover:text-gray-900'}`}>
                            🪟 Window Hub
                            {windowMetrics.totalWindowCut > 0 && (
                                <span className="bg-amber-400 text-amber-950 font-black text-[10px] px-1.5 py-0.5 rounded-full">
                                    {windowMetrics.totalWindowCut}
                                </span>
                            )}
                        </button>
                    </div>
                    {viewMode === 'ENVELOPES' && (
                        <div className="flex bg-gray-200 p-1 rounded-xl">
                            <button onClick={() => setMakerFilter('ALL')} className={`px-6 py-2 rounded-lg font-bold text-sm transition-all ${makerFilter === 'ALL' ? 'bg-white shadow text-gray-900' : 'text-gray-600 hover:text-gray-900'}`}>All Sources</button>
                            <button onClick={() => setMakerFilter('INHOUSE')} className={`px-6 py-2 rounded-lg font-bold text-sm transition-all flex items-center gap-2 ${makerFilter === 'INHOUSE' ? 'bg-emerald-500 shadow text-white' : 'text-gray-600 hover:text-gray-900'}`}><Building2 size={16}/> In-house</button>
                            <button onClick={() => setMakerFilter('OUTSIDE')} className={`px-6 py-2 rounded-lg font-bold text-sm transition-all flex items-center gap-2 ${makerFilter === 'OUTSIDE' ? 'bg-orange-500 shadow text-white' : 'text-gray-600 hover:text-gray-900'}`}><Store size={16}/> Outside</button>
                        </div>
                    )}
                </div>
            </div>
            
            {viewMode !== 'WINDOW' && (
                <div className="flex gap-2 mb-6 overflow-x-auto shrink-0 pb-2">
                    {dynamicCategories.map(c => (
                        <button 
                            key={c} 
                            onClick={() => setCategory(c)} 
                            className={`px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap transition-all ${category === c ? 'bg-emerald-600 text-white shadow-md' : 'bg-white text-emerald-700 border-2 border-emerald-100 hover:border-emerald-300'}`}
                        >
                            {c === 'All' ? 'All Products' : c.replace(' Envelope', '')}
                        </button>
                    ))}
                </div>
            )}

            <div className="flex-1 overflow-y-auto bg-gray-50/50 rounded-3xl border-2 border-gray-100 p-6 space-y-8">
                {viewMode === 'WINDOW' ? (
                    <div className="space-y-6">
                        {/* KPI Summary Cards */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                            <div className="bg-amber-50/70 p-5 rounded-2xl border-2 border-amber-200 shadow-sm flex flex-col justify-between">
                                <div>
                                    <div className="flex items-center justify-between text-xs font-black uppercase text-amber-800">
                                        <span>1. Window Punched Cuts</span>
                                        <Scissors size={18} className="text-amber-600"/>
                                    </div>
                                    <div className="text-4xl font-black text-amber-950 mt-2 font-mono">
                                        {windowMetrics.totalWindowCut.toLocaleString()} <span className="text-xs font-bold text-amber-700">pcs</span>
                                    </div>
                                </div>
                                <p className="text-xs font-bold text-amber-700 mt-2">Cut & window-punched, awaiting plastic man</p>
                            </div>

                            <div className="bg-blue-50/70 p-5 rounded-2xl border-2 border-blue-200 shadow-sm flex flex-col justify-between">
                                <div>
                                    <div className="flex items-center justify-between text-xs font-black uppercase text-blue-800">
                                        <span>2. With Plastic Man</span>
                                        <Truck size={18} className="text-blue-600"/>
                                    </div>
                                    <div className="text-4xl font-black text-blue-950 mt-2 font-mono">
                                        {windowMetrics.totalWindowPasting.toLocaleString()} <span className="text-xs font-bold text-blue-700">pcs</span>
                                    </div>
                                </div>
                                <p className="text-xs font-bold text-blue-700 mt-2">Currently at film/plastic application</p>
                            </div>

                            <div className="bg-emerald-50/70 p-5 rounded-2xl border-2 border-emerald-200 shadow-sm flex flex-col justify-between">
                                <div>
                                    <div className="flex items-center justify-between text-xs font-black uppercase text-emerald-800">
                                        <span>3. Ready for Making</span>
                                        <CheckCircle2 size={18} className="text-emerald-600"/>
                                    </div>
                                    <div className="text-4xl font-black text-emerald-950 mt-2 font-mono">
                                        {windowMetrics.totalCutReady.toLocaleString()} <span className="text-xs font-bold text-emerald-700">pcs</span>
                                    </div>
                                </div>
                                <p className="text-xs font-bold text-emerald-700 mt-2">Film attached, ready to issue to makers</p>
                            </div>

                            <div className={`p-5 rounded-2xl border-2 shadow-sm flex flex-col justify-between ${windowMetrics.balanceDue > 0 ? 'bg-purple-50/70 border-purple-200' : 'bg-gray-50 border-gray-200'}`}>
                                <div>
                                    <div className="flex items-center justify-between text-xs font-black uppercase text-purple-800">
                                        <span>4. Balance Payable</span>
                                        <IndianRupee size={18} className="text-purple-600"/>
                                    </div>
                                    <div className="text-4xl font-black text-purple-950 mt-2 font-mono">
                                        ₹{windowMetrics.balanceDue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </div>
                                </div>
                                <div className="flex justify-between items-center text-xs font-bold text-purple-700 mt-2">
                                    <span>Work: ₹{windowMetrics.totalAccrued.toLocaleString()}</span>
                                    <span>Paid: ₹{windowMetrics.totalPaid.toLocaleString()}</span>
                                </div>
                            </div>
                        </div>

                        {/* Quick Actions Bar & Subtabs */}
                        <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm flex flex-wrap items-center justify-between gap-4">
                            <div className="flex items-center gap-2">
                                <span className="text-xs font-black uppercase text-gray-400 tracking-wider">Actions:</span>
                                <button
                                    onClick={() => {
                                        setWindowSendProduct(windowProducts.find(p => (p.current_stock_window_cut || 0) > 0) || windowProducts[0] || null);
                                        setShowWindowSendModal(true);
                                    }}
                                    className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-black flex items-center gap-1.5 shadow transition"
                                >
                                    <Truck size={14} /> Send Cuttings to Plastic Man
                                </button>
                                <button
                                    onClick={() => {
                                        setWindowReceiveProduct(windowProducts.find(p => (p.current_stock_window_pasting || 0) > 0) || windowProducts[0] || null);
                                        setShowWindowReceiveModal(true);
                                    }}
                                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black flex items-center gap-1.5 shadow transition"
                                >
                                    <CheckCircle2 size={14} /> Receive Finished Cuts
                                </button>
                                <button
                                    onClick={() => setShowWindowPaymentModal(true)}
                                    className="px-4 py-2 bg-cyan-700 hover:bg-cyan-800 text-white rounded-xl text-xs font-black flex items-center gap-1.5 shadow transition"
                                >
                                    <IndianRupee size={14} /> Record Payment
                                </button>
                            </div>

                            <div className="flex bg-gray-100 p-1 rounded-xl">
                                <button
                                    onClick={() => setWindowLedgerTab('PIPELINE')}
                                    className={`px-4 py-1.5 rounded-lg text-xs font-black transition ${
                                        windowLedgerTab === 'PIPELINE' ? 'bg-white text-cyan-800 shadow' : 'text-gray-600 hover:text-gray-900'
                                    }`}
                                >
                                    Stock Pipeline ({windowProducts.length})
                                </button>
                                <button
                                    onClick={() => setWindowLedgerTab('ENTRIES')}
                                    className={`px-4 py-1.5 rounded-lg text-xs font-black transition ${
                                        windowLedgerTab === 'ENTRIES' ? 'bg-white text-cyan-800 shadow' : 'text-gray-600 hover:text-gray-900'
                                    }`}
                                >
                                    Work Log ({windowEntries.length})
                                </button>
                                <button
                                    onClick={() => setWindowLedgerTab('PAYMENTS')}
                                    className={`px-4 py-1.5 rounded-lg text-xs font-black transition ${
                                        windowLedgerTab === 'PAYMENTS' ? 'bg-white text-cyan-800 shadow' : 'text-gray-600 hover:text-gray-900'
                                    }`}
                                >
                                    Payments ({windowPayments.length})
                                </button>
                            </div>
                        </div>

                        {/* Subtab 1: Pipeline */}
                        {windowLedgerTab === 'PIPELINE' && (
                            <div className="bg-white rounded-3xl border border-gray-200 shadow-sm overflow-hidden">
                                <div className="p-4 bg-gray-50/80 border-b border-gray-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                                    <div>
                                        <h4 className="font-black text-gray-900 text-base">Window Envelope Production Pipeline</h4>
                                        <p className="text-xs text-gray-500 font-bold">Track stage-by-stage stock from cutter's punched window cut to factory finished envelopes</p>
                                    </div>
                                    <div className="flex items-center gap-1.5 bg-emerald-100 text-emerald-900 px-3.5 py-1.5 rounded-xl shrink-0 font-black text-xs">
                                        <CheckCircle2 size={16} className="text-emerald-700" />
                                        <span>Active Pipeline Items: {displayedWindowProducts.length}</span>
                                    </div>
                                </div>

                                <div className="overflow-x-auto">
                                    {displayedWindowProducts.length === 0 ? (
                                        <div className="p-12 text-center text-gray-400 font-bold">
                                            <p className="text-base text-gray-600 font-black">No active window cuts or envelopes in pipeline.</p>
                                            <p className="text-xs text-gray-400 mt-1">
                                                Only products with window punched cuts, with plastic man, or ready for making are displayed here. When cutting orders are created for window envelopes, they will appear here automatically.
                                            </p>
                                        </div>
                                    ) : (
                                        <table className="w-full text-left text-sm">
                                            <thead className="bg-gray-100/70 text-gray-600 font-black text-xs uppercase border-b border-gray-200">
                                                <tr>
                                                    <th className="px-6 py-3.5">Window Envelope</th>
                                                    <th className="px-6 py-3.5">Size</th>
                                                    <th className="px-6 py-3.5 text-center bg-amber-50/50">1. Punched Cuts (WIP)</th>
                                                    <th className="px-6 py-3.5 text-center bg-blue-50/50">2. At Plastic Man</th>
                                                    <th className="px-6 py-3.5 text-center bg-emerald-50/50">3. Ready for Making</th>
                                                    <th className="px-6 py-3.5 text-center bg-purple-50/50">4. Factory Finished</th>
                                                    <th className="px-6 py-3.5 text-center">Quick Action</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-gray-100 font-medium text-gray-700">
                                                {displayedWindowProducts.map((p, idx) => {
                                                    const windowCut = p.current_stock_window_cut || 0;
                                                    const windowPasting = p.current_stock_window_pasting || 0;
                                                    const readyForMaking = p.current_stock_cut || 0;
                                                    const factoryFinished = p.current_stock_factory || 0;

                                                    return (
                                                        <tr key={`${p.id}_${idx}`} className="hover:bg-gray-50/80 transition">
                                                            <td className="px-6 py-4">
                                                                <div className="font-black text-gray-900">{p.name}</div>
                                                                <div className="text-xs text-gray-400 font-bold">{p.category || 'Window Envelope'}</div>
                                                            </td>
                                                            <td className="px-6 py-4 font-mono font-bold text-gray-600">{p.size}</td>
                                                            
                                                            {/* Stage 1 */}
                                                            <td className="px-6 py-4 text-center bg-amber-50/20">
                                                                <span className={`font-mono font-black text-base ${windowCut > 0 ? 'text-amber-800' : 'text-gray-300'}`}>
                                                                    {windowCut.toLocaleString()}
                                                                </span>
                                                            </td>

                                                            {/* Stage 2 */}
                                                            <td className="px-6 py-4 text-center bg-blue-50/20">
                                                                <span className={`font-mono font-black text-base ${windowPasting > 0 ? 'text-blue-800' : 'text-gray-300'}`}>
                                                                    {windowPasting.toLocaleString()}
                                                                </span>
                                                            </td>

                                                            {/* Stage 3 */}
                                                            <td className="px-6 py-4 text-center bg-emerald-50/20">
                                                                <span className={`font-mono font-black text-base ${readyForMaking > 0 ? 'text-emerald-800' : 'text-gray-300'}`}>
                                                                    {readyForMaking.toLocaleString()}
                                                                </span>
                                                            </td>

                                                            {/* Stage 4 */}
                                                            <td className="px-6 py-4 text-center bg-purple-50/20">
                                                                <span className={`font-mono font-black text-base ${factoryFinished > 0 ? 'text-purple-800' : 'text-gray-300'}`}>
                                                                    {factoryFinished.toLocaleString()}
                                                                </span>
                                                            </td>

                                                            {/* Quick Actions */}
                                                            <td className="px-6 py-4 text-center">
                                                                <div className="flex items-center justify-center gap-1.5 flex-wrap">
                                                                    {windowCut > 0 && (
                                                                        <button
                                                                            onClick={() => {
                                                                                setWindowSendProduct(p);
                                                                                setWindowSendQty(String(windowCut));
                                                                                setShowWindowSendModal(true);
                                                                            }}
                                                                            className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold shadow-sm transition"
                                                                            title="Send available window cut stock to plastic man"
                                                                        >
                                                                            Send →
                                                                        </button>
                                                                    )}
                                                                    {windowPasting > 0 && (
                                                                        <button
                                                                            onClick={() => {
                                                                                setWindowReceiveProduct(p);
                                                                                setWindowReceiveQty(String(windowPasting));
                                                                                setShowWindowReceiveModal(true);
                                                                            }}
                                                                            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shadow-sm transition"
                                                                            title="Receive completed stock back into ready cut stock"
                                                                        >
                                                                            Receive ←
                                                                        </button>
                                                                    )}
                                                                    <button
                                                                        onClick={() => handleStartEditProductStock(p)}
                                                                        className="p-1 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                                                                        title="Adjust Window Stock Levels"
                                                                    >
                                                                        <Pencil size={15} />
                                                                    </button>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* Subtab 2: Work Log */}
                        {windowLedgerTab === 'ENTRIES' && (
                            <div className="bg-white rounded-3xl border border-gray-200 shadow-sm overflow-hidden">
                                <div className="p-4 bg-gray-50/80 border-b border-gray-200">
                                    <h4 className="font-black text-gray-900 text-base">Window Plastic Man Dispatch & Receipt Log</h4>
                                    <p className="text-xs text-gray-500 font-bold">Records of all stock sent for plastic film application and received back</p>
                                </div>

                                <div className="overflow-x-auto">
                                    {windowEntries.length === 0 ? (
                                        <div className="p-8 text-center text-gray-400 font-bold">
                                            No dispatch or receipt records found yet.
                                        </div>
                                    ) : (
                                        <table className="w-full text-left text-sm">
                                            <thead className="bg-gray-100/70 text-gray-600 font-black text-xs uppercase border-b border-gray-200">
                                                <tr>
                                                    <th className="px-6 py-3.5">Date</th>
                                                    <th className="px-6 py-3.5">Type</th>
                                                    <th className="px-6 py-3.5">Vendor / Contact</th>
                                                    <th className="px-6 py-3.5">Envelope Product</th>
                                                    <th className="px-6 py-3.5">Size</th>
                                                    <th className="px-6 py-3.5 text-right">Quantity</th>
                                                    <th className="px-6 py-3.5 text-right">Rate / 1000</th>
                                                    <th className="px-6 py-3.5 text-right">Total Cost</th>
                                                    <th className="px-6 py-3.5 text-center">Action</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-gray-100 font-medium text-gray-700">
                                                {windowEntries.map(entry => {
                                                    const isSent = entry.type === 'SENT_TO_PLASTIC_MAN';
                                                    return (
                                                        <tr key={entry.id} className="hover:bg-gray-50/80 transition">
                                                            <td className="px-6 py-3.5 font-mono text-xs text-gray-500">
                                                                {new Date(entry.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                                                            </td>
                                                            <td className="px-6 py-3.5">
                                                                <span className={`px-2.5 py-1 rounded-full text-xs font-black ${
                                                                    isSent ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-900'
                                                                }`}>
                                                                    {isSent ? 'DISPATCHED' : 'RECEIVED'}
                                                                </span>
                                                            </td>
                                                            <td className="px-6 py-3.5 font-bold text-gray-800">{entry.vendorName}</td>
                                                            <td className="px-6 py-3.5 font-black text-gray-900">{entry.productName}</td>
                                                            <td className="px-6 py-3.5 text-gray-500 font-mono">{entry.size}</td>
                                                            <td className="px-6 py-3.5 text-right font-black font-mono text-gray-900">
                                                                {entry.quantity.toLocaleString()}
                                                            </td>
                                                            <td className="px-6 py-3.5 text-right font-mono text-gray-600">
                                                                {entry.ratePerThousand ? `₹${entry.ratePerThousand}` : '-'}
                                                            </td>
                                                            <td className="px-6 py-3.5 text-right font-black font-mono text-purple-700">
                                                                {entry.totalCost ? `₹${entry.totalCost.toFixed(2)}` : '-'}
                                                            </td>
                                                            <td className="px-6 py-3.5 text-center">
                                                                <div className="flex items-center justify-center gap-1.5">
                                                                    <button
                                                                        onClick={() => handleStartEditWindowEntry(entry)}
                                                                        className="text-gray-400 hover:text-blue-600 hover:bg-blue-50 p-1.5 rounded-lg transition"
                                                                        title="Edit Record"
                                                                    >
                                                                        <Pencil size={15} />
                                                                    </button>
                                                                    <button
                                                                        onClick={() => handleDeleteWindowEntry(entry.id)}
                                                                        className="text-gray-400 hover:text-red-600 hover:bg-red-50 p-1.5 rounded-lg transition"
                                                                        title="Delete Entry"
                                                                    >
                                                                        <Trash2 size={15} />
                                                                    </button>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* Subtab 3: Payments */}
                        {windowLedgerTab === 'PAYMENTS' && (
                            <div className="bg-white rounded-3xl border border-gray-200 shadow-sm overflow-hidden">
                                <div className="p-4 bg-gray-50/80 border-b border-gray-200 flex justify-between items-center">
                                    <div>
                                        <h4 className="font-black text-gray-900 text-base">Plastic Man Payments Ledger</h4>
                                        <p className="text-xs text-gray-500 font-bold">Payments made for window film application</p>
                                    </div>
                                    <button
                                        onClick={() => setShowWindowPaymentModal(true)}
                                        className="px-3.5 py-1.5 bg-cyan-700 hover:bg-cyan-800 text-white rounded-xl text-xs font-black flex items-center gap-1.5 shadow transition"
                                    >
                                        <Plus size={14} /> Record Payment
                                    </button>
                                </div>

                                <div className="overflow-x-auto">
                                    {windowPayments.length === 0 ? (
                                        <div className="p-8 text-center text-gray-400 font-bold">
                                            No payment records found yet. Click "Record Payment" to log disbursements.
                                        </div>
                                    ) : (
                                        <table className="w-full text-left text-sm">
                                            <thead className="bg-gray-100/70 text-gray-600 font-black text-xs uppercase border-b border-gray-200">
                                                <tr>
                                                    <th className="px-6 py-3.5">Date</th>
                                                    <th className="px-6 py-3.5">Vendor / Contact</th>
                                                    <th className="px-6 py-3.5">Payment Mode</th>
                                                    <th className="px-6 py-3.5">Notes</th>
                                                    <th className="px-6 py-3.5 text-right">Amount Paid</th>
                                                    <th className="px-6 py-3.5 text-center">Action</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-gray-100 font-medium text-gray-700">
                                                {windowPayments.map(p => (
                                                    <tr key={p.id} className="hover:bg-gray-50/80 transition">
                                                        <td className="px-6 py-3.5 font-mono text-xs text-gray-500">
                                                            {new Date(p.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                                                        </td>
                                                        <td className="px-6 py-3.5 font-bold text-gray-900">{p.vendorName}</td>
                                                        <td className="px-6 py-3.5">
                                                            <span className="font-bold text-xs bg-gray-100 text-gray-700 px-2 py-0.5 rounded">
                                                                {p.paymentMode}
                                                            </span>
                                                        </td>
                                                        <td className="px-6 py-3.5 text-gray-600 text-xs">{p.notes || '-'}</td>
                                                        <td className="px-6 py-3.5 text-right font-black font-mono text-emerald-600 text-base">
                                                            ₹{p.amount.toFixed(2)}
                                                        </td>
                                                        <td className="px-6 py-3.5 text-center">
                                                            <div className="flex items-center justify-center gap-1.5">
                                                                <button
                                                                    onClick={() => handleStartEditWindowPayment(p)}
                                                                    className="text-gray-400 hover:text-blue-600 hover:bg-blue-50 p-1.5 rounded-lg transition"
                                                                    title="Edit Payment"
                                                                >
                                                                    <Pencil size={15} />
                                                                </button>
                                                                <button
                                                                    onClick={() => handleDeleteWindowPayment(p.id)}
                                                                    className="text-gray-400 hover:text-red-600 hover:bg-red-50 p-1.5 rounded-lg transition"
                                                                    title="Delete Payment"
                                                                >
                                                                    <Trash2 size={15} />
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                ) : (
                    <>
                        {/* Available Sticker Goods / Factory Stock Cards */}
                <div>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
                        <div>
                            <h3 className="text-xl font-black text-gray-900 flex items-center gap-2">
                                {viewMode === 'SPECIAL' ? (
                                    <>
                                        <span>📦 Received Sticker Envelopes Awaiting Gumming</span>
                                        <span className="text-xs bg-purple-100 text-purple-800 font-bold px-2 py-0.5 rounded-full">
                                            Click item to send to Kamran / Gopu
                                        </span>
                                    </>
                                ) : 'Available Stock'}
                            </h3>
                            {viewMode === 'ENVELOPES' && (
                                <p className="text-xs font-bold text-gray-500 mt-0.5">
                                    Total finished envelopes ready in factory storage for van dispatch
                                </p>
                            )}
                        </div>

                        {/* Top Total Envelopes Sum Banner */}
                        {viewMode === 'ENVELOPES' && (
                            <div className="flex items-center gap-3.5 bg-white px-5 py-3 rounded-2xl border-2 border-emerald-300 shadow-sm">
                                <div className="p-2.5 bg-emerald-100 text-emerald-700 rounded-xl">
                                    <Boxes size={26} />
                                </div>
                                <div>
                                    <div className="text-[11px] font-black uppercase text-emerald-800 tracking-wider">
                                        Total Available Envelopes
                                    </div>
                                    <div className="flex items-baseline gap-2">
                                        <span className="text-3xl font-black font-mono text-emerald-700">
                                            {envelopeStats.totalAll.toLocaleString()}
                                        </span>
                                        <span className="text-xs font-bold text-gray-500">pcs in factory</span>
                                    </div>
                                </div>
                                <div className="hidden lg:flex items-center gap-2 pl-4 border-l border-gray-200 text-xs font-bold text-gray-600">
                                    <span className="px-2.5 py-1 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800">
                                        🏢 In-House: <span className="font-mono font-black">{envelopeStats.totalInhouse.toLocaleString()}</span>
                                    </span>
                                    <span className="px-2.5 py-1 bg-orange-50 border border-orange-200 rounded-lg text-orange-800">
                                        🏬 Outside: <span className="font-mono font-black">{envelopeStats.totalOutside.toLocaleString()}</span>
                                    </span>
                                    {category !== 'All' && (
                                        <span className="px-2.5 py-1 bg-blue-50 border border-blue-200 rounded-lg text-blue-800">
                                            🏷️ {category.replace(' Envelope', '')}: <span className="font-mono font-black">{envelopeStats.totalFiltered.toLocaleString()}</span>
                                        </span>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>

                    {filteredItems.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-48 text-gray-400 bg-white rounded-2xl border-2 border-dashed border-gray-200">
                            <Boxes size={48} className="mb-2 opacity-20"/>
                            <p className="text-lg font-bold">
                                {viewMode === 'SPECIAL' ? 'No Sticker Envelopes Awaiting Gumming' : 'No Factory Stock'}
                            </p>
                            {viewMode === 'SPECIAL' && (
                                <p className="text-xs text-gray-400 mt-1">Finished sticker envelopes from makers will appear here ready to be sent for gumming.</p>
                            )}
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                            {filteredItems.map(item => {
                                let bgColor = 'bg-white';
                                let borderColor = 'border-gray-200';
                                if (item.category.includes('White')) { bgColor = 'bg-white'; }
                                else if (item.category.includes('Kraft')) { bgColor = 'bg-[#f0e6d2]'; borderColor = 'border-[#d89f5b]'; }
                                else if (item.category.includes('Colour')) { bgColor = 'bg-purple-50'; borderColor = 'border-purple-200'; }
                                else if (item.category.includes('Lamination')) { bgColor = 'bg-yellow-50'; borderColor = 'border-yellow-200'; }
                                else if (item.category.includes('Clothlined')) { bgColor = 'bg-green-50'; borderColor = 'border-green-200'; }

                                const isOutside = item.sourceType === 'OUTSIDE';
                                const sourceColor = isOutside ? 'bg-orange-100 text-orange-700 border-orange-200' : 'bg-emerald-100 text-emerald-700 border-emerald-200';

                                return (
                                    <div 
                                        key={item.id} 
                                        onClick={() => { 
                                            if (viewMode === 'SPECIAL') {
                                                setGummingModalItem(item);
                                                setGummingQty(String(item.qty));
                                                setGummingPerson('KAMRAN');
                                                const p = products.find(prod => prod.id === item.productId);
                                                setGummingRate(String(p?.makingRate || 100));
                                            }
                                        }}
                                        className={`${bgColor} border-2 ${borderColor} rounded-2xl p-6 shadow-sm flex flex-col justify-between min-h-[160px] ${viewMode === 'SPECIAL' || viewMode === 'ENVELOPES' ? 'cursor-pointer hover:border-emerald-500 hover:shadow-lg' : 'hover:shadow-md'} transition-all`}
                                    >
                                        <div>
                                            <div className="flex justify-between items-start mb-2">
                                                <div className={`text-[10px] uppercase font-black px-2 py-1 rounded-md border ${sourceColor} flex items-center gap-1`}>
                                                    {isOutside ? <Store size={12}/> : <Building2 size={12}/>}
                                                    {isOutside ? 'Outside Maker' : 'In-house Maker'}
                                                </div>
                                                {viewMode === 'SPECIAL' && (
                                                    <span className="text-[10px] font-black uppercase px-2 py-0.5 bg-purple-100 text-purple-800 rounded">
                                                        Send Gumming →
                                                    </span>
                                                )}
                                            </div>
                                            <div className="font-black text-xl leading-tight text-gray-900 line-clamp-2">{item.name}</div>
                                            <div className="text-sm font-bold text-gray-500 mt-2 bg-white/50 inline-block px-2 py-1 rounded">{item.category.replace(' Envelope', '')} • {item.size}</div>
                                        </div>
                                        <div className="text-right mt-6 pt-4 border-t border-black/10">
                                            <span className={`text-5xl font-black font-mono ${viewMode === 'SPECIAL' ? 'text-purple-600' : 'text-emerald-600'}`}>
                                                {item.qty.toLocaleString()}
                                            </span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* SPECIAL / STICKER: Gumming Active Stock Cards */}
                {viewMode === 'SPECIAL' && gummingItems.length > 0 && (
                    <div className="pt-4 border-t border-gray-200">
                        <h3 className="text-2xl font-black text-gray-800 mb-4 flex items-center gap-2">
                            <span className="bg-purple-100 text-purple-700 px-3 py-1 rounded-xl">Current Stock Under Gumming</span>
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                            {gummingItems.map(item => (
                                <div key={item.id} className="bg-white border-2 border-purple-200 rounded-2xl p-6 shadow-sm flex flex-col justify-between min-h-[160px]">
                                    <div>
                                        <div className="font-black text-xl leading-tight text-gray-900 line-clamp-2">{item.name}</div>
                                        <div className="text-sm font-bold text-gray-500 mt-2 bg-purple-50 inline-block px-2 py-1 rounded text-purple-700">{item.category.replace(' Envelope', '')} • {item.size}</div>
                                    </div>
                                    <div className="text-right mt-6 pt-4 border-t border-purple-100">
                                        <span className="text-4xl font-black font-mono text-purple-600">
                                            {item.qty.toLocaleString()}
                                        </span>
                                    </div>
                                    <div className="flex justify-between mt-3 text-xs font-bold bg-purple-50 p-2 rounded-lg text-purple-900">
                                        <span>Kamran: {(item as any).gummingKamran.toLocaleString()} pcs</span>
                                        <span>Gopu: {(item as any).gummingGopu.toLocaleString()} pcs</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* SPECIAL / STICKER: Gumming Work Ledger & Payment Tracking Hub */}
                {viewMode === 'SPECIAL' && (
                    <div className="pt-6 border-t-2 border-purple-200 space-y-6">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                            <div>
                                <h3 className="text-2xl font-black text-gray-900 flex items-center gap-2">
                                    <Users className="text-purple-600" size={26} />
                                    Gumming Ledger & Payment Tracker
                                </h3>
                                <p className="text-xs font-bold text-gray-500 mt-0.5">
                                    Track work sent to Kamran & Gopu, calculate piece rates, and log payments
                                </p>
                            </div>

                            {/* Person Filter Pills */}
                            <div className="flex items-center gap-2 bg-gray-200 p-1 rounded-xl">
                                <button
                                    onClick={() => setGummingFilterPerson('ALL')}
                                    className={`px-4 py-1.5 rounded-lg text-xs font-bold transition ${
                                        gummingFilterPerson === 'ALL' ? 'bg-white shadow text-gray-900' : 'text-gray-600 hover:text-gray-900'
                                    }`}
                                >
                                    Both Makers
                                </button>
                                <button
                                    onClick={() => setGummingFilterPerson('KAMRAN')}
                                    className={`px-4 py-1.5 rounded-lg text-xs font-bold transition ${
                                        gummingFilterPerson === 'KAMRAN' ? 'bg-purple-600 text-white shadow' : 'text-gray-600 hover:text-gray-900'
                                    }`}
                                >
                                    Kamran Only
                                </button>
                                <button
                                    onClick={() => setGummingFilterPerson('GOPU')}
                                    className={`px-4 py-1.5 rounded-lg text-xs font-bold transition ${
                                        gummingFilterPerson === 'GOPU' ? 'bg-purple-600 text-white shadow' : 'text-gray-600 hover:text-gray-900'
                                    }`}
                                >
                                    Gopu Only
                                </button>
                            </div>
                        </div>

                        {/* Summary Metrics Cards for Gumming */}
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            {(() => {
                                const currentMetrics = gummingFilterPerson === 'ALL' 
                                    ? gummingMetrics.overall 
                                    : (gummingFilterPerson === 'KAMRAN' ? gummingMetrics.kamran : gummingMetrics.gopu);

                                return (
                                    <>
                                        <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm">
                                            <div className="text-xs font-black uppercase text-gray-400">Total Envelopes Sent</div>
                                            <div className="text-2xl font-black text-gray-900 mt-1 font-mono">
                                                {currentMetrics.totalQty.toLocaleString()} <span className="text-xs text-gray-500 font-normal">pcs</span>
                                            </div>
                                        </div>
                                        <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm">
                                            <div className="text-xs font-black uppercase text-gray-400">Total Work Value</div>
                                            <div className="text-2xl font-black text-purple-600 mt-1 font-mono">
                                                ₹{currentMetrics.totalAccrued.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </div>
                                        </div>
                                        <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm">
                                            <div className="text-xs font-black uppercase text-gray-400">Payments Disbursed</div>
                                            <div className="text-2xl font-black text-emerald-600 mt-1 font-mono">
                                                ₹{currentMetrics.totalPaid.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </div>
                                        </div>
                                        <div className={`bg-white p-4 rounded-2xl border shadow-sm ${currentMetrics.balanceDue > 0 ? 'border-amber-300 bg-amber-50/40' : 'border-gray-200'}`}>
                                            <div className="text-xs font-black uppercase text-amber-700 flex items-center justify-between">
                                                <span>Net Balance Payable</span>
                                                {currentMetrics.balanceDue > 0 && <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping"></span>}
                                            </div>
                                            <div className="text-2xl font-black text-amber-700 mt-1 font-mono">
                                                ₹{currentMetrics.balanceDue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </div>
                                        </div>
                                    </>
                                );
                            })()}
                        </div>

                        {/* Ledger Tabs */}
                        <div className="bg-white rounded-3xl border border-gray-200 shadow-sm overflow-hidden">
                            <div className="flex border-b border-gray-200 px-6 pt-4 justify-between items-center bg-gray-50">
                                <div className="flex gap-4">
                                    <button
                                        onClick={() => setGummingLedgerTab('ENTRIES')}
                                        className={`pb-3 text-sm font-black border-b-2 transition ${
                                            gummingLedgerTab === 'ENTRIES' 
                                                ? 'border-purple-600 text-purple-700' 
                                                : 'border-transparent text-gray-500 hover:text-gray-900'
                                        }`}
                                    >
                                        Work Sent to Gumming ({displayedGummingEntries.length})
                                    </button>
                                    <button
                                        onClick={() => setGummingLedgerTab('PAYMENTS')}
                                        className={`pb-3 text-sm font-black border-b-2 transition ${
                                            gummingLedgerTab === 'PAYMENTS' 
                                                ? 'border-purple-600 text-purple-700' 
                                                : 'border-transparent text-gray-500 hover:text-gray-900'
                                        }`}
                                    >
                                        Payment Records ({displayedGummingPayments.length})
                                    </button>
                                </div>

                                <button
                                    onClick={() => setShowPaymentModal(true)}
                                    className="mb-2 px-3.5 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-black flex items-center gap-1.5 shadow transition"
                                >
                                    <Plus size={14} /> Log Payment
                                </button>
                            </div>

                            {/* Tab 1: Work Sent Entries Table */}
                            {gummingLedgerTab === 'ENTRIES' && (
                                <div className="overflow-x-auto">
                                    {displayedGummingEntries.length === 0 ? (
                                        <div className="p-8 text-center text-gray-400 font-bold">
                                            No gumming dispatch records found.
                                        </div>
                                    ) : (
                                        <table className="w-full text-left text-sm">
                                            <thead className="bg-gray-100/70 text-gray-600 font-black text-xs uppercase border-b border-gray-200">
                                                <tr>
                                                    <th className="px-6 py-3">Date</th>
                                                    <th className="px-6 py-3">Maker</th>
                                                    <th className="px-6 py-3">Envelope Product</th>
                                                    <th className="px-6 py-3">Size</th>
                                                    <th className="px-6 py-3 text-right">Quantity</th>
                                                    <th className="px-6 py-3 text-right">Rate / 1000</th>
                                                    <th className="px-6 py-3 text-right">Total Cost</th>
                                                    <th className="px-6 py-3 text-center">Action</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-gray-100 font-medium text-gray-700">
                                                {displayedGummingEntries.map(entry => (
                                                    <tr key={entry.id} className="hover:bg-gray-50/80 transition">
                                                        <td className="px-6 py-3 font-mono text-xs text-gray-500">
                                                            {new Date(entry.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                                                        </td>
                                                        <td className="px-6 py-3">
                                                            <span className={`px-2.5 py-0.5 rounded-full text-xs font-black ${
                                                                entry.person === 'KAMRAN' ? 'bg-purple-100 text-purple-800' : 'bg-blue-100 text-blue-800'
                                                            }`}>
                                                                {entry.person}
                                                            </span>
                                                        </td>
                                                        <td className="px-6 py-3 font-bold text-gray-900">{entry.productName}</td>
                                                        <td className="px-6 py-3 text-gray-500">{entry.size}</td>
                                                        <td className="px-6 py-3 text-right font-black font-mono text-gray-900">
                                                            {entry.quantity.toLocaleString()}
                                                        </td>
                                                        <td className="px-6 py-3 text-right font-mono text-gray-600">
                                                            ₹{entry.ratePerThousand || 100}
                                                        </td>
                                                        <td className="px-6 py-3 text-right font-black font-mono text-purple-700">
                                                            ₹{(entry.totalCost || 0).toFixed(2)}
                                                        </td>
                                                        <td className="px-6 py-3 text-center">
                                                            <button
                                                                onClick={() => handleDeleteGummingEntry(entry.id)}
                                                                className="text-gray-400 hover:text-red-600 p-1 rounded transition"
                                                                title="Delete Entry"
                                                            >
                                                                <Trash2 size={15} />
                                                            </button>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    )}
                                </div>
                            )}

                            {/* Tab 2: Payments Made Table */}
                            {gummingLedgerTab === 'PAYMENTS' && (
                                <div className="overflow-x-auto">
                                    {displayedGummingPayments.length === 0 ? (
                                        <div className="p-8 text-center text-gray-400 font-bold">
                                            No payment records recorded yet. Click "Log Payment" to disburse funds.
                                        </div>
                                    ) : (
                                        <table className="w-full text-left text-sm">
                                            <thead className="bg-gray-100/70 text-gray-600 font-black text-xs uppercase border-b border-gray-200">
                                                <tr>
                                                    <th className="px-6 py-3">Date</th>
                                                    <th className="px-6 py-3">Maker</th>
                                                    <th className="px-6 py-3">Mode</th>
                                                    <th className="px-6 py-3">Notes / Remarks</th>
                                                    <th className="px-6 py-3 text-right">Amount Paid</th>
                                                    <th className="px-6 py-3 text-center">Action</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-gray-100 font-medium text-gray-700">
                                                {displayedGummingPayments.map(payment => (
                                                    <tr key={payment.id} className="hover:bg-gray-50/80 transition">
                                                        <td className="px-6 py-3 font-mono text-xs text-gray-500">
                                                            {new Date(payment.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                                                        </td>
                                                        <td className="px-6 py-3">
                                                            <span className={`px-2.5 py-0.5 rounded-full text-xs font-black ${
                                                                payment.person === 'KAMRAN' ? 'bg-purple-100 text-purple-800' : 'bg-blue-100 text-blue-800'
                                                            }`}>
                                                                {payment.person}
                                                            </span>
                                                        </td>
                                                        <td className="px-6 py-3">
                                                            <span className="font-bold text-xs bg-gray-100 text-gray-700 px-2 py-0.5 rounded">
                                                                {payment.paymentMode}
                                                            </span>
                                                        </td>
                                                        <td className="px-6 py-3 text-gray-600 text-xs">
                                                            {payment.notes || '-'}
                                                        </td>
                                                        <td className="px-6 py-3 text-right font-black font-mono text-emerald-600 text-base">
                                                            ₹{payment.amount.toFixed(2)}
                                                        </td>
                                                        <td className="px-6 py-3 text-center">
                                                            <button
                                                                onClick={() => handleDeleteGummingPayment(payment.id)}
                                                                className="text-gray-400 hover:text-red-600 p-1 rounded transition"
                                                                title="Delete Payment"
                                                            >
                                                                <Trash2 size={15} />
                                                            </button>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                )}
                    </>
                )}
            </div>

            {/* Modal: Send To Gumming */}
            {gummingModalItem && (
                <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
                        <div className="p-6 bg-purple-600 text-white flex justify-between items-center shrink-0">
                            <div>
                                <h3 className="font-black text-xl">Send Sticker Goods to Gumming</h3>
                                <p className="text-xs text-purple-200 mt-0.5">Dispatches stock to Kamran or Gopu</p>
                            </div>
                            <button onClick={() => setGummingModalItem(null)} className="hover:bg-white/20 p-1 rounded"><X size={20}/></button>
                        </div>
                        <div className="p-6">
                            <div className="bg-purple-50 border border-purple-200 rounded-2xl p-4 mb-4">
                                <div className="font-black text-base text-gray-900">{gummingModalItem.name}</div>
                                <div className="text-xs text-purple-700 font-bold mt-1">
                                    Size: {gummingModalItem.size} • Available: {gummingModalItem.qty.toLocaleString()} pcs
                                </div>
                            </div>

                            <form onSubmit={handleSendToGumming} className="space-y-4">
                                <div>
                                    <label className="block text-xs font-black uppercase text-gray-700 mb-1">Select Gumming Person</label>
                                    <select 
                                        value={gummingPerson}
                                        onChange={e => setGummingPerson(e.target.value as any)}
                                        className="w-full text-lg font-bold p-3 border-2 border-purple-200 rounded-xl focus:border-purple-600 outline-none bg-purple-50 text-purple-900"
                                    >
                                        <option value="KAMRAN">Kamran</option>
                                        <option value="GOPU">Gopu</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-black uppercase text-gray-700 mb-1">Quantity to Send (Pieces)</label>
                                    <input 
                                        type="number" 
                                        required 
                                        value={gummingQty}
                                        onChange={e => setGummingQty(e.target.value)}
                                        max={gummingModalItem.qty}
                                        min={1}
                                        className="w-full text-2xl font-black font-mono p-3 border-2 border-purple-200 rounded-xl focus:border-purple-600 outline-none"
                                        placeholder="Quantity"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-black uppercase text-gray-700 mb-1">Rate per 1000 pieces (₹)</label>
                                    <input 
                                        type="number" 
                                        step="1"
                                        required 
                                        value={gummingRate}
                                        onChange={e => setGummingRate(e.target.value)}
                                        className="w-full text-lg font-black font-mono p-3 border-2 border-purple-200 rounded-xl focus:border-purple-600 outline-none"
                                        placeholder="e.g. 100"
                                    />
                                </div>

                                {/* Calculated Total */}
                                <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 flex justify-between items-center text-sm font-bold">
                                    <span className="text-gray-500">Calculated Work Cost:</span>
                                    <span className="text-purple-700 font-black font-mono text-base">
                                        ₹{(((parseInt(gummingQty) || 0) / 1000) * (parseFloat(gummingRate) || 0)).toFixed(2)}
                                    </span>
                                </div>

                                <button type="submit" className="w-full bg-purple-600 text-white font-black py-4 rounded-xl shadow-lg hover:bg-purple-700 transition">
                                    CONFIRM DISPATCH TO GUMMING
                                </button>
                            </form>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal: Record Payment to Gumming Maker */}
            {showPaymentModal && (
                <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
                        <div className="p-6 bg-purple-700 text-white flex justify-between items-center shrink-0">
                            <div>
                                <h3 className="font-black text-xl flex items-center gap-2">
                                    <IndianRupee size={20} /> Record Maker Payment
                                </h3>
                                <p className="text-xs text-purple-200 mt-0.5">Disburse payment to Kamran or Gopu</p>
                            </div>
                            <button onClick={() => setShowPaymentModal(false)} className="hover:bg-white/20 p-1 rounded"><X size={20}/></button>
                        </div>

                        <form onSubmit={handleRecordPayment} className="p-6 space-y-4">
                            <div>
                                <label className="block text-xs font-black uppercase text-gray-700 mb-1">Maker / Person</label>
                                <div className="grid grid-cols-2 gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setPayPerson('KAMRAN')}
                                        className={`py-2.5 rounded-xl text-xs font-black border transition ${
                                            payPerson === 'KAMRAN' ? 'bg-purple-600 text-white border-purple-600 shadow' : 'bg-gray-50 text-gray-700 border-gray-200'
                                        }`}
                                    >
                                        Kamran
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setPayPerson('GOPU')}
                                        className={`py-2.5 rounded-xl text-xs font-black border transition ${
                                            payPerson === 'GOPU' ? 'bg-purple-600 text-white border-purple-600 shadow' : 'bg-gray-50 text-gray-700 border-gray-200'
                                        }`}
                                    >
                                        Gopu
                                    </button>
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-black uppercase text-gray-700 mb-1">Payment Amount (₹)</label>
                                <input
                                    type="number"
                                    step="0.01"
                                    required
                                    value={payAmount}
                                    onChange={e => setPayAmount(e.target.value)}
                                    placeholder="Enter amount paid"
                                    className="w-full text-2xl font-black font-mono p-3 border-2 border-purple-200 rounded-xl focus:border-purple-600 outline-none"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-black uppercase text-gray-700 mb-1">Payment Date</label>
                                <input
                                    type="date"
                                    required
                                    value={payDate}
                                    onChange={e => setPayDate(e.target.value)}
                                    className="w-full font-bold p-3 border-2 border-purple-200 rounded-xl focus:border-purple-600 outline-none text-sm"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-black uppercase text-gray-700 mb-1">Payment Mode</label>
                                <div className="grid grid-cols-2 gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setPayMode('CASH')}
                                        className={`py-2 rounded-xl text-xs font-black border transition ${
                                            payMode === 'CASH' ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-gray-50 text-gray-700 border-gray-200'
                                        }`}
                                    >
                                        💵 Cash
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setPayMode('UPI')}
                                        className={`py-2 rounded-xl text-xs font-black border transition ${
                                            payMode === 'UPI' ? 'bg-blue-600 text-white border-blue-600' : 'bg-gray-50 text-gray-700 border-gray-200'
                                        }`}
                                    >
                                        📱 UPI / Bank
                                    </button>
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-black uppercase text-gray-700 mb-1">Notes / Remarks (Optional)</label>
                                <input
                                    type="text"
                                    value={payNotes}
                                    onChange={e => setPayNotes(e.target.value)}
                                    placeholder="e.g. Weekly settlement, cash advance"
                                    className="w-full font-medium p-3 border-2 border-purple-200 rounded-xl focus:border-purple-600 outline-none text-sm"
                                />
                            </div>

                            <button type="submit" className="w-full bg-purple-700 hover:bg-purple-800 text-white font-black py-4 rounded-xl shadow-lg transition">
                                RECORD PAYMENT
                            </button>
                        </form>
                    </div>
                </div>
            )}
        
            {/* Modal: Direct Receive Readymade Goods */}
            {showDirectReceive && (
                <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
                        <div className="p-5 bg-indigo-600 text-white flex justify-between items-center">
                            <div>
                                <h3 className="font-black text-xl flex items-center gap-2"><Truck size={22}/> Direct Stock Inward</h3>
                                <p className="text-xs text-indigo-200 mt-0.5">Stock clothlined, polynet, laminated, or standard envelopes directly into factory</p>
                            </div>
                            <button onClick={() => setShowDirectReceive(false)} className="hover:bg-white/20 p-1.5 rounded-lg transition"><X size={20}/></button>
                        </div>

                        {/* Mode Switcher */}
                        <div className="p-4 bg-indigo-50/60 border-b border-indigo-100 flex gap-2">
                            <button
                                type="button"
                                onClick={() => setIsAddingNewReadymadeGood(false)}
                                className={`flex-1 py-2 rounded-xl text-xs font-black transition ${
                                    !isAddingNewReadymadeGood ? 'bg-indigo-600 text-white shadow' : 'bg-white text-indigo-800 border border-indigo-200 hover:bg-indigo-100'
                                }`}
                            >
                                Existing Products
                            </button>
                            <button
                                type="button"
                                onClick={() => setIsAddingNewReadymadeGood(true)}
                                className={`flex-1 py-2 rounded-xl text-xs font-black transition ${
                                    isAddingNewReadymadeGood ? 'bg-indigo-600 text-white shadow' : 'bg-white text-indigo-800 border border-indigo-200 hover:bg-indigo-100'
                                }`}
                            >
                                + Add New Product Line
                            </button>
                        </div>

                        <form onSubmit={handleDirectReceive} className="p-6 space-y-4">
                            {!isAddingNewReadymadeGood ? (
                                <>
                                    <div>
                                        <label className="block text-xs font-black text-gray-700 uppercase mb-1">Product Category</label>
                                        <select 
                                            value={receiveType} 
                                            onChange={e => {
                                                setReceiveType(e.target.value);
                                                setReceiveSize('');
                                                setCustomReceiveSize('');
                                            }}
                                            className="w-full border-2 border-gray-200 rounded-xl p-3 font-bold focus:border-indigo-500 outline-none text-base bg-gray-50 focus:bg-white"
                                            required
                                        >
                                            <option value="Green Clothlined">Clothlined (Green)</option>
                                            <option value="Yellow Clothlined">Clothlined (Yellow)</option>
                                            <option value="Blue Clothlined">Clothlined (Blue)</option>
                                            <option value="Green Polynet">Polynet (Green)</option>
                                            <option value="Blue Polynet">Polynet (Blue)</option>
                                            <option value="Lamination Envelope">Lamination Envelope</option>
                                            <option value="Window Envelope">Window Envelope</option>
                                            <option value="Kraft Envelope">Kraft Envelope</option>
                                            <option value="White Envelope">White Envelope</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-black text-gray-700 uppercase mb-1">Size</label>
                                        <select 
                                            value={receiveSize} 
                                            onChange={e => setReceiveSize(e.target.value)}
                                            className="w-full border-2 border-gray-200 rounded-xl p-3 font-bold focus:border-indigo-500 outline-none text-base bg-gray-50 focus:bg-white"
                                            required
                                        >
                                            <option value="">-- Select Size --</option>
                                            {[...new Set(products.filter(p => (p.category || '').toLowerCase().includes(receiveType.toLowerCase().split(' ')[0]) || (p.category || '').toLowerCase().includes(receiveType.toLowerCase().split(' ')[1] || '')).map(p => p.size))].sort().map(s => (
                                                <option key={s} value={s}>{s}</option>
                                            ))}
                                            <option value="CUSTOM">-- Enter Custom Size --</option>
                                        </select>
                                    </div>

                                    {receiveSize === 'CUSTOM' && (
                                        <div>
                                            <label className="block text-xs font-black text-indigo-700 uppercase mb-1">Custom Size (e.g. 10x12, 11x5)</label>
                                            <input
                                                type="text"
                                                value={customReceiveSize}
                                                onChange={e => setCustomReceiveSize(e.target.value)}
                                                placeholder="e.g. 10x12"
                                                className="w-full border-2 border-indigo-300 rounded-xl p-3 font-bold focus:border-indigo-500 outline-none text-base bg-indigo-50/50"
                                                required
                                            />
                                        </div>
                                    )}
                                </>
                            ) : (
                                <>
                                    <div>
                                        <label className="block text-xs font-black text-gray-700 uppercase mb-1">New Product Category</label>
                                        <input
                                            type="text"
                                            value={newReadymadeCategory}
                                            onChange={e => setNewReadymadeCategory(e.target.value)}
                                            placeholder="e.g. Clothlined, Polynet, Heavy Lamination"
                                            className="w-full border-2 border-gray-200 rounded-xl p-3 font-bold focus:border-indigo-500 outline-none text-base"
                                            required
                                        />
                                    </div>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-xs font-black text-gray-700 uppercase mb-1">Size</label>
                                            <input
                                                type="text"
                                                value={newReadymadeSize}
                                                onChange={e => setNewReadymadeSize(e.target.value)}
                                                placeholder="e.g. 11x5 or 12x10"
                                                className="w-full border-2 border-gray-200 rounded-xl p-3 font-bold focus:border-indigo-500 outline-none text-base"
                                                required
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-black text-gray-700 uppercase mb-1">Rate / Price (₹)</label>
                                            <input
                                                type="number"
                                                step="0.01"
                                                value={newReadymadePrice}
                                                onChange={e => setNewReadymadePrice(e.target.value)}
                                                placeholder="e.g. 3.50"
                                                className="w-full border-2 border-gray-200 rounded-xl p-3 font-bold focus:border-indigo-500 outline-none text-base"
                                            />
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-black text-gray-700 uppercase mb-1">Product Title / Name (Optional)</label>
                                        <input
                                            type="text"
                                            value={newReadymadeName}
                                            onChange={e => setNewReadymadeName(e.target.value)}
                                            placeholder={newReadymadeSize && newReadymadeCategory ? `${newReadymadeSize} ${newReadymadeCategory}` : "e.g. 11x5 Green Clothlined Envelope"}
                                            className="w-full border-2 border-gray-200 rounded-xl p-3 font-bold focus:border-indigo-500 outline-none text-base"
                                        />
                                    </div>
                                </>
                            )}

                            <div>
                                <label className="block text-xs font-black text-gray-700 uppercase mb-1">Quantity Received (Pieces)</label>
                                <input 
                                    type="number" 
                                    value={receiveQty}
                                    onChange={e => setReceiveQty(e.target.value)}
                                    className="w-full border-2 border-indigo-200 rounded-xl p-3 font-black focus:border-indigo-500 outline-none text-2xl font-mono text-indigo-900 bg-indigo-50/30"
                                    placeholder="e.g. 5000"
                                    required
                                />
                            </div>

                            <button type="submit" className="w-full bg-indigo-600 text-white font-black py-4 rounded-2xl hover:bg-indigo-700 shadow-lg text-lg transition flex items-center justify-center gap-2">
                                <Truck size={20}/> ADD TO FACTORY STOCK
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal: Send Cuttings to Window Plastic Man */}
            {showWindowSendModal && (
                <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
                        <div className="p-5 bg-amber-600 text-white flex justify-between items-center">
                            <div>
                                <h3 className="font-black text-xl flex items-center gap-2"><Truck size={20}/> Send Cuts to Plastic Man</h3>
                                <p className="text-xs text-amber-200 mt-0.5">Dispatches punched window envelopes for film application</p>
                            </div>
                            <button onClick={() => setShowWindowSendModal(false)} className="hover:bg-white/20 p-1.5 rounded-lg transition"><X size={20}/></button>
                        </div>

                        <form onSubmit={handleSendToWindowPlastic} className="p-6 space-y-4">
                            <div>
                                <label className="block text-xs font-black uppercase text-gray-700 mb-1">Select Window Envelope</label>
                                {sendableWindowProducts.length === 0 ? (
                                    <div className="bg-amber-50 border border-amber-300 rounded-xl p-3 text-xs font-bold text-amber-900">
                                        ⚠️ No window-punched cuts available in stock to send.
                                    </div>
                                ) : (
                                    <select 
                                        value={windowSendProduct?.id || ''}
                                        onChange={e => {
                                            const p = sendableWindowProducts.find(prod => prod.id === e.target.value) || null;
                                            setWindowSendProduct(p);
                                            if (p && (p.current_stock_window_cut || 0) > 0) {
                                                setWindowSendQty(String(p.current_stock_window_cut));
                                            }
                                        }}
                                        className="w-full text-base font-bold p-3 border-2 border-amber-200 rounded-xl focus:border-amber-600 outline-none bg-amber-50/50"
                                        required
                                    >
                                        <option value="">-- Choose Window Product with Punched Cuts --</option>
                                        {sendableWindowProducts.map(p => (
                                            <option key={p.id} value={p.id}>
                                                {p.name} ({p.size}) — {p.current_stock_window_cut || 0} pcs cut
                                            </option>
                                        ))}
                                    </select>
                                )}
                            </div>

                            {windowSendProduct && (
                                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs font-bold text-amber-900 flex justify-between">
                                    <span>Available Window Cut Stock:</span>
                                    <span className="font-mono font-black text-sm">{(windowSendProduct.current_stock_window_cut || 0).toLocaleString()} pcs</span>
                                </div>
                            )}

                            <div>
                                <label className="block text-xs font-black uppercase text-gray-700 mb-1">Plastic Man / Vendor Name</label>
                                <input 
                                    type="text"
                                    value={windowSendVendor}
                                    onChange={e => setWindowSendVendor(e.target.value)}
                                    placeholder="e.g. Window Plastic Man, Raju Plastic"
                                    className="w-full text-base font-bold p-3 border-2 border-gray-200 rounded-xl focus:border-amber-600 outline-none"
                                    required
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-black uppercase text-gray-700 mb-1">Quantity (Pieces)</label>
                                    <input 
                                        type="number"
                                        value={windowSendQty}
                                        onChange={e => setWindowSendQty(e.target.value)}
                                        max={windowSendProduct ? windowSendProduct.current_stock_window_cut || undefined : undefined}
                                        placeholder="e.g. 5000"
                                        className="w-full text-xl font-mono font-black p-3 border-2 border-amber-200 rounded-xl focus:border-amber-600 outline-none text-amber-900 bg-amber-50/30"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-black uppercase text-gray-700 mb-1">Rate / 1,000 cuts (₹)</label>
                                    <input 
                                        type="number"
                                        step="0.01"
                                        value={windowSendRate}
                                        onChange={e => setWindowSendRate(e.target.value)}
                                        placeholder="e.g. 70"
                                        className="w-full text-xl font-mono font-black p-3 border-2 border-gray-200 rounded-xl focus:border-amber-600 outline-none text-gray-800"
                                        required
                                    />
                                </div>
                            </div>

                            {windowSendQty && windowSendRate && (
                                <div className="bg-amber-100/70 p-3 rounded-xl border border-amber-200 flex justify-between items-center text-xs font-black text-amber-950">
                                    <span>Calculated Work Cost:</span>
                                    <span className="font-mono text-base">
                                        ₹{((parseInt(windowSendQty) || 0) * (parseFloat(windowSendRate) || 0) / 1000).toFixed(2)}
                                    </span>
                                </div>
                            )}

                            <div>
                                <label className="block text-xs font-black uppercase text-gray-700 mb-1">Notes / Remarks (Optional)</label>
                                <input 
                                    type="text"
                                    value={windowSendNotes}
                                    onChange={e => setWindowSendNotes(e.target.value)}
                                    placeholder="e.g. Batch #4 for standard client"
                                    className="w-full text-sm font-medium p-3 border-2 border-gray-200 rounded-xl focus:border-amber-600 outline-none"
                                />
                            </div>

                            <button 
                                type="submit"
                                disabled={!windowSendProduct || (windowSendProduct.current_stock_window_cut || 0) <= 0}
                                className="w-full bg-amber-600 hover:bg-amber-700 disabled:opacity-40 text-white font-black py-3.5 rounded-xl shadow-md transition flex items-center justify-center gap-2 cursor-pointer"
                            >
                                <Truck size={18} /> DISPATCH CUTTINGS
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal: Receive Finished Cuts from Window Plastic Man */}
            {showWindowReceiveModal && (
                <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
                        <div className="p-5 bg-emerald-600 text-white flex justify-between items-center">
                            <div>
                                <h3 className="font-black text-xl flex items-center gap-2"><CheckCircle2 size={20}/> Receive Completed Cuts</h3>
                                <p className="text-xs text-emerald-200 mt-0.5">Adds stock into Cut Stock ready for envelope makers</p>
                            </div>
                            <button onClick={() => setShowWindowReceiveModal(false)} className="hover:bg-white/20 p-1.5 rounded-lg transition"><X size={20}/></button>
                        </div>

                        <form onSubmit={handleReceiveFromWindowPlastic} className="p-6 space-y-4">
                            <div>
                                <label className="block text-xs font-black uppercase text-gray-700 mb-1">Select Window Envelope</label>
                                {receivableWindowProducts.length === 0 ? (
                                    <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-3 text-xs font-bold text-emerald-900">
                                        ⚠️ No window envelopes are currently with plastic man to receive.
                                    </div>
                                ) : (
                                    <select 
                                        value={windowReceiveProduct?.id || ''}
                                        onChange={e => {
                                            const p = receivableWindowProducts.find(prod => prod.id === e.target.value) || null;
                                            setWindowReceiveProduct(p);
                                            if (p && (p.current_stock_window_pasting || 0) > 0) {
                                                setWindowReceiveQty(String(p.current_stock_window_pasting));
                                            }
                                        }}
                                        className="w-full text-base font-bold p-3 border-2 border-emerald-200 rounded-xl focus:border-emerald-600 outline-none bg-emerald-50/50"
                                        required
                                    >
                                        <option value="">-- Choose Window Product with Plastic Man --</option>
                                        {receivableWindowProducts.map(p => (
                                            <option key={p.id} value={p.id}>
                                                {p.name} ({p.size}) — {p.current_stock_window_pasting || 0} pcs with plastic man
                                            </option>
                                        ))}
                                    </select>
                                )}
                            </div>

                            {windowReceiveProduct && (
                                <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-xs font-bold text-blue-900 flex justify-between">
                                    <span>Stock with Plastic Man:</span>
                                    <span className="font-mono font-black text-sm">{(windowReceiveProduct.current_stock_window_pasting || 0).toLocaleString()} pcs</span>
                                </div>
                            )}

                            <div>
                                <label className="block text-xs font-black uppercase text-gray-700 mb-1">Plastic Man / Vendor</label>
                                <input 
                                    type="text"
                                    value={windowReceiveVendor}
                                    onChange={e => setWindowReceiveVendor(e.target.value)}
                                    placeholder="e.g. Window Plastic Man"
                                    className="w-full text-base font-bold p-3 border-2 border-gray-200 rounded-xl focus:border-emerald-600 outline-none"
                                    required
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-black uppercase text-gray-700 mb-1">Quantity Received Back (Pieces)</label>
                                <input 
                                    type="number"
                                    value={windowReceiveQty}
                                    onChange={e => setWindowReceiveQty(e.target.value)}
                                    max={windowReceiveProduct ? (windowReceiveProduct.current_stock_window_pasting || 0) : 0}
                                    placeholder="e.g. 5000"
                                    className="w-full text-xl font-mono font-black p-3 border-2 border-emerald-200 rounded-xl focus:border-emerald-600 outline-none text-emerald-900 bg-emerald-50/30"
                                    required
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-black uppercase text-gray-700 mb-1">Notes / Remarks (Optional)</label>
                                <input 
                                    type="text"
                                    value={windowReceiveNotes}
                                    onChange={e => setWindowReceiveNotes(e.target.value)}
                                    placeholder="e.g. Received intact, verified quality"
                                    className="w-full text-sm font-medium p-3 border-2 border-gray-200 rounded-xl focus:border-emerald-600 outline-none"
                                />
                            </div>

                            <button 
                                type="submit"
                                disabled={!windowReceiveProduct || (windowReceiveProduct.current_stock_window_pasting || 0) <= 0}
                                className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-black py-3.5 rounded-xl shadow-md transition flex items-center justify-center gap-2 cursor-pointer"
                            >
                                <CheckCircle2 size={18} /> RECEIVE INTO READY CUT STOCK
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal: Record Payment to Window Plastic Man */}
            {showWindowPaymentModal && (
                <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
                        <div className="p-5 bg-cyan-700 text-white flex justify-between items-center">
                            <div>
                                <h3 className="font-black text-xl flex items-center gap-2"><IndianRupee size={20}/> Log Payment to Plastic Man</h3>
                                <p className="text-xs text-cyan-200 mt-0.5">Records disbursements and updates net balance</p>
                            </div>
                            <button onClick={() => setShowWindowPaymentModal(false)} className="hover:bg-white/20 p-1.5 rounded-lg transition"><X size={20}/></button>
                        </div>

                        <form onSubmit={handleRecordWindowPayment} className="p-6 space-y-4">
                            <div>
                                <label className="block text-xs font-black uppercase text-gray-700 mb-1">Vendor / Plastic Man</label>
                                <input 
                                    type="text"
                                    value={winPayVendor}
                                    onChange={e => setWinPayVendor(e.target.value)}
                                    placeholder="e.g. Window Plastic Man"
                                    className="w-full text-base font-bold p-3 border-2 border-gray-200 rounded-xl focus:border-cyan-600 outline-none"
                                    required
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-black uppercase text-gray-700 mb-1">Amount Paid (₹)</label>
                                    <input 
                                        type="number"
                                        step="0.01"
                                        value={winPayAmount}
                                        onChange={e => setWinPayAmount(e.target.value)}
                                        placeholder="e.g. 1500"
                                        className="w-full text-xl font-mono font-black p-3 border-2 border-cyan-200 rounded-xl focus:border-cyan-600 outline-none text-cyan-900 bg-cyan-50/30"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-black uppercase text-gray-700 mb-1">Payment Mode</label>
                                    <select 
                                        value={winPayMode}
                                        onChange={e => setWinPayMode(e.target.value as any)}
                                        className="w-full text-base font-bold p-3 border-2 border-gray-200 rounded-xl focus:border-cyan-600 outline-none bg-gray-50"
                                    >
                                        <option value="CASH">CASH</option>
                                        <option value="UPI">UPI / Online</option>
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-black uppercase text-gray-700 mb-1">Payment Date</label>
                                <input 
                                    type="date"
                                    value={winPayDate}
                                    onChange={e => setWinPayDate(e.target.value)}
                                    className="w-full text-base font-bold p-3 border-2 border-gray-200 rounded-xl focus:border-cyan-600 outline-none"
                                    required
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-black uppercase text-gray-700 mb-1">Notes / Transaction ID (Optional)</label>
                                <input 
                                    type="text"
                                    value={winPayNotes}
                                    onChange={e => setWinPayNotes(e.target.value)}
                                    placeholder="e.g. UPI ref #12345 or Advance payment"
                                    className="w-full text-sm font-medium p-3 border-2 border-gray-200 rounded-xl focus:border-cyan-600 outline-none"
                                />
                            </div>

                            <button 
                                type="submit"
                                className="w-full bg-cyan-700 hover:bg-cyan-800 text-white font-black py-3.5 rounded-xl shadow-md transition flex items-center justify-center gap-2"
                            >
                                <IndianRupee size={18} /> RECORD PAYMENT
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal: Edit Window Dispatch / Receipt Entry */}
            {editingWindowEntry && (
                <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
                        <div className="p-5 bg-blue-700 text-white flex justify-between items-center">
                            <div>
                                <h3 className="font-black text-xl flex items-center gap-2">
                                    <Pencil size={20}/> Edit Window Log Entry
                                </h3>
                                <p className="text-xs text-blue-200 mt-0.5">
                                    {editingWindowEntry.type === 'SENT_TO_PLASTIC_MAN' ? 'Dispatched to Plastic Man' : 'Received from Plastic Man'}
                                </p>
                            </div>
                            <button onClick={() => setEditingWindowEntry(null)} className="hover:bg-white/20 p-1.5 rounded-lg transition"><X size={20}/></button>
                        </div>

                        <form onSubmit={handleSaveEditWindowEntry} className="p-6 space-y-4">
                            <div className="bg-blue-50 border border-blue-200 rounded-xl p-3">
                                <div className="text-sm font-black text-gray-900">{editingWindowEntry.productName}</div>
                                <div className="text-xs font-bold text-blue-800 mt-0.5">Size: {editingWindowEntry.size}</div>
                            </div>

                            <div>
                                <label className="block text-xs font-black uppercase text-gray-700 mb-1">Date</label>
                                <input
                                    type="date"
                                    value={editWinDate}
                                    onChange={e => setEditWinDate(e.target.value)}
                                    className="w-full font-bold p-3 border-2 border-gray-200 rounded-xl focus:border-blue-600 outline-none text-sm"
                                    required
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-black uppercase text-gray-700 mb-1">Vendor / Plastic Man</label>
                                <input 
                                    type="text"
                                    value={editWinVendor}
                                    onChange={e => setEditWinVendor(e.target.value)}
                                    className="w-full text-base font-bold p-3 border-2 border-gray-200 rounded-xl focus:border-blue-600 outline-none"
                                    required
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-black uppercase text-gray-700 mb-1">Quantity (Pieces)</label>
                                    <input 
                                        type="number"
                                        value={editWinQty}
                                        onChange={e => setEditWinQty(e.target.value)}
                                        className="w-full text-xl font-mono font-black p-3 border-2 border-blue-200 rounded-xl focus:border-blue-600 outline-none text-blue-900 bg-blue-50/30"
                                        required
                                    />
                                </div>
                                {editingWindowEntry.type === 'SENT_TO_PLASTIC_MAN' && (
                                    <div>
                                        <label className="block text-xs font-black uppercase text-gray-700 mb-1">Rate / 1000 cuts (₹)</label>
                                        <input 
                                            type="number"
                                            step="0.01"
                                            value={editWinRate}
                                            onChange={e => setEditWinRate(e.target.value)}
                                            className="w-full text-xl font-mono font-black p-3 border-2 border-gray-200 rounded-xl focus:border-blue-600 outline-none text-gray-800"
                                            required
                                        />
                                    </div>
                                )}
                            </div>

                            {editingWindowEntry.type === 'SENT_TO_PLASTIC_MAN' && editWinQty && editWinRate && (
                                <div className="bg-blue-50 p-3 rounded-xl border border-blue-200 flex justify-between items-center text-xs font-black text-blue-950">
                                    <span>Calculated Work Cost:</span>
                                    <span className="font-mono text-base text-blue-800">
                                        ₹{((parseInt(editWinQty) || 0) * (parseFloat(editWinRate) || 0) / 1000).toFixed(2)}
                                    </span>
                                </div>
                            )}

                            <div>
                                <label className="block text-xs font-black uppercase text-gray-700 mb-1">Notes / Remarks</label>
                                <input 
                                    type="text"
                                    value={editWinNotes}
                                    onChange={e => setEditWinNotes(e.target.value)}
                                    placeholder="e.g. Verified count"
                                    className="w-full text-sm font-medium p-3 border-2 border-gray-200 rounded-xl focus:border-blue-600 outline-none"
                                />
                            </div>

                            <button 
                                type="submit"
                                className="w-full bg-blue-700 hover:bg-blue-800 text-white font-black py-3.5 rounded-xl shadow-md transition flex items-center justify-center gap-2"
                            >
                                <CheckCircle2 size={18} /> SAVE CHANGES
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal: Edit Window Payment Record */}
            {editingWindowPayment && (
                <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
                        <div className="p-5 bg-cyan-700 text-white flex justify-between items-center">
                            <div>
                                <h3 className="font-black text-xl flex items-center gap-2">
                                    <Pencil size={20}/> Edit Payment Record
                                </h3>
                                <p className="text-xs text-cyan-200 mt-0.5">Modify disbursement record details</p>
                            </div>
                            <button onClick={() => setEditingWindowPayment(null)} className="hover:bg-white/20 p-1.5 rounded-lg transition"><X size={20}/></button>
                        </div>

                        <form onSubmit={handleSaveEditWindowPayment} className="p-6 space-y-4">
                            <div>
                                <label className="block text-xs font-black uppercase text-gray-700 mb-1">Vendor / Plastic Man</label>
                                <input 
                                    type="text"
                                    value={editWinPayVendor}
                                    onChange={e => setEditWinPayVendor(e.target.value)}
                                    className="w-full text-base font-bold p-3 border-2 border-gray-200 rounded-xl focus:border-cyan-600 outline-none"
                                    required
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-black uppercase text-gray-700 mb-1">Amount Paid (₹)</label>
                                    <input 
                                        type="number"
                                        step="0.01"
                                        value={editWinPayAmount}
                                        onChange={e => setEditWinPayAmount(e.target.value)}
                                        className="w-full text-xl font-mono font-black p-3 border-2 border-cyan-200 rounded-xl focus:border-cyan-600 outline-none text-cyan-900 bg-cyan-50/30"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-black uppercase text-gray-700 mb-1">Payment Mode</label>
                                    <select 
                                        value={editWinPayMode}
                                        onChange={e => setEditWinPayMode(e.target.value as any)}
                                        className="w-full text-base font-bold p-3 border-2 border-gray-200 rounded-xl focus:border-cyan-600 outline-none bg-gray-50"
                                    >
                                        <option value="CASH">CASH</option>
                                        <option value="UPI">UPI / Online</option>
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-black uppercase text-gray-700 mb-1">Payment Date</label>
                                <input 
                                    type="date"
                                    value={editWinPayDate}
                                    onChange={e => setEditWinPayDate(e.target.value)}
                                    className="w-full text-base font-bold p-3 border-2 border-gray-200 rounded-xl focus:border-cyan-600 outline-none"
                                    required
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-black uppercase text-gray-700 mb-1">Notes / Transaction ID (Optional)</label>
                                <input 
                                    type="text"
                                    value={editWinPayNotes}
                                    onChange={e => setEditWinPayNotes(e.target.value)}
                                    placeholder="e.g. UPI ref or updated settlement note"
                                    className="w-full text-sm font-medium p-3 border-2 border-gray-200 rounded-xl focus:border-cyan-600 outline-none"
                                />
                            </div>

                            <button 
                                type="submit"
                                className="w-full bg-cyan-700 hover:bg-cyan-800 text-white font-black py-3.5 rounded-xl shadow-md transition flex items-center justify-center gap-2"
                            >
                                <CheckCircle2 size={18} /> UPDATE PAYMENT
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal: Adjust Product Window Pipeline Stock Directly */}
            {editingProductStock && (
                <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
                        <div className="p-5 bg-indigo-700 text-white flex justify-between items-center">
                            <div>
                                <h3 className="font-black text-xl flex items-center gap-2">
                                    <Pencil size={20}/> Adjust Pipeline Stock
                                </h3>
                                <p className="text-xs text-indigo-200 mt-0.5">{editingProductStock.name} ({editingProductStock.size})</p>
                            </div>
                            <button onClick={() => setEditingProductStock(null)} className="hover:bg-white/20 p-1.5 rounded-lg transition"><X size={20}/></button>
                        </div>

                        <form onSubmit={handleSaveProductStock} className="p-6 space-y-4">
                            <div>
                                <label className="block text-xs font-black uppercase text-amber-800 mb-1">1. Punched Window Cuts (WIP)</label>
                                <input 
                                    type="number"
                                    value={editProductWinCut}
                                    onChange={e => setEditProductWinCut(e.target.value)}
                                    className="w-full text-xl font-mono font-black p-3 border-2 border-amber-300 rounded-xl focus:border-amber-600 outline-none text-amber-900 bg-amber-50/40"
                                    required
                                    min="0"
                                />
                                <p className="text-[11px] text-gray-500 font-bold mt-0.5">Cut envelopes ready to be sent to plastic man</p>
                            </div>

                            <div>
                                <label className="block text-xs font-black uppercase text-blue-800 mb-1">2. At Plastic Man (Under Film Pasting)</label>
                                <input 
                                    type="number"
                                    value={editProductWinPasting}
                                    onChange={e => setEditProductWinPasting(e.target.value)}
                                    className="w-full text-xl font-mono font-black p-3 border-2 border-blue-300 rounded-xl focus:border-blue-600 outline-none text-blue-900 bg-blue-50/40"
                                    required
                                    min="0"
                                />
                                <p className="text-[11px] text-gray-500 font-bold mt-0.5">Dispatched stock currently being pasted with film</p>
                            </div>

                            <div>
                                <label className="block text-xs font-black uppercase text-emerald-800 mb-1">3. Ready for Envelope Makers (Cut Stock)</label>
                                <input 
                                    type="number"
                                    value={editProductCutStock}
                                    onChange={e => setEditProductCutStock(e.target.value)}
                                    className="w-full text-xl font-mono font-black p-3 border-2 border-emerald-300 rounded-xl focus:border-emerald-600 outline-none text-emerald-900 bg-emerald-50/40"
                                    required
                                    min="0"
                                />
                                <p className="text-[11px] text-gray-500 font-bold mt-0.5">Stock ready to be assigned to envelope making</p>
                            </div>

                            <div>
                                <label className="block text-xs font-black uppercase text-purple-800 mb-1">4. Factory Finished Stock</label>
                                <input 
                                    type="number"
                                    value={editProductFactoryStock}
                                    onChange={e => setEditProductFactoryStock(e.target.value)}
                                    className="w-full text-xl font-mono font-black p-3 border-2 border-purple-300 rounded-xl focus:border-purple-600 outline-none text-purple-900 bg-purple-50/40"
                                    required
                                    min="0"
                                />
                                <p className="text-[11px] text-gray-500 font-bold mt-0.5">Fully finished window envelopes in factory ready for packing</p>
                            </div>

                            <button 
                                type="submit"
                                className="w-full bg-indigo-700 hover:bg-indigo-800 text-white font-black py-3.5 rounded-xl shadow-md transition flex items-center justify-center gap-2"
                            >
                                <CheckCircle2 size={18} /> SAVE STOCK LEVELS
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
export default FactoryStock;

