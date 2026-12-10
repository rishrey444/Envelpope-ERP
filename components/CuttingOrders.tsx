import React, { useState, useMemo, useEffect, useRef } from 'react';
import { getProductColorClass, getPaperTheme, normalizeCategory } from '../utils';
import PaperSwatch from './PaperSwatch';
import SmartCuttingPlanner from './SmartCuttingPlanner';
import { PackingOrder, Product, CuttingOrder, Staff, UserRole, PaperStock, CuttingOutput } from '../types';
import { InventoryService } from '../services/inventoryService';
import { 
    ClipboardList, TrendingDown, Scissors, Check, Save, RotateCcw, 
    X, Search, ChevronLeft, User, Users, Plus, CheckCircle2, Package, 
    FileText, Trash, Pencil, AlertTriangle, Loader2, BarChart3, 
    Layers, Activity, TrendingUp, ChevronDown, ChevronUp, Boxes, Sparkles, Clock
} from 'lucide-react';

interface CuttingOrdersProps {
    products: Product[];
    onUpdate?: () => void;
    userRole: UserRole;
    defaultView?: 'PLAN' | 'SMART_PLANNER' | 'DATA_LOG' | 'EXECUTE';
}

interface PrefillPlanData {
    paperInfo: { size: string; colour: string; gsm: string; unit?: string; reamsAvailable?: number; id?: string };
    reams: string;
    outputs: { size: string; cuttingsPerSheet: string; product: Product | null; outputType: 'NORMAL' | 'SPECIAL'; isWindow?: boolean }[];
}

enum WizardStep {
  CUTTER_SELECT = -1,
  CATEGORY = 0,
  SIZE = 1,
  QUALITY = 2,
  QUANTITY = 3
}

const CATEGORIES = [
  "White Envelope", 
  "Kraft Envelope", 
  "Brown Envelope", 
  "Colour Envelope", 
  "Lamination Envelope", 
  "Clothlined Envelope", 
];

const CATEGORY_COLORS: Record<string, string> = {
    "White Envelope": "bg-white text-gray-900 border-gray-300",
    "Kraft Envelope": "bg-[#C26510] text-white border-[#9A4604] font-bold shadow-sm",
    "Brown Envelope": "bg-[#4A2511] text-amber-50 border-[#2D1407] font-bold shadow-sm",
    "Colour Envelope": "bg-purple-100 text-purple-900 border-purple-300",
    "Lamination Envelope": "bg-yellow-400 text-yellow-950 border-yellow-600 font-bold shadow-sm",
    "Clothlined Envelope": "bg-[#d0f0c0] text-emerald-900 border-emerald-400",
};

const getDisplaySize = (p: Product) => { 
    if (!p || !p.name) return "";
    let s = p.name.split(' ')[0] || '';
    const nameLower = (p.name || '').toLowerCase();
    if (nameLower.includes("top open")) s += " Top";
    else if (nameLower.includes("side open")) s += " Side";
    return s;
};

const ProductMappingDropdown = ({
    products,
    selectedProductId,
    targetSize,
    outputType,
    isWindow,
    onSelect,
    className = ''
}: {
    products: Product[];
    selectedProductId?: string | null;
    targetSize?: string;
    outputType?: 'NORMAL' | 'SPECIAL';
    isWindow?: boolean;
    onSelect: (p: Product | null) => void;
    className?: string;
}) => {
    const directMatches = useMemo(() => {
        if (!targetSize) return [];
        const norm = targetSize.toLowerCase().replace(/\s+/g, '');
        return (products || []).filter(p => {
            const pSize = (p.size || '').toLowerCase().replace(/\s+/g, '');
            const pDisp = (getDisplaySize(p) || '').toLowerCase().replace(/\s+/g, '');
            return pSize === norm || pDisp === norm || pSize.startsWith(norm) || norm.startsWith(pSize);
        });
    }, [products, targetSize]);

    const whiteEnvelopes = useMemo(() => (products || []).filter(p => (p.category === 'White Envelope' || p.category.includes('White')) && !p.isWindow), [products]);
    const kraftEnvelopes = useMemo(() => (products || []).filter(p => (p.category === 'Kraft Envelope' || p.category.includes('Kraft') || p.category.includes('Brown')) && !p.isWindow), [products]);
    const colourEnvelopes = useMemo(() => (products || []).filter(p => (p.category === 'Colour Envelope' || p.category.includes('Colour')) && !p.isWindow), [products]);
    const windowEnvelopes = useMemo(() => (products || []).filter(p => p.category === 'Window Envelope' || p.isWindow || (p.name && p.name.toLowerCase().includes('window'))), [products]);
    const clothlinedEnvelopes = useMemo(() => (products || []).filter(p => (p.category && (p.category.includes('Clothlined') || p.category.includes('Clothline')))), [products]);
    const polynetAndSpecialty = useMemo(() => (products || []).filter(p => (p.category && (p.category.includes('Polynet') || p.category.includes('Lamination')))), [products]);
    const stickers = useMemo(() => (products || []).filter(p => p.category === 'Sticker' || p.isSpecialProduct || (p.name && p.name.toLowerCase().includes('sticker'))), [products]);
    
    const others = useMemo(() => (products || []).filter(p => 
        !whiteEnvelopes.includes(p) && 
        !kraftEnvelopes.includes(p) && 
        !colourEnvelopes.includes(p) && 
        !windowEnvelopes.includes(p) && 
        !clothlinedEnvelopes.includes(p) && 
        !polynetAndSpecialty.includes(p) && 
        !stickers.includes(p)
    ), [products, whiteEnvelopes, kraftEnvelopes, colourEnvelopes, windowEnvelopes, clothlinedEnvelopes, polynetAndSpecialty, stickers]);

    const selectedProduct = (products || []).find(p => p.id === selectedProductId);

    const renderOption = (p: Product) => {
        const boxTag = p.boxType && p.boxType !== 'NONE' ? ` [${p.boxType} Box (${p.boxCapacity || 500})]` : '';
        const colorTag = p.variantColor ? ` [${p.variantColor}]` : '';
        return (
            <option key={p.id} value={p.id}>
                {p.name} — Size: {p.size || 'Standard'}{colorTag}{boxTag}
            </option>
        );
    };

    return (
        <select
            className={`w-full p-2.5 border-2 border-gray-300 bg-white rounded-lg text-sm font-bold focus:border-indigo-500 outline-none truncate shadow-xs ${className}`}
            value={selectedProductId || ''}
            onChange={e => {
                const found = (products || []).find(p => p.id === e.target.value) || null;
                onSelect(found);
            }}
        >
            <option value="">-- Select Mapped Product Line --</option>
            {selectedProduct && !(products || []).some(p => p.id === selectedProduct.id) && (
                <option value={selectedProduct.id}>{selectedProduct.name}</option>
            )}
            {directMatches.length > 0 && (
                <optgroup label={`🎯 DIRECT SIZE MATCHES (${targetSize})`}>
                    {directMatches.map(renderOption)}
                </optgroup>
            )}
            {isWindow && windowEnvelopes.length > 0 && (
                <optgroup label="🪟 WINDOW ENVELOPES">
                    {windowEnvelopes.map(renderOption)}
                </optgroup>
            )}
            {outputType === 'SPECIAL' && stickers.length > 0 && (
                <optgroup label="🏷️ STICKERS & GUMMING ENVELOPES">
                    {stickers.map(renderOption)}
                </optgroup>
            )}
            {colourEnvelopes.length > 0 && (
                <optgroup label="🎨 COLOUR ENVELOPES (9x6 Top Open Colour, DLP, etc.)">
                    {colourEnvelopes.map(renderOption)}
                </optgroup>
            )}
            {whiteEnvelopes.length > 0 && (
                <optgroup label="📄 WHITE ENVELOPES (120GSM White, 100GSM, 80GSM...)">
                    {whiteEnvelopes.map(renderOption)}
                </optgroup>
            )}
            {kraftEnvelopes.length > 0 && (
                <optgroup label="📦 KRAFT & BROWN ENVELOPES">
                    {kraftEnvelopes.map(renderOption)}
                </optgroup>
            )}
            {!isWindow && windowEnvelopes.length > 0 && (
                <optgroup label="🪟 WINDOW ENVELOPES">
                    {windowEnvelopes.map(renderOption)}
                </optgroup>
            )}
            {clothlinedEnvelopes.length > 0 && (
                <optgroup label="🧵 CLOTHLINED ENVELOPES">
                    {clothlinedEnvelopes.map(renderOption)}
                </optgroup>
            )}
            {polynetAndSpecialty.length > 0 && (
                <optgroup label="✨ POLYNET & LAMINATION ENVELOPES">
                    {polynetAndSpecialty.map(renderOption)}
                </optgroup>
            )}
            {outputType !== 'SPECIAL' && stickers.length > 0 && (
                <optgroup label="🏷️ STICKERS & GUMMING">
                    {stickers.map(renderOption)}
                </optgroup>
            )}
            {others.length > 0 && (
                <optgroup label="📦 OTHER CATALOG PRODUCTS">
                    {others.map(renderOption)}
                </optgroup>
            )}
        </select>
    );
};

const CuttingOrders: React.FC<CuttingOrdersProps> = ({ products, onUpdate, userRole, defaultView }) => {
    // If user is CUTTER, default to EXECUTE. Otherwise PLAN.
    const [view, setView] = useState<'PLAN' | 'SMART_PLANNER' | 'DATA_LOG' | 'EXECUTE'>(defaultView || (userRole === 'CUTTER' ? 'EXECUTE' : 'PLAN'));
    const [plannerTarget, setPlannerTarget] = useState<{ size: string; colour: string; gsm: string; quantity: number } | null>(null);
    const [prefillPlanData, setPrefillPlanData] = useState<PrefillPlanData | null>(null);
    
    // Always sync view if defaultView changes
    useEffect(() => {
        if (defaultView) {
            setView(defaultView);
        }
    }, [defaultView]);
    
    const [orders, setOrders] = useState<CuttingOrder[]>([]);
    const [cutters, setCutters] = useState<Staff[]>([]);
    const [paperStock, setPaperStock] = useState<PaperStock[]>([]);
    const [packingOrders, setPackingOrders] = useState<PackingOrder[]>([]);

    // For Execution View: persist activeCutterId so completing an order never resets to the first cutter
    const [activeCutterId, _setActiveCutterId] = useState<string>(() => {
        try {
            return (typeof window !== 'undefined' && localStorage.getItem('rr_active_cutter_id')) || '';
        } catch {
            return '';
        }
    });
    const activeCutterIdRef = useRef<string>(activeCutterId);
    activeCutterIdRef.current = activeCutterId;

    const setActiveCutterId = (id: string) => {
        activeCutterIdRef.current = id;
        try {
            localStorage.setItem('rr_active_cutter_id', id);
        } catch {}
        _setActiveCutterId(id);
    };

    // Load Data
    const refresh = async () => {
        const o = await InventoryService.getCuttingOrders();
        // Load all orders so completed cuts can be inspected and edited when needed
        setOrders(o || []); 
        const s = await InventoryService.getStaff();
        const cutterStaff = (s || []).filter(staff => staff.role === 'CUTTER');
        setCutters(cutterStaff);

        const pStock = await InventoryService.getPaperStock();
        setPaperStock(pStock || []);

        const pOrders = await InventoryService.getPackingOrders();
        setPackingOrders(pOrders || []);
        
        const currentActive = activeCutterIdRef.current || (typeof window !== 'undefined' && localStorage.getItem('rr_active_cutter_id')) || '';
        if (currentActive && cutterStaff.some(c => c.id === currentActive)) {
            if (activeCutterId !== currentActive) {
                _setActiveCutterId(currentActive);
            }
        } else if (cutterStaff.length > 0) {
            setActiveCutterId(cutterStaff[0].id);
        }
        if (onUpdate) onUpdate();
    };

    useEffect(() => {
        refresh();

        const handleSync = () => {
            refresh();
        };
        window.addEventListener('storage-update', handleSync);
        return () => {
            window.removeEventListener('storage-update', handleSync);
        };
    }, []);

    const pendingOrdersCount = useMemo(() => {
        return (orders || []).filter(o => o.status !== 'COMPLETED' || (o.outputs && o.outputs.some(out => (out.completedQuantity || 0) < out.plannedQuantity))).length;
    }, [orders]);

    return (
        <div className="w-full space-y-6 animate-in fade-in duration-300">
            {userRole !== 'CUTTER' && (
                <div className="bg-white border border-gray-200 rounded-2xl p-2.5 shadow-sm flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setView('PLAN')}
                            className={`px-4 py-2.5 rounded-xl font-black text-sm flex items-center gap-2 transition cursor-pointer ${
                                view === 'PLAN'
                                    ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                                    : 'bg-gray-50 text-gray-700 hover:bg-gray-100 hover:text-gray-900'
                            }`}
                        >
                            <Plus size={16} /> Plan New Order
                        </button>
                        <button
                            type="button"
                            onClick={() => setView('SMART_PLANNER')}
                            className={`px-4 py-2.5 rounded-xl font-black text-sm flex items-center gap-2 transition cursor-pointer ${
                                view === 'SMART_PLANNER'
                                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/20'
                                    : 'bg-indigo-50 text-indigo-800 border border-indigo-200 hover:bg-indigo-100'
                            }`}
                        >
                            <Sparkles size={16} /> Auto Production Planner
                        </button>
                        <button
                            type="button"
                            onClick={() => setView('DATA_LOG')}
                            className={`px-4 py-2.5 rounded-xl font-black text-sm flex items-center gap-2 transition cursor-pointer ${
                                view === 'DATA_LOG'
                                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/20'
                                    : 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                            }`}
                        >
                            <BarChart3 size={16} /> Cutting Data Log & Train/Export
                        </button>
                        <button
                            type="button"
                            onClick={() => setView('EXECUTE')}
                            className={`px-4 py-2.5 rounded-xl font-black text-sm flex items-center gap-2 transition cursor-pointer ${
                                view === 'EXECUTE'
                                    ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                                    : 'bg-gray-50 text-gray-700 hover:bg-gray-100 hover:text-gray-900'
                            }`}
                        >
                            <CheckCircle2 size={16} /> Execute Cuts (Checklist)
                            {pendingOrdersCount > 0 && (
                                <span className={`text-xs px-2 py-0.5 rounded-full font-mono font-black ${
                                    view === 'EXECUTE' ? 'bg-white text-blue-700' : 'bg-amber-100 text-amber-900 border border-amber-300'
                                }`}>
                                    {pendingOrdersCount} Pending
                                </span>
                            )}
                        </button>
                    </div>

                    <div className="text-xs text-gray-500 font-medium hidden xl:block pr-2">
                        {view === 'PLAN' && 'Allocate paper and assign cutting tasks to masters'}
                        {view === 'SMART_PLANNER' && 'Calculate reams, unit stock & co-cut envelope yields automatically'}
                        {view === 'DATA_LOG' && 'Train paper-to-envelope cutting combinations & export datasets'}
                        {view === 'EXECUTE' && 'Track cutting progress and record finished envelopes'}
                    </div>
                </div>
            )}

            <div className="w-full">
                {view === 'PLAN' && (
                    <PlanOrderView
                        products={products}
                        cutters={cutters}
                        onOrderAdded={refresh}
                        prefillPlanData={prefillPlanData}
                        onClearPrefill={() => setPrefillPlanData(null)}
                        onAutoPlanProduct={(target) => {
                            setPlannerTarget(target);
                            setView('SMART_PLANNER');
                        }}
                    />
                )}
                {(view === 'SMART_PLANNER' || view === 'DATA_LOG') && (
                    <SmartCuttingPlanner
                        key={view}
                        mode={view === 'DATA_LOG' ? 'DATA_LOG' : 'PLANNER'}
                        products={products}
                        orders={orders}
                        cutters={cutters}
                        paperStock={paperStock}
                        initialTarget={plannerTarget}
                        onRefresh={refresh}
                        onLoadIntoPlanForm={(data) => {
                            setPrefillPlanData(data);
                            setView('PLAN');
                        }}
                    />
                )}
                {view === 'EXECUTE' && (
                    <ExecuteOrderView orders={orders} cutters={cutters} activeCutterId={activeCutterId} setActiveCutterId={setActiveCutterId} onRefresh={refresh} userRole={userRole} products={products} />
                )}
            </div>
        </div>
    );
};

// --- SUB-COMPONENT: PLAN ORDERS (Wizard) ---

const PlanOrderView = ({
    products,
    cutters,
    onOrderAdded,
    prefillPlanData,
    onClearPrefill,
    onAutoPlanProduct
}: {
    products: Product[];
    cutters: Staff[];
    onOrderAdded: () => void;
    prefillPlanData?: PrefillPlanData | null;
    onClearPrefill?: () => void;
    onAutoPlanProduct?: (target: { size: string; colour: string; gsm: string; quantity: number }) => void;
}) => { 
    const [packingOrders, setPackingOrders] = useState<PackingOrder[]>([]);
    const [lowStockView, setLowStockView] = useState<'FACTORY' | 'PACKING_SHORTAGE'>('FACTORY');
    useEffect(() => {
        InventoryService.getPackingOrders().then(setPackingOrders);
    }, []);
    const [stockThreshold, setStockThreshold] = useState<number>(5000);
    const [stockCategoryFilter, setStockCategoryFilter] = useState<string>('ALL');
    const [stockSizeFilter, setStockSizeFilter] = useState<string>('ALL');

    const matchStockCategory = (prodCat?: string | null, filterVal?: string, prodName?: string | null) => {
        if (!filterVal || filterVal === 'ALL') return true;
        const norm = normalizeCategory(prodCat).toLowerCase();
        const target = filterVal.toLowerCase().replace(/envelope/g, '').trim();
        if (filterVal === 'OTHERS') {
            return norm !== 'white' && norm !== 'kraft' && norm !== 'colour' && norm !== 'brown';
        }
        if (norm === target || norm.includes(target) || target.includes(norm)) return true;
        const nameLower = (prodName || '').toLowerCase();
        if (target === 'white' && nameLower.includes('white')) return true;
        if (target === 'kraft' && nameLower.includes('kraft')) return true;
        if (target === 'brown' && nameLower.includes('brown')) return true;
        if (target === 'colour' && (nameLower.includes('colour') || nameLower.includes('color') || nameLower.includes('pink') || nameLower.includes('green') || nameLower.includes('blue') || nameLower.includes('yellow'))) return true;
        if (target === 'window' && nameLower.includes('window')) return true;
        if (target === 'lamination' && nameLower.includes('lamination')) return true;
        if (target === 'clothlined' && nameLower.includes('cloth')) return true;
        if (target === 'polynet' && nameLower.includes('polynet')) return true;
        if (target === 'sticker' && nameLower.includes('sticker')) return true;
        return false;
    };

    const availableStockSizes = useMemo(() => {
        let prods = products || [];
        if (stockCategoryFilter !== 'ALL') {
            prods = prods.filter(p => matchStockCategory(p.category, stockCategoryFilter, p.name));
        }
        return Array.from(new Set(prods.map(p => p.size))).filter(Boolean).sort();
    }, [products, stockCategoryFilter]);
    
    // Top Level Selections
    const [workerId, setWorkerId] = useState('');
    const [paperInfo, setPaperInfo] = useState<{size: string, colour: string, gsm: string, unit?: string, reamsAvailable?: number, id?: string} | null>(null);
    
    // Inputs
    const [reams, setReams] = useState('');
    const sheets = (parseFloat(reams) || 0) * 500; // 1 Ream = 500 Sheets

    const [outputs, setOutputs] = useState<{size: string, cuttingsPerSheet: string, product: Product | null, outputType: 'NORMAL' | 'SPECIAL', isWindow?: boolean}[]>([]);
    const [activeOutputType, setActiveOutputType] = useState<'NORMAL' | 'SPECIAL'>('NORMAL');
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

    useEffect(() => {
        if (prefillPlanData) {
            setPaperInfo(prefillPlanData.paperInfo);
            setReams(prefillPlanData.reams);
            setOutputs(prefillPlanData.outputs);
            if (!workerId && cutters.length > 0) {
                setWorkerId(cutters[0].id);
            }
            if (onClearPrefill) onClearPrefill();
        }
    }, [prefillPlanData, cutters]);
    
    // Modal states
    const [activeModal, setActiveModal] = useState<'NONE' | 'WORKER' | 'PAPER' | 'PRODUCT'>('NONE');
    
    // Paper Wizard States
    const [paperStep, setPaperStep] = useState(0); // 0: GSM, 1: Colour, 2: Size
    const [selectedGsm, setSelectedGsm] = useState<string | null>(null);
    const [selectedColour, setSelectedColour] = useState<string | null>(null);
    const [selectedSize, setSelectedSize] = useState<string | null>(null);

    // Product Wizard States
    // Product output states replaced by outputs array

    const selectedWorker = (cutters || []).find(c => c?.id === workerId);
    // activeProduct removed

    const [paperStock, setPaperStock] = useState<PaperStock[]>([]);
    useEffect(() => {
        const fetchStock = () => InventoryService.getPaperStock().then(setPaperStock);
        fetchStock();
        window.addEventListener('storage-update', fetchStock);
        return () => window.removeEventListener('storage-update', fetchStock);
    }, []);

    // Paper distinct options: Colour -> GSM -> Size (with reams)
    const availablePaperColours = useMemo(() => {
        return Array.from(new Set((paperStock || []).filter(Boolean).map(p => p?.colour).filter(Boolean))).sort();
    }, [paperStock]);

    const availablePaperGsms = useMemo(() => {
        return (Array.from(new Set((paperStock || []).filter(Boolean).filter(p => !selectedColour || p?.colour === selectedColour).map(p => p?.gsm).filter(Boolean))) as string[]).sort((a: string, b: string) => {
            const numA = parseInt(a) || 0;
            const numB = parseInt(b) || 0;
            return numA - numB;
        });
    }, [paperStock, selectedColour]);

    const availablePaperOptions = useMemo(() => {
        return (paperStock || []).filter(Boolean).filter(p => p?.colour === selectedColour && p?.gsm === selectedGsm);
    }, [paperStock, selectedColour, selectedGsm]);

    // Product distinct options
    

    const getDisplaySize = (p: Product) => { if (!p || !p.name) return "";
        let s = p.name.split(' ')[0] || '';
        const nameLower = (p.name || '').toLowerCase();
        if (nameLower.includes("top open")) s += " Top";
        else if (nameLower.includes("side open")) s += " Side";
        return s;
    };

    const availableProductSizes = useMemo(() => {
        if (activeOutputType === 'SPECIAL') {
            const standardStickerSizes = ['9x4', '10x4.5', '11x5', '12x5', '12x10', '10x8', '14x10', '16x12'];
            const existingStickerSizes = (products || [])
                .filter(p => p.category === 'Sticker' || p.isSpecialProduct)
                .map(p => p.size)
                .filter(Boolean);
            return Array.from(new Set([...standardStickerSizes, ...existingStickerSizes])).sort();
        }
        if (!paperInfo) return [];
        const matchesColour = (p: Product) => {
           const cat = (p.category || '').toLowerCase();
           const name = (p.name || '').toLowerCase();
           const col = (paperInfo?.colour || '').toLowerCase();
           if (col === 'brown') return cat.includes('brown') || cat.includes('kraft') || name.includes('brown');
           if (col === 'kraft') return cat.includes('kraft') || cat.includes('brown') || name.includes('kraft');
           if (col === 'yellow') return cat.includes('yellow') || name.includes('yellow');
           if (col === 'green') return cat.includes('green') || name.includes('green');
           if (col === 'blue') return cat.includes('blue') || name.includes('blue');
           if (col === 'pink') return cat.includes('pink') || name.includes('pink');
           return cat.includes(col) || name.includes(col);
        };
        let matchedProducts = (products || []).filter(Boolean).filter(matchesColour)
            .filter(p => p.category !== 'Sticker');
        if (matchedProducts.length === 0) {
            matchedProducts = (products || []).filter(Boolean).filter(p => p.category !== 'Sticker');
        }
        return Array.from(new Set(matchedProducts.map(getDisplaySize))).sort();
    }, [products, paperInfo, activeOutputType]);

    const handlePreSubmitCheck = async (e: React.FormEvent) => {
        e.preventDefault();
        if (isSubmitting) return;

        const reamsNumber = parseFloat(reams);
        if (!workerId || !paperInfo || isNaN(reamsNumber) || reamsNumber <= 0 || outputs.length === 0) return;
        
        if (paperInfo.reamsAvailable !== undefined && reamsNumber > paperInfo.reamsAvailable) {
            alert(`Selected reams (${reamsNumber}) exceeds available stock (${paperInfo.reamsAvailable} reams). Cannot select beyond available stock.`);
            return;
        }

        if (outputs.some(o => !o.cuttingsPerSheet || parseFloat(o.cuttingsPerSheet) <= 0)) {
            alert("Please enter a valid cuttings per sheet for all selected sizes.");
            return;
        }

        setIsSubmitting(true);
        try {
            // Persist any products to inventory before order creation
            for (const o of outputs) {
                if (o.product) {
                    await InventoryService.ensureProduct(o.product);
                }
            }
            
            const mappedOutputs: CuttingOutput[] = outputs.map(o => {
                const upsNum = parseFloat(o.cuttingsPerSheet) || 0;
                return {
                    productId: o.product?.id || (o.isWindow ? `PROD-WINDOW-${o.size.replace('x', '-')}` : (o.outputType === 'SPECIAL' ? `PROD-STICKER-${o.size.replace('x', '-')}` : `PROD-${o.size.replace('x', '-')}`)),
                    productName: o.product?.name || `${o.size} ${o.outputType === 'SPECIAL' ? 'Sticker ' : ''}${o.isWindow ? 'Window ' : ''}Envelope`,
                    size: o.size,
                    ups: upsNum,
                    perReamYield: Math.round(upsNum * 500),
                    plannedQuantity: Math.floor(sheets * upsNum),
                    completedQuantity: 0,
                    outputType: o.outputType,
                    isWindow: Boolean(o.isWindow)
                };
            });

            const order: CuttingOrder = {
                id: `ORD-${Date.now()}`,
                dateCreated: new Date().toISOString(),
                status: 'PENDING',
                assignedTo: workerId,
                paperId: paperInfo.id,
                paperType: `${paperInfo.size} ${paperInfo.colour} ${paperInfo.gsm}`,
                paperSize: paperInfo.size,
                paperColour: paperInfo.colour,
                paperGsm: paperInfo.gsm,
                paperQuantity: sheets,
                paperReams: reamsNumber,
                paperUnit: paperInfo.unit || "reams",
                outputs: mappedOutputs,
                orderType: outputs.some(o => o.outputType === 'SPECIAL') ? 'SPECIAL' : 'NORMAL'
            };
            
            // Deduct stock first then add order
            if (paperInfo.id && reamsNumber) {
                await InventoryService.deductPaperStock(paperInfo.id, reamsNumber);
            }
            await InventoryService.addCuttingOrder([order]);

            // Clear inputs
            setWorkerId('');
            setPaperInfo(null);
            setReams('');
            setOutputs([]);
            onOrderAdded();
        } catch (err: any) {
            console.error("Failed to add cutting order:", err);
            alert("Error adding cutting order: " + (err?.message || "Unknown error"));
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="w-full">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-5 flex flex-col gap-4">
                    <div className="bg-white border-2 border-gray-100 rounded-2xl shadow-lg p-6">
                        <h3 className="text-lg font-black text-gray-800 mb-6 border-b pb-2">Plan New Cutting Order</h3>
                        <form onSubmit={handlePreSubmitCheck} className="space-y-6">
                            
                            <div className="grid grid-cols-2 gap-4">
                                {/* Worker Select */}
                                <div onClick={() => setActiveModal('WORKER')} className="border-2 border-gray-200 rounded-xl p-4 cursor-pointer hover:border-blue-500 hover:bg-blue-50 transition-all group bg-white">
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2">1. Cutting Master</label>
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-colors"><User size={20}/></div>
                                        <span className={`text-xl font-bold ${workerId ? 'text-black' : 'text-gray-400'}`}>{selectedWorker ? (selectedWorker.name || '').split(' ')[0] : "Select"}</span>
                                    </div>
                                </div>

                                
                                <div></div>

                                {/* Paper Select */}
                                <div onClick={() => { setPaperStep(0); setSelectedGsm(null); setSelectedColour(null); setSelectedSize(null); setActiveModal('PAPER'); }} className="border-2 border-gray-200 rounded-xl p-4 cursor-pointer hover:border-blue-500 hover:bg-blue-50 transition-all group bg-white">
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2">2. Paper Details</label>
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-colors"><FileText size={20}/></div>
                                        <span className={`text-xl font-bold leading-tight ${paperInfo ? 'text-black' : 'text-gray-400'}`}>
                                            {paperInfo ? (
                                                <div className="flex flex-col text-sm">
                                                    <span>{paperInfo.size}</span>
                                                    <span>{paperInfo.colour} {paperInfo.gsm}</span>
                                                </div>
                                            ) : "Select"}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Qty */}
                            <div className="bg-gray-50 p-4 rounded-xl border border-gray-200">
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-2">3. Number of Reams</label>
                                <div className="flex gap-4 items-center">
                                    
<div className="w-1/2 flex flex-col">
    <input 
        type="number" step="0.01" 
        className="w-full p-4 border-2 border-gray-300 bg-white rounded-xl text-2xl font-mono font-bold focus:border-blue-500 outline-none" 
        placeholder="0" 
        value={reams} 
        max={paperInfo?.reamsAvailable}
        onChange={e => {
            const val = parseFloat(e.target.value);
            if (paperInfo?.reamsAvailable !== undefined && val > paperInfo.reamsAvailable) {
                alert(`Cannot exceed available stock (${paperInfo.reamsAvailable} reams)`);
                setReams(paperInfo.reamsAvailable.toString());
            } else {
                setReams(e.target.value);
            }
        }} 
        required 
    />
    {paperInfo?.reamsAvailable !== undefined && (
        <span className="text-xs text-red-500 font-bold mt-1 text-right">Max: {paperInfo.reamsAvailable} reams</span>
    )}
</div>

                                    <div className="w-1/2">
                                        <div className="text-xs font-bold text-gray-500 uppercase mb-1">Sheets Pulled</div>
                                        <div className="text-2xl font-black text-blue-600">{sheets}</div>
                                    </div>
                                </div>
                            </div>

                            <hr className="border-gray-200"/>

                                                        {/* Output Products */}
                            <div className="bg-white border-2 border-gray-200 rounded-xl p-4">
                                <div className="flex justify-between items-center mb-4">
                                    <label className="block text-xs font-bold text-gray-500 uppercase">4. Output Envelopes (Sizes)</label>
                                    <button type="button" onClick={() => {
                                        if (!paperInfo) {
                                            alert("Please select Paper Details first.");
                                            return;
                                        }
                                        setActiveModal('PRODUCT');
                                    }} className="flex items-center gap-2 text-sm font-bold text-indigo-600 hover:text-indigo-800 bg-indigo-50 px-3 py-1.5 rounded-lg transition-colors">
                                        <Plus size={16}/> Add/Edit Sizes
                                    </button>
                                </div>
                                
                                {outputs.length === 0 ? (
                                    <div className="text-center py-6 text-gray-400 font-bold border-2 border-dashed border-gray-200 rounded-xl">
                                        No sizes selected. Click Add Sizes.
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        {outputs.map((out, idx) => {
                                            const total = sheets * (parseFloat(out.cuttingsPerSheet) || 0);
                                            return (
                                                <div key={idx} className={`flex flex-col md:flex-row md:items-center gap-4 p-4 rounded-xl border transition-all ${out.isWindow ? 'bg-sky-50/70 border-sky-300' : 'bg-gray-50 border-gray-200'}`}>
                                                    <div className="w-full md:w-5/12 flex flex-col gap-1.5">
                                                        <div className="text-xs font-bold text-gray-500 uppercase flex items-center gap-1.5 flex-wrap">
                                                            <span className="font-mono text-sm font-black text-gray-800">{out.size}</span>
                                                            {out.outputType === 'SPECIAL' && (
                                                                <span className="text-white bg-purple-700 font-black px-2 py-0.5 rounded-full text-[10px] uppercase tracking-wider inline-flex items-center gap-1 shadow-xs">
                                                                    🏷️ STICKER
                                                                </span>
                                                            )}
                                                            {out.isWindow && (
                                                                <span className="text-white bg-sky-600 font-black px-2 py-0.5 rounded-full text-[10px] uppercase tracking-wider inline-flex items-center gap-1 shadow-xs">
                                                                    🪟 WINDOW CUTTING
                                                                </span>
                                                            )}
                                                        </div>
                                                        <ProductMappingDropdown 
                                                            products={products}
                                                            selectedProductId={out.product?.id || ''}
                                                            targetSize={out.size}
                                                            outputType={out.outputType}
                                                            isWindow={out.isWindow}
                                                            onSelect={(selectedProd) => {
                                                                const newOutputs = [...outputs];
                                                                newOutputs[idx].product = selectedProd;
                                                                if (selectedProd) {
                                                                    newOutputs[idx].isWindow = selectedProd.isWindow || (selectedProd.category === 'Window Envelope') || selectedProd.name.toLowerCase().includes('window');
                                                                }
                                                                setOutputs(newOutputs);
                                                            }}
                                                        />

                                                        {/* Option of making the cutting window or not below at the size as tick mark */}
                                                        <label className="flex items-center gap-2 mt-1 cursor-pointer select-none">
                                                            <input 
                                                                type="checkbox"
                                                                checked={Boolean(out.isWindow)}
                                                                onChange={e => {
                                                                    const isWin = e.target.checked;
                                                                    const newOutputs = [...outputs];
                                                                    newOutputs[idx].isWindow = isWin;
                                                                    if (isWin) {
                                                                        // Automatically find matching window envelope product if available
                                                                        const matchingWin = products.find(p => (p.isWindow || p.name.toLowerCase().includes('window')) && (p.size === out.size || getDisplaySize(p) === out.size));
                                                                        if (matchingWin) {
                                                                            newOutputs[idx].product = matchingWin;
                                                                        }
                                                                    }
                                                                    setOutputs(newOutputs);
                                                                }}
                                                                className="w-4 h-4 rounded text-sky-600 focus:ring-sky-500 cursor-pointer"
                                                            />
                                                            <span className="text-xs font-bold text-sky-950 flex items-center gap-1">
                                                                🪟 Window Cutting (Punched small window by cutter)
                                                            </span>
                                                        </label>
                                                    </div>
                                                    <div className="w-full md:w-4/12 bg-amber-50/90 p-3 rounded-xl border-2 border-amber-300">
                                                        <div className="text-[11px] font-black text-amber-950 uppercase mb-1 flex items-center justify-between">
                                                            <span>⚡ UPS (CUTTINGS / SHEET)</span>
                                                            <span className="text-[10px] text-amber-700 font-bold">Die Yield</span>
                                                        </div>
                                                        <input 
                                                            type="number" 
                                                            step="0.01" 
                                                            className="w-full p-2.5 border-2 border-amber-400 bg-white rounded-lg text-2xl font-mono font-black text-amber-950 focus:border-amber-600 outline-none shadow-xs" 
                                                            placeholder="0" 
                                                            value={out.cuttingsPerSheet} 
                                                            onChange={e => {
                                                                const newOutputs = [...outputs];
                                                                newOutputs[idx].cuttingsPerSheet = e.target.value;
                                                                setOutputs(newOutputs);
                                                            }} 
                                                            required 
                                                        />
                                                        <div className="flex gap-1 mt-1.5">
                                                            {['1', '2', '3', '4'].map(upsVal => (
                                                                <button
                                                                    key={upsVal}
                                                                    type="button"
                                                                    onClick={() => {
                                                                        const newOutputs = [...outputs];
                                                                        newOutputs[idx].cuttingsPerSheet = upsVal;
                                                                        setOutputs(newOutputs);
                                                                    }}
                                                                    className={`flex-1 py-1 rounded text-[11px] font-black uppercase transition ${
                                                                        out.cuttingsPerSheet === upsVal
                                                                            ? 'bg-amber-600 text-white shadow-xs'
                                                                            : 'bg-white text-amber-900 border border-amber-300 hover:bg-amber-100'
                                                                    }`}
                                                                >
                                                                    {upsVal} UPS
                                                                </button>
                                                            ))}
                                                        </div>
                                                    </div>
                                                    <div className="w-full md:w-4/12 md:text-right flex items-center justify-between md:justify-end gap-3">
                                                        <div>
                                                            <div className="text-xs font-bold text-gray-500 uppercase mb-1">Total Envelopes</div>
                                                            <div className="text-2xl font-black text-indigo-600">{Math.floor(total)}</div>
                                                        </div>
                                                        <button type="button" onClick={() => setOutputs(outputs.filter((_, i) => i !== idx))} className="p-2 text-red-500 hover:bg-red-50 rounded-full" title="Remove Size">
                                                            <X size={20}/>
                                                        </button>
                                                    </div>
                                                </div>
                                            )
                                        })}
                                    </div>
                                )}
                            </div>

                            <button 
                                type="submit" 
                                disabled={isSubmitting || !workerId || !paperInfo || sheets <= 0 || outputs.length === 0 || (paperInfo?.reamsAvailable !== undefined && (parseFloat(reams) || 0) > paperInfo.reamsAvailable)} 
                                className="w-full py-5 rounded-xl font-black text-xl shadow flex items-center justify-center gap-2 text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                            >
                                {isSubmitting ? <Loader2 className="animate-spin" size={28} /> : <CheckCircle2 size={28} />}
                                {isSubmitting ? "ADDING TO QUEUE..." : "ADD TO QUEUE"}
                            </button>
                        </form>
                    </div>
                </div>

                {/* Visual Placeholder / Low Stock View & Order Summary */}
                <div className="lg:col-span-7 flex flex-col gap-6">
                    <div className={`grid ${workerId || paperInfo || outputs.length > 0 ? 'grid-cols-1 xl:grid-cols-2' : 'grid-cols-1'} gap-4`}>
                        {/* Order Summary Column - displays whenever worker, paper, or outputs are selected */}
                        {(workerId || paperInfo || outputs.length > 0) && (
                            <div className="bg-white border-2 border-blue-100 rounded-2xl shadow-sm p-6 flex flex-col">
                                <div className="space-y-6 w-full text-left text-gray-800">
                                    <div className="flex justify-between items-center border-b pb-4 mb-2">
                                        <h3 className="text-2xl font-black text-gray-800 flex items-center gap-2"><Package className="text-blue-600" size={24} /> Order Summary</h3>
                                        <span className={`px-2.5 py-1 text-xs font-bold rounded-lg uppercase tracking-wider ${outputs.some(o => o.outputType === 'SPECIAL') ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'}`}>
                                            {outputs.some(o => o.outputType === 'SPECIAL') ? 'SPECIAL' : 'NORMAL'} ORDER
                                        </span>
                                    </div>
                                    
                                    <div className="grid grid-cols-2 gap-3">
                                        <div className="bg-gray-50 p-3 rounded-xl border border-gray-100">
                                            <span className="font-bold text-gray-500 text-xs uppercase">Master</span>
                                            <div className="font-black text-lg truncate">{selectedWorker?.name || '--'}</div>
                                        </div>
                                        <div className="bg-gray-50 p-3 rounded-xl border border-gray-100">
                                            <span className="font-bold text-gray-500 text-xs uppercase">Paper</span>
                                            <div className="font-black text-lg truncate">{paperInfo ? `${paperInfo.size} ${paperInfo.colour} ${paperInfo.gsm}` : '--'}</div>
                                        </div>
                                        <div className="bg-blue-50 p-3 rounded-xl border border-blue-100 col-span-2">
                                            <span className="font-bold text-blue-800 text-xs uppercase">Total Sheets</span>
                                            <div className="font-black text-blue-600 text-2xl">{sheets > 0 ? sheets.toLocaleString() : '--'}</div>
                                        </div>
                                    </div>
                                    
                                    <div className="flex flex-col gap-2 mt-2">
                                        <span className="font-bold text-gray-500 uppercase text-xs">Outputs:</span>
                                        {outputs.length === 0 ? (
                                            <div className="text-gray-400 font-bold italic p-3 bg-gray-50 rounded-xl text-center text-sm">No outputs selected yet</div>
                                        ) : (
                                            <div className="flex flex-col gap-3">
                                                {outputs.map((out, i) => {
                                                    const total = sheets * (parseFloat(out.cuttingsPerSheet) || 0);
                                                    const isSticker = out.outputType === 'SPECIAL' || out.product?.category === 'Sticker' || out.product?.name?.toLowerCase().includes('sticker');
                                                    return (
                                                        <div key={i} className={`flex flex-col gap-2 p-3 rounded-xl border ${isSticker ? 'bg-purple-50 border-purple-200' : 'bg-indigo-50 border-indigo-100'}`}>
                                                            <div className="flex justify-between items-center">
                                                                <div className="flex items-center gap-2">
                                                                    <span className={`font-black text-base ${isSticker ? 'text-purple-950' : 'text-indigo-900'}`}>{out.size}</span>
                                                                    {isSticker && (
                                                                        <span className="bg-purple-700 text-white text-[10px] font-black px-2 py-0.5 rounded-md uppercase tracking-wider shadow-xs">
                                                                            🏷️ STICKER
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <span className={`font-black text-xl ${isSticker ? 'text-purple-700' : 'text-indigo-600'}`}>{total > 0 ? Math.floor(total).toLocaleString() : '--'}</span>
                                                            </div>
                                                            {out.product?.name && (
                                                                <div className="text-xs font-bold text-gray-600 truncate">{out.product.name}</div>
                                                            )}
                                                            {total > 0 && out.product && out.product.boxType === 'PRINTED' && out.outputType !== 'SPECIAL' && (
                                                                (() => {
                                                                    const requiredBoxes = Math.ceil(total / (out.product.boxCapacity || 500));
                                                                    const availableBoxes = out.product.current_stock_boxes || 0;
                                                                    const isLowStock = availableBoxes < requiredBoxes;
                                                                    return (
                                                                        <div className={`mt-1 p-2 rounded-lg flex justify-between items-center ${isLowStock ? 'bg-red-100 text-red-800 border border-red-200' : 'bg-green-100 text-green-800 border border-green-200'}`}>
                                                                            <div>
                                                                                <span className="font-bold text-xs uppercase">Printed Boxes</span>
                                                                                <div className="font-black text-sm">{availableBoxes} available</div>
                                                                            </div>
                                                                            <div className="text-right">
                                                                                <span className="font-bold text-xs uppercase opacity-80">Required</span>
                                                                                <div className="font-black text-sm">{requiredBoxes} needed</div>
                                                                            </div>
                                                                        </div>
                                                                    );
                                                                })()
                                                            )}
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Low Stock Alerts Column - ALWAYS VISIBLE beside Order Summary! */}
                        <div className="bg-white border-2 border-red-100 rounded-2xl shadow-sm p-6 overflow-y-auto flex flex-col h-full">
                            <div className="flex flex-col h-full w-full">
                                <div className="flex flex-col gap-3 mb-4 border-b pb-4">
                                    <div className="flex items-center justify-between">
                                        <h3 className="text-xl font-black text-gray-800 flex items-center gap-2"><TrendingDown className="text-red-500" size={22} /> Low Stock Alerts</h3>
                                    </div>
                                    <div className="flex gap-2 bg-gray-100 p-1 rounded-lg">
                                        <button onClick={() => setLowStockView('FACTORY')} className={`flex-1 py-1.5 text-xs font-bold rounded ${lowStockView === 'FACTORY' ? 'bg-white shadow text-blue-600' : 'text-gray-500'}`}>Factory Limits</button>
                                        <button onClick={() => setLowStockView('PACKING_SHORTAGE')} className={`flex-1 py-1.5 text-xs font-bold rounded ${lowStockView === 'PACKING_SHORTAGE' ? 'bg-white shadow text-red-600' : 'text-gray-500'}`}>Packing Shortages</button>
                                    </div>
                                    {lowStockView === 'FACTORY' && (
                                        <>
                                            <div className="flex gap-2 w-full overflow-x-auto pb-1">
                                                <select 
                                                    value={stockThreshold} 
                                                    onChange={e => setStockThreshold(Number(e.target.value))} 
                                                    className="p-1.5 border rounded-lg bg-gray-50 font-bold text-gray-700 outline-none focus:border-blue-500 text-xs"
                                                >
                                                    <option value={10000}>&lt; 10,000</option>
                                                    <option value={5000}>&lt; 5,000</option>
                                                    <option value={2500}>&lt; 2,500</option>
                                                    <option value={1000}>&lt; 1,000</option>
                                                </select>
                                                
                                                <select 
                                                    value={stockCategoryFilter} 
                                                    onChange={e => {
                                                        setStockCategoryFilter(e.target.value);
                                                        setStockSizeFilter('ALL');
                                                    }} 
                                                    className="p-1.5 border rounded-lg bg-gray-50 font-bold text-gray-700 outline-none focus:border-blue-500 text-xs min-w-[100px]"
                                                >
                                                    <option value="ALL">All Categories</option>
                                                    <option value="White">White</option>
                                                    <option value="Kraft">Kraft</option>
                                                    <option value="Brown">Brown</option>
                                                    <option value="Colour">Colour</option>
                                                    <option value="Window">Window</option>
                                                    <option value="Lamination">Lamination</option>
                                                    <option value="Clothlined">Clothlined</option>
                                                    <option value="Polynet">Polynet</option>
                                                    <option value="Sticker">Sticker</option>
                                                    <option value="OTHERS">Others</option>
                                                </select>

                                                <select 
                                                    value={stockSizeFilter} 
                                                    onChange={e => setStockSizeFilter(e.target.value)} 
                                                    className="p-1.5 border rounded-lg bg-gray-50 font-bold text-gray-700 outline-none focus:border-blue-500 text-xs min-w-[90px]"
                                                >
                                                    <option value="ALL">All Sizes</option>
                                                    {availableStockSizes.map(s => (
                                                        <option key={s} value={s}>{s}</option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div className="space-y-2.5 pr-1">
                                                {(() => {
                                                    const lowStockList = (products || []).filter(Boolean).map(p => {
                                                        const t = (p.current_stock_factory || 0) + (p.current_stock_office || 0) + (p.current_stock_cut || 0) + (p.current_stock_wip || 0);
                                                        return { ...p, totalStock: t };
                                                    }).filter(p => {
                                                        if (p.totalStock >= stockThreshold) return false;
                                                        if (stockSizeFilter !== 'ALL' && p.size !== stockSizeFilter) return false;
                                                        if (stockCategoryFilter !== 'ALL' && !matchStockCategory(p.category, stockCategoryFilter, p.name)) {
                                                            return false;
                                                        }
                                                        return true;
                                                    }).sort((a,b) => a.totalStock - b.totalStock);

                                                    if (lowStockList.length === 0) {
                                                        return (
                                                            <div className="text-center p-8 text-gray-400 font-bold text-sm bg-gray-50 rounded-xl border border-dashed border-gray-200">
                                                                No low stock products match the selected filters.
                                                            </div>
                                                        );
                                                    }

                                                    return lowStockList.slice(0, 20).map(p => {
                                                        const extractGsm = () => {
                                                            const m = p.name.match(/(\d+)\s*GSM/i);
                                                            if (m) return `${m[1]} GSM`;
                                                            return p.category.toLowerCase().includes('kraft') ? '70 GSM' : '80 GSM';
                                                        };
                                                        const extractColour = () => {
                                                            const n = (p.name + ' ' + p.category).toLowerCase();
                                                            if (n.includes('kraft')) return 'Kraft';
                                                            if (n.includes('brown')) return 'Brown';
                                                            if (n.includes('yellow') || n.includes('lamination')) return 'Yellow';
                                                            if (n.includes('pink')) return 'Pink';
                                                            if (n.includes('green')) return 'Green';
                                                            if (n.includes('blue')) return 'Blue';
                                                            return 'White';
                                                        };
                                                        return (
                                                            <div key={p.id} className="flex justify-between items-center bg-red-50 p-3 rounded-xl border border-red-100 hover:border-red-300 transition-all cursor-default gap-2">
                                                                <div className="min-w-0 flex-1">
                                                                    <div className="font-black text-red-900 text-sm leading-tight truncate">{p.name}</div>
                                                                    <div className="font-bold text-red-700 text-xs mt-0.5">{p.size} | {p.category}</div>
                                                                    {onAutoPlanProduct && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => onAutoPlanProduct({
                                                                                size: p.size || p.name.split(' ')[0] || '10x4.5',
                                                                                colour: extractColour(),
                                                                                gsm: extractGsm(),
                                                                                quantity: Math.max(10000, Math.ceil((stockThreshold - p.totalStock) / 1000) * 1000)
                                                                            })}
                                                                            className="mt-1.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-black shadow-xs transition cursor-pointer"
                                                                        >
                                                                            <Sparkles size={11} /> Auto-Plan Cut
                                                                        </button>
                                                                    )}
                                                                </div>
                                                                <div className="text-right ml-2 shrink-0">
                                                                    <div className="font-black text-red-600 text-lg">
                                                                        {p.totalStock.toLocaleString()}
                                                                    </div>
                                                                    <div className="text-[10px] font-bold text-red-400 uppercase">Stock</div>
                                                                </div>
                                                            </div>
                                                        );
                                                    });
                                                })()}
                                            </div>
                                        </>
                                    )}
                                    {lowStockView === 'PACKING_SHORTAGE' && (
                                        <div className="space-y-3 pr-2">
                                            {(() => {
                                                const shortages: Record<string, number> = {};
                                                packingOrders.filter(o => o.status === 'PENDING').forEach(order => {
                                                    order.items.forEach(item => {
                                                        const p = products.find(prod => prod.id === item.productId);
                                                        if (!p) return;
                                                        const reqQty = item.requestedUnit === 'CTN' && p.boxCapacity ? item.requestedQty * p.boxCapacity : item.requestedQty;
                                                        shortages[p.id] = (shortages[p.id] || 0) + reqQty;
                                                    });
                                                });
                                                
                                                const shortageItems = Object.entries(shortages).map(([pid, reqQty]) => {
                                                    const p = products.find(prod => prod.id === pid);
                                                    if (!p) return null;
                                                    const currentTotal = p.current_stock_factory + p.current_stock_office;
                                                    const shortage = reqQty - currentTotal;
                                                    if (shortage <= 0) return null;
                                                    return { product: p, shortage, reqQty, currentTotal };
                                                }).filter(Boolean);

                                                if (shortageItems.length === 0) {
                                                    return <div className="text-gray-500 text-center py-4 font-bold">No packing shortages detected.</div>;
                                                }

                                                return shortageItems.map((item, idx) => {
                                                    if (!item) return null;
                                                    const p = item.product;
                                                    const extractGsm = () => {
                                                        const m = p.name.match(/(\d+)\s*GSM/i);
                                                        if (m) return `${m[1]} GSM`;
                                                        return p.category.toLowerCase().includes('kraft') ? '70 GSM' : '80 GSM';
                                                    };
                                                    const extractColour = () => {
                                                        const n = (p.name + ' ' + p.category).toLowerCase();
                                                        if (n.includes('kraft')) return 'Kraft';
                                                        if (n.includes('brown')) return 'Brown';
                                                        if (n.includes('yellow') || n.includes('lamination')) return 'Yellow';
                                                        if (n.includes('pink')) return 'Pink';
                                                        if (n.includes('green')) return 'Green';
                                                        if (n.includes('blue')) return 'Blue';
                                                        return 'White';
                                                    };
                                                    return (
                                                        <div key={idx} className="bg-red-50 border-l-4 border-red-500 p-3 rounded-r-lg shadow-sm">
                                                            <div className="flex justify-between items-start mb-1">
                                                                <span className="font-bold text-gray-500 text-xs uppercase">{item.product.size}</span>
                                                                {onAutoPlanProduct && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => onAutoPlanProduct({
                                                                            size: p.size || p.name.split(' ')[0] || '10x4.5',
                                                                            colour: extractColour(),
                                                                            gsm: extractGsm(),
                                                                            quantity: Math.max(1000, Math.ceil(item.shortage / 1000) * 1000)
                                                                        })}
                                                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-black shadow-xs transition cursor-pointer"
                                                                    >
                                                                        <Sparkles size={11} /> Auto-Plan {Math.ceil(item.shortage / 1000) * 1000}
                                                                    </button>
                                                                )}
                                                            </div>
                                                            <div className="font-black text-gray-800 leading-tight text-sm mb-2">{item.product.name}</div>
                                                            <div className="flex justify-between items-center bg-white rounded p-2">
                                                                <div className="text-center">
                                                                    <div className="text-[10px] text-gray-400 font-bold uppercase">Needed</div>
                                                                    <div className="font-bold text-red-600">{item.reqQty}</div>
                                                                </div>
                                                                <div className="text-center">
                                                                    <div className="text-[10px] text-gray-400 font-bold uppercase">Total Stock</div>
                                                                    <div className="font-bold text-gray-700">{item.currentTotal}</div>
                                                                </div>
                                                                <div className="text-center">
                                                                    <div className="text-[10px] text-gray-400 font-bold uppercase">Shortage</div>
                                                                    <div className="font-black text-red-600">{item.shortage}</div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    );
                                                });
                                            })()}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* --- MODAL: WORKER SELECTION --- */}
            {activeModal === 'WORKER' && (
                <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-3xl w-full max-w-4xl shadow-2xl animate-in zoom-in duration-200 overflow-hidden flex flex-col max-h-[80vh]">
                        <div className="p-6 border-b flex justify-between items-center bg-gray-50">
                            <h3 className="font-black text-2xl text-gray-800">Select Cutting Master</h3>
                            <button onClick={() => setActiveModal('NONE')} className="p-2 hover:bg-gray-200 rounded-full"><X size={24}/></button>
                        </div>
                        <div className="p-6 overflow-y-auto grid grid-cols-2 md:grid-cols-3 gap-4 bg-gray-100/50">
                            {(cutters || []).map(s => (
                                <button 
                                    key={s.id} 
                                    onClick={() => { setWorkerId(s.id); setActiveModal('NONE'); }}
                                    className="bg-white p-6 rounded-2xl shadow border-2 border-gray-200 hover:border-blue-500 text-left transition-all active:scale-95 group"
                                >
                                    <User className="text-gray-300 group-hover:text-blue-500 mb-2" size={32}/>
                                    <div className="font-black text-xl text-gray-800">{s.name}</div>
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* --- MODAL: PAPER SELECTION --- */}
            {activeModal === 'PAPER' && (
                <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-3xl w-full max-w-5xl shadow-2xl animate-in zoom-in duration-200 overflow-hidden flex flex-col min-h-[60vh] max-h-[90vh]">
                        <div className="p-6 border-b flex justify-between items-center bg-blue-50 shrink-0">
                            <div className="flex items-center gap-3">
                                {paperStep > 0 && (
                                    <button 
                                        onClick={() => setPaperStep(paperStep - 1)} 
                                        className="p-1.5 hover:bg-blue-100 rounded-lg text-blue-800 transition"
                                        title="Back"
                                    >
                                        <ChevronLeft size={24} />
                                    </button>
                                )}
                                <h3 className="font-black text-2xl text-blue-900 flex items-center gap-2">
                                    <FileText size={24}/> 
                                    {paperStep === 0 && 'Step 1: Select Paper Colour'}
                                    {paperStep === 1 && `Step 2: Select Paper GSM (${selectedColour})`}
                                    {paperStep === 2 && `Step 3: Select Paper Size (${selectedColour} • ${selectedGsm})`}
                                </h3>
                            </div>
                            <button onClick={() => setActiveModal('NONE')} className="p-2 hover:bg-blue-200 rounded-full"><X size={24}/></button>
                        </div>
                        <div className="flex-1 overflow-y-auto p-6 bg-gray-50/50">
                            {paperStep === 0 && (
                                <div>
                                    <div className="text-sm font-bold text-gray-500 mb-4 uppercase tracking-wider">Select Colour of Paper:</div>
                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                        {availablePaperColours.length === 0 ? (
                                            <p className="col-span-full text-xl text-gray-400 font-bold text-center py-12">No paper in stock</p>
                                        ) : availablePaperColours.map(colour => {
                                            const theme = getPaperTheme(colour);
                                            return (
                                                <button 
                                                    key={colour} 
                                                    onClick={() => { setSelectedColour(colour); setPaperStep(1); }}
                                                    className={`border-2 p-6 rounded-2xl shadow-sm hover:scale-[1.02] active:scale-95 transition-all flex flex-col items-center justify-center gap-2 group ${theme.cardBg} ${theme.cardBorder}`}
                                                >
                                                    <PaperSwatch colour={colour} size="md" />
                                                    <span className="text-xl font-black text-center text-gray-900">
                                                        {colour}
                                                    </span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                            {paperStep === 1 && selectedColour && (
                                <div>
                                    <div className="text-sm font-bold text-gray-500 mb-4 uppercase tracking-wider">Select GSM for {selectedColour} Paper:</div>
                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                        {availablePaperGsms.map(gsm => (
                                            <button 
                                                key={gsm} 
                                                onClick={() => { setSelectedGsm(gsm); setPaperStep(2); }}
                                                className="bg-white border-2 border-gray-200 p-8 rounded-2xl shadow-sm hover:border-blue-500 hover:bg-blue-50 active:scale-95 transition-all text-2xl font-black text-center text-gray-800"
                                            >
                                                {gsm}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                            {paperStep === 2 && selectedColour && selectedGsm && (
                                <div>
                                    <div className="text-sm font-bold text-gray-500 mb-4 uppercase tracking-wider">Select Size (Reams in stock shown below, cannot select beyond available stock):</div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                        {availablePaperOptions.map(p => {
                                            const isOutOfStock = !p.reams || p.reams <= 0;
                                            return (
                                                <button 
                                                    key={p.id} 
                                                    disabled={isOutOfStock}
                                                    onClick={() => { 
                                                        if (isOutOfStock) return;
                                                        setSelectedSize(p.size);
                                                        setPaperInfo({size: p.size, colour: selectedColour, gsm: selectedGsm, unit: p.unit || '1', reamsAvailable: p.reams, id: p.id}); 
                                                        setActiveModal('NONE'); 
                                                    }}
                                                    className={`p-6 rounded-2xl border-2 text-center flex flex-col items-center justify-center transition-all ${
                                                        isOutOfStock 
                                                            ? 'bg-gray-100 border-gray-200 text-gray-400 opacity-60 cursor-not-allowed' 
                                                            : 'bg-white border-blue-200 hover:border-blue-600 hover:bg-blue-50 active:scale-95 shadow cursor-pointer'
                                                    }`}
                                                >
                                                    <div className="text-3xl font-black text-gray-900">{p.size}</div>
                                                    <div className={`mt-2 px-3 py-1 rounded-full text-sm font-bold ${
                                                        isOutOfStock 
                                                            ? 'bg-red-100 text-red-700' 
                                                            : 'bg-green-100 text-green-800'
                                                    }`}>
                                                        {isOutOfStock ? '0 Reams (Out of Stock)' : `${p.reams} Reams in Stock`}
                                                    </div>
                                                    {p.unit && p.unit !== '1' && (
                                                        <span className="text-xs text-gray-400 mt-1 uppercase font-semibold">Unit: {p.unit}</span>
                                                    )}
                                                </button>
                                            );
                                        })}
                                        {availablePaperOptions.length === 0 && (
                                            <div className="col-span-full p-8 text-center text-gray-400 font-bold text-xl">No paper sizes found for this selection.</div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* --- MODAL: PRODUCT SELECTION --- */}
            {activeModal === 'PRODUCT' && (
                <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-3xl w-full max-w-5xl shadow-2xl animate-in zoom-in duration-200 overflow-hidden flex flex-col min-h-[60vh] max-h-[90vh]">
                        <div className="p-6 border-b flex justify-between items-center bg-gray-50 shrink-0">
                            <div>
                                <h3 className="font-black text-2xl text-gray-800 flex items-center gap-3">
                                    <Scissors size={24}/> Select Target Sizes
                                </h3>
                                <p className="text-gray-500 font-medium text-sm mt-1">Select one or more envelope sizes to produce from this paper.</p>
                            </div>
                            <button type="button" onClick={() => setActiveModal('NONE')} className="p-2 hover:bg-gray-200 rounded-full"><X size={24}/></button>
                        </div>
                        <div className="flex-1 flex flex-col bg-gray-50/50">
                            <div className="p-4 border-b border-gray-200 bg-white flex justify-center">
                                <div className="flex gap-4 w-full max-w-md">
                                    <button type="button" onClick={() => setActiveOutputType('NORMAL')} className={`flex-1 py-3 rounded-xl font-bold border-2 transition-all ${activeOutputType === 'NORMAL' ? 'bg-blue-600 text-white border-blue-600' : 'bg-gray-50 text-gray-500 border-gray-200'}`}>Normal Envelopes</button>
                                    <button type="button" onClick={() => setActiveOutputType('SPECIAL')} className={`flex-1 py-3 rounded-xl font-bold border-2 transition-all ${activeOutputType === 'SPECIAL' ? 'bg-purple-600 text-white border-purple-600' : 'bg-gray-50 text-gray-500 border-gray-200'}`}>Sticker Envelopes</button>
                                </div>
                            </div>
                            <div className="flex-1 overflow-y-auto p-6">
                            {availableProductSizes.length === 0 ? (
                                <div className="h-full flex flex-col items-center justify-center text-gray-400">
                                    <p className="text-xl font-bold">No sizes found for this paper.</p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-3 md:grid-cols-5 lg:grid-cols-5 gap-4">
                                    {availableProductSizes.map(size => {
                                        const isSelected = outputs.some(o => o.size === size);
                                        return (
                                            <button 
                                                key={size}
                                                type="button"
                                                onClick={() => {
                                                    if (isSelected) {
                                                        setOutputs(outputs.filter(o => o.size !== size));
                                                    } else {
                                                        if (activeOutputType === 'SPECIAL') {
                                                            const rawGsm = paperInfo?.gsm ? paperInfo.gsm.replace(/\s+/g, '') : '90GSM';
                                                            const paperCol = paperInfo?.colour || 'White';
                                                            const paperColTrim = paperCol.trim();
                                                            const paperColLower = paperColTrim.toLowerCase();
                                                            const isBrownish = paperColLower.includes('brown') || paperColLower.includes('kraft');

                                                            // Check if sticker product strictly matches the selected paper color
                                                            const matchesStickerColor = (p: Product) => {
                                                                const pCol = (p.variantColor || '').trim().toLowerCase();
                                                                const pName = (p.name || '').toLowerCase();
                                                                if (isBrownish) {
                                                                    return (pCol === 'brown' || pCol === 'kraft' || pName.includes('brown') || pName.includes('kraft')) && !pName.includes('white');
                                                                }
                                                                if (paperColLower.includes('white')) {
                                                                    return (pCol === 'white' || pName.includes('white') || (!pCol && !pName.includes('brown') && !pName.includes('golden') && !pName.includes('green') && !pName.includes('kraft'))) && !pName.includes('brown') && !pName.includes('kraft') && !pName.includes('golden') && !pName.includes('green');
                                                                }
                                                                if (paperColLower.includes('golden')) {
                                                                    return pCol === 'golden' || pName.includes('golden');
                                                                }
                                                                if (paperColLower.includes('green')) {
                                                                    return pCol === 'green' || pName.includes('green');
                                                                }
                                                                return pCol === paperColLower || pName.includes(paperColLower);
                                                            };

                                                            // 1. Look for existing sticker product matching size AND color
                                                            let stickerProd = (products || []).find(p => {
                                                                if (!p) return false;
                                                                const isStk = p.category === 'Sticker' || p.isSpecialProduct || (p.name && p.name.toLowerCase().includes('sticker'));
                                                                if (!isStk) return false;
                                                                if (p.size !== size && getDisplaySize(p) !== size) return false;
                                                                return matchesStickerColor(p);
                                                            });

                                                            // 2. If not found, create the accurately colored sticker product
                                                            if (!stickerProd) {
                                                                const displayColor = isBrownish ? 'Brown' : (paperColTrim || 'White');
                                                                const stickerName = `${size} ${displayColor !== 'White' ? displayColor + ' ' : ''}${rawGsm} Sticker`;
                                                                const stickerId = `PROD-STICKER-${size.replace('x', '-')}-${displayColor.toUpperCase()}-${rawGsm}`;
                                                                stickerProd = {
                                                                    id: stickerId,
                                                                    name: stickerName,
                                                                    sku: `STK-${size}-${displayColor.toUpperCase()}-${rawGsm}`,
                                                                    category: 'Sticker',
                                                                    size: size,
                                                                    price: 0,
                                                                    variantColor: displayColor,
                                                                    current_stock_factory: 0,
                                                                    current_stock_factory_outside: 0,
                                                                    current_stock_office: 0,
                                                                    current_stock_cut: 0,
                                                                    current_stock_wip: 0,
                                                                    boxType: 'NONE',
                                                                    current_stock_boxes: 0,
                                                                    boxCapacity: null,
                                                                    boxSize: null,
                                                                    makingRate: 0,
                                                                    isSpecialProduct: true
                                                                } as Product;
                                                            }
                                                            setOutputs([...outputs, { size, cuttingsPerSheet: '', product: stickerProd, outputType: 'SPECIAL' }]);
                                                        } else {
                                                            const matchesColour = (p: Product) => {
                                                               const cat = (p.category || '').toLowerCase();
                                                               const col = (paperInfo?.colour || '').toLowerCase();
                                                               if (col === 'yellow') return cat.includes('yellow');
                                                               if (col === 'green') return cat.includes('green');
                                                               return cat.includes(col);
                                                            };
                                                            const baseFilter = (products || []).filter(Boolean).filter(p => p.category !== 'Sticker');
                                                            const exactProduct = baseFilter.find(p => matchesColour(p) && getDisplaySize(p) === size && p.name.includes(paperInfo?.gsm || '')) || 
                                                                                 baseFilter.find(p => matchesColour(p) && getDisplaySize(p) === size);
                                                            setOutputs([...outputs, { size, cuttingsPerSheet: '', product: exactProduct || null, outputType: 'NORMAL' }]);
                                                        }
                                                    }
                                                }}
                                                className={`p-6 rounded-2xl shadow border-2 transition-all font-black text-xl text-center flex flex-col items-center justify-center min-h-[120px] ${isSelected ? 'bg-indigo-600 text-white border-indigo-600 ring-4 ring-indigo-200' : 'bg-white border-gray-200 text-gray-800 hover:border-indigo-500 hover:shadow-md'}`}
                                            >
                                                {size}
                                                {isSelected && <CheckCircle2 className="mt-3 text-white opacity-90" size={24}/>}
                                            </button>
                                        )
                                    })}
                                </div>
                            )}
                        </div>
                        </div>
                        <div className="p-6 border-t border-gray-200 bg-white flex justify-end items-center gap-4 shrink-0">
                            <span className="text-gray-500 font-bold">{outputs.length} sizes selected</span>
                            <button type="button" onClick={() => setActiveModal('NONE')} className="bg-indigo-600 text-white font-bold py-3 px-8 rounded-xl hover:bg-indigo-700 shadow-md">
                                Done
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

// --- SUB-COMPONENT: EXECUTE ORDERS (Checklist) ---
const ExecuteOrderView = ({ orders, cutters, activeCutterId, setActiveCutterId, onRefresh, userRole, products }: { orders: CuttingOrder[], cutters: Staff[], activeCutterId: string, setActiveCutterId: (id: string) => void, onRefresh: () => void, userRole: UserRole, products?: Product[] }) => {
    const [paperStock, setPaperStock] = useState<PaperStock[]>([]);
    useEffect(() => {
        const fetchStock = () => InventoryService.getPaperStock().then(setPaperStock);
        fetchStock();
        window.addEventListener('storage-update', fetchStock);
        return () => window.removeEventListener('storage-update', fetchStock);
    }, []);

    const [partialModal, setPartialModal] = useState<{
        orderId: string;
        outputId: string;
        productName: string;
        paperType: string;
        totalPaperReams: number;
        totalPaperSheets: number;
        ups: number;
        plannedQty: number;
        completedQty: number;
        assignedCutterId: string;
    } | null>(null);

    const [partialMode, setPartialMode] = useState<'REAMS' | 'PIECES'>('REAMS');
    const [partialReamsInput, setPartialReamsInput] = useState<string>('');
    const [partialPiecesInput, setPartialPiecesInput] = useState<string>('');
    const [partialCutterId, setPartialCutterId] = useState<string>('');
    const [completingId, setCompletingId] = useState<string | null>(null);

    const [statusFilter, setStatusFilter] = useState<'ACTIVE' | 'COMPLETED' | 'ALL'>('ACTIVE');
    const [adjustModal, setAdjustModal] = useState<{
        orderId: string;
        outputId: string;
        productName: string;
        paperType: string;
        paperSheets: number;
        plannedQty: number;
        currentCompletedQty: number;
    } | null>(null);
    const [newCompletedInput, setNewCompletedInput] = useState<string>('');

    const [orderToDelete, setOrderToDelete] = useState<CuttingOrder | null>(null);
    const [orderToEdit, setOrderToEdit] = useState<CuttingOrder | null>(null);
    const [editOrderWorkerId, setEditOrderWorkerId] = useState<string>('');
    const [editOrderReams, setEditOrderReams] = useState<string>('');
    const [editOrderOutputs, setEditOrderOutputs] = useState<CuttingOutput[]>([]);

    const handleComplete = async (orderId: string, outputId: string, planned: number, completed: number) => {
        const key = `${orderId}-${outputId}`;
        if (completingId === key) return;
        setCompletingId(key);
        try {
            const actualQty = planned - completed;
            if (actualQty <= 0) {
                await InventoryService.processCuttingOrder(orderId, 0, activeCutterId, outputId);
            } else {
                await InventoryService.processCuttingOrder(orderId, actualQty, activeCutterId, outputId);
            }
            window.dispatchEvent(new Event('storage-update'));
            onRefresh();
        } catch (err: any) {
            console.error("Failed to complete cutting order output:", err);
            alert("Error finishing cutting order: " + (err?.message || "Unknown error"));
        } finally {
            setCompletingId(null);
        }
    };

    const handlePartialSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!partialModal) return;
        const qty = parseInt(partialPiecesInput);
        if (isNaN(qty) || qty <= 0) {
            alert("Please enter a valid positive quantity of envelopes cut.");
            return;
        }
        
        const effectiveCutter = partialCutterId || partialModal.assignedCutterId || activeCutterId;
        try {
            await InventoryService.processCuttingOrder(partialModal.orderId, qty, effectiveCutter, partialModal.outputId);
            setPartialModal(null);
            setPartialPiecesInput('');
            setPartialReamsInput('');
            window.dispatchEvent(new Event('storage-update'));
            onRefresh();
        } catch (err: any) {
            console.error("Failed to record partial cutting output:", err);
            alert("Error recording cutting quantity: " + (err?.message || "Unknown error"));
        }
    };

    // Filter orders by active cutter and status
    const cutterOrders = (orders || []).filter(o => o?.assignedTo === activeCutterId);
    const activeOrders = cutterOrders.filter(o => o.status !== 'COMPLETED' || (o.outputs && o.outputs.some(out => (out.completedQuantity || 0) < out.plannedQuantity)));
    const completedOrders = cutterOrders.filter(o => o.status === 'COMPLETED' || (o.outputs && o.outputs.every(out => (out.completedQuantity || 0) >= out.plannedQuantity)));

    const filteredOrders = statusFilter === 'ACTIVE' 
        ? activeOrders 
        : statusFilter === 'COMPLETED' 
            ? completedOrders 
            : cutterOrders;

    const getCutterSummary = (cid: string) => {
        let done = 0;
        let left = 0;
        let activeJobs = 0;
        (orders || []).filter(o => o.assignedTo === cid).forEach(o => {
            let isOrderDone = true;
            const outs = o.outputs || (o.productId ? [{ productId: o.productId, plannedQuantity: o.plannedQuantity || 0, completedQuantity: o.completedQuantity || 0 }] : []);
            outs.forEach(out => {
                const pl = out.plannedQuantity || 0;
                const comp = out.completedQuantity !== undefined ? out.completedQuantity : (o.status === 'COMPLETED' ? pl : 0);
                done += comp;
                const rem = Math.max(0, pl - comp);
                left += rem;
                if (rem > 0) isOrderDone = false;
            });
            if (!isOrderDone && o.status !== 'COMPLETED') activeJobs++;
        });
        return { done, left, activeJobs };
    };

    const activeCutterSummary = useMemo(() => {
        if (!activeCutterId) return { done: 0, left: 0, activeJobs: 0, name: '' };
        const c = (cutters || []).find(w => w.id === activeCutterId);
        const summ = getCutterSummary(activeCutterId);
        return { ...summ, name: c?.name || 'Assigned Cutter' };
    }, [activeCutterId, orders, cutters]);

    const groupedOrdersByDate = useMemo(() => {
        const groups: Array<{ dateKey: string; dateLabel: string; orders: CuttingOrder[]; totalPlanned: number; totalDone: number; totalLeft: number }> = [];
        const map = new Map<string, CuttingOrder[]>();

        filteredOrders.forEach(o => {
            const rawDate = o.dateCreated || o.date || new Date().toISOString();
            const dateKey = rawDate.split('T')[0] || rawDate.slice(0, 10);
            if (!map.has(dateKey)) {
                map.set(dateKey, []);
            }
            map.get(dateKey)!.push(o);
        });

        const todayStr = new Date().toISOString().split('T')[0];
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayStr = yesterday.toISOString().split('T')[0];

        const sortedKeys = Array.from(map.keys()).sort((a, b) => b.localeCompare(a));

        sortedKeys.forEach(dk => {
            const ords = map.get(dk) || [];
            let totalPlanned = 0;
            let totalDone = 0;
            ords.forEach(o => {
                (o.outputs || []).forEach(out => {
                    totalPlanned += (out.plannedQuantity || 0);
                    totalDone += (out.completedQuantity !== undefined ? out.completedQuantity : (o.status === 'COMPLETED' ? out.plannedQuantity : 0));
                });
            });
            const totalLeft = Math.max(0, totalPlanned - totalDone);

            let dateLabel = dk;
            try {
                const parsed = new Date(dk + 'T00:00:00');
                const formatted = parsed.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
                if (dk === todayStr) dateLabel = `Today — ${formatted}`;
                else if (dk === yesterdayStr) dateLabel = `Yesterday — ${formatted}`;
                else dateLabel = formatted;
            } catch {
                dateLabel = dk;
            }

            groups.push({
                dateKey: dk,
                dateLabel,
                orders: ords,
                totalPlanned,
                totalDone,
                totalLeft
            });
        });

        return groups;
    }, [filteredOrders]);

    return (
        <div className="w-full flex flex-col md:flex-row gap-6 items-start">
            {/* Left: Cutter Selector (Hidden if UserRole is CUTTER) */}
            {userRole !== 'CUTTER' && (
                <div className="w-full md:w-72 bg-white rounded-2xl shadow-sm border border-gray-200 p-4 shrink-0 space-y-3">
                    <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                        <h3 className="font-black text-gray-700 uppercase text-xs tracking-wider">Cutter Floor Masters</h3>
                        <span className="text-[11px] font-bold text-gray-400 font-mono">{cutters.length} Staff</span>
                    </div>
                    {(cutters || []).filter(Boolean).map(c => {
                        const cSumm = getCutterSummary(c.id);
                        const isSelected = activeCutterId === c.id;
                        return (
                            <button 
                                key={c.id} 
                                onClick={() => setActiveCutterId(c.id)}
                                className={`w-full p-3 rounded-xl text-left transition-all flex flex-col gap-2 cursor-pointer ${
                                    isSelected 
                                        ? 'bg-gradient-to-r from-blue-700 to-indigo-700 text-white shadow-md' 
                                        : 'bg-gray-50 text-gray-800 hover:bg-gray-100 border border-gray-200'
                                }`}
                            >
                                <div className="flex items-center justify-between">
                                    <span className="font-black text-sm truncate">{c.name}</span>
                                    {cSumm.activeJobs > 0 ? (
                                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-black ${isSelected ? 'bg-amber-400 text-slate-950' : 'bg-amber-100 text-amber-900 border border-amber-300'}`}>
                                            {cSumm.activeJobs} Active
                                        </span>
                                    ) : (
                                        <span className={`text-[10px] px-1.5 py-0.5 rounded-md font-bold ${isSelected ? 'bg-white/20 text-emerald-200' : 'text-emerald-600 bg-emerald-50'}`}>
                                            Idle
                                        </span>
                                    )}
                                </div>
                                <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                                    <div className={`px-2 py-1 rounded-lg ${isSelected ? 'bg-white/15 text-emerald-200' : 'bg-white text-emerald-700 border border-gray-200'}`}>
                                        <span className="text-[9px] uppercase font-bold block opacity-75">Done</span>
                                        <span className="font-mono font-black">{cSumm.done.toLocaleString()}</span>
                                    </div>
                                    <div className={`px-2 py-1 rounded-lg ${isSelected ? 'bg-white/15 text-amber-200' : 'bg-white text-amber-700 border border-gray-200'}`}>
                                        <span className="text-[9px] uppercase font-bold block opacity-75">Left</span>
                                        <span className="font-mono font-black">{cSumm.left.toLocaleString()}</span>
                                    </div>
                                </div>
                            </button>
                        );
                    })}
                </div>
            )}

            {/* Right: Order List */}
            <div className="flex-1 w-full bg-white rounded-xl shadow-sm border border-gray-200 flex flex-col">
                <div className="p-4 bg-gray-50 border-b border-gray-200 flex flex-col gap-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                            <h3 className="font-black text-xl text-gray-800">
                                {userRole === 'CUTTER' ? 'My Assigned Cuts' : `Assigned Orders: ${activeCutterSummary.name || 'Floor'}`}
                            </h3>
                            <p className="text-xs text-gray-500 mt-0.5">
                                Execute cuts or edit completed cuttings to update Making Station stock
                            </p>
                        </div>
                        <div className="flex bg-gray-200/90 p-1 rounded-xl self-start sm:self-auto gap-1 border border-gray-300">
                            <button
                                type="button"
                                onClick={() => setStatusFilter('ACTIVE')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                                    statusFilter === 'ACTIVE'
                                        ? 'bg-white text-blue-700 shadow-sm'
                                        : 'text-gray-600 hover:text-gray-900'
                                }`}
                            >
                                <span>Active Cuts</span>
                                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono font-black ${
                                    statusFilter === 'ACTIVE' ? 'bg-blue-100 text-blue-800' : 'bg-gray-300 text-gray-700'
                                }`}>
                                    {activeOrders.length}
                                </span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setStatusFilter('COMPLETED')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                                    statusFilter === 'COMPLETED'
                                        ? 'bg-white text-green-700 shadow-sm'
                                        : 'text-gray-600 hover:text-gray-900'
                                }`}
                            >
                                <span>Completed Cuts</span>
                                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono font-black ${
                                    statusFilter === 'COMPLETED' ? 'bg-green-100 text-green-800' : 'bg-gray-300 text-gray-700'
                                }`}>
                                    {completedOrders.length}
                                </span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setStatusFilter('ALL')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                                    statusFilter === 'ALL'
                                        ? 'bg-white text-gray-900 shadow-sm'
                                        : 'text-gray-600 hover:text-gray-900'
                                }`}
                            >
                                <span>All</span>
                                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono font-black ${
                                    statusFilter === 'ALL' ? 'bg-gray-200 text-gray-800' : 'bg-gray-300 text-gray-700'
                                }`}>
                                    {cutterOrders.length}
                                </span>
                            </button>
                        </div>
                    </div>

                    {/* Prominent Cutter Metric Box: Total Done & Total Left */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-white p-3.5 rounded-2xl border border-gray-200 shadow-xs">
                        <div className="flex items-center gap-3 p-3 rounded-xl bg-gradient-to-br from-emerald-50 to-green-50 border border-emerald-200">
                            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-black shrink-0 shadow-xs text-lg">
                                ✓
                            </div>
                            <div>
                                <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wide block">Total Cutting Done</span>
                                <span className="text-2xl font-black font-mono text-emerald-900 leading-tight">
                                    {activeCutterSummary.done.toLocaleString()} <span className="text-xs font-sans font-bold text-emerald-700">pcs</span>
                                </span>
                            </div>
                        </div>

                        <div className="flex items-center gap-3 p-3 rounded-xl bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-200">
                            <div className="w-10 h-10 rounded-xl bg-amber-600 text-white flex items-center justify-center font-black shrink-0 shadow-xs text-lg">
                                ⏳
                            </div>
                            <div>
                                <span className="text-[11px] font-bold text-amber-800 uppercase tracking-wide block">Total Cutting Left</span>
                                <span className="text-2xl font-black font-mono text-amber-900 leading-tight">
                                    {activeCutterSummary.left.toLocaleString()} <span className="text-xs font-sans font-bold text-amber-700">pcs</span>
                                </span>
                            </div>
                        </div>

                        <div className="flex items-center gap-3 p-3 rounded-xl bg-gradient-to-br from-indigo-50 to-blue-50 border border-indigo-200">
                            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-black shrink-0 shadow-xs text-lg">
                                📋
                            </div>
                            <div>
                                <span className="text-[11px] font-bold text-indigo-800 uppercase tracking-wide block">Active Cutting Jobs</span>
                                <span className="text-2xl font-black font-mono text-indigo-900 leading-tight">
                                    {activeCutterSummary.activeJobs} <span className="text-xs font-sans font-bold text-indigo-700">jobs</span>
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
                <div className="p-4 space-y-6 bg-gray-50/30">
                    {filteredOrders.length === 0 ? (
                        <div className="py-16 flex flex-col items-center justify-center text-gray-400">
                            <Check className="mb-4 w-16 h-16 opacity-20"/>
                            <p className="text-xl font-bold">
                                {statusFilter === 'ACTIVE' ? 'No Active Cutting Orders' : statusFilter === 'COMPLETED' ? 'No Completed Orders' : 'No Orders Found'}
                            </p>
                            <p className="text-xs text-gray-400 mt-1">
                                {statusFilter === 'ACTIVE' && completedOrders.length > 0 && 'Switch to "Completed Cuts" above to review finished orders.'}
                            </p>
                        </div>
                    ) : (
                        groupedOrdersByDate.map(group => (
                            <div key={group.dateKey} className="space-y-4">
                                {/* Date Category Banner */}
                                <div className="flex items-center justify-between bg-slate-100/90 border border-slate-300/80 px-4 py-2.5 rounded-xl text-slate-800 shadow-2xs">
                                    <div className="flex items-center gap-2">
                                        <span className="text-base">📅</span>
                                        <span className="font-black text-sm tracking-tight text-slate-900">{group.dateLabel}</span>
                                        <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-700 font-bold font-mono">
                                            {group.orders.length} {group.orders.length === 1 ? 'Order' : 'Orders'}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-3 text-xs font-bold">
                                        <span className="text-emerald-700">Done: <span className="font-mono font-black">{group.totalDone.toLocaleString()}</span></span>
                                        <span className="text-amber-700">Left: <span className="font-mono font-black">{group.totalLeft.toLocaleString()}</span></span>
                                    </div>
                                </div>

                                <div className="space-y-4">
                                    {group.orders.filter(Boolean).map(order => {
                                        const outputs = order.outputs || [{ productId: order.productId!, productName: order.productName!, plannedQuantity: order.plannedQuantity!, completedQuantity: order.completedQuantity! }];
                                        
                                        const foundPaper = (paperStock || []).find(p => `${p.size} ${p.colour} ${p.gsm}` === order.paperType || (order.paperType && order.paperType.includes(p.size) && order.paperType.includes(p.colour)));
                                        const displayUnit = order.paperUnit || foundPaper?.unit || '--';
                                        return (
                                            <div key={order.id} className="bg-white border-2 border-gray-200 rounded-2xl shadow-sm overflow-hidden">
                                    <div className="bg-gray-100 p-4 border-b border-gray-200 grid grid-cols-5 items-center gap-4">
                                        <div className="col-span-1">
                                            <div className="font-bold text-gray-500 text-xs uppercase mb-1">PAPER SOURCE</div>
                                            <div className="font-black text-lg text-gray-800 flex items-center gap-2">
    {order.paperType || 'Standard Source'}
    {(order.orderType === 'SPECIAL' || Boolean(order.paperType && order.paperType.toLowerCase().includes('sticker')) || outputs.some(o => o.outputType === 'SPECIAL' || Boolean(o.productName && o.productName.toLowerCase().includes('sticker')))) && (
        <span className="bg-purple-700 text-white px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider inline-flex items-center gap-1 shadow-xs">
            🏷️ STICKER CUTTING
        </span>
    )}
</div>
                                        </div>
                                        <div className="col-span-1 border-l border-gray-200 pl-4 flex items-center justify-end gap-2">
                                            <button 
                                                type="button"
                                                onClick={() => {
                                                    setOrderToEdit(order);
                                                    setEditOrderWorkerId(order.assignedTo);
                                                    const curReams = order.paperReams !== undefined ? order.paperReams : ((order.paperQuantity || 0) / 500);
                                                    setEditOrderReams(String(curReams));
                                                    const initialOutputs = (order.outputs || []).map(o => ({
                                                        ...o,
                                                        completedQuantity: o.completedQuantity !== undefined ? o.completedQuantity : (order.status === 'COMPLETED' ? o.plannedQuantity : 0)
                                                    }));
                                                    setEditOrderOutputs(JSON.parse(JSON.stringify(initialOutputs)));
                                                }} 
                                                className="text-blue-600 hover:bg-blue-50 px-2.5 py-1.5 rounded-lg inline-flex items-center gap-1 font-bold text-xs border border-blue-200 bg-white shadow-sm"
                                                title="Edit Cutting Order"
                                            >
                                                <Pencil size={14}/> Edit
                                            </button>
                                            <button 
                                                type="button"
                                                onClick={() => setOrderToDelete(order)} 
                                                className="text-red-500 hover:bg-red-50 px-2.5 py-1.5 rounded-lg inline-flex items-center gap-1 font-bold text-xs border border-red-200 bg-white shadow-sm"
                                                title="Delete Cutting Order"
                                            >
                                                <Trash size={14}/> Delete
                                            </button>
                                        </div>
                                        <div className="text-center border-l border-r border-gray-200">
                                            <div className="font-bold text-gray-500 text-xs uppercase mb-1">UNIT</div>
                                            <div className="font-black font-mono text-2xl text-purple-600">{displayUnit}</div>
                                        </div>
                                        <div className="text-center border-r border-gray-200">
                                            <div className="font-bold text-gray-500 text-xs uppercase mb-1">REAMS</div>
                                            <div className="font-black font-mono text-2xl text-indigo-600">{(order.paperQuantity || 0) / 500}</div>
                                        </div>
                                        <div className="text-center">
                                            <div className="font-bold text-gray-500 text-xs uppercase mb-1">SHEETS PULLED</div>
                                            <div className="font-black font-mono text-2xl text-blue-600">{order.paperQuantity || 'N/A'}</div>
                                        </div>
                                    </div>
                                    
                                    <div className="p-2 space-y-2">
                                        {outputs.map(out => {
                                            const remaining = out.plannedQuantity - (out.completedQuantity || 0);
                                            const isComplete = remaining <= 0;

                                            return (
                                                <div key={out.productId} className={`p-4 rounded-xl border flex flex-col md:flex-row justify-between items-center gap-4 transition-all ${isComplete ? 'bg-green-50 border-green-200' : 'bg-white border-gray-100 hover:border-blue-200'}`}>
                                                    <div className="flex-1">
                                                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                                                            {(out.outputType === 'SPECIAL' || Boolean(out.productName && out.productName.toLowerCase().includes('sticker')) || (out.productId && out.productId.includes('STICKER')) || ((products || []).find(p => p.id === out.productId)?.category === 'Sticker')) && (
                                                                <span className="inline-flex items-center gap-1 bg-gradient-to-r from-purple-700 to-indigo-700 text-white text-xs font-black px-2.5 py-0.5 rounded-full border border-purple-400 shadow-sm uppercase tracking-wide">
                                                                    🏷️ STICKER CUTTING
                                                                </span>
                                                            )}
                                                            {(out.isWindow || Boolean(out.productName && out.productName.toLowerCase().includes('window')) || (out.productId && out.productId.includes('WINDOW')) || ((products || []).find(p => p.id === out.productId)?.isWindow)) && (
                                                                <span className="inline-flex items-center gap-1 bg-gradient-to-r from-sky-600 to-blue-600 text-white text-xs font-black px-2.5 py-0.5 rounded-full border border-sky-400 shadow-sm uppercase tracking-wide">
                                                                    🪟 WINDOW CUTTING (Window Punched)
                                                                </span>
                                                            )}
                                                        </div>
                                                        <h4 className="font-black text-xl text-gray-800 leading-tight">{out.productName || (products || []).find(p => p.id === out.productId)?.name || out.productId}</h4>
                                                        
                                                        {/* BIG PROMINENT UPS (CUTTINGS PER SHEET) */}
                                                        <div className="mt-2 flex items-center gap-2 flex-wrap">
                                                            {order.paperQuantity && order.paperQuantity > 0 ? (
                                                                <div className="inline-flex items-center gap-2.5 bg-gradient-to-r from-amber-400 via-amber-300 to-amber-400 text-amber-950 font-black px-3.5 py-1.5 rounded-xl border-2 border-amber-500 shadow-sm">
                                                                    <span className="text-[11px] uppercase tracking-wider text-amber-950 font-black">
                                                                        ⚡ UPS (CUTTINGS PER SHEET):
                                                                    </span>
                                                                    <span className="text-2xl font-mono font-black text-amber-950">
                                                                        {Math.round(out.plannedQuantity / order.paperQuantity)}
                                                                    </span>
                                                                </div>
                                                            ) : (
                                                                <span className="text-xs font-bold text-gray-400 bg-gray-100 px-2 py-1 rounded">UPS: N/A</span>
                                                            )}
                                                        </div>

                                                        {(out.completedQuantity || 0) > 0 && (
                                                            <div className="mt-2 text-xs font-bold text-orange-600 bg-orange-100 px-2.5 py-1 rounded-lg inline-block border border-orange-200">
                                                                Partial Completed: {out.completedQuantity} Envelopes
                                                            </div>
                                                        )}
                                                    </div>
                                                    
                                                    {!isComplete && (
                                                        <div className="text-right px-6 border-l border-r border-gray-100">
                                                            <div className="text-xs font-bold text-gray-400 uppercase">Remaining Env.</div>
                                                            <div className="text-3xl font-black font-mono text-blue-600">{remaining}</div>
                                                        </div>
                                                    )}

                                                    <div className="flex items-center gap-3 w-72 justify-end">
                                                        {isComplete ? (
                                                            <div className="flex items-center gap-2">
                                                                <div className="px-3 py-2 bg-green-100 text-green-700 font-bold rounded-lg flex items-center gap-1.5 text-sm">
                                                                    <CheckCircle2 size={16}/> DONE ({out.completedQuantity !== undefined ? out.completedQuantity : out.plannedQuantity})
                                                                </div>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        setAdjustModal({
                                                                            orderId: order.id,
                                                                            outputId: out.productId,
                                                                            productName: out.productName || out.productId,
                                                                            paperType: order.paperType || '',
                                                                            paperSheets: order.paperQuantity || 0,
                                                                            plannedQty: out.plannedQuantity,
                                                                            currentCompletedQty: out.completedQuantity !== undefined ? out.completedQuantity : out.plannedQuantity
                                                                        });
                                                                        setNewCompletedInput(String(out.completedQuantity !== undefined ? out.completedQuantity : out.plannedQuantity));
                                                                    }}
                                                                    className="px-3 py-2 bg-blue-50 text-blue-700 hover:bg-blue-100 font-bold rounded-lg border border-blue-200 text-xs flex items-center gap-1.5 transition-colors shadow-xs"
                                                                    title="Edit recorded cuttings (updates Making Station stock)"
                                                                >
                                                                    <Pencil size={13}/> Edit Cut
                                                                </button>
                                                            </div>
                                                        ) : (
                                                            <>
                                                                {(out.completedQuantity || 0) > 0 && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            setAdjustModal({
                                                                                orderId: order.id,
                                                                                outputId: out.productId,
                                                                                productName: out.productName || out.productId,
                                                                                paperType: order.paperType || '',
                                                                                paperSheets: order.paperQuantity || 0,
                                                                                plannedQty: out.plannedQuantity,
                                                                                currentCompletedQty: out.completedQuantity || 0
                                                                            });
                                                                            setNewCompletedInput(String(out.completedQuantity || 0));
                                                                        }}
                                                                        className="px-2.5 py-3 bg-blue-50 text-blue-700 hover:bg-blue-100 font-bold rounded-xl border border-blue-200 text-xs flex items-center gap-1 transition-colors"
                                                                        title="Edit recorded completed cuttings"
                                                                    >
                                                                        <Pencil size={13}/> Edit Cut
                                                                    </button>
                                                                )}
                                                                <button 
                                                                    onClick={() => { 
                                                                        const totalReams = order.paperReams !== undefined ? order.paperReams : ((order.paperQuantity || 0) / 500);
                                                                        const totalSheets = order.paperQuantity || (totalReams * 500);
                                                                        const ups = totalSheets > 0 ? Math.max(1, Math.round(out.plannedQuantity / totalSheets)) : 2;
                                                                        
                                                                        setPartialModal({
                                                                            orderId: order.id,
                                                                            outputId: out.productId,
                                                                            productName: out.productName || out.productId,
                                                                            paperType: order.paperType || 'Standard',
                                                                            totalPaperReams: totalReams,
                                                                            totalPaperSheets: totalSheets,
                                                                            ups,
                                                                            plannedQty: out.plannedQuantity,
                                                                            completedQty: out.completedQuantity || 0,
                                                                            assignedCutterId: order.assignedTo || activeCutterId
                                                                        });
                                                                        setPartialMode('REAMS');
                                                                        setPartialReamsInput('');
                                                                        setPartialPiecesInput('');
                                                                        setPartialCutterId(order.assignedTo || activeCutterId);
                                                                    }}
                                                                    className="px-3.5 py-3 bg-yellow-100 text-yellow-800 font-bold rounded-xl hover:bg-yellow-200 text-sm flex items-center gap-1.5 shadow-xs transition cursor-pointer"
                                                                >
                                                                    <span>✂️</span> Partial Cut
                                                                </button>
                                                                <button 
                                                                    disabled={completingId === `${order.id}-${out.productId}`}
                                                                    onClick={() => {
                                                                        const targetId = out.productId && !out.productId.startsWith('PROD-UNKNOWN') 
                                                                            ? out.productId 
                                                                            : (out.productName || out.productId || '9x6 120 White');
                                                                        handleComplete(order.id, targetId, out.plannedQuantity, out.completedQuantity || 0);
                                                                    }}
                                                                    className="px-4 py-3 bg-green-600 disabled:opacity-50 text-white font-black rounded-xl hover:bg-green-700 shadow flex items-center gap-1.5 text-sm transition-all"
                                                                >
                                                                    {completingId === `${order.id}-${out.productId}` ? (
                                                                        <Loader2 className="animate-spin" size={18} />
                                                                    ) : (
                                                                        <CheckCircle2 size={18} />
                                                                    )}
                                                                    FINISH
                                                                </button>
                                                            </>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            );
                        })}
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>

            {/* DELETE CONFIRMATION MODAL */}
            {orderToDelete && (
                <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
                        <div className="flex items-center gap-3 text-red-600">
                            <div className="p-3 bg-red-100 rounded-full">
                                <AlertTriangle size={24} />
                            </div>
                            <div>
                                <h3 className="text-lg font-black text-gray-900">Delete Cutting Order?</h3>
                                <p className="text-xs text-gray-500">This action will cancel the assigned cut.</p>
                            </div>
                        </div>

                        <div className="p-4 bg-gray-50 rounded-xl space-y-2 text-sm border border-gray-200">
                            <div className="flex justify-between">
                                <span className="text-gray-500 font-bold">Paper Source:</span>
                                <span className="font-black text-gray-800">{orderToDelete.paperType || 'Standard'}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-gray-500 font-bold">Reams to Refund:</span>
                                <span className="font-black text-indigo-600 font-mono text-base">
                                    {orderToDelete.paperReams !== undefined ? orderToDelete.paperReams : ((orderToDelete.paperQuantity || 0) / 500)} Reams
                                </span>
                            </div>
                            <p className="text-xs text-green-700 bg-green-50 p-2 rounded border border-green-200 font-medium">
                                ✓ The deducted paper will be automatically credited back to your paper stock.
                            </p>
                        </div>

                        <div className="flex gap-3 justify-end pt-2">
                            <button
                                type="button"
                                onClick={() => setOrderToDelete(null)}
                                className="px-4 py-2.5 rounded-xl border border-gray-300 text-gray-700 font-bold hover:bg-gray-100"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={async () => {
                                    await InventoryService.deleteCuttingOrder(orderToDelete.id);
                                    setOrderToDelete(null);
                                    onRefresh();
                                }}
                                className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-black shadow flex items-center gap-2"
                            >
                                <Trash size={16}/> Delete & Refund
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* EDIT ASSIGNED CUTTING ORDER MODAL */}
            {orderToEdit && (
                <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[90vh] flex flex-col">
                        <div className="flex justify-between items-center border-b pb-3">
                            <div className="flex items-center gap-2">
                                <Pencil className="text-blue-600" size={20} />
                                <h3 className="text-lg font-black text-gray-900">Edit Assigned Cutting Order</h3>
                            </div>
                            <button 
                                type="button" 
                                onClick={() => setOrderToEdit(null)}
                                className="p-1 hover:bg-gray-100 rounded-full"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto space-y-4 pr-1">
                            <div>
                                <label className="text-xs font-bold text-gray-500 uppercase block mb-1">Assigned Cutter / Worker</label>
                                <select 
                                    className="w-full p-3 border-2 border-gray-300 rounded-xl font-bold bg-white text-gray-800"
                                    value={editOrderWorkerId}
                                    onChange={e => setEditOrderWorkerId(e.target.value)}
                                >
                                    {(cutters || []).map(c => (
                                        <option key={c.id} value={c.id}>{c.name}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl">
                                <div className="text-xs font-bold text-blue-700 uppercase mb-1">Paper Source</div>
                                <div className="font-black text-gray-900">{orderToEdit.paperType || 'Standard'}</div>
                            </div>

                            <div>
                                <label className="text-xs font-bold text-gray-500 uppercase block mb-1">Paper Reams Pulled</label>
                                <div className="flex items-center gap-3">
                                    <input 
                                        type="number" 
                                        step="0.1" 
                                        className="w-32 p-3 border-2 border-gray-300 rounded-xl font-mono font-black text-lg"
                                        value={editOrderReams}
                                        onChange={e => setEditOrderReams(e.target.value)}
                                    />
                                    <span className="text-sm font-bold text-gray-500">
                                        = {Math.round((parseFloat(editOrderReams) || 0) * 500)} Sheets
                                    </span>
                                </div>
                                <p className="text-xs text-gray-500 mt-1">
                                    Paper inventory will automatically adjust by the difference upon saving.
                                </p>
                            </div>

                            <div>
                                <div className="flex justify-between items-center mb-2">
                                    <label className="text-xs font-bold text-gray-500 uppercase block">
                                        Planned & Completed Outputs ({editOrderOutputs.length})
                                    </label>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const candidate = (products || []).find(p => !editOrderOutputs.some(o => o.productId === p.id)) || (products || [])[0];
                                            const newSize = candidate ? (candidate.size || getDisplaySize(candidate) || '9x4') : '9x4';
                                            const isSticker = candidate ? (candidate.category === 'Sticker' || candidate.isSpecialProduct) : false;
                                            const isWin = candidate ? Boolean(candidate.isWindow || candidate.category === 'Window Envelope' || candidate.name.toLowerCase().includes('window')) : false;
                                            
                                            const newOutput: CuttingOutput = {
                                                productId: candidate?.id || `PROD-${Date.now()}`,
                                                productName: candidate?.name || `${newSize} Envelope`,
                                                size: newSize,
                                                plannedQuantity: 500,
                                                completedQuantity: 0,
                                                outputType: isSticker ? 'SPECIAL' : 'NORMAL',
                                                isWindow: isWin
                                            };
                                            setEditOrderOutputs([...editOrderOutputs, newOutput]);
                                        }}
                                        className="inline-flex items-center gap-1.5 px-3 py-1 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-black text-xs rounded-lg border border-indigo-200 transition shadow-xs"
                                    >
                                        <Plus size={14} /> Add Another Size
                                    </button>
                                </div>
                                <div className="space-y-4">
                                    {editOrderOutputs.map((out, idx) => (
                                        <div key={idx} className={`p-4 rounded-xl border-2 transition-all space-y-3 ${out.isWindow ? 'bg-sky-50/70 border-sky-300' : 'bg-gray-50 border-gray-200'}`}>
                                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-200 pb-2">
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    <span className="text-xs font-black text-gray-500 uppercase">
                                                        #{idx + 1}
                                                    </span>
                                                    <input 
                                                        type="text"
                                                        placeholder="Size (e.g. 9x4)"
                                                        value={out.size || ''}
                                                        onChange={e => {
                                                            const updated = [...editOrderOutputs];
                                                            updated[idx].size = e.target.value;
                                                            setEditOrderOutputs(updated);
                                                        }}
                                                        className="font-mono text-xs font-black px-2 py-0.5 bg-white border border-gray-300 text-gray-800 rounded w-24 outline-none focus:border-indigo-500"
                                                    />
                                                    {out.outputType === 'SPECIAL' && (
                                                        <span className="text-white bg-purple-700 font-black px-2 py-0.5 rounded-full text-[10px] uppercase">
                                                            🏷️ Sticker
                                                        </span>
                                                    )}
                                                    {out.isWindow && (
                                                        <span className="text-white bg-sky-600 font-black px-2 py-0.5 rounded-full text-[10px] uppercase">
                                                            🪟 Window
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="flex items-center gap-3">
                                                    <label className="flex items-center gap-1.5 cursor-pointer text-xs font-bold text-sky-900 select-none">
                                                        <input 
                                                            type="checkbox"
                                                            checked={Boolean(out.isWindow)}
                                                            onChange={e => {
                                                                const isWin = e.target.checked;
                                                                const updated = [...editOrderOutputs];
                                                                updated[idx].isWindow = isWin;
                                                                if (isWin) {
                                                                    const matchWin = (products || []).find(p => (p.isWindow || p.name.toLowerCase().includes('window')) && (p.size === out.size || getDisplaySize(p) === out.size));
                                                                    if (matchWin) {
                                                                        updated[idx].productId = matchWin.id;
                                                                        updated[idx].productName = matchWin.name;
                                                                    }
                                                                }
                                                                setEditOrderOutputs(updated);
                                                            }}
                                                            className="w-4 h-4 rounded text-sky-600 focus:ring-sky-500 cursor-pointer"
                                                        />
                                                        <span>Window Punch</span>
                                                    </label>
                                                    {editOrderOutputs.length > 1 && (
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                if (confirm(`Remove size #${idx + 1} (${out.size || out.productName}) from this cutting order?`)) {
                                                                    setEditOrderOutputs(editOrderOutputs.filter((_, i) => i !== idx));
                                                                }
                                                            }}
                                                            className="text-red-500 hover:text-red-700 p-1 hover:bg-red-50 rounded"
                                                            title="Remove this size"
                                                        >
                                                            <Trash size={15} />
                                                        </button>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Product Mapping Dropdown */}
                                            <div>
                                                <label className="text-[11px] font-bold text-gray-500 uppercase block mb-1">Mapped Envelope Product</label>
                                                <ProductMappingDropdown 
                                                    products={products}
                                                    selectedProductId={out.productId || ''}
                                                    targetSize={out.size}
                                                    outputType={out.outputType}
                                                    isWindow={out.isWindow}
                                                    onSelect={(selectedProd) => {
                                                        const updated = [...editOrderOutputs];
                                                        if (selectedProd) {
                                                            updated[idx].productId = selectedProd.id;
                                                            updated[idx].productName = selectedProd.name;
                                                            if (selectedProd.size) updated[idx].size = selectedProd.size;
                                                            updated[idx].isWindow = Boolean(selectedProd.isWindow || selectedProd.category === 'Window Envelope' || selectedProd.name.toLowerCase().includes('window'));
                                                            updated[idx].outputType = (selectedProd.category === 'Sticker' || selectedProd.isSpecialProduct) ? 'SPECIAL' : 'NORMAL';
                                                        }
                                                        setEditOrderOutputs(updated);
                                                    }}
                                                />
                                            </div>

                                            <div className="flex items-center gap-3 pt-1">
                                                <div className="flex-1">
                                                    <div className="flex justify-between items-center mb-0.5">
                                                        <label className="text-[10px] font-bold text-gray-500 uppercase">Planned Envelopes</label>
                                                        {orderToEdit.paperQuantity && orderToEdit.paperQuantity > 0 && (
                                                            <span className="text-[10px] font-black text-amber-800 bg-amber-100 px-1.5 py-0.2 rounded border border-amber-300">
                                                                {Math.round(out.plannedQuantity / orderToEdit.paperQuantity)} UPS
                                                            </span>
                                                        )}
                                                    </div>
                                                    <input 
                                                        type="number"
                                                        className="w-full p-2.5 border border-gray-300 rounded-lg font-mono font-bold text-sm bg-white"
                                                        value={out.plannedQuantity}
                                                        onChange={e => {
                                                            const updated = [...editOrderOutputs];
                                                            const newPlanned = parseInt(e.target.value) || 0;
                                                            const oldPlanned = updated[idx].plannedQuantity;
                                                            const currentCompleted = updated[idx].completedQuantity !== undefined ? updated[idx].completedQuantity : 0;
                                                            
                                                            updated[idx].plannedQuantity = newPlanned;
                                                            if (currentCompleted === oldPlanned || currentCompleted > newPlanned) {
                                                                updated[idx].completedQuantity = newPlanned;
                                                            }
                                                            setEditOrderOutputs(updated);
                                                        }}
                                                    />
                                                </div>
                                                <div className="flex-1">
                                                    <label className="text-[10px] font-bold text-blue-600 uppercase block mb-0.5">Completed Cuts</label>
                                                    <input 
                                                        type="number"
                                                        className="w-full p-2.5 border-2 border-blue-300 rounded-lg font-mono font-black text-sm bg-blue-50 text-blue-900"
                                                        value={out.completedQuantity !== undefined ? out.completedQuantity : 0}
                                                        onChange={e => {
                                                            const updated = [...editOrderOutputs];
                                                            updated[idx].completedQuantity = parseInt(e.target.value) || 0;
                                                            setEditOrderOutputs(updated);
                                                        }}
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                <button
                                    type="button"
                                    onClick={() => {
                                        const candidate = (products || []).find(p => !editOrderOutputs.some(o => o.productId === p.id)) || (products || [])[0];
                                        const newSize = candidate ? (candidate.size || getDisplaySize(candidate) || '9x4') : '9x4';
                                        const isSticker = candidate ? (candidate.category === 'Sticker' || candidate.isSpecialProduct) : false;
                                        const isWin = candidate ? Boolean(candidate.isWindow || candidate.category === 'Window Envelope' || candidate.name.toLowerCase().includes('window')) : false;
                                        
                                        const newOutput: CuttingOutput = {
                                            productId: candidate?.id || `PROD-${Date.now()}`,
                                            productName: candidate?.name || `${newSize} Envelope`,
                                            size: newSize,
                                            plannedQuantity: 500,
                                            completedQuantity: 0,
                                            outputType: isSticker ? 'SPECIAL' : 'NORMAL',
                                            isWindow: isWin
                                        };
                                        setEditOrderOutputs([...editOrderOutputs, newOutput]);
                                    }}
                                    className="w-full mt-3 py-3 border-2 border-dashed border-indigo-300 hover:border-indigo-500 bg-indigo-50/50 hover:bg-indigo-50 text-indigo-700 font-black text-sm rounded-xl flex items-center justify-center gap-2 transition cursor-pointer"
                                >
                                    <Plus size={18} /> Add Another Size to this Order
                                </button>

                                <p className="text-xs text-gray-500 mt-2">
                                    * Changing completed cuts and mapping will immediately synchronize with the Making Station stock and Box requirements.
                                </p>
                            </div>
                        </div>

                        <div className="flex gap-3 justify-end pt-3 border-t">
                            <button
                                type="button"
                                onClick={() => setOrderToEdit(null)}
                                className="px-4 py-2.5 rounded-xl border border-gray-300 text-gray-700 font-bold hover:bg-gray-100"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={async () => {
                                    const newReams = parseFloat(editOrderReams) || 0;
                                    const newSheets = Math.round(newReams * 500);
                                    const updated: CuttingOrder = {
                                        ...orderToEdit,
                                        assignedTo: editOrderWorkerId,
                                        paperReams: newReams,
                                        paperQuantity: newSheets,
                                        outputs: editOrderOutputs
                                    };
                                    await InventoryService.updateCuttingOrder(updated);
                                    setOrderToEdit(null);
                                    window.dispatchEvent(new Event('storage-update'));
                                    onRefresh();
                                }}
                                className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black shadow"
                            >
                                Save Changes
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Quick Adjust Completed Cut Modal */}
            {adjustModal && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in duration-150">
                        <div className="flex justify-between items-start border-b pb-4">
                            <div>
                                <h3 className="font-black text-xl text-gray-900 flex items-center gap-2">
                                    <Pencil className="text-blue-600" size={20}/> Edit Completed Cut
                                </h3>
                                <p className="text-xs text-gray-500 mt-1">
                                    Correct mistake in cut quantity. Directly updates cuttings stock in the Making Station.
                                </p>
                            </div>
                            <button 
                                onClick={() => setAdjustModal(null)}
                                className="p-1 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100"
                            >
                                <X size={20}/>
                            </button>
                        </div>

                        <div className="p-4 bg-gray-50 rounded-xl space-y-2 border border-gray-200">
                            <div className="flex justify-between items-center text-sm">
                                <span className="font-bold text-gray-500 uppercase text-xs">Product:</span>
                                <span className="font-black text-gray-900 text-right">{adjustModal.productName}</span>
                            </div>
                            <div className="flex justify-between items-center text-sm">
                                <span className="font-bold text-gray-500 uppercase text-xs">Paper Source:</span>
                                <span className="font-bold text-gray-700">{adjustModal.paperType || 'Standard'}</span>
                            </div>
                            <div className="flex justify-between items-center text-sm">
                                <span className="font-bold text-gray-500 uppercase text-xs">Planned Total:</span>
                                <span className="font-mono font-bold text-gray-700">{adjustModal.plannedQty} Envelopes</span>
                            </div>
                            <div className="flex justify-between items-center text-sm pt-2 border-t border-gray-200">
                                <span className="font-bold text-gray-500 uppercase text-xs">Current Cut Recorded:</span>
                                <span className="font-mono font-black text-blue-700 text-base">{adjustModal.currentCompletedQty} Envelopes</span>
                            </div>
                        </div>

                        <div>
                            <label className="text-xs font-black text-gray-700 uppercase block mb-1.5">
                                Correct Actual Envelopes Cut:
                            </label>
                            <div className="flex gap-2 items-center">
                                <input
                                    type="number"
                                    min="0"
                                    className="flex-1 p-3 border-2 border-blue-400 rounded-xl font-mono font-black text-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    value={newCompletedInput}
                                    onChange={e => setNewCompletedInput(e.target.value)}
                                    autoFocus
                                />
                                {adjustModal.paperSheets > 0 && (
                                    <div className="flex gap-1">
                                        {[1, 2, 3, 4].map(ups => (
                                            <button
                                                key={ups}
                                                type="button"
                                                onClick={() => setNewCompletedInput(String(adjustModal.paperSheets * ups))}
                                                className="px-2.5 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold border border-gray-300"
                                                title={`Set to ${ups} cuttings per sheet (${adjustModal.paperSheets * ups} total)`}
                                            >
                                                {ups} UPS
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                            {/* Stock difference indicator */}
                            {(() => {
                                const parsedNew = parseInt(newCompletedInput);
                                if (isNaN(parsedNew)) return null;
                                const diff = parsedNew - adjustModal.currentCompletedQty;
                                return (
                                    <div className={`mt-2 p-3 rounded-xl text-xs font-bold flex items-center justify-between ${
                                        diff === 0 
                                            ? 'bg-gray-100 text-gray-600' 
                                            : diff > 0 
                                                ? 'bg-green-50 text-green-800 border border-green-200' 
                                                : 'bg-amber-50 text-amber-800 border border-amber-200'
                                    }`}>
                                        <span>Making Station Stock Adjustment:</span>
                                        <span className="font-mono font-black text-sm">
                                            {diff > 0 ? `+${diff}` : diff} Envelopes
                                        </span>
                                    </div>
                                );
                            })()}
                        </div>

                        <div className="flex gap-3 justify-end pt-3 border-t">
                            <button
                                type="button"
                                onClick={() => setAdjustModal(null)}
                                className="px-4 py-2.5 rounded-xl border border-gray-300 text-gray-700 font-bold hover:bg-gray-100"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={async () => {
                                    const parsedNew = parseInt(newCompletedInput);
                                    if (isNaN(parsedNew) || parsedNew < 0) {
                                        alert('Please enter a valid positive quantity.');
                                        return;
                                    }
                                    try {
                                        await InventoryService.adjustCuttingOutputCompleted(
                                            adjustModal.orderId,
                                            adjustModal.outputId,
                                            parsedNew,
                                            'User correction in Cutting Station'
                                        );
                                        setAdjustModal(null);
                                        window.dispatchEvent(new Event('storage-update'));
                                        onRefresh();
                                    } catch (err: any) {
                                        console.error('Failed to adjust cutting output:', err);
                                        alert('Error adjusting cutting output: ' + (err?.message || 'Unknown error'));
                                    }
                                }}
                                className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black shadow"
                            >
                                Save & Update Stock
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* PARTIAL CUT RECORDING MODAL (REAMS & PIECES) */}
            {partialModal && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
                    <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4">
                        <div className="flex justify-between items-center border-b border-gray-100 pb-3">
                            <div className="flex items-center gap-2.5">
                                <div className="p-2 bg-yellow-100 text-yellow-800 rounded-xl">
                                    <Scissors size={20} />
                                </div>
                                <div>
                                    <h3 className="font-black text-lg text-gray-900">Record Partial Cut</h3>
                                    <p className="text-xs text-gray-500">Log partial completion using Reams or Pieces</p>
                                </div>
                            </div>
                            <button 
                                onClick={() => setPartialModal(null)}
                                className="p-1 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        {/* Order & Product Summary Card */}
                        <div className="p-4 bg-gray-50 rounded-2xl border border-gray-200 space-y-2 text-xs">
                            <div className="flex justify-between items-center">
                                <span className="font-bold text-gray-500 uppercase">Product:</span>
                                <span className="font-black text-gray-900 text-sm">{partialModal.productName}</span>
                            </div>
                            <div className="flex justify-between items-center">
                                <span className="font-bold text-gray-500 uppercase">Paper Source:</span>
                                <span className="font-bold text-gray-800">{partialModal.paperType}</span>
                            </div>
                            <div className="flex justify-between items-center">
                                <span className="font-bold text-gray-500 uppercase">Order Size:</span>
                                <span className="font-mono font-bold text-gray-800">
                                    {partialModal.totalPaperReams} Reams ({partialModal.totalPaperSheets.toLocaleString()} Sheets)
                                </span>
                            </div>
                            <div className="flex justify-between items-center pt-2 border-t border-gray-200">
                                <span className="font-bold text-gray-500 uppercase">Planned Output ({partialModal.ups} UPS):</span>
                                <span className="font-mono font-black text-blue-700 text-sm">
                                    {partialModal.plannedQty.toLocaleString()} Envelopes
                                </span>
                            </div>
                            <div className="flex justify-between items-center">
                                <span className="font-bold text-gray-500 uppercase">Already Cut:</span>
                                <span className="font-mono font-black text-green-700 text-sm">
                                    {partialModal.completedQty.toLocaleString()} Envelopes
                                </span>
                            </div>
                        </div>

                        <form onSubmit={handlePartialSubmit} className="space-y-4">
                            {/* Cutter Master Selector */}
                            <div>
                                <label className="block text-xs font-black uppercase text-gray-700 mb-1">
                                    Cutter Master Performing This Cut:
                                </label>
                                <select
                                    value={partialCutterId}
                                    onChange={e => setPartialCutterId(e.target.value)}
                                    className="w-full p-3 border-2 border-gray-200 rounded-xl font-bold bg-white text-sm focus:border-yellow-500 outline-none"
                                >
                                    {(cutters || []).map(c => (
                                        <option key={c.id} value={c.id}>{c.name} (Cutter)</option>
                                    ))}
                                </select>
                            </div>

                            {/* Mode Selector: Reams vs Pieces */}
                            <div>
                                <label className="block text-xs font-black uppercase text-gray-700 mb-1.5">
                                    Calculation Mode:
                                </label>
                                <div className="flex bg-gray-100 p-1 rounded-xl border border-gray-200">
                                    <button
                                        type="button"
                                        onClick={() => setPartialMode('REAMS')}
                                        className={`flex-1 py-2 rounded-lg font-black text-xs transition cursor-pointer ${
                                            partialMode === 'REAMS' 
                                                ? 'bg-white shadow-sm text-yellow-900 font-black' 
                                                : 'text-gray-600 hover:text-gray-900'
                                        }`}
                                    >
                                        📄 Cut by Reams (Auto Calc Pieces)
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setPartialMode('PIECES')}
                                        className={`flex-1 py-2 rounded-lg font-black text-xs transition cursor-pointer ${
                                            partialMode === 'PIECES' 
                                                ? 'bg-white shadow-sm text-blue-900 font-black' 
                                                : 'text-gray-600 hover:text-gray-900'
                                        }`}
                                    >
                                        ✉️ Cut by Pieces / Envelopes
                                    </button>
                                </div>
                            </div>

                            {/* Input Fields */}
                            {partialMode === 'REAMS' ? (
                                <div className="p-4 bg-yellow-50/70 border-2 border-yellow-300 rounded-2xl space-y-3">
                                    <div>
                                        <div className="flex justify-between items-center mb-1">
                                            <label className="text-xs font-black uppercase text-yellow-950">
                                                Reams Cut (out of {partialModal.totalPaperReams} Reams):
                                            </label>
                                            <span className="text-[11px] font-black text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full">
                                                ⚡ {partialModal.ups} Envelopes per Sheet
                                            </span>
                                        </div>
                                        <input
                                            type="number"
                                            step="0.1"
                                            min="0.1"
                                            max={partialModal.totalPaperReams}
                                            placeholder={`e.g. 10`}
                                            value={partialReamsInput}
                                            onChange={e => {
                                                const rVal = e.target.value;
                                                setPartialReamsInput(rVal);
                                                const r = parseFloat(rVal);
                                                if (!isNaN(r) && r > 0) {
                                                    const pieces = Math.round(r * 500 * partialModal.ups);
                                                    setPartialPiecesInput(String(pieces));
                                                } else {
                                                    setPartialPiecesInput('');
                                                }
                                            }}
                                            className="w-full text-2xl font-mono font-black p-3 bg-white border-2 border-yellow-400 rounded-xl outline-none"
                                            autoFocus
                                        />
                                    </div>

                                    {/* Live Conversion Display */}
                                    <div className="p-3 bg-white rounded-xl border border-yellow-200 flex justify-between items-center text-xs">
                                        <span className="font-bold text-gray-600">Calculated Output:</span>
                                        <span className="font-mono font-black text-amber-950 text-base">
                                            {parseInt(partialPiecesInput || '0').toLocaleString()} Envelopes
                                        </span>
                                    </div>
                                    <p className="text-[11px] text-gray-500 font-medium">
                                        Formula: {partialReamsInput || '0'} Reams × 500 Sheets × {partialModal.ups} UPS = {parseInt(partialPiecesInput || '0').toLocaleString()} pcs
                                    </p>
                                </div>
                            ) : (
                                <div className="p-4 bg-blue-50/70 border-2 border-blue-300 rounded-2xl space-y-3">
                                    <div>
                                        <label className="block text-xs font-black uppercase text-blue-950 mb-1">
                                            Envelopes / Pieces Cut:
                                        </label>
                                        <input
                                            type="number"
                                            min="1"
                                            step="1"
                                            placeholder="e.g. 20000"
                                            value={partialPiecesInput}
                                            onChange={e => {
                                                const pVal = e.target.value;
                                                setPartialPiecesInput(pVal);
                                                const p = parseInt(pVal);
                                                if (!isNaN(p) && p > 0 && partialModal.ups > 0) {
                                                    const reams = parseFloat((p / (500 * partialModal.ups)).toFixed(2));
                                                    setPartialReamsInput(String(reams));
                                                } else {
                                                    setPartialReamsInput('');
                                                }
                                            }}
                                            className="w-full text-2xl font-mono font-black p-3 bg-white border-2 border-blue-400 rounded-xl outline-none"
                                            autoFocus
                                        />
                                    </div>

                                    {/* Live Conversion Display */}
                                    <div className="p-3 bg-white rounded-xl border border-blue-200 flex justify-between items-center text-xs">
                                        <span className="font-bold text-gray-600">Equivalent Reams Used:</span>
                                        <span className="font-mono font-black text-blue-950 text-base">
                                            ≈ {partialReamsInput || '0'} Reams ({((parseFloat(partialReamsInput || '0')) * 500).toLocaleString()} Sheets)
                                        </span>
                                    </div>
                                </div>
                            )}

                            <div className="flex gap-3 justify-end pt-3 border-t border-gray-100">
                                <button
                                    type="button"
                                    onClick={() => setPartialModal(null)}
                                    className="px-4 py-2.5 rounded-xl border border-gray-300 text-gray-700 font-bold text-xs"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="px-6 py-2.5 bg-yellow-500 hover:bg-yellow-600 text-yellow-950 font-black rounded-xl text-xs shadow-md flex items-center gap-1.5"
                                >
                                    <CheckCircle2 size={16} /> Record Partial Cut ({parseInt(partialPiecesInput || '0').toLocaleString()} pcs)
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};
export default CuttingOrders;