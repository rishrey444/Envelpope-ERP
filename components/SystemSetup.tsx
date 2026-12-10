import { getProductColorClass, normalizeCategory, getCategoryDisplayName, getQualityLabel, getDefaultBrownBoxHeightInches, getBrownBoxDimensionString } from '../utils';
import React, { useState, useEffect } from 'react';
import { InventoryService, STORAGE_KEYS } from '../services/inventoryService';
import { Product, Customer, PaperStock } from '../types';
import { Plus, X, Settings, Save, Search, CheckCircle, Package, Users, Tag, Book, Boxes } from 'lucide-react';
import BulkRatesModal from './BulkRatesModal';


interface AddProductModalProps {
    onClose: () => void;
    onAdd: (name: string, cat: string, size: string, color: string | undefined, qty: any, isWindow?: boolean, price?: number) => Promise<void>;
    isSubmitting?: boolean;
}

const AddProductModal = ({ onClose, onAdd, isSubmitting = false }: AddProductModalProps) => {
    // Flow: CATEGORY -> SIZE -> QUALITY (if applicable) -> QTY
    const [step, setStep] = useState<'CATEGORY' | 'SIZE' | 'QUALITY' | 'QTY'>('CATEGORY');
    const [formError, setFormError] = useState<string | null>(null);
    
    const BASE_CATEGORIES = [
        "White", 
        "Kraft", 
        "Brown",
        "Colour", 
        "Window", 
        "Lamination", 
        "Clothlined", 
        "Polynet"
    ];

    const POPULAR_SIZES = [
        "9x4", "10x4.5", "11x5", "12x5", "12x6",
        "6x3.5", "6.5x4", "7x4", "7x5", "9x6",
        "10x8", "11x8", "12x10", "14x10", "15x12", "16x12", "18x14"
    ];

    const QUALITY_OPTIONS = [
        "19kg (50 GSM)",
        "23kg (60 GSM)",
        "27kg (70 GSM)",
        "28.8kg (70 GSM)",
        "31kg (80 GSM)",
        "32.9kg (80 GSM)",
        "36kg (90 GSM)",
        "100 GSM",
        "120 GSM",
        "130 GSM",
        "140 GSM",
        "150 GSM"
    ];

    const [cat, setCat] = useState('White');
    const [isCustomCat, setIsCustomCat] = useState(false);
    const [customCatName, setCustomCatName] = useState('');

    const [size, setSize] = useState('');
    const [customSize, setCustomSize] = useState('');
    const [isWindow, setIsWindow] = useState(false);

    const [qual, setQual] = useState('');
    const [color, setColor] = useState(''); // For Colour Envelope
    
    const [qty, setQty] = useState({ factory: 0, office: 0, cut: 0, wip: 0, boxes: 0, windowCut: 0 });
    const [price, setPrice] = useState<number | ''>('');

    // Rule: Laminated Envelopes and Colour Envelopes have NO QUALITY standard
    const isQualityExcluded = (categoryName: string) => {
        const lower = categoryName.toLowerCase();
        return lower.includes('lamination') || lower.includes('laminated') || lower.includes('colour') || lower.includes('color');
    };

    const effectiveCategory = isCustomCat ? customCatName.trim() : normalizeCategory(cat);
    const effectiveSize = customSize.trim() || size;

    const handleCategorySelect = (selected: string) => {
        const norm = normalizeCategory(selected);
        setFormError(null);
        setCat(norm);
        setIsCustomCat(false);
        if (norm === 'Window') {
            setIsWindow(true);
        } else {
            setIsWindow(false);
        }
    };

    const handleNext = async () => {
        setFormError(null);
        if (step === 'CATEGORY') {
            if (!effectiveCategory) {
                setFormError("Please select or enter a category name.");
                return;
            }
            setStep('SIZE');
        } else if (step === 'SIZE') {
            if (!effectiveSize) {
                setFormError("Please select or enter an envelope size.");
                return;
            }
            // Check if quality should be skipped for this category
            if (isQualityExcluded(effectiveCategory)) {
                // If Colour Envelope, still ask for color in QUALITY step
                if (effectiveCategory.toLowerCase().includes('colour') || effectiveCategory.toLowerCase().includes('color')) {
                    setStep('QUALITY');
                } else {
                    setStep('QTY');
                }
            } else {
                setStep('QUALITY');
            }
        } else if (step === 'QUALITY') {
            if (effectiveCategory.toLowerCase().includes('colour') && !color.trim()) {
                setFormError("Please specify or enter envelope color.");
                return;
            }
            setStep('QTY');
        } else if (step === 'QTY') {
            if (isSubmitting) return;
            // Compute descriptive product name
            let baseName = effectiveSize;
            if (qual) baseName += ` ${qual}`;
            if (color) baseName += ` ${color}`;

            const normCat = isCustomCat ? customCatName.trim() : normalizeCategory(effectiveCategory);

            if (isWindow && !baseName.toLowerCase().includes('window')) {
                baseName += ' Window Envelope';
            } else if (!isWindow) {
                if (normCat === 'White' && !baseName.toLowerCase().includes('white')) baseName += ' White';
                else if (normCat === 'Kraft' && !baseName.toLowerCase().includes('kraft')) baseName += ' Kraft';
                else if (normCat === 'Brown' && !baseName.toLowerCase().includes('brown')) baseName += ' Brown';
                else if (normCat === 'Lamination' && !baseName.toLowerCase().includes('laminated') && !baseName.toLowerCase().includes('lamination')) baseName += ' Laminated';
                else if (normCat === 'Clothlined' && !baseName.toLowerCase().includes('clothlined')) baseName += ' Clothlined';
                else if (normCat === 'Polynet' && !baseName.toLowerCase().includes('polynet')) baseName += ' Polynet';
                else if (isCustomCat && customCatName && !baseName.toLowerCase().includes(customCatName.toLowerCase())) baseName += ` ${customCatName}`;
            }

            try {
                await onAdd(
                    baseName, 
                    normCat, 
                    effectiveSize, 
                    color || undefined, 
                    qty, 
                    isWindow, 
                    price === '' ? 0 : Number(price)
                );
            } catch (err: any) {
                setFormError(err?.message || 'Failed to add product. Please try again.');
            }
        }
    };

    const handleBack = () => {
        setFormError(null);
        if (step === 'QTY') {
            if (isQualityExcluded(effectiveCategory) && !effectiveCategory.toLowerCase().includes('colour')) {
                setStep('SIZE');
            } else {
                setStep('QUALITY');
            }
        } else if (step === 'QUALITY') {
            setStep('SIZE');
        } else if (step === 'SIZE') {
            setStep('CATEGORY');
        }
    };

    return (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl w-full max-w-2xl p-8 shadow-2xl animate-in zoom-in max-h-[90vh] flex flex-col">
                <div className="flex justify-between items-center mb-6 border-b pb-4 shrink-0">
                    <div>
                        <h2 className="text-2xl font-black text-gray-800">Add New Product</h2>
                        <div className="flex items-center gap-2 text-xs font-bold text-gray-400 uppercase mt-1">
                            <span className={step === 'CATEGORY' ? 'text-blue-600 font-black' : ''}>1. Category</span> &rarr;
                            <span className={step === 'SIZE' ? 'text-blue-600 font-black' : ''}>2. Size</span> &rarr;
                            <span className={step === 'QUALITY' ? 'text-blue-600 font-black' : ''}>3. Quality</span> &rarr;
                            <span className={step === 'QTY' ? 'text-blue-600 font-black' : ''}>4. Stock & Price</span>
                        </div>
                    </div>
                    <button type="button" onClick={onClose} disabled={isSubmitting} className="p-2 hover:bg-gray-100 rounded-full text-gray-400 hover:text-gray-600 disabled:opacity-50"><X size={24}/></button>
                </div>

                {formError && (
                    <div className="mb-4 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm font-bold shrink-0">
                        {formError}
                    </div>
                )}
                
                <div className="flex-1 overflow-y-auto pr-1">
                    {/* STEP 1: CATEGORY */}
                    {step === 'CATEGORY' && (
                        <div className="space-y-4">
                            <p className="text-sm font-bold text-gray-500">Select product line category or create a custom category:</p>
                            <div className="grid grid-cols-2 gap-3">
                                {BASE_CATEGORIES.map(c => {
                                    const isSelected = cat === c && !isCustomCat;
                                    return (
                                        <button 
                                            key={c} 
                                            type="button"
                                            onClick={() => handleCategorySelect(c)} 
                                            className={`p-4 rounded-2xl border-2 text-left transition-all ${
                                                isSelected 
                                                    ? 'border-blue-600 bg-blue-50 text-blue-900 shadow-md ring-2 ring-blue-300' 
                                                    : 'border-gray-200 hover:border-blue-300 hover:bg-gray-50 text-gray-800'
                                            }`}
                                        >
                                            <div className="font-black text-lg">{getCategoryDisplayName(c)}</div>
                                            <div className="text-xs text-gray-500 font-medium">
                                                {c.includes('Lamination') || c.includes('Clothlined') || c.includes('Polynet') ? 'Direct Inward / Specialty' : 'Standard Production'}
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Option to create a new category */}
                            <div className="mt-4 pt-4 border-t border-gray-100">
                                <div className="flex items-center gap-2 mb-2">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setIsCustomCat(!isCustomCat);
                                            if (!isCustomCat) setCat('');
                                        }}
                                        className={`px-4 py-2 rounded-xl text-sm font-bold border transition-all ${isCustomCat ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
                                    >
                                        + Create New Custom Category
                                    </button>
                                </div>

                                {isCustomCat && (
                                    <div className="bg-indigo-50/50 p-4 rounded-2xl border border-indigo-100 space-y-3 mt-3 animate-in fade-in">
                                        <label className="block font-bold text-gray-700 text-xs uppercase">Custom Category Name</label>
                                        <input 
                                            autoFocus 
                                            type="text" 
                                            value={customCatName} 
                                            onChange={e => setCustomCatName(e.target.value)} 
                                            placeholder="e.g. Specialty Envelopes, Heavy Duty..." 
                                            className="w-full text-lg font-bold p-3 border-2 border-indigo-200 rounded-xl outline-none focus:border-indigo-600 bg-white"
                                        />
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* STEP 2: SIZE & WINDOW OPTION */}
                    {step === 'SIZE' && (
                        <div className="space-y-6">
                            <div>
                                <label className="block font-bold text-gray-500 uppercase text-xs mb-3">Popular Envelope Sizes</label>
                                <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                                    {POPULAR_SIZES.map(s => {
                                        const isSelected = size === s && !customSize;
                                        return (
                                            <button 
                                                key={s} 
                                                type="button"
                                                onClick={() => { setSize(s); setCustomSize(''); }} 
                                                className={`py-3 px-2 rounded-xl text-center font-black text-sm border-2 transition-all ${
                                                    isSelected 
                                                        ? 'bg-blue-600 text-white border-blue-600 shadow' 
                                                        : 'bg-white border-gray-200 text-gray-700 hover:border-blue-400'
                                                }`}
                                            >
                                                {s}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div>
                                <label className="block font-bold text-gray-500 uppercase text-xs mb-2">Or Custom Size</label>
                                <input 
                                    type="text" 
                                    value={customSize} 
                                    onChange={e => { setCustomSize(e.target.value); setSize(''); }} 
                                    placeholder="Enter custom size (e.g. 13x9, 8x4.5, 9.5x4.5)..." 
                                    className="w-full text-lg font-bold p-3 border-2 border-gray-200 rounded-xl outline-none focus:border-blue-500"
                                />
                            </div>

                            {/* Window envelope tick mark option */}
                            <div className="bg-sky-50 border-2 border-sky-200 rounded-2xl p-4 transition-all">
                                <label className="flex items-start gap-3 cursor-pointer">
                                    <input 
                                        type="checkbox" 
                                        checked={isWindow} 
                                        onChange={e => setIsWindow(e.target.checked)}
                                        className="w-6 h-6 rounded text-sky-600 mt-0.5"
                                    />
                                    <div>
                                        <div className="font-black text-sky-900 text-base flex items-center gap-2">
                                            <span>🪟 Make this a Window Envelope (Window Cutting)</span>
                                            {isWindow && <span className="bg-sky-200 text-sky-800 text-[10px] px-2 py-0.5 rounded-full font-bold uppercase">Active</span>}
                                        </div>
                                        <p className="text-xs text-sky-700 font-medium mt-0.5">
                                            Envelopes are cut normally, then punched with a small window, sent to the Window Plastic Man for transparent film, and brought back for making.
                                        </p>
                                    </div>
                                </label>
                            </div>
                        </div>
                    )}

                    {/* STEP 3: QUALITY (GSM) */}
                    {step === 'QUALITY' && (
                        <div className="space-y-6">
                            {effectiveCategory.toLowerCase().includes('colour') ? (
                                <div>
                                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 mb-4 text-xs font-bold text-amber-800">
                                        ℹ️ Colour Envelopes do not require GSM quality standard. Please specify color:
                                    </div>
                                    <label className="block font-bold text-gray-500 uppercase text-xs mb-2">Envelope Color</label>
                                    <div className="flex gap-2 mb-3">
                                        {['Pink', 'Green', 'Blue', 'Yellow'].map(c => (
                                            <button 
                                                key={c}
                                                type="button"
                                                onClick={() => setColor(c)}
                                                className={`px-4 py-2 rounded-xl font-bold border-2 text-sm ${color === c ? 'bg-amber-500 text-white border-amber-500' : 'bg-white border-gray-200'}`}
                                            >
                                                {c}
                                            </button>
                                        ))}
                                    </div>
                                    <input 
                                        type="text" 
                                        value={color} 
                                        onChange={e => setColor(e.target.value)} 
                                        placeholder="Or enter custom color..." 
                                        className="w-full text-lg font-bold p-3 border-2 border-gray-200 rounded-xl outline-none focus:border-blue-500"
                                    />
                                </div>
                            ) : (
                                <div>
                                    <label className="block font-bold text-gray-500 uppercase text-xs mb-3">Select Quality / GSM</label>
                                    <div className="grid grid-cols-3 gap-2 mb-4">
                                        {QUALITY_OPTIONS.map(q => {
                                            const isSelected = qual === q;
                                            return (
                                                <button 
                                                    key={q} 
                                                    type="button"
                                                    onClick={() => setQual(q)} 
                                                    className={`p-3 rounded-xl text-center font-bold text-sm border-2 transition-all ${
                                                        isSelected 
                                                            ? 'bg-blue-600 text-white border-blue-600 shadow' 
                                                            : 'bg-white border-gray-200 text-gray-700 hover:border-blue-400'
                                                    }`}
                                                >
                                                    {q}
                                                </button>
                                            );
                                        })}
                                    </div>
                                    <label className="block font-bold text-gray-500 uppercase text-xs mb-2">Or Custom Quality / GSM</label>
                                    <input 
                                        type="text" 
                                        value={qual} 
                                        onChange={e => setQual(e.target.value)} 
                                        placeholder="e.g. 80 GSM, 27kg Hindusthan..." 
                                        className="w-full text-lg font-bold p-3 border-2 border-gray-200 rounded-xl outline-none focus:border-blue-500"
                                    />
                                </div>
                            )}
                        </div>
                    )}

                    {/* STEP 4: QUANTITIES & PRICING */}
                    {step === 'QTY' && (
                        <div className="space-y-6">
                            <div className="bg-gray-50 p-4 rounded-2xl border border-gray-200 flex items-center justify-between">
                                <div>
                                    <span className="text-xs font-bold text-gray-400 uppercase">Product Name Preview</span>
                                    <div className="text-lg font-black text-gray-800">
                                        {effectiveSize} {qual} {color} {isWindow ? 'Window Envelope' : effectiveCategory}
                                    </div>
                                </div>
                                {isWindow && (
                                    <span className="bg-sky-100 text-sky-800 px-3 py-1 rounded-full text-xs font-black uppercase">
                                        Window Envelope
                                    </span>
                                )}
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block font-bold text-gray-500 uppercase text-xs mb-2">Factory Stock</label>
                                    <input 
                                        type="number" 
                                        value={qty.factory === 0 ? '' : qty.factory} 
                                        onChange={e => setQty({...qty, factory: Number(e.target.value) || 0})} 
                                        placeholder="0" 
                                        className="w-full text-xl font-black p-3 border-2 border-gray-200 rounded-xl outline-none focus:border-blue-500"
                                    />
                                </div>
                                <div>
                                    <label className="block font-bold text-gray-500 uppercase text-xs mb-2">Office Stock</label>
                                    <input 
                                        type="number" 
                                        value={qty.office === 0 ? '' : qty.office} 
                                        onChange={e => setQty({...qty, office: Number(e.target.value) || 0})} 
                                        placeholder="0" 
                                        className="w-full text-xl font-black p-3 border-2 border-gray-200 rounded-xl outline-none focus:border-blue-500"
                                    />
                                </div>
                                <div>
                                    <label className="block font-bold text-gray-500 uppercase text-xs mb-2">Cut WIP (Ready for Making)</label>
                                    <input 
                                        type="number" 
                                        value={qty.cut === 0 ? '' : qty.cut} 
                                        onChange={e => setQty({...qty, cut: Number(e.target.value) || 0})} 
                                        placeholder="0" 
                                        className="w-full text-xl font-black p-3 border-2 border-gray-200 rounded-xl outline-none focus:border-blue-500"
                                    />
                                </div>
                                <div>
                                    <label className="block font-bold text-gray-500 uppercase text-xs mb-2">Empty Boxes</label>
                                    <input 
                                        type="number" 
                                        value={qty.boxes === 0 ? '' : qty.boxes} 
                                        onChange={e => setQty({...qty, boxes: Number(e.target.value) || 0})} 
                                        placeholder="0" 
                                        className="w-full text-xl font-black p-3 border-2 border-gray-200 rounded-xl outline-none focus:border-blue-500"
                                    />
                                </div>
                                {isWindow && (
                                    <div>
                                        <label className="block font-bold text-sky-700 uppercase text-xs mb-2">Window Cut WIP (Awaiting Film)</label>
                                        <input 
                                            type="number" 
                                            value={qty.windowCut === 0 ? '' : qty.windowCut} 
                                            onChange={e => setQty({...qty, windowCut: Number(e.target.value) || 0})} 
                                            placeholder="0" 
                                            className="w-full text-xl font-black p-3 border-2 border-sky-300 bg-sky-50 rounded-xl outline-none focus:border-sky-500 text-sky-900"
                                        />
                                    </div>
                                )}
                                <div>
                                    <label className="block font-bold text-gray-500 uppercase text-xs mb-2">Sale Price (per 1000 pcs)</label>
                                    <input 
                                        type="number" 
                                        value={price} 
                                        onChange={e => setPrice(e.target.value === '' ? '' : Number(e.target.value))} 
                                        placeholder="e.g. 650" 
                                        className="w-full text-xl font-black p-3 border-2 border-gray-200 rounded-xl outline-none focus:border-blue-500"
                                    />
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                <div className="mt-6 pt-4 border-t border-gray-100 flex justify-between items-center shrink-0">
                    {step !== 'CATEGORY' ? (
                        <button 
                            type="button"
                            onClick={handleBack}
                            disabled={isSubmitting}
                            className="px-6 py-3 rounded-xl font-bold text-gray-500 hover:bg-gray-100 transition-colors disabled:opacity-50"
                        >
                            &larr; Back
                        </button>
                    ) : (
                        <div></div>
                    )}
                    <button 
                        type="button"
                        onClick={handleNext}
                        disabled={isSubmitting}
                        className="px-8 py-3.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-black text-lg shadow-lg hover:shadow-xl transition-all disabled:opacity-50 cursor-pointer"
                    >
                        {step === 'QTY' ? (isSubmitting ? 'Adding Product...' : 'Confirm & Add Product') : 'Next Step \u2192'}
                    </button>
                </div>
            </div>
        </div>
    );
};

const SystemSetup = () => {
    const [activeTab, setActiveTab] = useState<'PRODUCTS' | 'BOX_SIZES' | 'CUSTOMERS' | 'PAPER'>('PRODUCTS');
    const [products, setProducts] = useState<Product[]>([]);
    const [customers, setCustomers] = useState<Customer[]>([]);
    const [paperStock, setPaperStock] = useState<PaperStock[]>([]);
    const [search, setSearch] = useState('');
    const [productCategoryFilter, setProductCategoryFilter] = useState('');
    const [productSizeFilter, setProductSizeFilter] = useState('');
    const [productPkgFilter, setProductPkgFilter] = useState('');
    
    const [paperColourFilter, setPaperColourFilter] = useState('');
    const [paperGsmFilter, setPaperGsmFilter] = useState('');
    const [savingId, setSavingId] = useState<string | null>(null);
    const [bulkSaving, setBulkSaving] = useState(false);
    const [addingProduct, setAddingProduct] = useState(false);
    const [savedId, setSavedId] = useState('');
    const [statusBanner, setStatusBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
    const [showAddModal, setShowAddModal] = useState(false);
    const [showBulkRatesModal, setShowBulkRatesModal] = useState(false);
    const savedTimerRef = React.useRef<any>(null);
    const bannerTimerRef = React.useRef<any>(null);

    const loadData = React.useCallback(async () => {
        const [p, c, ps] = await Promise.all([
            InventoryService.getProducts(),
            InventoryService.getCustomers(),
            InventoryService.getPaperStock()
        ]);
        setProducts(p);
        setCustomers([...c].sort((a,b) => (a.name || '').localeCompare(b.name || '')));
        setPaperStock(ps);
    }, []);

    useEffect(() => {
        loadData();
        
        const handleUpdate = () => {
            loadData();
        };
        window.addEventListener('storage-update', handleUpdate);
        return () => {
            window.removeEventListener('storage-update', handleUpdate);
            if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
            if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
        };
    }, [loadData]);

    const showBanner = (type: 'success' | 'error', text: string) => {
        setStatusBanner({ type, text });
        if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
        bannerTimerRef.current = setTimeout(() => setStatusBanner(null), 4000);
    };

    const triggerSaveAnim = (id: string) => {
        setSavedId(id);
        if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
        savedTimerRef.current = setTimeout(() => setSavedId(''), 1500);
    };

    const handleAddProduct = async (name: string, cat: string, size: string, color: string | undefined, qty: any, isWindow?: boolean, price?: number) => {
        setAddingProduct(true);
        try {
            const createdProd = await InventoryService.addProduct(name, cat, size, price || 0, color, isWindow);
            const newProds = await InventoryService.getProducts();
            const added = newProds.find(p => p.id === createdProd.id || p.name === name);
            if (added) {
                await InventoryService.updateProductFullSetup(added.id, {
                    factory: qty.factory || 0,
                    office: qty.office || 0,
                    cut: qty.cut || 0,
                    wip: qty.wip || 0,
                    boxes: qty.boxes || 0,
                    ...(isWindow && qty.windowCut ? { windowCut: qty.windowCut } : {})
                });
            }
            await loadData();
            setShowAddModal(false);
            showBanner('success', `Added "${name}" to the system.`);
        } catch (err: any) {
            console.error('Failed to add product:', err);
            throw err;
        } finally {
            setAddingProduct(false);
        }
    };

    const handleProductSave = React.useCallback(async (
        id: string,
        factory: number,
        office: number,
        cut: number,
        wip: number,
        boxes: number,
        price: number,
        makingRate: number,
        boxType: 'NONE' | 'BROWN' | 'PRINTED',
        boxCapacity: number | null,
        windowCut?: number,
        brownBoxHeightInches?: number,
        brownBoxDimension?: string
    ) => {
        setSavingId(id);
        try {
            await InventoryService.updateProductFullSetup(id, {
                factory,
                office,
                cut,
                windowCut,
                wip,
                boxes,
                price,
                makingRate,
                boxType,
                boxCapacity: boxType === 'NONE' ? null : boxCapacity,
                brownBoxHeightInches: boxType === 'BROWN' ? brownBoxHeightInches : undefined,
                brownBoxDimension: boxType === 'BROWN' ? brownBoxDimension : undefined
            });
            await loadData();
            triggerSaveAnim(id);
        } catch (err: any) {
            console.error('Failed to save product setup:', err);
            showBanner('error', err?.message || 'Could not save product changes.');
        } finally {
            setSavingId(null);
        }
    }, [loadData]);

    const handleBrownBoxSizeSave = React.useCallback(async (
        id: string,
        brownBoxHeightInches: number,
        boxCapacity: number | null,
        brownBoxDimension: string
    ) => {
        setSavingId(id);
        try {
            await InventoryService.updateProductBrownBoxSize(id, brownBoxHeightInches, boxCapacity, brownBoxDimension);
            await loadData();
            triggerSaveAnim(id);
        } catch (err: any) {
            console.error('Failed to save brown box size:', err);
            showBanner('error', err?.message || 'Could not save brown box size.');
        } finally {
            setSavingId(null);
        }
    }, [loadData]);

    const handleCustomerSave = React.useCallback(async (id: string, balance: number) => {
        setSavingId(id);
        try {
            await InventoryService.updateCustomerBalance(id, balance);
            await loadData();
            triggerSaveAnim(id);
        } catch (err: any) {
            console.error('Failed to save customer balance:', err);
            showBanner('error', err?.message || 'Could not save customer balance.');
        } finally {
            setSavingId(null);
        }
    }, [loadData]);

    const handlePaperSave = React.useCallback(async (id: string, reams: number) => {
        setSavingId(id);
        try {
            await InventoryService.updatePaperStock(id, reams);
            await loadData();
            triggerSaveAnim(id);
        } catch (err: any) {
            console.error('Failed to save paper stock:', err);
            showBanner('error', err?.message || 'Could not save paper stock.');
        } finally {
            setSavingId(null);
        }
    }, [loadData]);

    const handleBulkSetFilteredToPacket = async () => {
        const toConvert = filteredProducts.filter(p => (p.boxType || 'NONE') !== 'NONE');
        if (toConvert.length === 0) return;
        setBulkSaving(true);
        try {
            const count = await InventoryService.bulkUpdateProductBoxType(toConvert.map(p => p.id), 'NONE', null);
            await loadData();
            showBanner('success', `Converted ${count} product(s) to Packet (No Box).`);
        } catch (err: any) {
            console.error('Failed to bulk update box type:', err);
            showBanner('error', err?.message || 'Could not update packaging types.');
        } finally {
            setBulkSaving(false);
        }
    };

    const filteredProducts = products.filter(p => {
        if (search && !(p.name || '').toLowerCase().includes(search.toLowerCase()) && !(p.sku || '').toLowerCase().includes(search.toLowerCase())) return false;
        if (productCategoryFilter && p.category !== productCategoryFilter) return false;
        if (productSizeFilter && p.size !== productSizeFilter) return false;
        if (productPkgFilter && (p.boxType || 'NONE') !== productPkgFilter) return false;
        return true;
    });
    
    const filteredPaperStock = paperStock.filter(p => {
        if (search && !(p.colour || '').toLowerCase().includes(search.toLowerCase()) && !(p.size || '').toLowerCase().includes(search.toLowerCase())) return false;
        if (paperColourFilter && p.colour !== paperColourFilter) return false;
        if (paperGsmFilter && p.gsm !== paperGsmFilter) return false;
        return true;
    });
    const filteredCustomers = customers.filter(c => (c.name || '').toLowerCase().includes(search.toLowerCase()));
    
    return (
        <div className="p-8 max-w-7xl mx-auto">
            <div className="mb-8">
                <h1 className="text-3xl font-black flex items-center gap-3">
                    <Settings className="text-blue-600" size={32} />
                    System Setup & Initial Data
                </h1>
                <p className="text-gray-500 font-medium mt-2">Set opening balances, existing stock quantities, and adjust prices.</p>
            </div>

            {statusBanner && (
                <div className={`mb-6 px-4 py-3 rounded-xl border text-sm font-bold flex items-center justify-between ${
                    statusBanner.type === 'error'
                        ? 'bg-red-50 border-red-200 text-red-800'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                }`}>
                    <span>{statusBanner.text}</span>
                    <button type="button" onClick={() => setStatusBanner(null)} className="p-1 rounded-lg hover:bg-black/5">
                        <X size={16} />
                    </button>
                </div>
            )}

            <div className="flex flex-wrap gap-3 mb-8">
                <TabButton active={activeTab === 'PRODUCTS'} onClick={() => setActiveTab('PRODUCTS')} icon={<Package />} label="Products & Stock" />
                <TabButton active={activeTab === 'BOX_SIZES'} onClick={() => setActiveTab('BOX_SIZES')} icon={<Boxes />} label="Brown Box Sizes (Inches)" />
                <TabButton active={activeTab === 'PAPER'} onClick={() => setActiveTab('PAPER')} icon={<Book />} label="Paper Stock" />
                <TabButton active={activeTab === 'CUSTOMERS'} onClick={() => setActiveTab('CUSTOMERS')} icon={<Users />} label="Customer Ledgers" />
            </div>

            <div className="bg-white rounded-2xl shadow-sm border p-6">
                <div className="mb-6 flex flex-col gap-4">
                    <div className="flex gap-4">
                        <div className="relative flex-1">
                            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                            <input 
                                type="text" 
                                placeholder={`Search ${activeTab === 'BOX_SIZES' ? 'brown box products' : activeTab.toLowerCase()}...`}
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                                className="w-full pl-12 pr-4 py-3 bg-gray-50 border-2 rounded-xl focus:border-blue-500 focus:bg-white transition-all font-medium"
                            />
                        </div>
                        {activeTab === 'PRODUCTS' && (
                            <div className="flex flex-wrap items-center gap-3">
                                <button 
                                    onClick={() => setShowBulkRatesModal(true)} 
                                    className="px-5 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-black text-sm flex items-center gap-2 shadow-sm transition-all cursor-pointer"
                                    title="Open Bulk Rates & Making Rates List Editor"
                                >
                                    <Tag size={18} /> Bulk Rate & Making Rate Editor
                                </button>
                                <button onClick={() => setShowAddModal(true)} className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold flex items-center gap-2 shadow-sm transition-all cursor-pointer">
                                    <Plus size={20} /> Add Product
                                </button>
                            </div>
                        )}
                    </div>
                    
                    {(activeTab === 'PRODUCTS' || activeTab === 'BOX_SIZES') && (
                        <div className="flex flex-col gap-3 bg-gray-50 p-4 rounded-xl border border-gray-200">
                            <div className="flex flex-wrap gap-4">
                                <select value={productCategoryFilter} onChange={e => setProductCategoryFilter(e.target.value)} className="flex-1 p-3 border-2 rounded-xl font-bold bg-white outline-none focus:border-blue-500">
                                    <option value="">All Categories</option>
                                    {Array.from(new Set(products.map(p => p.category))).map(c => <option key={c} value={c}>{c}</option>)}
                                </select>
                                <select value={productSizeFilter} onChange={e => setProductSizeFilter(e.target.value)} className="flex-1 p-3 border-2 rounded-xl font-bold bg-white outline-none focus:border-blue-500">
                                    <option value="">All Sizes</option>
                                    {Array.from(new Set(products.map(p => p.size))).map(c => <option key={c} value={c}>{c}</option>)}
                                </select>
                                {activeTab === 'PRODUCTS' && (
                                    <select value={productPkgFilter} onChange={e => setProductPkgFilter(e.target.value)} className="flex-1 p-3 border-2 rounded-xl font-bold bg-white outline-none focus:border-blue-500">
                                        <option value="">All Pkg Types</option>
                                        <option value="NONE">Packet</option>
                                        <option value="BROWN">Brown Box</option>
                                        <option value="PRINTED">Printed Box</option>
                                    </select>
                                )}
                            </div>
                            {activeTab === 'PRODUCTS' && (productSizeFilter || productCategoryFilter || search.trim()) && filteredProducts.some(p => (p.boxType || 'NONE') !== 'NONE') && (
                                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-gray-200">
                                    <span className="text-xs font-bold text-gray-600">
                                        {filteredProducts.filter(p => (p.boxType || 'NONE') !== 'NONE').length} matching item(s) currently set to Box
                                    </span>
                                    <button
                                        type="button"
                                        disabled={bulkSaving}
                                        onClick={handleBulkSetFilteredToPacket}
                                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl font-black text-xs shadow-xs transition cursor-pointer"
                                    >
                                        {bulkSaving ? 'Saving...' : `Set All Matching (${filteredProducts.filter(p => (p.boxType || 'NONE') !== 'NONE').length}) to Packet (No Box)`}
                                    </button>
                                </div>
                            )}
                        </div>
                    )}
                    
                    {activeTab === 'PAPER' && (
                        <div className="flex gap-4 bg-gray-50 p-4 rounded-xl border border-gray-200">
                            <select value={paperColourFilter} onChange={e => setPaperColourFilter(e.target.value)} className="flex-1 p-3 border-2 rounded-xl font-bold bg-white outline-none focus:border-blue-500">
                                <option value="">All Paper Colours/Categories</option>
                                {Array.from(new Set(paperStock.map(p => p.colour))).map(c => <option key={c} value={c}>{c}</option>)}
                            </select>
                            <select value={paperGsmFilter} onChange={e => setPaperGsmFilter(e.target.value)} className="flex-1 p-3 border-2 rounded-xl font-bold bg-white outline-none focus:border-blue-500">
                                <option value="">All GSM/Quality</option>
                                {Array.from(new Set(paperStock.map(p => p.gsm))).map(c => <option key={c} value={c}>{c}</option>)}
                            </select>
                        </div>
                    )}
                </div>
                
                <div className="overflow-x-auto">
                    {activeTab === 'PRODUCTS' && (
                        <table className="w-full text-sm text-left">
                            <thead className="text-xs uppercase bg-gray-100 text-gray-500">
                                <tr>
                                    <th className="p-4 rounded-l-xl">Product</th>
                                    <th className="p-4">Stock Levels</th>
                                    <th className="p-4">Packaging Config</th>
                                    <th className="p-4">Empty Boxes</th>
                                    <th className="p-4">Rates & Prices</th>
                                    <th className="p-4 rounded-r-xl"></th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredProducts.map(p => (
                                    <ProductRow
                                        key={p.id}
                                        p={p}
                                        onSave={handleProductSave}
                                        isSaved={savedId === p.id}
                                        isSaving={savingId === p.id}
                                    />
                                ))}
                            </tbody>
                        </table>
                    )}

                    {activeTab === 'BOX_SIZES' && (
                        <div className="space-y-4">
                            <div className="bg-amber-50 border-2 border-amber-200 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                                <div>
                                    <h3 className="font-black text-amber-950 text-base">
                                        Brown Box Dimensions Setup (Envelope Size × Stack Height/Width in Inches)
                                    </h3>
                                    <p className="text-xs font-bold text-amber-800 mt-1">
                                        The box size shown on Brown Box orders (for Moli Sb) is <span className="font-mono font-black">Envelope Size × Stacked Width (Inches)</span>.
                                        Switching capacity from <span className="font-mono font-black">250 Pcs</span> to <span className="font-mono font-black">500 Pcs</span> automatically doubles the stacked width (e.g., <span className="font-mono">10x4.5 16kg White (500 pcs) = 10x4.5x6 inches</span>, <span className="font-mono">6x3.5 (500 pcs) = 6x3.5x6 inches</span>, <span className="font-mono">12x5 31kg Brown (250 pcs) = 12x5x4.5 inches</span>).
                                    </p>
                                </div>
                            </div>

                            <table className="w-full text-sm text-left">
                                <thead className="text-xs uppercase bg-amber-100/70 text-amber-950 font-black">
                                    <tr>
                                        <th className="p-4 rounded-l-xl">Product Name</th>
                                        <th className="p-4">Envelope Size</th>
                                        <th className="p-4">Box Capacity (Pcs Stacked)</th>
                                        <th className="p-4">Stack Width / Height (Inches)</th>
                                        <th className="p-4">Final Brown Box Size (Below Product)</th>
                                        <th className="p-4 rounded-r-xl text-right">Save</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredProducts
                                        .filter(p => p.boxType === 'BROWN')
                                        .map(p => (
                                            <BrownBoxSizeRow
                                                key={p.id}
                                                p={p}
                                                onSave={handleBrownBoxSizeSave}
                                                isSaved={savedId === p.id}
                                                isSaving={savingId === p.id}
                                            />
                                        ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                    
                    {activeTab === 'CUSTOMERS' && (
                        <table className="w-full text-sm text-left">
                            <thead className="text-xs uppercase bg-gray-100 text-gray-500">
                                <tr>
                                    <th className="p-4 rounded-l-xl">Customer Name</th>
                                    <th className="p-4">Phone</th>
                                    <th className="p-4 text-right">Opening Balance</th>
                                    <th className="p-4 rounded-r-xl"></th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredCustomers.map(c => (
                                    <CustomerRow
                                        key={c.id}
                                        c={c}
                                        onSave={handleCustomerSave}
                                        isSaved={savedId === c.id}
                                        isSaving={savingId === c.id}
                                    />
                                ))}
                            </tbody>
                        </table>
                    )}

                    {activeTab === 'PAPER' && (
                        <table className="w-full text-sm text-left">
                            <thead className="text-xs uppercase bg-gray-100 text-gray-500">
                                <tr>
                                    <th className="p-4 rounded-l-xl">Paper Specs</th>
                                    <th className="p-4 text-right">Current Stock (Reams)</th>
                                    <th className="p-4 rounded-r-xl"></th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredPaperStock.map(s => (
                                    <PaperRow
                                        key={s.id}
                                        s={s}
                                        onSave={handlePaperSave}
                                        isSaved={savedId === s.id}
                                        isSaving={savingId === s.id}
                                    />
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>

            {showAddModal && (
                <AddProductModal
                    onClose={() => setShowAddModal(false)}
                    onAdd={handleAddProduct}
                    isSubmitting={addingProduct}
                />
            )}

            {showBulkRatesModal && (
                <BulkRatesModal 
                    products={products} 
                    onClose={() => setShowBulkRatesModal(false)} 
                    onSaved={async () => {
                        await loadData();
                        showBanner('success', 'All updated rates saved to the system.');
                    }} 
                />
            )}
        </div>
    );
};

const TabButton = ({ active, onClick, icon, label }: any) => (
    <button
        onClick={onClick}
        className={`flex items-center gap-2 px-6 py-3 rounded-xl font-bold transition-all ${
            active ? 'bg-blue-600 text-white shadow-md' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
        }`}
    >
        {icon}
        {label}
    </button>
);

const BrownBoxSizeRow = React.memo(({ p, onSave, isSaved, isSaving }: any) => {
    const initialHeight = getDefaultBrownBoxHeightInches(p);
    const [capacity, setCapacity] = useState<number>(p.boxCapacity || 500);
    const [heightInches, setHeightInches] = useState<string>(String(initialHeight));

    useEffect(() => {
        setCapacity(p.boxCapacity || 500);
        setHeightInches(String(getDefaultBrownBoxHeightInches(p)));
    }, [p.id, p.boxCapacity, p.brownBoxHeightInches]);

    const cleanEnvSize = (p.size || (p.name ? p.name.split(' ')[0] : '10x4.5'))
        .replace(/top open/gi, '')
        .replace(/side open/gi, '')
        .trim();

    const parsedHeight = parseFloat(heightInches) || initialHeight;
    const finalBoxDimension = `${cleanEnvSize}x${parsedHeight} inches`;

    const handleCapacityChange = (newCap: number) => {
        const oldCap = capacity || 250;
        if (newCap !== oldCap) {
            const currentH = parseFloat(heightInches) || initialHeight;
            const scaledH = Number((currentH * (newCap / oldCap)).toFixed(2));
            setHeightInches(String(scaledH));
        }
        setCapacity(newCap);
    };

    const isChanged =
        parsedHeight !== (p.brownBoxHeightInches || initialHeight) ||
        capacity !== (p.boxCapacity || 500) ||
        finalBoxDimension !== (p.brownBoxDimension || '');

    return (
        <tr className="border-b border-amber-100 hover:bg-amber-50/50 transition-colors">
            <td className="p-4 align-middle">
                <div className="font-bold text-gray-600 text-sm">{p.name}</div>
                <div className="text-xs text-gray-400 font-semibold mt-0.5">{p.category} • {p.sku}</div>
            </td>
            <td className="p-4 align-middle font-mono font-black text-gray-800 text-base">
                {cleanEnvSize}
            </td>
            <td className="p-4 align-middle">
                <div className="inline-flex rounded-xl bg-gray-100 p-1 border border-gray-200">
                    {[250, 500].map(cap => (
                        <button
                            key={cap}
                            type="button"
                            onClick={() => handleCapacityChange(cap)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-black transition cursor-pointer ${
                                capacity === cap
                                    ? 'bg-amber-600 text-white shadow-xs'
                                    : 'text-gray-600 hover:text-gray-900'
                            }`}
                        >
                            {cap} Pcs
                        </button>
                    ))}
                </div>
            </td>
            <td className="p-4 align-middle">
                <div className="flex flex-col gap-1.5">
                    <div className="flex items-center gap-2">
                        <input
                            type="number"
                            step="0.25"
                            min="1"
                            max="24"
                            value={heightInches}
                            onChange={e => setHeightInches(e.target.value)}
                            className="w-24 p-2 border-2 border-amber-300 rounded-xl font-mono font-black text-base text-center bg-white focus:border-amber-600 outline-none"
                        />
                        <span className="text-xs font-bold text-gray-500">inches</span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                        {[3, 3.5, 4, 4.5, 5, 6, 6.5, 7, 9].map(preset => (
                            <button
                                key={preset}
                                type="button"
                                onClick={() => setHeightInches(String(preset))}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border transition cursor-pointer ${
                                    parsedHeight === preset
                                        ? 'bg-amber-700 text-white border-amber-700'
                                        : 'bg-white text-gray-600 border-gray-200 hover:bg-amber-50'
                                }`}
                            >
                                {preset}"
                            </button>
                        ))}
                    </div>
                </div>
            </td>
            <td className="p-4 align-middle">
                <div className="inline-flex flex-col bg-amber-100/95 border-2 border-amber-400 px-3.5 py-2 rounded-xl shadow-2xs">
                    <span className="text-[11px] font-bold text-gray-600 truncate max-w-[200px]">{p.name}</span>
                    <span className="font-mono font-black text-lg text-amber-950 mt-0.5">Box Size: {finalBoxDimension}</span>
                </div>
            </td>
            <td className="p-4 align-middle text-right">
                {isSaved ? (
                    <span className="text-green-600 inline-flex items-center gap-1 font-bold text-xs">
                        <CheckCircle size={18} /> Saved
                    </span>
                ) : (
                    <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => onSave(p.id, parsedHeight, capacity, finalBoxDimension)}
                        className={`px-4 py-2.5 rounded-xl font-black text-xs transition inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                            isChanged
                                ? 'bg-amber-600 hover:bg-amber-700 text-white shadow-sm'
                                : 'bg-gray-100 hover:bg-amber-600 hover:text-white text-gray-700'
                        }`}
                    >
                        <Save size={15} /> {isSaving ? 'Saving...' : 'Save Size'}
                    </button>
                )}
            </td>
        </tr>
    );
});

const ProductRow = React.memo(({ p, onSave, isSaved, isSaving }: any) => {
    const isWin = p.isWindow || p.category === 'Window Envelope' || (p.name && p.name.toLowerCase().includes('window'));
    const normBoxType = (p.boxType || 'NONE') as 'NONE' | 'BROWN' | 'PRINTED';
    const normBoxCapacity = normBoxType === 'NONE' ? null : (p.boxCapacity || 250);

    const [factory, setFactory] = useState(p.current_stock_factory || 0);
    const [office, setOffice] = useState(p.current_stock_office || 0);
    const [cut, setCut] = useState(p.current_stock_cut || 0);
    const [windowCut, setWindowCut] = useState(p.current_stock_window_cut || 0);
    const [wip, setWip] = useState(p.current_stock_wip || 0);
    const [boxes, setBoxes] = useState(p.current_stock_boxes || 0);
    const [price, setPrice] = useState(p.price || 0);
    const [makingRate, setMakingRate] = useState(p.makingRate || 0);
    const [boxType, setBoxType] = useState<'NONE' | 'BROWN' | 'PRINTED'>(normBoxType);
    const [boxCapacity, setBoxCapacity] = useState<number | null>(normBoxCapacity);
    const [brownHeight, setBrownHeight] = useState<number>(() => getDefaultBrownBoxHeightInches(p));

    // Sync row state when upstream product changes (after save, cloud sync, or external update)
    useEffect(() => {
        const nextType = (p.boxType || 'NONE') as 'NONE' | 'BROWN' | 'PRINTED';
        setFactory(p.current_stock_factory || 0);
        setOffice(p.current_stock_office || 0);
        setCut(p.current_stock_cut || 0);
        setWindowCut(p.current_stock_window_cut || 0);
        setWip(p.current_stock_wip || 0);
        setBoxes(p.current_stock_boxes || 0);
        setPrice(p.price || 0);
        setMakingRate(p.makingRate || 0);
        setBoxType(nextType);
        setBoxCapacity(nextType === 'NONE' ? null : (p.boxCapacity || 250));
        setBrownHeight(getDefaultBrownBoxHeightInches(p));
    }, [
        p.id,
        p.current_stock_factory,
        p.current_stock_office,
        p.current_stock_cut,
        p.current_stock_window_cut,
        p.current_stock_wip,
        p.current_stock_boxes,
        p.price,
        p.makingRate,
        p.boxType,
        p.boxCapacity,
        p.brownBoxHeightInches
    ]);

    const cleanEnvSize = (p.size || (p.name ? p.name.split(' ')[0] : '10x4.5'))
        .replace(/top open/gi, '')
        .replace(/side open/gi, '')
        .trim();
    const computedBrownDim = `${cleanEnvSize}x${brownHeight} inches`;

    const isChanged =
        factory !== (p.current_stock_factory || 0) ||
        office !== (p.current_stock_office || 0) ||
        cut !== (p.current_stock_cut || 0) ||
        (isWin && windowCut !== (p.current_stock_window_cut || 0)) ||
        wip !== (p.current_stock_wip || 0) ||
        boxes !== (p.current_stock_boxes || 0) ||
        price !== (p.price || 0) ||
        makingRate !== (p.makingRate || 0) ||
        boxType !== normBoxType ||
        boxCapacity !== normBoxCapacity ||
        (boxType === 'BROWN' && brownHeight !== (p.brownBoxHeightInches || getDefaultBrownBoxHeightInches(p)));

    return (
        <tr className="border-b hover:bg-blue-50 transition-colors">
            <td className="p-4 align-top">
                <div className="font-bold text-gray-900 text-base">{p.name}</div>
                <div className="text-xs text-gray-500 font-bold mb-1 bg-gray-200 inline-block px-2 py-0.5 rounded">{p.sku}</div>
                {isWin && (
                    <span className="ml-2 text-[10px] bg-sky-100 text-sky-800 font-black px-2 py-0.5 rounded-full uppercase">
                        🪟 Window
                    </span>
                )}
                {boxType === 'BROWN' && (
                    <div className="text-xs font-mono font-black text-amber-800 mt-1">
                        Box Size: {computedBrownDim}
                    </div>
                )}
            </td>
            <td className="p-4 align-top">
                <div className="grid grid-cols-2 gap-2 w-48">
                    <div>
                        <div className="text-[10px] text-gray-400 font-bold uppercase mb-1">Factory</div>
                        <NumberInput value={factory} onChange={setFactory} />
                    </div>
                    <div>
                        <div className="text-[10px] text-gray-400 font-bold uppercase mb-1">Office</div>
                        <NumberInput value={office} onChange={setOffice} />
                    </div>
                    <div>
                        <div className="text-[10px] text-gray-400 font-bold uppercase mb-1">Cut WIP</div>
                        <NumberInput value={cut} onChange={setCut} />
                    </div>
                    {isWin ? (
                        <div>
                            <div className="text-[10px] text-sky-700 font-bold uppercase mb-1">Win Cut</div>
                            <NumberInput value={windowCut} onChange={setWindowCut} />
                        </div>
                    ) : (
                        <div>
                            <div className="text-[10px] text-gray-400 font-bold uppercase mb-1">Making WIP</div>
                            <NumberInput value={wip} onChange={setWip} />
                        </div>
                    )}
                </div>
            </td>
            
            <td className="p-4 align-top">
                <div className="flex flex-col gap-2 w-44">
                    <div className="text-[10px] text-gray-400 font-bold uppercase">Packaging Type</div>
                    <select
                        value={boxType}
                        onChange={e => {
                            const nextType = e.target.value as 'NONE' | 'BROWN' | 'PRINTED';
                            setBoxType(nextType);
                            if (nextType === 'NONE') {
                                setBoxCapacity(null);
                            } else if (boxCapacity === null) {
                                setBoxCapacity(250);
                            }
                        }}
                        className="w-full text-sm font-bold bg-white border-2 border-gray-200 rounded-lg focus:border-blue-500 outline-none p-2"
                    >
                        <option value="NONE">Packet (No Box)</option>
                        <option value="BROWN">Brown Box</option>
                        <option value="PRINTED">Printed Box</option>
                    </select>
                    
                    {boxType !== 'NONE' && (
                        <>
                            <div className="text-[10px] text-gray-400 font-bold uppercase mt-1">Box Capacity</div>
                            <select 
                                value={boxCapacity || 250} 
                                onChange={e => {
                                    const newCap = Number(e.target.value);
                                    const oldCap = boxCapacity || 250;
                                    if (boxType === 'BROWN' && newCap !== oldCap) {
                                        setBrownHeight(Number((brownHeight * (newCap / oldCap)).toFixed(2)));
                                    }
                                    setBoxCapacity(newCap);
                                }} 
                                className="w-full text-sm font-bold bg-white border-2 border-gray-200 rounded-lg focus:border-blue-500 outline-none p-2"
                            >
                                <option value="250">250 Pcs</option>
                                <option value="500">500 Pcs</option>
                            </select>
                        </>
                    )}

                    {boxType === 'BROWN' && (
                        <div className="mt-1 bg-amber-50 p-2 rounded-lg border border-amber-200">
                            <div className="text-[10px] text-amber-900 font-black uppercase mb-1">
                                Box Stack Height (Inches)
                            </div>
                            <div className="flex items-center gap-1.5">
                                <input
                                    type="number"
                                    step="0.25"
                                    min="1"
                                    max="24"
                                    value={brownHeight}
                                    onChange={e => setBrownHeight(Number(e.target.value) || 0)}
                                    className="w-20 p-1.5 text-sm font-mono font-black border border-amber-300 rounded bg-white text-center outline-none focus:border-amber-600"
                                />
                                <span className="text-[11px] font-bold text-amber-800">in</span>
                            </div>
                            <div className="text-[11px] font-mono font-black text-amber-950 mt-1">
                                &rarr; {computedBrownDim}
                            </div>
                        </div>
                    )}
                </div>
            </td>

            <td className="p-4 align-top">
                <div className="flex flex-col gap-2 w-32">
                    <div className="text-[10px] text-gray-400 font-bold uppercase">Empty Boxes</div>
                    <NumberInput value={boxes} onChange={setBoxes} />
                </div>
            </td>

            <td className="p-4 align-top">
                <div className="flex flex-col gap-2 w-32">
                    <div>
                        <div className="text-[10px] text-gray-400 font-bold uppercase mb-1">Price / 1000</div>
                        <NumberInput value={price} onChange={setPrice} prefix="₹ " />
                    </div>
                    <div>
                        <div className="text-[10px] text-gray-400 font-bold uppercase mb-1">Making Rate</div>
                        <NumberInput value={makingRate} onChange={setMakingRate} prefix="₹ " />
                    </div>
                </div>
            </td>
            
            <td className="p-4 align-top text-right">
                {isSaved ? (
                    <span className="text-green-600 flex justify-end p-2"><CheckCircle /></span>
                ) : (
                    <button 
                        type="button"
                        disabled={(!isChanged && !isSaving) || isSaving}
                        onClick={() => onSave(p.id, factory, office, cut, wip, boxes, price, makingRate, boxType, boxCapacity, isWin ? windowCut : undefined, boxType === 'BROWN' ? brownHeight : undefined, boxType === 'BROWN' ? computedBrownDim : undefined)}
                        className={`p-3 rounded-xl transition-all shadow-sm flex items-center gap-2 ${isChanged && !isSaving ? 'bg-blue-600 text-white hover:bg-blue-700 shadow-md transform hover:scale-105 active:scale-95 cursor-pointer' : 'bg-gray-100 text-gray-400 cursor-not-allowed'}`}
                    >
                        <Save size={20} /> <span className="font-bold text-sm hidden md:inline">{isSaving ? 'Saving...' : (isChanged ? 'Save' : '')}</span>
                    </button>
                )}
            </td>
        </tr>
    );
});

const CustomerRow = React.memo(({ c, onSave, isSaved, isSaving }: any) => {
    const [bal, setBal] = useState(c.currentBalance || 0);

    useEffect(() => {
        setBal(c.currentBalance || 0);
    }, [c.id, c.currentBalance]);

    const isChanged = bal !== (c.currentBalance || 0);

    return (
        <tr className="border-b hover:bg-gray-50 transition-colors">
            <td className="p-4 font-bold text-gray-900">{c.name}</td>
            <td className="p-4 text-gray-600 font-medium">{c.phone || '—'}</td>
            <td className="p-4 text-right"><NumberInput value={bal} onChange={setBal} prefix="₹ " /></td>
            <td className="p-4 text-right">
                {isSaved ? (
                    <span className="text-green-600 flex justify-end"><CheckCircle /></span>
                ) : (
                    <button 
                        type="button"
                        disabled={!isChanged || isSaving}
                        onClick={() => onSave(c.id, bal)}
                        className={`p-2 rounded-lg transition-all inline-flex items-center gap-1 ${isChanged && !isSaving ? 'bg-blue-100 text-blue-600 hover:bg-blue-600 hover:text-white cursor-pointer' : 'text-gray-300 cursor-not-allowed'}`}
                    >
                        <Save size={20} />
                        {isSaving && <span className="text-xs font-bold">Saving...</span>}
                    </button>
                )}
            </td>
        </tr>
    );
});

const PaperRow = React.memo(({ s, onSave, isSaved, isSaving }: any) => {
    const [reams, setReams] = useState(s.reams || 0);

    useEffect(() => {
        setReams(s.reams || 0);
    }, [s.id, s.reams]);

    const isChanged = reams !== (s.reams || 0);

    return (
        <tr className="border-b hover:bg-gray-50 transition-colors">
            <td className="p-4 font-bold text-gray-900">{s.size} {s.colour} {s.gsm} GSM</td>
            <td className="p-4 text-right"><NumberInput value={reams} onChange={setReams} suffix=" Bdl" /></td>
            <td className="p-4 text-right">
                {isSaved ? (
                    <span className="text-green-600 flex justify-end"><CheckCircle /></span>
                ) : (
                    <button 
                        type="button"
                        disabled={!isChanged || isSaving}
                        onClick={() => onSave(s.id, reams)}
                        className={`p-2 rounded-lg transition-all inline-flex items-center gap-1 ${isChanged && !isSaving ? 'bg-blue-100 text-blue-600 hover:bg-blue-600 hover:text-white cursor-pointer' : 'text-gray-300 cursor-not-allowed'}`}
                    >
                        <Save size={20} />
                        {isSaving && <span className="text-xs font-bold">Saving...</span>}
                    </button>
                )}
            </td>
        </tr>
    );
});

const NumberInput = ({ value, onChange, prefix, suffix }: any) => (
    <div className="relative max-w-[120px] mx-auto">
        {prefix && <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 font-bold">{prefix}</span>}
        <input 
            type="number" 
            value={Number.isFinite(value) ? value : 0}
            onChange={(e) => {
                const parsed = Number(e.target.value);
                onChange(Number.isFinite(parsed) ? parsed : 0);
            }}
            className={`w-full py-2 border-2 rounded-lg font-bold focus:border-blue-500 focus:outline-none bg-gray-50 focus:bg-white transition-all text-center ${prefix ? 'pl-8' : ''} ${suffix ? 'pr-12' : ''}`}
        />
        {suffix && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 font-bold">{suffix}</span>}
    </div>
);

export default SystemSetup;
