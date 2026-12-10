import React, { useState, useMemo, useEffect } from 'react';
import { getProductColorClass, normalizeCategory, getQualityLabel, getDisplaySize, getCategoryDisplayName } from '../utils';
import { ShoppingCart, CheckCircle2, Search, X, RotateCcw, ChevronLeft, Printer, Upload, Trash2, Tag, MessageCircle, Download, Copy, Share2, Image as ImageIcon, Check } from 'lucide-react';
import { Product, Customer, SaleItem } from '../types';
import { InventoryService } from '../services/inventoryService';
import {
    RenderedBillImage,
    generateQuotationImage,
    copyPngBlobToClipboard,
    downloadPngBlob,
    shareBillImageAndText,
    normalizeWhatsAppDigits
} from '../services/billImageService';

export interface CompletedSaleData {
    items: SaleItem[];
    customerName: string;
    date: string;
    id: string;
    paymentMode: 'CASH' | 'CREDIT' | 'WHOLESALE' | 'UPI';
    total: number;
    subtotal: number;
    cartonCount?: number;
    packingRatePerCarton?: number;
    packingCharge?: number;
    tokenAmount?: number;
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

const QuotationMaker = () => {

const getDisplaySize = (p: Product) => {
    return p.size || 'Standard';
};

const getQualityLabel = (p: Product) => {
    const cat = p?.category?.toLowerCase() || '';
    if (cat.includes('colour') || cat.includes('color')) return 'Standard';
    
    const name = (p?.name || '').toLowerCase();
    if (name.includes('50 gsm') || name.includes('19kg')) return "50 GSM";
    if (name.includes('60 gsm') || name.includes('23kg') || name.includes('16kg')) return "60 GSM";
    if (name.includes('70 gsm') || name.includes('28.8kg') || name.includes('27kg')) return "70 GSM";
    if (name.includes('80 gsm') || name.includes('32.9kg') || name.includes('31kg')) return "80 GSM";
    if (name.includes('90 gsm') || name.includes('36kg')) return "90 GSM";
    if (name.includes('120 gsm')) return "120 GSM";
    if (name.includes('95 gsm')) return "95 GSM";
    return "Standard";
};

const getRemainingStock = (p: Product) => {
    return p.current_stock_office || 0;
};







    const [mode, setMode] = useState<'CASH' | 'RETAIL' | 'WHOLESALE' | 'PENDING'>('CASH');
    const [stage, setStage] = useState<POSStage>(POSStage.WIZARD);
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
    const [isGstApplicable, setIsGstApplicable] = useState(false);
    const [showReceipt, setShowReceipt] = useState(false);
    const [previewBill, setPreviewBill] = useState(false);
    const [isQuotation, setIsQuotation] = useState(false);
    const [showCashBillOptions, setShowCashBillOptions] = useState(false);
    const [checkoutPaymentMethod, setCheckoutPaymentMethod] = useState<"CASH"|"UPI"|"CREDIT">("CASH");
    const [checkoutDispatchMethod, setCheckoutDispatchMethod] = useState<"DELIVERED"|"PENDING">("DELIVERED");
    const [showDetailedBillForm, setShowDetailedBillForm] = useState(false);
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
    const [waQuoteOpen, setWaQuoteOpen] = useState(false);
    const [waQuotePhone, setWaQuotePhone] = useState('');
    const [waQuoteImage, setWaQuoteImage] = useState<RenderedBillImage | null>(null);
    const [waQuoteRendering, setWaQuoteRendering] = useState(false);
    const [waQuoteStatus, setWaQuoteStatus] = useState<string | null>(null);
    
    const [showInvoicePopup, setShowInvoicePopup] = useState(false);
    const [wholesaleRef, setWholesaleRef] = useState('');
    const [wholesaleBuyer, setWholesaleBuyer] = useState('');
    const [wholesaleAmount, setWholesaleAmount] = useState('');
    const [receiptFile, setReceiptFile] = useState<File>();
    
    const [products, setProducts] = useState<Product[]>([]);
    const [customers, setCustomers] = useState<Customer[]>([]);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        const [p, c] = await Promise.all([
            InventoryService.getProducts(),
            InventoryService.getCustomers()
        ]);
        setProducts(p); // Show all products
        setCustomers(c);
    };

    
    const availableSizes = useMemo(() => {
        if (!selectedCategory || !selectedQuality) return [];
        const matching = products.filter(p => normalizeCategory(p.category) === normalizeCategory(selectedCategory) && getQualityLabel(p) === selectedQuality);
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
        if (!selectedCategory || !selectedQuality || !selectedSizeDisplay) return [];
        const matching = products.filter(p => normalizeCategory(p.category) === normalizeCategory(selectedCategory) && getQualityLabel(p) === selectedQuality && getDisplaySize(p) === selectedSizeDisplay && p.variantColor);
        return Array.from(new Set(matching.map(p => p.variantColor as string)));
    }, [products, selectedCategory, selectedQuality, selectedSizeDisplay]);

    const availableQualities = useMemo(() => {
        if (!selectedCategory) return [];
        const matching = products.filter(p => normalizeCategory(p.category) === normalizeCategory(selectedCategory));
        return Array.from(new Set(matching.map(p => getQualityLabel(p))));
    }, [products, selectedCategory]);

    const handleSizeSelect = (sizeDisplay: string) => {
        setSelectedSizeDisplay(sizeDisplay);
        const matching = products.filter(p => normalizeCategory(p.category) === normalizeCategory(selectedCategory) && getQualityLabel(p) === selectedQuality && getDisplaySize(p) === sizeDisplay);
        
        const catNorm = normalizeCategory(selectedCategory);
        if (catNorm === 'Colour') {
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

    const handleModeSelect = (m: 'CASH' | 'RETAIL' | 'WHOLESALE') => {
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
        setSelectedCategory(normalizeCategory(cat));
        setStep(WizardStep.QUALITY);
    };

    const handleColorSelect = (color: string) => {
        setSelectedColor(color);
        const matching = products.filter(p => normalizeCategory(p.category) === normalizeCategory(selectedCategory) && getQualityLabel(p) === selectedQuality && getDisplaySize(p) === selectedSizeDisplay && p.variantColor === color);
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
        
        if (proposedQty > product.current_stock_office) {
            alert(`Insufficient stock! Only ${product.current_stock_office} available in Office Stock.`);
            return;
        }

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

    
    const resetToStart = () => {
        setStage(POSStage.WIZARD);
        setStep(WizardStep.CATEGORY);
        setSelectedCategory(null);
        setSelectedSizeDisplay(null);
        setSelectedColor(null);
        setSelectedQuality(null);
        setSelectedProduct(null);
        setSelectedCustomer(null);
        setCart([]);
        setQtyInput('');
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

    const handleBack = () => {
    if (step === WizardStep.QUANTITY) {
        if (selectedCategory === 'Colour Envelope') setStep(WizardStep.COLOUR);
        else setStep(WizardStep.SIZE);
    } else if (step === WizardStep.COLOUR) {
        setStep(WizardStep.SIZE);
        setSelectedColor(null);
    } else if (step === WizardStep.SIZE) {
        setStep(WizardStep.QUALITY);
        setSelectedSizeDisplay(null);
    } else if (step === WizardStep.QUALITY) {
        setStep(WizardStep.CATEGORY);
        setSelectedQuality(null);
    }
};

    const calculateTotal = (items: SaleItem[]) => {
        return items.reduce((sum, item) => sum + ((item.quantity / 1000) * item.unitPrice), 0);
    };

    const subtotal = calculateTotal(cart);

    const initiateCheckout = () => {
        if (cart.length === 0) return;
        setCashBillAction('QUOTATION');
        setIsQuotation(true);
        setShowDetailedBillForm(true);
    };

    const processCashSale = async () => {
        setIsCheckingOut(true);
        try {
            const rawTotal = subtotal;
            const packing = detailedBillActive ? (detailedBillInfo.packingCharge || 0) : 0;
            const tokenAmt = detailedBillActive ? (detailedBillInfo.tokenAmount || 0) : 0;
            const cartonCnt = detailedBillActive ? (detailedBillInfo.cartonCount || 0) : 0;
            const ratePerCtn = detailedBillActive ? (detailedBillInfo.packingRatePerCarton || 0) : 0;
            const taxableAmount = rawTotal + packing + tokenAmt;
            const gstAmount = isGstApplicable ? (taxableAmount * 0.18) : 0;
            const finalTotal = taxableAmount + gstAmount;

            const cName = detailedBillActive && detailedBillInfo.customerName ? detailedBillInfo.customerName : 'Walk-in Customer';
            await InventoryService.createSale(
                cName,
                cart,
                undefined,
                false,
                undefined,
                finalTotal,
                undefined,
                checkoutDispatchMethod,
                checkoutPaymentMethod,
                'OFFICE',
                {
                    billType: detailedBillActive ? 'DETAILED' : 'NORMAL',
                    customerPhone: detailedBillInfo.customerPhone || undefined,
                    customerLocation: detailedBillInfo.customerLocation || undefined,
                    transportMode: detailedBillInfo.transportMode,
                    busName: detailedBillInfo.busName || undefined,
                    transportPersonNumber: detailedBillInfo.transportPersonNumber || undefined,
                    packingCharge: packing,
                    ...(cartonCnt > 0 ? { cartonCount: cartonCnt } : {}),
                    ...(ratePerCtn > 0 ? { packingRatePerCarton: ratePerCtn } : {}),
                    ...(tokenAmt > 0 ? { tokenAmount: tokenAmt } : {}),
                    subtotal: rawTotal
                }
            );
            
            setLastSale({
                items: cart,
                customerName: cName,
                date: new Date().toLocaleString(),
                id: Date.now().toString(),
                paymentMode: checkoutPaymentMethod,
                total: finalTotal,
                subtotal: rawTotal,
                packingCharge: packing,
                cartonCount: cartonCnt || undefined,
                packingRatePerCarton: ratePerCtn || undefined,
                tokenAmount: tokenAmt || undefined
            });
            setCart([]);
            setShowReceipt(true);
            await loadData();
        } catch (error) {
            console.error(error);
            alert("Error processing cash sale");
        } finally {
            setIsCheckingOut(false);
        }
    };

    const processRetailSale = async () => {
        if (!selectedCustomer) return;
        setIsCheckingOut(true);
        try {
            const rawTotal = subtotal;
            const packing = detailedBillActive ? (detailedBillInfo.packingCharge || 0) : 0;
            const tokenAmt = detailedBillActive ? (detailedBillInfo.tokenAmount || 0) : 0;
            const cartonCnt = detailedBillActive ? (detailedBillInfo.cartonCount || 0) : 0;
            const ratePerCtn = detailedBillActive ? (detailedBillInfo.packingRatePerCarton || 0) : 0;
            const taxableAmount = rawTotal + packing + tokenAmt;
            const gstAmount = isGstApplicable ? (taxableAmount * 0.18) : 0;
            const finalTotal = taxableAmount + gstAmount;

            await InventoryService.createSale(selectedCustomer.name, cart, selectedCustomer.id, true, undefined, finalTotal);
            setLastSale({
                items: cart,
                customerName: selectedCustomer.name,
                date: new Date().toLocaleString(),
                id: Date.now().toString(),
                paymentMode: 'CREDIT',
                total: finalTotal,
                subtotal: rawTotal,
                packingCharge: packing,
                cartonCount: cartonCnt || undefined,
                packingRatePerCarton: ratePerCtn || undefined,
                tokenAmount: tokenAmt || undefined
            });
            setCart([]);
            setShowReceipt(true);
            await loadData();
        } catch (error) {
            console.error(error);
            alert("Error processing retail sale");
        } finally {
            setIsCheckingOut(false);
        }
    };

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            setReceiptFile(e.target.files[0]);
        }
    };

    const processSale = async () => {
        setIsCheckingOut(true);
        try {
            let receiptBase64;
            if (receiptFile) {
                const reader = new FileReader();
                reader.readAsDataURL(receiptFile);
                receiptBase64 = await new Promise((resolve) => {
                    reader.onload = () => resolve(reader.result as string);
                });
            }

            await InventoryService.createSale(wholesaleBuyer, cart, undefined, false, wholesaleRef, parseFloat(wholesaleAmount) || 0, receiptBase64 as string);
            setLastSale({
                items: cart,
                customerName: wholesaleBuyer,
                date: new Date().toLocaleString(),
                id: Date.now().toString(),
                paymentMode: 'WHOLESALE',
                total: parseFloat(wholesaleAmount) || 0,
                subtotal: subtotal
            });
            setCart([]);
            setShowInvoicePopup(false);
            setShowReceipt(true);
            await loadData();
        } catch (error) {
            console.error(error);
            alert("Failed to process out");
        } finally {
            setIsCheckingOut(false);
        }
    };


    if ((showReceipt && lastSale) || previewBill) {
        const renderSale = showReceipt && lastSale ? lastSale : {
            items: cart,
            customerName: mode === 'RETAIL' && selectedCustomer ? selectedCustomer.name : 
                          (detailedBillActive && detailedBillInfo.customerName ? detailedBillInfo.customerName : 'Walk-in Customer'),
            date: new Date().toLocaleString(),
            id: 'PENDING',
            paymentMode: isQuotation ? 'QUOTATION' : (mode === 'RETAIL' ? 'CREDIT' : 'CASH'),
            total: subtotal,
            subtotal: subtotal
        };

        const billSubtotal = renderSale.subtotal || 0;
        const packing = detailedBillActive ? (detailedBillInfo.packingCharge || 0) : (renderSale.packingCharge || 0);
        const cartonCount = detailedBillActive ? (detailedBillInfo.cartonCount || 0) : (renderSale.cartonCount || 0);
        const packingRatePerCarton = detailedBillActive ? (detailedBillInfo.packingRatePerCarton || 0) : (renderSale.packingRatePerCarton || 0);
        const tokenAmount = detailedBillActive ? (detailedBillInfo.tokenAmount || 0) : (renderSale.tokenAmount || 0);
        const taxableAmount = billSubtotal + packing + tokenAmount;
        const calculatedGst = isGstApplicable ? (taxableAmount * 0.18) : 0;
        const finalTotal = taxableAmount + calculatedGst;

        if (detailedBillActive && detailedBillInfo.customerName) {
            renderSale.customerName = detailedBillInfo.customerName;
        }
        renderSale.total = finalTotal;
    
        return (
          <div className="fixed inset-0 z-50 bg-gray-900 bg-opacity-90 flex items-center justify-center p-4 print:p-0 print:bg-white print:static print:block overflow-y-auto">
            <div id="receipt-modal" className={`printable-area bg-white w-full ${detailedBillActive ? "max-w-2xl" : "max-w-md"} rounded-xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-300 my-8 print:max-w-none print:shadow-none print:my-0`}>
              <div className="p-8 border-b-2 border-dashed border-gray-200">
                 
                 {detailedBillActive ? (
                     <div className="text-center mb-8 border-b-2 border-gray-900 pb-6">
                        <h1 className="text-4xl font-black text-gray-900 uppercase tracking-widest mb-2">{renderSale.customerName}</h1>
                        {renderSale.paymentMode === 'QUOTATION' ? <p className="text-sm text-gray-600 font-mono">QUOTATION (ESTIMATE)</p> : <p className="text-sm text-gray-600 font-mono">Detailed Invoice / Cash Bill</p>}
                        <div className="flex justify-between items-end mt-6 text-left">
                            <div>
                                {detailedBillInfo.customerLocation && (
                                    <p className="text-sm text-gray-700 mt-1">
                                        <span className="font-bold">Location:</span> {detailedBillInfo.customerLocation}
                                    </p>
                                )}
                                {detailedBillInfo.transportMode !== 'NONE' && (
                                    <p className="text-sm text-gray-700 mt-1">
                                        <span className="font-bold">Transport / Bus:</span> {detailedBillInfo.busName || detailedBillInfo.transportMode}
                                        {detailedBillInfo.transportPersonNumber ? ' | Ph: ' + detailedBillInfo.transportPersonNumber : ''}
                                    </p>
                                )}
                                {cartonCount > 0 && (
                                    <p className="text-sm text-gray-700 mt-1">
                                        <span className="font-bold">Total Cartons:</span> {cartonCount}
                                    </p>
                                )}
                            </div>
                            <div className="text-right">
                                <p className="text-xs text-gray-500 font-mono">Date: {renderSale.date}</p>
                            </div>
                        </div>
                     </div>
                 ) : (
                     <div className="text-center mb-6">
                        <h2 className="text-2xl font-black text-gray-900 uppercase tracking-widest border-b-2 border-gray-900 inline-block pb-1 mb-2">{renderSale.customerName}</h2>
                        <p className="text-xs text-gray-500 font-mono">Date: {renderSale.date} ({renderSale.paymentMode})</p>
                     </div>
                 )}
    
                 <table className="w-full text-sm mb-6">
                   <thead>
                     <tr className="border-b-2 border-gray-900 text-xs uppercase">
                       <th className="text-left py-2 font-bold">Description</th>
                       <th className="text-right py-2 font-bold">Qty (pcs)</th>
                       <th className="text-right py-2 font-bold">Rate (/1k)</th>
                       <th className="text-right py-2 font-bold">Amount</th>
                     </tr>
                   </thead>
                   <tbody className="font-mono text-gray-800">
                     {renderSale.items.map((item, idx) => (
                       <tr key={idx} className="border-b border-gray-100 last:border-0">
                         <td className="py-3 pr-2">
                            <div className="font-bold text-sm">{item.productName}</div>
                         </td>
                         <td className="py-3 text-right align-top text-sm">{item.quantity}</td>
                         <td className="py-3 text-right align-top text-sm">₹{item.unitPrice.toFixed(2)}</td>
                         <td className="py-3 text-right font-bold align-top text-sm">₹{((item.quantity / 1000) * item.unitPrice).toFixed(2)}</td>
                       </tr>
                     ))}
                   </tbody>
                 </table>
    
                 <div className="flex flex-col gap-2 pt-4 border-t-2 border-gray-900">
                     <div className="flex justify-between items-center text-gray-700 font-bold">
                         <span>Subtotal</span>
                         <span className="font-mono">₹{renderSale.subtotal.toFixed(2)}</span>
                     </div>
                     {cartonCount > 0 && (
                         <div className="flex justify-between items-center text-gray-700 font-bold text-sm">
                             <span>Total Cartons</span>
                             <span className="font-mono">{cartonCount} Ctns</span>
                         </div>
                     )}
                     {packing > 0 && (
                         <div className="flex justify-between items-center text-gray-700 font-bold border-b border-gray-200 pb-1">
                             <span>
                                 Packing & Forwarding
                                 {cartonCount > 0 && packingRatePerCarton > 0 ? ` (${cartonCount} × ₹${packingRatePerCarton})` : ''}
                             </span>
                             <span className="font-mono">₹{packing.toFixed(2)}</span>
                         </div>
                     )}
                     {tokenAmount > 0 && (
                         <div className="flex justify-between items-center text-gray-700 font-bold border-b border-gray-200 pb-1">
                             <span>Token Charge</span>
                             <span className="font-mono">₹{tokenAmount.toFixed(2)}</span>
                         </div>
                     )}
                     {isGstApplicable && (
                         <div className="flex justify-between items-center text-amber-950 font-black bg-amber-50 px-3 py-1.5 rounded-lg border border-amber-300">
                             <span>GST (18%)</span>
                             <span className="font-mono">+₹{calculatedGst.toFixed(2)}</span>
                         </div>
                     )}
                     <div className="flex justify-between items-center py-2 font-black text-xl text-gray-900 border-t-2 border-gray-900 mt-1">
                         <span>GRAND TOTAL</span>
                         <span className="font-mono text-2xl">₹{finalTotal.toFixed(2)}</span>
                     </div>
                 </div>
                 
                 {renderSale.paymentMode === 'CREDIT' && (<div className="mt-4 text-center text-sm font-bold text-red-600 border border-red-200 bg-red-50 py-2 rounded">ADDED TO DAILY LIST (CREDIT)</div>)}
                 <div className="mt-8 text-center text-xs text-gray-400 font-mono"><p>THANK YOU FOR YOUR BUSINESS</p><p className="mt-1">GOODS ONCE SOLD WILL NOT BE TAKEN BACK</p></div>
              </div>
              <div className="bg-gray-50 p-4 flex flex-col space-y-3 no-print">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                      type="button"
                      disabled={waQuoteRendering}
                      onClick={async () => {
                          setWaQuoteRendering(true);
                          setWaQuoteStatus(null);
                          try {
                              const img = await generateQuotationImage({
                                  customerName: renderSale.customerName,
                                  date: renderSale.date,
                                  isDetailed: detailedBillActive,
                                  customerLocation: detailedBillInfo.customerLocation,
                                  transportMode: detailedBillInfo.transportMode,
                                  busName: detailedBillInfo.busName,
                                  transportPersonNumber: detailedBillInfo.transportPersonNumber,
                                  items: renderSale.items,
                                  subtotal: renderSale.subtotal,
                                  packingCharge: packing,
                                  cartonCount: cartonCount || undefined,
                                  packingRatePerCarton: packingRatePerCarton || undefined,
                                  tokenAmount: tokenAmount || undefined,
                                  isGstApplicable,
                                  gstAmount: calculatedGst,
                                  finalTotal
                              });
                              setWaQuoteImage(img);
                              setWaQuotePhone(
                                  detailedBillInfo.customerPhone ||
                                  detailedBillInfo.transportPersonNumber ||
                                  selectedCustomer?.phone ||
                                  ''
                              );
                              setWaQuoteOpen(true);
                              const copied = await copyPngBlobToClipboard(img.blob);
                              if (copied) {
                                  setWaQuoteStatus('Quotation image copied! Paste (Ctrl+V / Cmd+V) directly in WhatsApp chat or use Share.');
                              }
                          } catch (err) {
                              console.error('Quotation image generation error:', err);
                              setWaQuoteStatus('Could not render quotation image. Please try again.');
                          } finally {
                              setWaQuoteRendering(false);
                          }
                      }}
                      className="bg-emerald-600 text-white py-3 px-3 rounded-lg font-black text-sm flex items-center justify-center gap-2 hover:bg-emerald-700 transition shadow-sm cursor-pointer disabled:opacity-60"
                  >
                      <MessageCircle size={17} />
                      <span>{waQuoteRendering ? 'Rendering...' : 'Send Quotation Image'}</span>
                  </button>
                  <button onClick={() => {
                      try {
                          window.print();
                      } catch (e) {
                          console.error(e);
                      }
                  }} className="bg-gray-900 text-white py-3 px-3 rounded-lg font-bold text-sm flex items-center justify-center space-x-2 hover:bg-gray-800 cursor-pointer"><Printer size={17} /><span>Print Bill</span></button>
                  <button onClick={() => { 
                      setWaQuoteOpen(false);
                      setWaQuoteImage(null);
                      setWaQuoteStatus(null);
                      if (previewBill) {
                          setPreviewBill(false);
                          setDetailedBillActive(false);
                          setIsQuotation(false);
                      } else {
                          setShowReceipt(false); setLastSale(null); resetToStart(); setDetailedBillActive(false);
                      }
                  }} className="bg-white border border-gray-300 text-gray-700 py-3 px-3 rounded-lg font-bold text-sm flex items-center justify-center space-x-2 hover:bg-gray-50 cursor-pointer"><RotateCcw size={17} /><span>{previewBill ? 'Back to Order' : 'Next Sale'}</span></button>
                </div>

                {waQuoteOpen && waQuoteImage && (() => {
                    const waDigits = normalizeWhatsAppDigits(waQuotePhone);
                    const quoteText = [
                        `*QUOTATION - ${(renderSale.customerName || 'Customer').toUpperCase()}*`,
                        `Date: ${renderSale.date}`,
                        cartonCount > 0 ? `Total Cartons: ${cartonCount}` : null,
                        ...renderSale.items.map((it, idx) =>
                            `${idx + 1}. ${it.productName} — ${it.quantity.toLocaleString()} pcs @ ₹${it.unitPrice.toFixed(2)}/1k = ₹${((it.quantity / 1000) * it.unitPrice).toFixed(2)}`
                        ),
                        packing > 0
                            ? `Packing & Forwarding${cartonCount > 0 && packingRatePerCarton > 0 ? ` (${cartonCount} × ₹${packingRatePerCarton})` : ''}: ₹${packing.toFixed(2)}`
                            : null,
                        tokenAmount > 0 ? `Token Charge: ₹${tokenAmount.toFixed(2)}` : null,
                        isGstApplicable ? `GST (18%): +₹${calculatedGst.toFixed(2)}` : null,
                        `*GRAND TOTAL: ₹${finalTotal.toFixed(2)}*`
                    ].filter(Boolean).join('\n');
                    const waHref = waDigits
                        ? `https://wa.me/${waDigits}?text=${encodeURIComponent(quoteText)}`
                        : `https://wa.me/?text=${encodeURIComponent(quoteText)}`;

                    return (
                        <div className="mt-2 p-4 bg-white border-2 border-emerald-200 rounded-xl shadow-sm space-y-3">
                            <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 font-black text-sm text-emerald-950">
                                    <ImageIcon size={17} className="text-emerald-600" />
                                    <span>Final Quotation Image Ready for WhatsApp</span>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setWaQuoteOpen(false)}
                                    className="text-xs font-bold text-gray-500 hover:text-gray-800 px-2 py-1 rounded bg-gray-100 cursor-pointer"
                                >
                                    Hide
                                </button>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
                                <div className="border border-gray-200 rounded-lg bg-gray-50 p-2 flex flex-col items-center">
                                    <img
                                        src={waQuoteImage.dataUrl}
                                        alt="Final Quotation Preview"
                                        className="max-h-64 w-auto object-contain rounded border border-gray-200 bg-white shadow-xs"
                                    />
                                    <span className="text-[11px] font-bold text-gray-500 mt-1.5">{waQuoteImage.fileName}</span>
                                </div>

                                <div className="space-y-2.5">
                                    <div>
                                        <label className="block text-[11px] font-black uppercase text-gray-600 mb-1">
                                            Customer WhatsApp Number
                                        </label>
                                        <input
                                            type="tel"
                                            value={waQuotePhone}
                                            onChange={e => setWaQuotePhone(e.target.value)}
                                            placeholder="10-digit WhatsApp number (optional)"
                                            className="w-full px-3 py-2 text-sm font-bold border border-gray-300 rounded-lg focus:border-emerald-500 outline-none font-mono"
                                        />
                                    </div>

                                    <div className="grid grid-cols-2 gap-2">
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                const ok = await copyPngBlobToClipboard(waQuoteImage.blob);
                                                setWaQuoteStatus(ok ? 'Quotation PNG copied to clipboard!' : 'Clipboard copy blocked — use Download PNG or Share.');
                                            }}
                                            className="py-2 px-3 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 rounded-lg text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
                                        >
                                            <Copy size={14} /> Copy Image
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                downloadPngBlob(waQuoteImage.blob, waQuoteImage.fileName);
                                                setWaQuoteStatus(`Downloaded ${waQuoteImage.fileName}`);
                                            }}
                                            className="py-2 px-3 bg-gray-100 hover:bg-gray-200 text-gray-800 border border-gray-300 rounded-lg text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
                                        >
                                            <Download size={14} /> Download PNG
                                        </button>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={async () => {
                                            const res = await shareBillImageAndText({
                                                file: waQuoteImage.file,
                                                title: `Quotation - ${renderSale.customerName}`,
                                                text: quoteText
                                            });
                                            if (res === 'UNSUPPORTED') {
                                                downloadPngBlob(waQuoteImage.blob, waQuoteImage.fileName);
                                                setWaQuoteStatus('Direct file share unavailable on this browser — downloaded PNG image so you can attach it in WhatsApp.');
                                            }
                                        }}
                                        className="w-full py-2.5 px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                                    >
                                        <Share2 size={14} /> Share Quotation Image + Details
                                    </button>

                                    <a
                                        href={waHref}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={async () => {
                                            await copyPngBlobToClipboard(waQuoteImage.blob);
                                            setWaQuoteStatus('Opened WhatsApp and copied Quotation PNG — press Paste in chat to attach image.');
                                        }}
                                        className="w-full py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-black flex items-center justify-center gap-1.5 shadow-sm"
                                    >
                                        <MessageCircle size={15} /> Open WhatsApp &amp; Copy Image
                                    </a>

                                    {waQuoteStatus && (
                                        <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-900 flex items-center gap-1.5">
                                            <Check size={13} className="shrink-0 text-emerald-600" />
                                            <span>{waQuoteStatus}</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    );
                })()}

                {(() => {
                    let isIframe = false;
                    try { isIframe = window.self !== window.top; } catch(e) { isIframe = true; }
                    return isIframe ? (
                       <div className="text-center text-xs text-red-600 font-bold bg-red-50 p-2 rounded border border-red-200 mt-2">
                          ⚠️ <b>Browser Print Blocked in Preview.</b><br/>To see the print dialog, click the "Open in New Tab" icon at the top right of this window.
                       </div>
                    ) : null;
                })()}
              </div>
            </div>
          </div>
        );
      }

    if (stage === POSStage.MODE_SELECT) {
        return (
            <div className="h-full flex flex-col items-center justify-center bg-gray-50 p-6">
                <h1 className="text-4xl font-black text-gray-900 mb-8 tracking-tight">Select Sale Mode</h1>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full max-w-4xl">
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
                    <button onClick={() => handleModeSelect('WHOLESALE')} className="flex flex-col items-center justify-center p-12 bg-purple-600 text-white rounded-3xl shadow-xl hover:bg-purple-700 transition-all active:scale-95 group">
                        <div className="bg-white/20 p-4 rounded-full mb-4 group-hover:scale-110 transition-transform"><Upload size={48} /></div>
                        <span className="text-3xl font-black">WHOLESALE</span>
                        <span className="text-purple-100 font-bold mt-2">Inventory Out</span>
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
                        <input type="text" placeholder="Search customer name..." className="w-full pl-14 pr-6 py-5 text-xl font-bold rounded-2xl border-2 border-gray-200 focus:border-blue-500 outline-none shadow-sm" value={customerSearch} onChange={(e) => setCustomerSearch(e.target.value)} />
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
                </div>

                <div className="flex-1 p-6 overflow-y-auto bg-gray-50/50">
                    {step === WizardStep.SIZE && (
                        <div className="flex flex-col h-full">
                            <div className="mb-6 relative">
                                <Search size={32} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                                <input type="text" placeholder="Search Size..." className="w-full pl-16 pr-6 py-6 text-2xl font-bold rounded-2xl border-2 border-gray-300 bg-gray-900 text-white placeholder-gray-400 focus:border-blue-500 outline-none shadow-sm" value={sizeSearch} onChange={(e) => setSizeSearch(e.target.value)} />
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
                            <div className="bg-white rounded-3xl p-8 shadow-sm border border-gray-200">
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
                                <button onClick={handleAddToCart} disabled={!qtyInput || parseInt(qtyInput) === 0} className="w-full bg-blue-600 hover:bg-blue-700 text-white text-2xl font-black py-6 rounded-2xl shadow-lg active:scale-95 transition-all disabled:opacity-50">
                                    Next Step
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
                    <span className="bg-gray-800 text-gray-300 px-3 py-1 rounded-full font-bold text-sm border border-gray-700">{cart.length} items</span>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gray-50">
                    {cart.length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center text-gray-400 opacity-50"><ShoppingCart size={64} strokeWidth={1} /><p className="mt-4 text-lg font-bold">List is Empty</p></div>
                    ) : (
                        cart.map(item => (
                            <div key={item.productId} className={`p-3 rounded-xl border shadow-sm flex justify-between items-center ${getProductColorClass(item.productName, products.find(p=>p.id===item.productId)?.category || "")}`}>
                                <div className="flex-1 pr-2">
                                    <div className="font-bold text-gray-900 text-sm leading-tight">{item.productName}</div>
                                    <div className="text-xs text-gray-500 mt-2 flex items-center gap-2">
                                        <span className="bg-gray-100 px-2 py-1 rounded font-bold">{item.quantity} pcs</span>
                                        {mode !== 'WHOLESALE' && (
                                            <div className="flex items-center bg-blue-50 text-blue-800 rounded px-2 py-1 border border-blue-200">
                                                <span className="font-bold">@ ₹</span>
                                                <input 
                                                    type="number" 
                                                    className="w-16 ml-1 bg-white border border-blue-300 rounded px-1 text-center font-bold text-blue-900 focus:outline-none focus:border-blue-500" 
                                                    value={item.unitPrice === 0 ? '' : item.unitPrice}
                                                    onChange={(e) => handleUpdateItemPrice(item.productId, Number(e.target.value))} 
                                                />
                                                <span className="ml-1">/1k</span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                                <div className="text-right">
                                    {mode !== 'WHOLESALE' && (
                                        <div className="font-bold text-gray-900">₹{((item.quantity / 1000) * item.unitPrice).toFixed(2)}</div>
                                    )}
                                    <button onClick={() => handleRemoveItem(item.productId)} className="text-red-400 hover:text-red-600 mt-1"><Trash2 size={16} /></button>
                                </div>
                            </div>
                        ))
                    )}
                </div>

                <div className="p-6 bg-white border-t border-gray-200 space-y-3">
                    {mode !== 'WHOLESALE' && (
                        <>
                            {/* GST 18% Applicable Toggle */}
                            <div className="bg-amber-50/80 border-2 border-amber-200 rounded-2xl p-3 flex items-center justify-between gap-2 shadow-xs">
                                <div>
                                    <div className="text-xs font-black uppercase text-amber-950 flex items-center gap-1">
                                        <Tag size={13} className="text-amber-700" />
                                        <span>GST Applicable (18%)</span>
                                    </div>
                                    <div className="text-[11px] text-amber-800 font-medium mt-0.5">
                                        {isGstApplicable ? '18% tax added to bill' : 'Excl. GST (No Tax)'}
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setIsGstApplicable(!isGstApplicable)}
                                    className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer shadow-xs active:scale-95 ${
                                        isGstApplicable 
                                            ? 'bg-amber-600 text-white border border-amber-700 shadow-md' 
                                            : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-100'
                                    }`}
                                >
                                    {isGstApplicable ? '✓ 18% GST ON' : 'GST OFF'}
                                </button>
                            </div>

                            <div className="flex justify-between items-center text-sm font-bold text-gray-600">
                                <span>Subtotal</span>
                                <span className="font-mono">₹{subtotal.toFixed(2)}</span>
                            </div>

                            {isGstApplicable && (
                                <div className="flex justify-between items-center text-sm font-bold text-amber-900 bg-amber-50 px-2 py-1 rounded-lg">
                                    <span>GST (18%)</span>
                                    <span className="font-mono">+₹{(subtotal * 0.18).toFixed(2)}</span>
                                </div>
                            )}

                            <div className="flex justify-between items-center pt-2 border-t border-gray-200">
                                <span className="text-gray-600 font-black text-base">Total Amount</span>
                                <span className="text-gray-900 font-mono text-2xl font-black">
                                    ₹{(isGstApplicable ? subtotal * 1.18 : subtotal).toFixed(2)}
                                </span>
                            </div>
                        </>
                    )}
                    
                    <div className="flex gap-3">
                        {mode !== 'WHOLESALE' && cart.length > 0 && (
                            <>
                                <button onClick={() => {
                                    if (mode === 'CASH') {
                                        setCashBillAction('PREVIEW');
                                        setShowCashBillOptions(true);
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
                                mode === 'WHOLESALE' ? 'bg-purple-600 hover:bg-purple-700 text-white' : 
                                mode === 'RETAIL' ? 'bg-blue-600 hover:bg-blue-700 text-white' : 
                                'bg-emerald-600 hover:bg-emerald-700 text-white'
                            }`}
                        >
                            Generate Quotation
                        </button>
                    </div>
                </div>
            </div>

            {/* Modals Below */}
            {showCashBillOptions && (
                <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl w-full max-w-lg p-8 animate-in zoom-in duration-200">
                        <h3 className="text-3xl font-black mb-6 border-b pb-4">Complete Sale</h3>
                        
                        <div className="grid grid-cols-2 gap-6 mb-8">
                            <div>
                                <h4 className="font-bold text-gray-500 uppercase text-xs mb-3">Payment Method</h4>
                                <div className="flex flex-col gap-2">
                                    <button onClick={() => setCheckoutPaymentMethod('CASH')} className={`py-3 px-4 font-bold rounded-xl border-2 ${checkoutPaymentMethod === 'CASH' ? 'bg-blue-100 border-blue-500 text-blue-900' : 'bg-gray-50 border-gray-200 text-gray-600 hover:border-blue-300'}`}>Cash</button>
                                    <button onClick={() => setCheckoutPaymentMethod('UPI')} className={`py-3 px-4 font-bold rounded-xl border-2 ${checkoutPaymentMethod === 'UPI' ? 'bg-blue-100 border-blue-500 text-blue-900' : 'bg-gray-50 border-gray-200 text-gray-600 hover:border-blue-300'}`}>UPI (Online)</button>
                                    <button onClick={() => setCheckoutPaymentMethod('CREDIT')} className={`py-3 px-4 font-bold rounded-xl border-2 ${checkoutPaymentMethod === 'CREDIT' ? 'bg-blue-100 border-blue-500 text-blue-900' : 'bg-gray-50 border-gray-200 text-gray-600 hover:border-blue-300'}`}>Pay Later</button>
                                </div>
                            </div>
                            
                            <div>
                                <h4 className="font-bold text-gray-500 uppercase text-xs mb-3">Dispatch / Packing</h4>
                                <div className="flex flex-col gap-2">
                                    <button onClick={() => setCheckoutDispatchMethod('DELIVERED')} className={`py-3 px-4 font-bold rounded-xl border-2 ${checkoutDispatchMethod === 'DELIVERED' ? 'bg-emerald-100 border-emerald-500 text-emerald-900' : 'bg-gray-50 border-gray-200 text-gray-600 hover:border-emerald-300'}`}>Give / Pack Now</button>
                                    <button onClick={() => setCheckoutDispatchMethod('PENDING')} className={`py-3 px-4 font-bold rounded-xl border-2 ${checkoutDispatchMethod === 'PENDING' ? 'bg-emerald-100 border-emerald-500 text-emerald-900' : 'bg-gray-50 border-gray-200 text-gray-600 hover:border-emerald-300'}`}>Pack Later</button>
                                </div>
                            </div>
                        </div>

                        <div className="border-t pt-6">
                            <h4 className="font-bold text-gray-500 uppercase text-xs mb-3">Generate Bill As</h4>
                            <div className="flex gap-4">
                                <button onClick={() => { 
                                    setShowCashBillOptions(false); 
                                    setDetailedBillActive(false);
                                    if (cashBillAction === 'PREVIEW') setPreviewBill(true);
                                    else processCashSale(); 
                                }} className="flex-1 py-4 bg-indigo-600 text-white font-black rounded-xl hover:bg-indigo-700 shadow-lg text-lg">
                                    Normal Memo
                                </button>
                                <button onClick={() => { 
                                    setShowCashBillOptions(false); 
                                    setShowDetailedBillForm(true); 
                                }} className="flex-1 py-4 bg-indigo-100 text-indigo-900 font-black rounded-xl hover:bg-indigo-200 shadow-lg text-lg">
                                    Detailed Bill
                                </button>
                            </div>
                            <button onClick={() => setShowCashBillOptions(false)} className="w-full mt-4 py-3 text-gray-500 hover:text-gray-900 font-bold">
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {showDetailedBillForm && (
                <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl w-full max-w-xl p-6 animate-in zoom-in duration-200 max-h-[92vh] overflow-y-auto">
                        <div className="flex justify-between items-center mb-5">
                            <h3 className="text-2xl font-black">{cashBillAction === 'QUOTATION' ? 'Quotation Details' : 'Quotation Details'}</h3>
                            <button onClick={() => setShowDetailedBillForm(false)} className="p-2 bg-gray-100 rounded-full hover:bg-gray-200"><X size={24} /></button>
                        </div>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-1">Customer / Company Name</label>
                                <input type="text" value={detailedBillInfo.customerName} onChange={e => setDetailedBillInfo({...detailedBillInfo, customerName: e.target.value})} className="w-full p-3 bg-gray-100 border border-gray-300 rounded-xl font-bold focus:bg-white focus:border-blue-500 outline-none" placeholder="Enter name..." />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-sm font-bold text-gray-700 mb-1">Customer WhatsApp Number (Optional)</label>
                                    <input type="tel" value={detailedBillInfo.customerPhone} onChange={e => setDetailedBillInfo({...detailedBillInfo, customerPhone: e.target.value})} className="w-full p-3 bg-gray-100 border border-gray-300 rounded-xl font-bold focus:bg-white focus:border-blue-500 outline-none font-mono" placeholder="10-digit WhatsApp number..." />
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-gray-700 mb-1">Customer Location</label>
                                    <input type="text" value={detailedBillInfo.customerLocation} onChange={e => setDetailedBillInfo({...detailedBillInfo, customerLocation: e.target.value})} className="w-full p-3 bg-gray-100 border border-gray-300 rounded-xl font-bold focus:bg-white focus:border-blue-500 outline-none" placeholder="Enter location..." />
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-1">Transport Mode</label>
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
                                    className="w-full p-3 bg-gray-100 border border-gray-300 rounded-xl font-bold focus:bg-white focus:border-blue-500 outline-none"
                                >
                                    <option value="NONE">None / Hand Delivery (₹0/ctn)</option>
                                    <option value="TRANSPORT">Transport (₹150/ctn)</option>
                                    <option value="BUS">Bus (₹250/ctn)</option>
                                </select>
                            </div>
                            {detailedBillInfo.transportMode !== 'NONE' && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-sm font-bold text-gray-700 mb-1">{detailedBillInfo.transportMode === 'BUS' ? 'Bus Name' : 'Transport Name'}</label>
                                        <input type="text" value={detailedBillInfo.busName} onChange={e => setDetailedBillInfo({...detailedBillInfo, busName: e.target.value})} className="w-full p-3 bg-gray-100 border border-gray-300 rounded-xl font-bold focus:bg-white focus:border-blue-500 outline-none" placeholder="Enter bus or transport name..." />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-bold text-gray-700 mb-1">{detailedBillInfo.transportMode === 'BUS' ? 'Bus Person Number' : 'Transport Contact Number'}</label>
                                        <input type="text" value={detailedBillInfo.transportPersonNumber} onChange={e => setDetailedBillInfo({...detailedBillInfo, transportPersonNumber: e.target.value})} className="w-full p-3 bg-gray-100 border border-gray-300 rounded-xl font-bold focus:bg-white focus:border-blue-500 outline-none" placeholder="Enter phone number..." />
                                    </div>
                                </div>
                            )}

                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-amber-50/60 border border-amber-200 p-3 rounded-xl">
                                <div>
                                    <label className="block text-xs font-black text-gray-700 mb-1">Total Cartons</label>
                                    <input
                                        type="number"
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
                                        className="w-full p-2.5 bg-white border border-gray-300 rounded-lg font-black font-mono focus:border-blue-500 outline-none"
                                        placeholder="0"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-black text-gray-700 mb-1">Rate/Ctn (₹)</label>
                                    <input
                                        type="number"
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
                                        className="w-full p-2.5 bg-white border border-gray-300 rounded-lg font-bold font-mono focus:border-blue-500 outline-none"
                                        placeholder={String(getDefaultCartonRate(detailedBillInfo.transportMode))}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-black text-gray-700 mb-1">Packing & Fwd (₹)</label>
                                    <input
                                        type="number"
                                        min="0"
                                        value={detailedBillInfo.packingCharge || ''}
                                        onChange={e => setDetailedBillInfo({...detailedBillInfo, packingCharge: Math.max(0, Number(e.target.value) || 0)})}
                                        className="w-full p-2.5 bg-white border border-gray-300 rounded-lg font-black font-mono text-indigo-900 focus:border-blue-500 outline-none"
                                        placeholder="0"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-black text-gray-700 mb-1">Token (₹ Opt.)</label>
                                    <input
                                        type="number"
                                        min="0"
                                        value={detailedBillInfo.tokenAmount || ''}
                                        onChange={e => setDetailedBillInfo({...detailedBillInfo, tokenAmount: Math.max(0, Number(e.target.value) || 0)})}
                                        className="w-full p-2.5 bg-white border border-gray-300 rounded-lg font-bold font-mono focus:border-blue-500 outline-none"
                                        placeholder="0"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-1">GST Application (18%)</label>
                                <div className="grid grid-cols-2 gap-3">
                                    <button
                                        type="button"
                                        onClick={() => setIsGstApplicable(false)}
                                        className={`py-3 px-4 rounded-xl font-black text-xs uppercase border-2 transition-all cursor-pointer ${
                                            !isGstApplicable ? 'bg-gray-900 text-white border-gray-900 shadow-md' : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'
                                        }`}
                                    >
                                        🚫 No GST
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setIsGstApplicable(true)}
                                        className={`py-3 px-4 rounded-xl font-black text-xs uppercase border-2 transition-all cursor-pointer ${
                                            isGstApplicable ? 'bg-amber-600 text-white border-amber-600 shadow-md' : 'bg-amber-50 border-amber-200 text-amber-900 hover:bg-amber-100'
                                        }`}
                                    >
                                        ✨ Add 18% GST
                                    </button>
                                </div>
                            </div>

                            {(() => {
                                const previewTaxable = subtotal + (detailedBillInfo.packingCharge || 0) + (detailedBillInfo.tokenAmount || 0);
                                const previewFinal = previewTaxable + (isGstApplicable ? previewTaxable * 0.18 : 0);
                                return (
                                    <div className="flex justify-between items-center bg-gray-100 px-4 py-2.5 rounded-xl text-xs font-bold text-gray-700">
                                        <span>
                                            Estimated Quote Total{detailedBillInfo.cartonCount > 0 ? ` (${detailedBillInfo.cartonCount} Ctns)` : ''}:
                                        </span>
                                        <span className="text-base font-black font-mono text-gray-900">
                                            ₹{previewFinal.toFixed(2)}
                                        </span>
                                    </div>
                                );
                            })()}

                            <button onClick={() => { 
                                setShowDetailedBillForm(false); 
                                setDetailedBillActive(true); 
                                if (cashBillAction === 'PREVIEW' || cashBillAction === 'QUOTATION') {
                                    setIsQuotation(true);
                                    setPreviewBill(true);
                                } else {
                                    processCashSale();
                                }
                            }} className="w-full py-4 mt-2 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-700 text-lg shadow-lg">
                                {cashBillAction === 'QUOTATION' ? 'Generate Final Quotation' : 'Generate Detailed Bill'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {showInvoicePopup && (
                <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl animate-in zoom-in duration-300">
                        <div className="p-6 bg-purple-600 text-white flex justify-between items-center">
                            <h2 className="text-2xl font-black flex items-center gap-2"><Upload size={24}/> Inventory Out</h2>
                            <button onClick={() => setShowInvoicePopup(false)} className="p-2 hover:bg-purple-500 rounded-full transition-colors"><X size={24}/></button>
                        </div>
                        <div className="p-8">
                            <div className="grid grid-cols-2 gap-6 mb-6">
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 mb-1 uppercase">Party / Transporter Name</label>
                                    <input 
                                        type="text" 
                                        className="w-full border-2 border-purple-200 rounded-xl px-4 py-3 text-lg font-bold focus:border-purple-600 outline-none"
                                        placeholder="e.g. VRL Logistics"
                                        value={wholesaleBuyer}
                                        onChange={(e) => setWholesaleBuyer(e.target.value)}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 mb-1 uppercase">Reference / L.R. No.</label>
                                    <input 
                                        type="text" 
                                        className="w-full border-2 border-purple-200 rounded-xl px-4 py-3 text-lg font-bold focus:border-purple-600 outline-none font-mono"
                                        placeholder="e.g. 105"
                                        value={wholesaleRef}
                                        onChange={(e) => setWholesaleRef(e.target.value)}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 mb-1 uppercase">Total Bill Amount (₹)</label>
                                    <input 
                                        type="number" 
                                        className="w-full border-2 border-purple-200 rounded-xl px-4 py-3 text-lg font-bold focus:border-purple-600 outline-none font-mono"
                                        placeholder="0.00"
                                        value={wholesaleAmount}
                                        onChange={(e) => setWholesaleAmount(e.target.value)}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 mb-1 uppercase">Upload Transport Receipt</label>
                                    <div className="border-2 border-dashed border-purple-200 rounded-xl p-4 bg-purple-50 text-center hover:bg-purple-100 transition-colors cursor-pointer relative">
                                        <input type="file" accept="image/*" onChange={handleFileUpload} className="absolute inset-0 opacity-0 cursor-pointer" />
                                        {receiptFile ? (
                                            <div className="flex items-center justify-center gap-2 text-green-600 font-bold">
                                                <CheckCircle2 size={20} /> Receipt Attached
                                            </div>
                                        ) : (
                                            <div className="flex flex-col items-center text-purple-400">
                                                <Upload size={24} className="mb-2"/>
                                                <span className="text-sm font-bold">Tap to Upload Photo</span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                            
                            <div className="flex gap-3 mt-8">
                                <button onClick={() => setShowInvoicePopup(false)} className="flex-1 py-4 font-bold text-gray-600 bg-gray-100 rounded-xl hover:bg-gray-200">Cancel</button>
                                <button onClick={processSale} disabled={!wholesaleRef || !wholesaleBuyer} className="flex-1 py-4 font-bold text-white bg-purple-600 rounded-xl hover:bg-purple-700 disabled:opacity-50 shadow-lg">Confirm</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default QuotationMaker;
