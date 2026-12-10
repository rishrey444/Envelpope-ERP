import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
    Product,
    CuttingOrder,
    CuttingOutput,
    CuttingRecipe,
    CuttingRecipeOutput,
    PaperStock,
    PackingOrder,
    Staff
} from '../types';
import { InventoryService } from '../services/inventoryService';
import PaperSwatch from './PaperSwatch';
import { getPaperTheme } from '../utils';
import {
    Sparkles,
    Scissors,
    FileText,
    Download,
    Upload,
    Plus,
    Trash,
    CheckCircle2,
    AlertTriangle,
    Layers,
    Package,
    TrendingUp,
    TrendingDown,
    Search,
    Check,
    X,
    ChevronRight,
    ChevronLeft,
    ClipboardList,
    BarChart3,
    User,
    Pencil
} from 'lucide-react';

interface SmartCuttingPlannerProps {
    mode: 'PLANNER' | 'DATA_LOG';
    products: Product[];
    orders: CuttingOrder[];
    cutters: Staff[];
    paperStock: PaperStock[];
    onRefresh: () => void;
    onLoadIntoPlanForm?: (planData: {
        workerId?: string;
        paperInfo: {
            size: string;
            colour: string;
            gsm: string;
            unit?: string;
            reamsAvailable?: number;
            id?: string;
        };
        reams: string;
        outputs: {
            size: string;
            cuttingsPerSheet: string;
            product: Product | null;
            outputType: 'NORMAL' | 'SPECIAL';
            isWindow?: boolean;
        }[];
    }) => void;
    initialTarget?: {
        size: string;
        colour: string;
        gsm: string;
        quantity: number;
    } | null;
}

const STANDARD_ENVELOPE_SIZES = [
    '10x4.5',
    '11x5',
    '9x4',
    '9x5',
    '12x5',
    '12x6',
    '6x3.5',
    '6.5x4',
    '7x4',
    '7x5',
    '9x6',
    '10x8',
    '11x8',
    '12x10',
    '14x10',
    '16x12',
    '18x14'
];

const STANDARD_PAPER_SIZES = [
    '23x36',
    '20x30',
    '22x28',
    '18x23',
    '20x26',
    '25x36',
    '30x40'
];

const STANDARD_COLOURS = ['Kraft', 'White', 'Brown', 'Yellow', 'Pink', 'Green', 'Blue'];
const STANDARD_GSMS = ['60 GSM', '70 GSM', '80 GSM', '90 GSM', '95 GSM', '100 GSM', '120 GSM'];

const parseDim = (sizeStr: string): { w: number; h: number } | null => {
    if (!sizeStr) return null;
    const clean = sizeStr.toLowerCase().replace(/[^0-9.x]/g, '');
    const parts = clean.split('x');
    if (parts.length < 2) return null;
    const w = parseFloat(parts[0]);
    const h = parseFloat(parts[1]);
    if (isNaN(w) || isNaN(h) || w <= 0 || h <= 0) return null;
    return { w, h };
};

const getEnvelopeOpenSheetArea = (envSize: string): number => {
    const dim = parseDim(envSize);
    if (!dim) return 95;
    const openL = dim.w + 1.25;
    const openW = dim.h * 2 + 0.85;
    return openL * openW;
};

const getPaperSheetArea = (paperSize: string): number => {
    const dim = parseDim(paperSize);
    if (!dim) return 828;
    return dim.w * dim.h;
};

const SMART_GANG_LAYOUTS: Array<{
    paperSize: string;
    outputs: { size: string; ups: number }[];
    label: string;
}> = [
    {
        paperSize: '23x36',
        outputs: [
            { size: '10x4.5', ups: 3 },
            { size: '11x5', ups: 3 },
            { size: '9x4', ups: 2 }
        ],
        label: '3× 10x4.5 + 3× 11x5 + 2× 9x4 (Zero-Waste 23x36 Gang Cut)'
    },
    {
        paperSize: '23x36',
        outputs: [
            { size: '10x4.5', ups: 3 },
            { size: '11x5', ups: 3 },
            { size: '9x5', ups: 2 }
        ],
        label: '3× 10x4.5 + 3× 11x5 + 2× 9x5 (Full 23x36 Sheet Utilization)'
    },
    {
        paperSize: '23x36',
        outputs: [
            { size: '10x4.5', ups: 6 },
            { size: '9x4', ups: 2 }
        ],
        label: '6× 10x4.5 + 2× 9x4 (High-Yield 10x4.5 + 9x4 Margin Cut)'
    },
    {
        paperSize: '23x36',
        outputs: [
            { size: '10x4.5', ups: 4 },
            { size: '11x5', ups: 4 }
        ],
        label: '4× 10x4.5 + 4× 11x5 (Balanced Dual-Size 23x36 Cut)'
    },
    {
        paperSize: '20x30',
        outputs: [
            { size: '10x4.5', ups: 4 },
            { size: '9x4', ups: 2 }
        ],
        label: '4× 10x4.5 + 2× 9x4 (20x30 Sheet Combo)'
    },
    {
        paperSize: '20x30',
        outputs: [
            { size: '10x4.5', ups: 3 },
            { size: '11x5', ups: 2 },
            { size: '6x3.5', ups: 2 }
        ],
        label: '3× 10x4.5 + 2× 11x5 + 2× 6x3.5 (20x30 Multi-Size Cut)'
    },
    {
        paperSize: '23x36',
        outputs: [
            { size: '11x5', ups: 5 },
            { size: '9x4', ups: 3 }
        ],
        label: '5× 11x5 + 3× 9x4 (High-Yield 11x5 Gang Cut)'
    },
    {
        paperSize: '23x36',
        outputs: [
            { size: '12x5', ups: 4 },
            { size: '10x4.5', ups: 3 }
        ],
        label: '4× 12x5 + 3× 10x4.5 (23x36 Combination)'
    },
    {
        paperSize: '23x36',
        outputs: [
            { size: '12x6', ups: 4 },
            { size: '9x4', ups: 3 }
        ],
        label: '4× 12x6 + 3× 9x4 (23x36 Combination)'
    },
    {
        paperSize: '22x28',
        outputs: [
            { size: '10x4.5', ups: 4 },
            { size: '9x4', ups: 2 }
        ],
        label: '4× 10x4.5 + 2× 9x4 (22x28 Sheet Combo)'
    },
    {
        paperSize: '18x23',
        outputs: [
            { size: '9x4', ups: 4 },
            { size: '6x3.5', ups: 2 }
        ],
        label: '4× 9x4 + 2× 6x3.5 (18x23 Sheet Combo)'
    },
    {
        paperSize: '23x36',
        outputs: [
            { size: '10x8', ups: 3 },
            { size: '10x4.5', ups: 2 }
        ],
        label: '3× 10x8 + 2× 10x4.5 (23x36 Large + Medium Combo)'
    },
    {
        paperSize: '23x36',
        outputs: [
            { size: '12x10', ups: 2 },
            { size: '11x5', ups: 2 }
        ],
        label: '2× 12x10 + 2× 11x5 (23x36 Office Combo)'
    },
    {
        paperSize: '23x36',
        outputs: [
            { size: '14x10', ups: 2 },
            { size: '9x4', ups: 2 }
        ],
        label: '2× 14x10 + 2× 9x4 (23x36 Large Sheet Combo)'
    }
];

interface EvaluatedOption {
    id: string;
    paperSize: string;
    paperColour: string;
    paperGsm: string;
    sourceLabel: string;
    sourceType: 'TRAINED_RECIPE' | 'HISTORICAL_ORDER' | 'SMART_BRAIN';
    timesUsed: number;
    targetUps: number;
    targetPerReam: number;
    exactReams: number;
    recommendedReams: number;
    recommendedSheets: number;
    matchedBothTargets: boolean;
    matchingPaperStocks: PaperStock[];
    bestUnit: string;
    totalAvailableReams: number;
    hasEnoughStock: boolean;
    efficiencyPct: number;
    outputsBreakdown: Array<{
        size: string;
        ups: number;
        perReam: number;
        totalProduced: number;
        isTarget: boolean;
        isSecondaryTarget: boolean;
        matchedProduct: Product | null;
        currentStock: number;
        isLowStock: boolean;
        packingShortage: number;
    }>;
    notes?: string;
}

const SmartCuttingPlanner: React.FC<SmartCuttingPlannerProps> = ({
    mode: initialMode,
    products,
    orders,
    cutters,
    paperStock,
    onRefresh,
    onLoadIntoPlanForm,
    initialTarget
}) => {
    const [subTab, setSubTab] = useState<'PLANNER' | 'DATA_LOG'>(initialMode);
    useEffect(() => {
        setSubTab(initialMode);
    }, [initialMode]);

    const [recipes, setRecipes] = useState<CuttingRecipe[]>([]);
    const [packingOrders, setPackingOrders] = useState<PackingOrder[]>([]);

    const loadData = async () => {
        const [r, po] = await Promise.all([
            InventoryService.getCuttingRecipes(),
            InventoryService.getPackingOrders()
        ]);
        setRecipes(r || []);
        setPackingOrders(po || []);
    };

    useEffect(() => {
        loadData();
        const handleUpdate = () => loadData();
        window.addEventListener('storage-update', handleUpdate);
        return () => window.removeEventListener('storage-update', handleUpdate);
    }, []);

    // --- PRIMARY & SECONDARY TARGET ENVELOPE STATE ---
    const [targetSize, setTargetSize] = useState<string>(initialTarget?.size || '10x4.5');
    const [targetColour, setTargetColour] = useState<string>(initialTarget?.colour || 'Kraft');
    const [targetGsm, setTargetGsm] = useState<string>(initialTarget?.gsm || '70 GSM');
    const [targetQty, setTargetQty] = useState<string>(String(initialTarget?.quantity || 20000));

    // SECOND TARGET SIZE (Option to add one more size from the paper selected)
    const [secondTarget, setSecondTarget] = useState<{ size: string; quantity: string } | null>(null);
    const [preferredPaperFilter, setPreferredPaperFilter] = useState<string>('ALL');
    const [roundingMode, setRoundingMode] = useState<'HALF_REAM' | 'WHOLE_REAM' | 'EXACT'>('HALF_REAM');

    // POPUP MODALS FOR CLEAN & SIMPLIFIED SELECTION
    const [activePopup, setActivePopup] = useState<
        | 'NONE'
        | 'PICK_PRIMARY_TARGET'
        | 'ADD_SECOND_TARGET'
        | 'SHORTAGES_LOW_STOCK'
        | 'OPTION_DETAIL'
        | 'TRAIN_WIZARD'
    >('NONE');

    // Target Picker Wizard Step inside 'PICK_PRIMARY_TARGET'
    const [pickerStep, setPickerStep] = useState<'COLOUR' | 'GSM' | 'SIZE'>('COLOUR');
    const [customSizeInput, setCustomSizeInput] = useState<string>('');
    const [secondTargetQtyInput, setSecondTargetQtyInput] = useState<string>('15000');

    // Selected Option Card for the Detailed Customization & Assignment Popup
    const [activeOptionId, setActiveOptionId] = useState<string | null>(null);
    const [customReamOverrides, setCustomReamOverrides] = useState<Record<string, string>>({});
    const [customOutputOverrides, setCustomOutputOverrides] = useState<Record<string, { size: string; ups: number }[]>>({});
    const [selectedCutterForDirect, setSelectedCutterForDirect] = useState<string>('');
    const [newCompanionSize, setNewCompanionSize] = useState<string>('9x4');
    const [newCompanionUps, setNewCompanionUps] = useState<string>('2');
    const [showAddCompanionInModal, setShowAddCompanionInModal] = useState<boolean>(false);

    useEffect(() => {
        if (cutters && cutters.length > 0 && !selectedCutterForDirect) {
            setSelectedCutterForDirect(cutters[0].id);
        }
    }, [cutters, selectedCutterForDirect]);

    useEffect(() => {
        if (initialTarget) {
            setTargetSize(initialTarget.size);
            setTargetColour(initialTarget.colour);
            setTargetGsm(initialTarget.gsm);
            setTargetQty(String(initialTarget.quantity));
        }
    }, [initialTarget]);

    // --- STEP-BY-STEP POPUP WIZARD FOR YIELD TRAINING LOG ---
    const [trainWizardStep, setTrainWizardStep] = useState<1 | 2 | 3 | 4>(1);
    const [trainPaperSize, setTrainPaperSize] = useState<string>('23x36');
    const [customTrainPaperSize, setCustomTrainPaperSize] = useState<string>('');
    const [trainPaperColour, setTrainPaperColour] = useState<string>('Kraft');
    const [trainPaperGsm, setTrainPaperGsm] = useState<string>('70 GSM');
    const [trainPaperUnit, setTrainPaperUnit] = useState<string>('1');
    const [trainOutputs, setTrainOutputs] = useState<{ size: string; ups: string; perReam: string }[]>([
        { size: '10x4.5', ups: '3', perReam: '1500' },
        { size: '11x5', ups: '3', perReam: '1500' },
        { size: '9x4', ups: '2', perReam: '1000' }
    ]);
    const [trainNotes, setTrainNotes] = useState<string>('');
    const [alsoLogHistoricalOrder, setAlsoLogHistoricalOrder] = useState<boolean>(false);
    const [histOrderReams, setHistOrderReams] = useState<string>('10');
    const [histOrderCutterId, setHistOrderCutterId] = useState<string>('');
    const [customSizeToAdd, setCustomSizeToAdd] = useState<string>('');
    const [logSearch, setLogSearch] = useState<string>('');
    const [logPaperSizeFilter, setLogPaperSizeFilter] = useState<string>('ALL');
    const [trainSuccessMsg, setTrainSuccessMsg] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    // Helper to extract GSM and Colour from a Product
    const extractProductSpecs = (p: Product) => {
        const name = p.name || '';
        const cat = p.category || '';
        const gsmMatch = name.match(/(\d+)\s*GSM/i);
        const gsm = gsmMatch ? `${gsmMatch[1]} GSM` : '70 GSM';

        let colour = 'Kraft';
        const lower = (name + ' ' + cat).toLowerCase();
        if (lower.includes('white')) colour = 'White';
        else if (lower.includes('brown')) colour = 'Brown';
        else if (lower.includes('kraft')) colour = 'Kraft';
        else if (lower.includes('yellow') || lower.includes('lamination')) colour = 'Yellow';
        else if (lower.includes('pink')) colour = 'Pink';
        else if (lower.includes('green')) colour = 'Green';
        else if (lower.includes('blue')) colour = 'Blue';

        const size = p.size || name.split(' ')[0] || '10x4.5';
        return { size, colour, gsm };
    };

    // Match an envelope size + colour + gsm to the best catalog Product
    const findMatchingProduct = (envSize: string, colour: string, gsm: string): Product | null => {
        const cleanSize = envSize.toLowerCase().trim();
        const cleanCol = colour.toLowerCase().trim();
        const gsmNum = (gsm.match(/\d+/) || [''])[0];

        const sizeMatches = (products || []).filter(p => {
            const pSize = (p.size || (p.name ? p.name.split(' ')[0] : '')).toLowerCase().trim();
            return pSize === cleanSize;
        });

        if (sizeMatches.length === 0) return null;

        const exactMatch = sizeMatches.find(p => {
            const n = (p.name + ' ' + p.category).toLowerCase();
            const hasCol =
                n.includes(cleanCol) ||
                (cleanCol === 'kraft' && n.includes('brown')) ||
                (cleanCol === 'yellow' && n.includes('lamination'));
            const hasGsm = !gsmNum || n.includes(`${gsmNum} gsm`) || n.includes(`${gsmNum}gsm`);
            return hasCol && hasGsm;
        });
        if (exactMatch) return exactMatch;

        const colMatch = sizeMatches.find(p => {
            const n = (p.name + ' ' + p.category).toLowerCase();
            return n.includes(cleanCol) || (cleanCol === 'kraft' && n.includes('brown'));
        });
        return colMatch || sizeMatches[0];
    };

    // Compute Packing Order Shortages
    const packingShortagesList = useMemo(() => {
        const reqMap: Record<string, number> = {};
        (packingOrders || [])
            .filter(o => o.status === 'PENDING')
            .forEach(order => {
                (order.items || []).forEach(item => {
                    const p = products.find(prod => prod.id === item.productId);
                    if (!p) return;
                    const reqQty =
                        item.requestedUnit === 'CTN' && p.boxCapacity
                            ? item.requestedQty * p.boxCapacity
                            : item.requestedQty;
                    reqMap[p.id] = (reqMap[p.id] || 0) + reqQty;
                });
            });

        const list: Array<{ product: Product; reqQty: number; currentStock: number; shortage: number }> = [];
        Object.entries(reqMap).forEach(([pid, reqQty]) => {
            const p = products.find(prod => prod.id === pid);
            if (!p) return;
            const currentStock =
                (p.current_stock_factory || 0) +
                (p.current_stock_office || 0) +
                (p.current_stock_cut || 0) +
                (p.current_stock_wip || 0);
            const shortage = Math.max(0, reqQty - currentStock);
            list.push({
                product: p,
                reqQty,
                currentStock,
                shortage: shortage > 0 ? shortage : reqQty
            });
        });
        return list;
    }, [packingOrders, products]);

    const packingShortagesByProduct = useMemo(() => {
        const map: Record<string, { product: Product; reqQty: number; currentStock: number; shortage: number }> = {};
        packingShortagesList.forEach(item => {
            map[item.product.id] = item;
        });
        return map;
    }, [packingShortagesList]);

    // Low stock products list
    const lowStockProducts = useMemo(() => {
        return (products || [])
            .filter(Boolean)
            .filter(p => p.category !== 'Sticker' && p.category !== 'Clothlined' && p.category !== 'Polynet')
            .map(p => {
                const totalStock =
                    (p.current_stock_factory || 0) +
                    (p.current_stock_office || 0) +
                    (p.current_stock_cut || 0) +
                    (p.current_stock_wip || 0);
                return { ...p, totalStock };
            })
            .filter(p => p.totalStock < 10000)
            .sort((a, b) => a.totalStock - b.totalStock)
            .slice(0, 18);
    }, [products]);

    const availableEnvelopeSizes = useMemo(() => {
        const fromProducts = (products || [])
            .filter(p => p.category !== 'Sticker')
            .map(p => p.size || (p.name ? p.name.split(' ')[0] : ''))
            .filter(Boolean);
        return Array.from(new Set([...STANDARD_ENVELOPE_SIZES, ...fromProducts]));
    }, [products]);

    const availablePaperColours = useMemo(() => {
        const fromStock = (paperStock || []).map(p => p.colour).filter(Boolean);
        return Array.from(new Set([...STANDARD_COLOURS, ...fromStock]));
    }, [paperStock]);

    const availablePaperGsms = useMemo(() => {
        const fromStock = (paperStock || [])
            .map(p => (p.gsm?.toUpperCase().includes('GSM') ? p.gsm : `${p.gsm} GSM`))
            .filter(Boolean);
        return Array.from(new Set([...STANDARD_GSMS, ...fromStock])).sort((a, b) => (parseInt(a) || 0) - (parseInt(b) || 0));
    }, [paperStock]);

    // Compute what companion envelope sizes can come out from the same paper alongside targetSize
    const compatibleCompanionSizesForPaper = useMemo(() => {
        const normTarget = targetSize.toLowerCase().trim();
        const coSizes = new Set<string>();

        // 1. From trained & historical recipes that contain targetSize
        recipes.forEach(r => {
            if (preferredPaperFilter !== 'ALL' && r.paperSize !== preferredPaperFilter) return;
            const hasTarget = (r.outputs || []).some(o => o.size.toLowerCase().trim() === normTarget);
            if (hasTarget) {
                (r.outputs || []).forEach(o => {
                    if (o.size.toLowerCase().trim() !== normTarget) {
                        coSizes.add(o.size);
                    }
                });
            }
        });

        // 2. From SMART_GANG_LAYOUTS
        SMART_GANG_LAYOUTS.forEach(layout => {
            if (preferredPaperFilter !== 'ALL' && layout.paperSize !== preferredPaperFilter) return;
            const hasTarget = layout.outputs.some(o => o.size.toLowerCase().trim() === normTarget);
            if (hasTarget) {
                layout.outputs.forEach(o => {
                    if (o.size.toLowerCase().trim() !== normTarget) {
                        coSizes.add(o.size);
                    }
                });
            }
        });

        // Always allow other standard sizes too
        STANDARD_ENVELOPE_SIZES.forEach(s => {
            if (s.toLowerCase().trim() !== normTarget) coSizes.add(s);
        });

        return Array.from(coSizes);
    }, [recipes, targetSize, preferredPaperFilter]);

    // --- SMART PRODUCTION PLANNER ENGINE ---
    const evaluatedOptions: EvaluatedOption[] = useMemo(() => {
        const activeSize = targetSize.trim();
        const activeQty = Math.max(100, parseInt(targetQty) || 0);
        if (!activeSize || activeQty <= 0) return [];

        const normSize = activeSize.toLowerCase();
        const normSecondSize = secondTarget?.size ? secondTarget.size.toLowerCase().trim() : '';
        const secondQty = secondTarget ? Math.max(100, parseInt(secondTarget.quantity) || 0) : 0;
        const normCol = targetColour.toLowerCase().trim();
        const targetGsmNumber = (targetGsm.match(/\d+/) || ['70'])[0];

        const candidateTemplates: Array<{
            id: string;
            paperSize: string;
            sourceLabel: string;
            sourceType: 'TRAINED_RECIPE' | 'HISTORICAL_ORDER' | 'SMART_BRAIN';
            timesUsed: number;
            outputs: { size: string; ups: number }[];
            notes?: string;
        }> = [];

        const seenSignatures = new Set<string>();

        const addCandidate = (
            id: string,
            paperSize: string,
            sourceLabel: string,
            sourceType: 'TRAINED_RECIPE' | 'HISTORICAL_ORDER' | 'SMART_BRAIN',
            timesUsed: number,
            outputs: { size: string; ups: number }[],
            notes?: string
        ) => {
            if (preferredPaperFilter !== 'ALL' && paperSize.toLowerCase() !== preferredPaperFilter.toLowerCase()) {
                return;
            }
            const sig = `${paperSize.toLowerCase()}__${outputs
                .map(o => `${o.size.toLowerCase()}:${o.ups}`)
                .sort()
                .join('|')}`;
            if (seenSignatures.has(sig)) return;
            seenSignatures.add(sig);
            candidateTemplates.push({ id, paperSize, sourceLabel, sourceType, timesUsed, outputs, notes });
        };

        // 1. Check Trained & Historical Recipes
        (recipes || []).forEach(r => {
            const hasTarget = (r.outputs || []).some(o => (o.size || '').toLowerCase().trim() === normSize);
            if (!hasTarget) return;

            const rCol = (r.paperColour || '').toLowerCase();
            const rGsmNum = ((r.paperGsm || '').match(/\d+/) || [''])[0];
            const colourCompatible =
                !rCol ||
                rCol === 'any' ||
                rCol === normCol ||
                (normCol === 'kraft' && rCol === 'brown') ||
                (normCol === 'brown' && rCol === 'kraft');
            const gsmCompatible = !rGsmNum || rGsmNum === targetGsmNumber;

            addCandidate(
                `RCP-${r.id}`,
                r.paperSize,
                r.source === 'MANUAL_TRAINED'
                    ? `Your Trained Yield Log (${colourCompatible && gsmCompatible ? 'Exact Match' : 'Adapted Yield'})`
                    : r.source === 'HISTORICAL_ORDER'
                    ? `Learned from Past Cutting Order (Used ${r.timesUsed || 1}x)`
                    : `Factory Standard Trained Yield (Used ${r.timesUsed || 1}x)`,
                r.source === 'HISTORICAL_ORDER' ? 'HISTORICAL_ORDER' : 'TRAINED_RECIPE',
                (r.timesUsed || 1) + (colourCompatible && gsmCompatible ? 5 : 0),
                r.outputs.map(o => ({ size: o.size, ups: o.ups })),
                r.notes
            );
        });

        // 2. Check Past Cutting Orders directly
        (orders || []).forEach(ord => {
            if (!ord.outputs || ord.outputs.length === 0) return;
            const sheets = ord.paperQuantity || (ord.paperReams || 1) * 500 || 500;
            const pSize = ord.paperSize || (ord.paperType ? ord.paperType.split(' ')[0] : '23x36');
            const parsedOutputs = ord.outputs.map(o => {
                const s = o.size || (o.productName ? o.productName.split(' ')[0] : '');
                const ups =
                    o.ups || (sheets > 0 ? Math.max(1, Math.round(((o.plannedQuantity || 0) / sheets) * 2) / 2) : 1);
                return { size: s, ups };
            });
            if (parsedOutputs.some(o => o.size.toLowerCase() === normSize)) {
                addCandidate(
                    `ORD-HIST-${ord.id}`,
                    pSize,
                    `Past Cutting Order #${ord.id.slice(-5)}`,
                    'HISTORICAL_ORDER',
                    2,
                    parsedOutputs,
                    `Based on past cutting order of ${ord.paperReams || sheets / 500} Reams`
                );
            }
        });

        // 3. If user selected a SECOND Target Size, explicitly generate multi-cut gang layouts combining Target 1 + Target 2!
        if (normSecondSize && normSecondSize !== normSize) {
            ['23x36', '20x30', '22x28'].forEach(pSize => {
                const sheetArea = getPaperSheetArea(pSize);
                const area1 = getEnvelopeOpenSheetArea(activeSize);
                const area2 = getEnvelopeOpenSheetArea(secondTarget!.size);

                // Calculate optimal UPS split on this sheet
                const maxTotalFits = Math.max(2, Math.floor((sheetArea * 0.86) / ((area1 + area2) / 2)));
                const ups1 = Math.max(1, Math.min(6, Math.round(maxTotalFits * 0.5)));
                const ups2 = Math.max(1, Math.min(6, Math.floor((sheetArea * 0.86 - ups1 * area1) / area2)));

                if (ups1 >= 1 && ups2 >= 1) {
                    const remainingArea = sheetArea * 0.86 - (ups1 * area1 + ups2 * area2);
                    const comboOutputs: { size: string; ups: number }[] = [
                        { size: activeSize, ups: ups1 },
                        { size: secondTarget!.size, ups: ups2 }
                    ];
                    // If enough margin remains for a small 9x4 filler
                    const area9x4 = getEnvelopeOpenSheetArea('9x4');
                    if (remainingArea >= area9x4 * 1.5 && normSize !== '9x4' && normSecondSize !== '9x4') {
                        comboOutputs.push({ size: '9x4', ups: Math.min(2, Math.floor(remainingArea / area9x4)) });
                    }
                    addCandidate(
                        `DUAL-TARGET-${pSize}-${ups1}-${ups2}`,
                        pSize,
                        `Combined Dual-Target Cut (${ups1}× ${activeSize} + ${ups2}× ${secondTarget!.size} on ${pSize})`,
                        'SMART_BRAIN',
                        10,
                        comboOutputs,
                        `Cuts both your selected targets (${activeSize} & ${secondTarget!.size}) together from ${pSize} paper.`
                    );
                }
            });
        }

        // 4. Smart Geometric & Multi-Size Gang-Cut Brain Layouts
        SMART_GANG_LAYOUTS.forEach((layout, idx) => {
            if (layout.outputs.some(o => o.size.toLowerCase() === normSize)) {
                addCandidate(
                    `BRAIN-${idx}`,
                    layout.paperSize,
                    `Smart Gang-Cut Assessment: ${layout.label}`,
                    'SMART_BRAIN',
                    1,
                    layout.outputs,
                    'Multi-size gang layout designed to avoid paper margin waste.'
                );
            }
        });

        // 5. Dynamic fallback if custom size
        if (candidateTemplates.length === 0) {
            const envArea = getEnvelopeOpenSheetArea(activeSize);
            ['23x36', '20x30', '18x23'].forEach(pSize => {
                const sheetArea = getPaperSheetArea(pSize);
                const usableArea = sheetArea * 0.82;
                const estTargetUps = Math.max(1, Math.min(8, Math.floor((usableArea * 0.65) / envArea)));
                const remainingArea = usableArea - estTargetUps * envArea;
                const filler9x4Area = getEnvelopeOpenSheetArea('9x4');
                const fillerUps =
                    normSize !== '9x4' ? Math.max(1, Math.min(4, Math.floor(remainingArea / filler9x4Area))) : 0;

                const autoOutputs = [{ size: activeSize, ups: estTargetUps }];
                if (normSecondSize && normSecondSize !== normSize) {
                    autoOutputs.push({ size: secondTarget!.size, ups: Math.max(1, fillerUps || 2) });
                } else if (fillerUps > 0) {
                    autoOutputs.push({ size: '9x4', ups: fillerUps });
                }
                addCandidate(
                    `DYN-${pSize}`,
                    pSize,
                    `Smart Sheet Area Calculation (${pSize} Sheet)`,
                    'SMART_BRAIN',
                    1,
                    autoOutputs,
                    'Calculated from sheet area + companion margin filler.'
                );
            });
        }

        // Evaluate each candidate against live PaperStock
        const results: EvaluatedOption[] = candidateTemplates
            .map(cand => {
                const activeOutputs = customOutputOverrides[cand.id] || cand.outputs;
                const targetOut = activeOutputs.find(o => o.size.toLowerCase() === normSize) || activeOutputs[0];
                const secondOut = normSecondSize
                    ? activeOutputs.find(o => o.size.toLowerCase() === normSecondSize)
                    : undefined;

                const targetUps = Math.max(0.5, targetOut?.ups || 1);
                const targetPerReam = Math.round(targetUps * 500);

                // Reams needed for Target 1 (and Target 2 if present on this layout)
                const exactReamsPrimary = activeQty / targetPerReam;
                const exactReamsSecond =
                    secondOut && secondQty > 0 ? secondQty / Math.round(secondOut.ups * 500) : 0;
                const exactReams = Math.max(exactReamsPrimary, exactReamsSecond);

                let defaultRecReams = exactReams;
                if (roundingMode === 'HALF_REAM') {
                    defaultRecReams = Math.ceil(exactReams * 2) / 2;
                } else if (roundingMode === 'WHOLE_REAM') {
                    defaultRecReams = Math.ceil(exactReams);
                } else {
                    defaultRecReams = Number(exactReams.toFixed(2));
                }

                const overrideReamStr = customReamOverrides[cand.id];
                const recommendedReams =
                    overrideReamStr !== undefined && !isNaN(parseFloat(overrideReamStr)) && parseFloat(overrideReamStr) > 0
                        ? parseFloat(overrideReamStr)
                        : defaultRecReams;

                const recommendedSheets = Math.round(recommendedReams * 500);

                const matchingPaperStocks = (paperStock || [])
                    .filter(ps => {
                        const sizeMatch = (ps.size || '').toLowerCase().trim() === cand.paperSize.toLowerCase().trim();
                        if (!sizeMatch) return false;
                        const psCol = (ps.colour || '').toLowerCase().trim();
                        const colMatch =
                            psCol === normCol ||
                            (normCol === 'kraft' && psCol === 'brown') ||
                            (normCol === 'brown' && psCol === 'kraft') ||
                            psCol.includes(normCol) ||
                            normCol.includes(psCol);
                        if (!colMatch) return false;
                        const psGsmNum = ((ps.gsm || '').match(/\d+/) || [''])[0];
                        return !psGsmNum || psGsmNum === targetGsmNumber;
                    })
                    .sort((a, b) => (b.reams || 0) - (a.reams || 0));

                const totalAvailableReams = Number(
                    matchingPaperStocks.reduce((acc, ps) => acc + (ps.reams || 0), 0).toFixed(2)
                );
                const bestUnit = matchingPaperStocks.length > 0 ? matchingPaperStocks[0].unit || '1' : '1';
                const hasEnoughStock = totalAvailableReams >= recommendedReams;

                const sheetArea = getPaperSheetArea(cand.paperSize);
                const usedArea = activeOutputs.reduce(
                    (acc, o) => acc + getEnvelopeOpenSheetArea(o.size) * o.ups,
                    0
                );
                const efficiencyPct = Math.min(98, Math.max(55, Math.round((usedArea / sheetArea) * 100)));

                const outputsBreakdown = activeOutputs.map(o => {
                    const isTarget = o.size.toLowerCase() === normSize;
                    const isSecondaryTarget = Boolean(normSecondSize && o.size.toLowerCase() === normSecondSize);
                    const perReam = Math.round(o.ups * 500);
                    const totalProduced = Math.round(recommendedSheets * o.ups);
                    const matchedProduct = findMatchingProduct(o.size, targetColour, targetGsm);
                    const currentStock = matchedProduct
                        ? (matchedProduct.current_stock_factory || 0) +
                          (matchedProduct.current_stock_office || 0) +
                          (matchedProduct.current_stock_cut || 0) +
                          (matchedProduct.current_stock_wip || 0)
                        : 0;
                    const isLowStock = matchedProduct ? currentStock < 5000 : false;
                    const packingShortage =
                        matchedProduct && packingShortagesByProduct[matchedProduct.id]
                            ? packingShortagesByProduct[matchedProduct.id].shortage
                            : 0;

                    return {
                        size: o.size,
                        ups: o.ups,
                        perReam,
                        totalProduced,
                        isTarget,
                        isSecondaryTarget,
                        matchedProduct,
                        currentStock,
                        isLowStock,
                        packingShortage
                    };
                });

                return {
                    id: cand.id,
                    paperSize: cand.paperSize,
                    paperColour: targetColour,
                    paperGsm: targetGsm,
                    sourceLabel: cand.sourceLabel,
                    sourceType: cand.sourceType,
                    timesUsed: cand.timesUsed,
                    targetUps,
                    targetPerReam,
                    exactReams: Number(exactReams.toFixed(2)),
                    recommendedReams,
                    recommendedSheets,
                    matchedBothTargets: Boolean(normSecondSize && secondOut),
                    matchingPaperStocks,
                    bestUnit,
                    totalAvailableReams,
                    hasEnoughStock,
                    efficiencyPct,
                    outputsBreakdown,
                    notes: cand.notes
                };
            })
            .sort((a, b) => {
                // Prioritize options that cut BOTH targets if a second target is selected
                if (a.matchedBothTargets !== b.matchedBothTargets) return a.matchedBothTargets ? -1 : 1;
                // Prioritize options with available stock
                if (a.hasEnoughStock !== b.hasEnoughStock) return a.hasEnoughStock ? -1 : 1;
                // Then trained recipes & usage count
                if (a.sourceType !== b.sourceType) {
                    if (a.sourceType === 'TRAINED_RECIPE') return -1;
                    if (b.sourceType === 'TRAINED_RECIPE') return 1;
                }
                return b.timesUsed - a.timesUsed;
            });

        return results;
    }, [
        targetSize,
        targetColour,
        targetGsm,
        targetQty,
        secondTarget,
        preferredPaperFilter,
        roundingMode,
        recipes,
        orders,
        paperStock,
        products,
        packingShortagesByProduct,
        customReamOverrides,
        customOutputOverrides
    ]);

    const activeOption = useMemo(() => {
        if (!activeOptionId) return evaluatedOptions[0] || null;
        return evaluatedOptions.find(o => o.id === activeOptionId) || evaluatedOptions[0] || null;
    }, [evaluatedOptions, activeOptionId]);

    // Update UPS for an output inside an option card
    const handleAdjustOptionUps = (optionId: string, baseOutputs: { size: string; ups: number }[], idx: number, newUps: number) => {
        if (isNaN(newUps) || newUps <= 0) return;
        const cloned = baseOutputs.map(o => ({ ...o }));
        cloned[idx].ups = newUps;
        setCustomOutputOverrides(prev => ({ ...prev, [optionId]: cloned }));
    };

    const handleRemoveCompanionFromOption = (optionId: string, baseOutputs: { size: string; ups: number }[], idx: number) => {
        if (baseOutputs.length <= 1) return;
        const cloned = baseOutputs.filter((_, i) => i !== idx);
        setCustomOutputOverrides(prev => ({ ...prev, [optionId]: cloned }));
    };

    const handleAddCompanionToOption = (optionId: string, baseOutputs: { size: string; ups: number }[]) => {
        const upsVal = parseFloat(newCompanionUps) || 1;
        const cloned = [...baseOutputs.map(o => ({ ...o })), { size: newCompanionSize, ups: upsVal }];
        setCustomOutputOverrides(prev => ({ ...prev, [optionId]: cloned }));
        setShowAddCompanionInModal(false);
    };

    // Directly create and assign a cutting order from an EvaluatedOption
    const handleDirectAssignOrder = async (opt: EvaluatedOption) => {
        const cutterId = selectedCutterForDirect || (cutters[0]?.id ?? '');
        if (!cutterId) {
            alert('Please add or select a Cutting Master first.');
            return;
        }
        const primaryPaper = opt.matchingPaperStocks[0];
        if (primaryPaper && opt.recommendedReams > (primaryPaper.reams || 0)) {
            const proceed = confirm(
                `Unit ${primaryPaper.unit || '1'} currently shows ${primaryPaper.reams} Reams available, and this order needs ${opt.recommendedReams} Reams. Proceed and deduct available stock?`
            );
            if (!proceed) return;
        }

        const mappedOutputs: CuttingOutput[] = [];
        for (const ob of opt.outputsBreakdown) {
            let prod = ob.matchedProduct;
            if (!prod) {
                prod = await InventoryService.addProduct(
                    `${ob.size} ${opt.paperGsm} ${opt.paperColour}`,
                    opt.paperColour,
                    ob.size,
                    0
                );
            }
            mappedOutputs.push({
                productId: prod.id,
                productName: prod.name,
                size: ob.size,
                ups: ob.ups,
                perReamYield: ob.perReam,
                plannedQuantity: ob.totalProduced,
                completedQuantity: 0,
                outputType: 'NORMAL',
                isWindow: Boolean(prod.isWindow)
            });
        }

        const newOrder: CuttingOrder = {
            id: `ORD-${Date.now()}`,
            dateCreated: new Date().toISOString(),
            status: 'PENDING',
            assignedTo: cutterId,
            paperId: primaryPaper?.id,
            paperType: `${opt.paperSize} ${opt.paperColour} ${opt.paperGsm}`,
            paperSize: opt.paperSize,
            paperColour: opt.paperColour,
            paperGsm: opt.paperGsm,
            paperQuantity: opt.recommendedSheets,
            paperReams: opt.recommendedReams,
            paperUnit: opt.bestUnit,
            outputs: mappedOutputs,
            orderType: 'NORMAL',
            notes: `Auto-Planned: ${opt.recommendedReams} Reams (${opt.paperSize} ${opt.paperColour} ${opt.paperGsm} from Unit ${opt.bestUnit})`
        };

        if (primaryPaper?.id) {
            const deductAmt = Math.min(primaryPaper.reams || 0, opt.recommendedReams);
            if (deductAmt > 0) {
                await InventoryService.deductPaperStock(primaryPaper.id, deductAmt);
            }
        }
        await InventoryService.addCuttingOrder([newOrder]);
        setActivePopup('NONE');
        onRefresh();
        alert(
            `Cutting Order #${newOrder.id.slice(-5)} created & assigned! Pull ${opt.recommendedReams} Reams of ${opt.paperSize} ${opt.paperColour} ${opt.paperGsm} from Unit ${opt.bestUnit}.`
        );
    };

    // Load option into the manual PlanOrderView wizard
    const handleLoadOptionToWizard = (opt: EvaluatedOption) => {
        if (!onLoadIntoPlanForm) return;
        const primaryPaper = opt.matchingPaperStocks[0];
        setActivePopup('NONE');
        onLoadIntoPlanForm({
            workerId: selectedCutterForDirect || cutters[0]?.id,
            paperInfo: {
                id: primaryPaper?.id,
                size: opt.paperSize,
                colour: opt.paperColour,
                gsm: opt.paperGsm,
                unit: opt.bestUnit,
                reamsAvailable: primaryPaper ? primaryPaper.reams : undefined
            },
            reams: String(opt.recommendedReams),
            outputs: opt.outputsBreakdown.map(ob => ({
                size: ob.size,
                cuttingsPerSheet: String(ob.ups),
                product: ob.matchedProduct,
                outputType: 'NORMAL',
                isWindow: Boolean(ob.matchedProduct?.isWindow)
            }))
        });
    };

    // --- TRAINING FORM HANDLERS ---
    const handleToggleTrainSize = (size: string) => {
        const existsIdx = trainOutputs.findIndex(o => o.size.toLowerCase() === size.toLowerCase());
        if (existsIdx !== -1) {
            setTrainOutputs(trainOutputs.filter((_, i) => i !== existsIdx));
        } else {
            setTrainOutputs([...trainOutputs, { size, ups: '2', perReam: '1000' }]);
        }
    };

    const handleTrainUpsChange = (idx: number, val: string) => {
        const updated = [...trainOutputs];
        updated[idx].ups = val;
        const num = parseFloat(val);
        if (!isNaN(num) && num >= 0) {
            updated[idx].perReam = String(Math.round(num * 500));
        } else {
            updated[idx].perReam = '';
        }
        setTrainOutputs(updated);
    };

    const handleTrainPerReamChange = (idx: number, val: string) => {
        const updated = [...trainOutputs];
        updated[idx].perReam = val;
        const num = parseFloat(val);
        if (!isNaN(num) && num >= 0) {
            updated[idx].ups = String(Number((num / 500).toFixed(2)));
        } else {
            updated[idx].ups = '';
        }
        setTrainOutputs(updated);
    };

    const handleSaveTrainedRecipe = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        const finalPaperSize = customTrainPaperSize.trim() || trainPaperSize;
        if (!finalPaperSize) {
            alert('Please select or enter a Paper Size.');
            return;
        }
        const validOutputs = trainOutputs.filter(o => o.size && parseFloat(o.ups) > 0);
        if (validOutputs.length === 0) {
            alert('Please select at least one envelope size and enter its cuttings per sheet or per ream.');
            return;
        }

        const recipeOutputs: CuttingRecipeOutput[] = validOutputs.map(o => {
            const upsNum = parseFloat(o.ups) || 1;
            const perReamNum = parseInt(o.perReam) || Math.round(upsNum * 500);
            const matchedProd = findMatchingProduct(o.size, trainPaperColour, trainPaperGsm);
            return {
                size: o.size,
                ups: upsNum,
                perReamYield: perReamNum,
                productId: matchedProd?.id,
                productName: matchedProd?.name || `${o.size} ${trainPaperGsm} ${trainPaperColour}`,
                outputType: 'NORMAL'
            };
        });

        const newRecipe: CuttingRecipe = {
            id: `RCP-TRAIN-${Date.now()}`,
            dateAdded: new Date().toISOString(),
            paperSize: finalPaperSize,
            paperColour: trainPaperColour,
            paperGsm: trainPaperGsm,
            paperUnit: trainPaperUnit,
            outputs: recipeOutputs,
            timesUsed: 1,
            source: 'MANUAL_TRAINED',
            notes:
                trainNotes.trim() ||
                `Trained Yield: ${finalPaperSize} ${trainPaperColour} ${trainPaperGsm} (Unit ${trainPaperUnit})`
        };

        await InventoryService.saveCuttingRecipe(newRecipe);

        if (alsoLogHistoricalOrder) {
            const reamsNum = Math.max(0.5, parseFloat(histOrderReams) || 1);
            const sheetsNum = Math.round(reamsNum * 500);
            const cutterId = histOrderCutterId || cutters[0]?.id || 'ST-CUT-1';
            const histOrder: CuttingOrder = {
                id: `ORD-LOG-${Date.now()}`,
                dateCreated: new Date().toISOString(),
                status: 'COMPLETED',
                assignedTo: cutterId,
                paperType: `${finalPaperSize} ${trainPaperColour} ${trainPaperGsm}`,
                paperSize: finalPaperSize,
                paperColour: trainPaperColour,
                paperGsm: trainPaperGsm,
                paperReams: reamsNum,
                paperQuantity: sheetsNum,
                paperUnit: trainPaperUnit,
                orderType: 'NORMAL',
                outputs: recipeOutputs.map(ro => ({
                    productId: ro.productId || `PROD-${ro.size.replace('x', '-')}`,
                    productName: ro.productName || `${ro.size} ${trainPaperGsm} ${trainPaperColour}`,
                    size: ro.size,
                    ups: ro.ups,
                    perReamYield: ro.perReamYield,
                    plannedQuantity: Math.round(sheetsNum * ro.ups),
                    completedQuantity: Math.round(sheetsNum * ro.ups),
                    outputType: 'NORMAL'
                })),
                notes: trainNotes.trim() || 'Logged historical cutting order for data training'
            };
            await InventoryService.addCuttingOrder([histOrder]);
        }

        await loadData();
        onRefresh();
        setActivePopup('NONE');
        setTrainSuccessMsg(
            `Saved Trained Yield for ${finalPaperSize} ${trainPaperColour} ${trainPaperGsm}: ${recipeOutputs
                .map(o => `${o.ups}× ${o.size} (${o.perReamYield}/ream)`)
                .join(' + ')}`
        );
        setTimeout(() => setTrainSuccessMsg(null), 5000);
    };

    // --- EXPORT & IMPORT HANDLERS ---
    const handleExportCSV = () => {
        const headers = [
            'Record_Type',
            'Record_ID',
            'Date',
            'Cutting_Master',
            'Paper_Size',
            'Paper_Colour',
            'Paper_GSM',
            'Storage_Unit',
            'Reams_Cut',
            'Sheets_Cut',
            'Envelope_Size_Cut',
            'Mapped_Product_Name',
            'Cuts_Per_Sheet_UPS',
            'Yield_Per_Ream_500Sheets',
            'Planned_Total_Cuttings',
            'Completed_Total_Cuttings',
            'Co_Cut_Combination_On_Sheet',
            'Status_Or_Source'
        ];

        const rows: string[][] = [];

        recipes.forEach(r => {
            const comboSummary = (r.outputs || []).map(o => `${o.ups}x ${o.size} (${o.perReamYield}/rm)`).join(' + ');
            (r.outputs || []).forEach(out => {
                rows.push([
                    'TRAINED_RECIPE',
                    r.id,
                    (r.dateAdded || '').split('T')[0],
                    'Any Master',
                    r.paperSize,
                    r.paperColour,
                    r.paperGsm,
                    `Unit ${r.paperUnit || '1'}`,
                    '1',
                    '500',
                    out.size,
                    out.productName || `${out.size} ${r.paperGsm} ${r.paperColour}`,
                    String(out.ups),
                    String(out.perReamYield || Math.round(out.ups * 500)),
                    String(out.perReamYield || Math.round(out.ups * 500)),
                    String(out.perReamYield || Math.round(out.ups * 500)),
                    comboSummary,
                    `${r.source} (Used ${r.timesUsed || 1}x)`
                ]);
            });
        });

        orders.forEach(ord => {
            const cutter = cutters.find(c => c.id === ord.assignedTo)?.name || ord.assignedCutter || 'Cutting Master';
            const reams = ord.paperReams || (ord.paperQuantity || 500) / 500;
            const sheets = ord.paperQuantity || Math.round(reams * 500);
            const parts = (ord.paperType || '').trim().split(/\s+/);
            const pSize = ord.paperSize || parts[0] || '';
            const pCol = ord.paperColour || parts[1] || '';
            const pGsm = ord.paperGsm || parts.slice(2).join(' ') || '';

            const outs =
                ord.outputs && ord.outputs.length > 0
                    ? ord.outputs
                    : [
                          {
                              productId: ord.productId || '',
                              productName: ord.productName || '',
                              plannedQuantity: ord.plannedQuantity || 0,
                              completedQuantity: ord.completedQuantity || 0
                          }
                      ];

            const comboSummary = outs
                .map(o => {
                    const s = o.size || (o.productName ? o.productName.split(' ')[0] : '');
                    const ups = o.ups || (sheets > 0 ? Number(((o.plannedQuantity || 0) / sheets).toFixed(2)) : 1);
                    return `${ups}x ${s}`;
                })
                .join(' + ');

            outs.forEach(out => {
                const s = out.size || (out.productName ? out.productName.split(' ')[0] : '');
                const ups = out.ups || (sheets > 0 ? Number(((out.plannedQuantity || 0) / sheets).toFixed(2)) : 1);
                const perReam = out.perReamYield || Math.round(ups * 500);
                rows.push([
                    'CUTTING_ORDER_LOG',
                    ord.id,
                    (ord.dateCreated || ord.date || '').split('T')[0],
                    cutter,
                    pSize,
                    pCol,
                    pGsm,
                    `Unit ${ord.paperUnit || '1'}`,
                    String(reams),
                    String(sheets),
                    s,
                    out.productName || s,
                    String(ups),
                    String(perReam),
                    String(out.plannedQuantity || 0),
                    String(out.completedQuantity || 0),
                    comboSummary,
                    ord.status
                ]);
            });
        });

        const escapeCell = (val: string) => `"${(val || '').replace(/"/g, '""')}"`;
        const csvContent = [headers.map(escapeCell).join(','), ...rows.map(r => r.map(escapeCell).join(','))].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `cutting_master_training_and_log_${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const handleExportJSON = () => {
        const payload = {
            exportedAt: new Date().toISOString(),
            totalTrainedRecipes: recipes.length,
            totalCuttingOrders: orders.length,
            trainedCuttingRecipes: recipes,
            cuttingOrdersLog: orders
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `cutting_yield_training_dataset_${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        try {
            const text = await file.text();
            if (file.name.endsWith('.json')) {
                const parsed = JSON.parse(text);
                const toImport: CuttingRecipe[] = Array.isArray(parsed)
                    ? parsed
                    : Array.isArray(parsed.trainedCuttingRecipes)
                    ? parsed.trainedCuttingRecipes
                    : [];
                if (toImport.length > 0) {
                    const count = await InventoryService.importCuttingRecipes(toImport);
                    await loadData();
                    alert(`Successfully imported ${count} trained cutting yield recipes!`);
                } else {
                    alert('No valid cutting recipes found in JSON file.');
                }
            } else if (file.name.endsWith('.csv')) {
                const lines = text.split(/\r?\n/).filter(l => l.trim());
                if (lines.length < 2) {
                    alert('CSV file is empty.');
                    return;
                }
                const grouped = new Map<string, CuttingRecipe>();
                for (let i = 1; i < lines.length; i++) {
                    const cols = lines[i]
                        .split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/)
                        .map(c => c.replace(/^"|"$/g, '').replace(/""/g, '"').trim());
                    if (cols.length < 13) continue;
                    const recId = cols[1] || `IMP-${i}`;
                    const pSize = cols[4] || '23x36';
                    const pCol = cols[5] || 'Kraft';
                    const pGsm = cols[6] || '70 GSM';
                    const pUnit = (cols[7] || '1').replace(/[^0-9]/g, '') || '1';
                    const envSize = cols[10] || '10x4.5';
                    const prodName = cols[11] || `${envSize} ${pGsm} ${pCol}`;
                    const ups = parseFloat(cols[12]) || 1;
                    const perReam = parseInt(cols[13]) || Math.round(ups * 500);

                    const groupKey = `${recId}_${pSize}_${pCol}_${pGsm}`;
                    if (!grouped.has(groupKey)) {
                        grouped.set(groupKey, {
                            id: `RCP-CSV-${Date.now()}-${i}`,
                            dateAdded: new Date().toISOString(),
                            paperSize: pSize,
                            paperColour: pCol,
                            paperGsm: pGsm,
                            paperUnit: pUnit,
                            outputs: [],
                            timesUsed: 1,
                            source: 'IMPORTED',
                            notes: 'Imported from CSV dataset'
                        });
                    }
                    const rec = grouped.get(groupKey)!;
                    if (!rec.outputs.some(o => o.size === envSize)) {
                        rec.outputs.push({
                            size: envSize,
                            ups,
                            perReamYield: perReam,
                            productName: prodName,
                            outputType: 'NORMAL'
                        });
                    }
                }
                const importedList = Array.from(grouped.values()).filter(r => r.outputs.length > 0);
                const count = await InventoryService.importCuttingRecipes(importedList);
                await loadData();
                alert(`Successfully imported ${count} cutting combinations from CSV!`);
            }
        } catch (err: any) {
            alert('Failed to import file: ' + (err?.message || 'Invalid format'));
        } finally {
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    const filteredLogOrders = useMemo(() => {
        return (orders || []).filter(o => {
            const pSize = o.paperSize || (o.paperType ? o.paperType.split(' ')[0] : '');
            if (logPaperSizeFilter !== 'ALL' && pSize !== logPaperSizeFilter) return false;
            if (!logSearch.trim()) return true;
            const q = logSearch.toLowerCase();
            const matchPaper = (o.paperType || '').toLowerCase().includes(q);
            const matchOutputs = (o.outputs || []).some(
                out =>
                    (out.productName || '').toLowerCase().includes(q) ||
                    (out.size || '').toLowerCase().includes(q)
            );
            return matchPaper || matchOutputs || (o.id || '').toLowerCase().includes(q);
        });
    }, [orders, logPaperSizeFilter, logSearch]);

    const filteredRecipes = useMemo(() => {
        return (recipes || []).filter(r => {
            if (logPaperSizeFilter !== 'ALL' && r.paperSize !== logPaperSizeFilter) return false;
            if (!logSearch.trim()) return true;
            const q = logSearch.toLowerCase();
            return (
                r.paperSize.toLowerCase().includes(q) ||
                r.paperColour.toLowerCase().includes(q) ||
                r.paperGsm.toLowerCase().includes(q) ||
                r.outputs.some(o => o.size.toLowerCase().includes(q) || (o.productName || '').toLowerCase().includes(q))
            );
        });
    }, [recipes, logPaperSizeFilter, logSearch]);

    return (
        <div className="w-full space-y-6">
            {/* TOP SWITCHER BAR */}
            <div className="bg-slate-900 text-white rounded-2xl p-4 shadow-md flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-indigo-300 shrink-0">
                        <Sparkles size={22} />
                    </div>
                    <div>
                        <h2 className="text-lg font-black tracking-tight">
                            Smart Cutting Intelligence & Multi-Size Planner
                        </h2>
                        <p className="text-xs text-slate-300 font-medium">
                            Select 1 or 2 target envelope sizes to see exact reams, storage unit & co-cut envelope outputs
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1.5 bg-slate-800 p-1 rounded-xl border border-slate-700">
                        <button
                            type="button"
                            onClick={() => setSubTab('PLANNER')}
                            className={`px-4 py-2 rounded-lg text-xs font-black transition flex items-center gap-1.5 cursor-pointer ${
                                subTab === 'PLANNER'
                                    ? 'bg-indigo-600 text-white shadow-sm'
                                    : 'text-slate-300 hover:text-white'
                            }`}
                        >
                            <Sparkles size={14} />
                            1. Auto Production Planner
                        </button>
                        <button
                            type="button"
                            onClick={() => setSubTab('DATA_LOG')}
                            className={`px-4 py-2 rounded-lg text-xs font-black transition flex items-center gap-1.5 cursor-pointer ${
                                subTab === 'DATA_LOG'
                                    ? 'bg-emerald-600 text-white shadow-sm'
                                    : 'text-slate-300 hover:text-white'
                            }`}
                        >
                            <ClipboardList size={14} />
                            2. Yield Training & Data Log ({recipes.length})
                        </button>
                    </div>
                </div>
            </div>

            {subTab === 'PLANNER' ? (
                <div className="space-y-6">
                    {/* SIMPLIFIED STEP-BY-STEP VISUAL SELECTOR BAR */}
                    <div className="bg-white border-2 border-slate-200 rounded-2xl p-5 shadow-xs space-y-5">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                            <div>
                                <h3 className="text-base font-black text-slate-900 uppercase tracking-tight">
                                    What Envelopes Do You Need To Make?
                                </h3>
                                <p className="text-xs text-slate-500 font-medium mt-0.5">
                                    Tap any box below to open the visual selector popup, or add a 2nd envelope size from the same paper
                                </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setActivePopup('SHORTAGES_LOW_STOCK')}
                                    className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 font-black text-xs flex items-center gap-1.5 transition cursor-pointer"
                                >
                                    <AlertTriangle size={14} className="text-rose-600" />
                                    Pick from Shortages / Low Stock ({packingShortagesList.length + lowStockProducts.length})
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setTrainPaperColour(targetColour);
                                        setTrainPaperGsm(targetGsm);
                                        setTrainWizardStep(1);
                                        setActivePopup('TRAIN_WIZARD');
                                    }}
                                    className="px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-black text-xs flex items-center gap-1.5 transition cursor-pointer"
                                >
                                    <Plus size={14} />
                                    Train New Paper Yield (Popup)
                                </button>
                            </div>
                        </div>

                        {/* VISUAL POPUP TRIGGER CARDS */}
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
                            {/* 1. Paper Colour & GSM Card */}
                            <div
                                onClick={() => {
                                    setPickerStep('COLOUR');
                                    setActivePopup('PICK_PRIMARY_TARGET');
                                }}
                                className="md:col-span-3 border-2 border-slate-200 hover:border-indigo-500 rounded-2xl p-4 bg-slate-50/60 hover:bg-indigo-50/40 cursor-pointer transition flex flex-col justify-between group"
                            >
                                <div className="flex items-center justify-between">
                                    <span className="text-[11px] font-black uppercase text-slate-500">
                                        1. Paper Colour & GSM
                                    </span>
                                    <span className="text-[11px] font-bold text-indigo-600 group-hover:underline">
                                        Change &rarr;
                                    </span>
                                </div>
                                <div className="flex items-center gap-3 mt-2">
                                    <PaperSwatch colour={targetColour} size="sm" />
                                    <div>
                                        <div className="text-xl font-black text-slate-900 leading-tight">
                                            {targetColour}
                                        </div>
                                        <div className="text-sm font-black text-indigo-700">{targetGsm}</div>
                                    </div>
                                </div>
                            </div>

                            {/* 2. Primary Target Envelope Size & Quantity */}
                            <div className="md:col-span-5 border-2 border-indigo-200 rounded-2xl p-4 bg-indigo-50/40 flex flex-col justify-between">
                                <div className="flex items-center justify-between">
                                    <span className="text-[11px] font-black uppercase text-indigo-900">
                                        2. Primary Target Envelope Size & Qty
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setPickerStep('SIZE');
                                            setActivePopup('PICK_PRIMARY_TARGET');
                                        }}
                                        className="text-xs font-black text-indigo-700 hover:text-indigo-950 bg-white px-2.5 py-1 rounded-lg border border-indigo-200 shadow-2xs cursor-pointer"
                                    >
                                        Choose Size (Popup)
                                    </button>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2 items-center">
                                    <div
                                        onClick={() => {
                                            setPickerStep('SIZE');
                                            setActivePopup('PICK_PRIMARY_TARGET');
                                        }}
                                        className="bg-white border-2 border-indigo-300 hover:border-indigo-600 rounded-xl p-3 cursor-pointer transition flex items-center justify-between"
                                    >
                                        <div>
                                            <div className="text-[10px] font-bold text-slate-400 uppercase">Size</div>
                                            <div className="text-2xl font-mono font-black text-indigo-950">
                                                {targetSize}
                                            </div>
                                        </div>
                                        <ChevronRight size={20} className="text-indigo-500" />
                                    </div>

                                    <div>
                                        <div className="text-[10px] font-bold text-slate-500 uppercase mb-1">
                                            Required Pieces
                                        </div>
                                        <input
                                            type="number"
                                            step="500"
                                            min="500"
                                            value={targetQty}
                                            onChange={e => setTargetQty(e.target.value)}
                                            className="w-full p-2.5 border-2 border-indigo-300 rounded-xl font-mono font-black text-xl text-indigo-950 bg-white focus:border-indigo-600 outline-none"
                                        />
                                        <div className="flex gap-1 mt-1.5">
                                            {[5000, 10000, 20000, 30000].map(q => (
                                                <button
                                                    key={q}
                                                    type="button"
                                                    onClick={() => setTargetQty(String(q))}
                                                    className={`flex-1 py-0.5 rounded text-[10px] font-mono font-black border transition cursor-pointer ${
                                                        parseInt(targetQty) === q
                                                            ? 'bg-indigo-600 text-white border-indigo-600'
                                                            : 'bg-white text-slate-600 border-slate-200 hover:bg-indigo-50'
                                                    }`}
                                                >
                                                    {q / 1000}k
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* 3. Option to Add One More Target Size from the Same Paper */}
                            <div className="md:col-span-4 border-2 border-dashed border-amber-300 rounded-2xl p-4 bg-amber-50/40 flex flex-col justify-between">
                                <div className="flex items-center justify-between">
                                    <span className="text-[11px] font-black uppercase text-amber-950">
                                        3. Second Envelope Size (Same Paper)
                                    </span>
                                    {secondTarget && (
                                        <button
                                            type="button"
                                            onClick={() => setSecondTarget(null)}
                                            className="text-xs font-bold text-red-600 hover:underline flex items-center gap-0.5 cursor-pointer"
                                        >
                                            <X size={13} /> Remove
                                        </button>
                                    )}
                                </div>

                                {!secondTarget ? (
                                    <button
                                        type="button"
                                        onClick={() => setActivePopup('ADD_SECOND_TARGET')}
                                        className="mt-2 w-full py-5 px-4 bg-white hover:bg-amber-100/60 border-2 border-amber-300 rounded-xl text-amber-950 font-black text-sm flex flex-col items-center justify-center gap-1 transition cursor-pointer shadow-2xs"
                                    >
                                        <span className="inline-flex items-center gap-1.5 text-amber-800">
                                            <Plus size={18} /> Add One More Target Size
                                        </span>
                                        <span className="text-[11px] font-bold text-amber-700">
                                            Cut a 2nd envelope size together from the same paper
                                        </span>
                                    </button>
                                ) : (
                                    <div className="mt-2 bg-white border-2 border-amber-400 rounded-xl p-3 space-y-2">
                                        <div className="flex items-center justify-between">
                                            <div>
                                                <span className="text-[10px] font-bold uppercase text-amber-700 block">
                                                    2nd Size on Same Sheet
                                                </span>
                                                <span className="text-2xl font-mono font-black text-amber-950">
                                                    + {secondTarget.size}
                                                </span>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => setActivePopup('ADD_SECOND_TARGET')}
                                                className="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 font-black text-xs cursor-pointer"
                                            >
                                                Change Size
                                            </button>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <span className="text-xs font-bold text-slate-600">Target Qty:</span>
                                            <input
                                                type="number"
                                                step="500"
                                                value={secondTarget.quantity}
                                                onChange={e =>
                                                    setSecondTarget({ ...secondTarget, quantity: e.target.value })
                                                }
                                                className="w-28 p-1.5 border border-amber-300 rounded-lg font-mono font-black text-sm text-center"
                                            />
                                            <span className="text-xs font-bold text-slate-400">pcs</span>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Optional Paper Size Filter Pill Bar */}
                        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                            <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-xs font-black text-slate-500 uppercase mr-1">
                                    Filter Paper Sheet Size:
                                </span>
                                {['ALL', ...STANDARD_PAPER_SIZES].map(ps => (
                                    <button
                                        key={ps}
                                        type="button"
                                        onClick={() => setPreferredPaperFilter(ps)}
                                        className={`px-3 py-1 rounded-lg text-xs font-mono font-black transition cursor-pointer ${
                                            preferredPaperFilter === ps
                                                ? 'bg-slate-900 text-white shadow-2xs'
                                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                        }`}
                                    >
                                        {ps === 'ALL' ? 'All Paper Sizes' : ps}
                                    </button>
                                ))}
                            </div>

                            <div className="flex items-center gap-1.5">
                                <span className="text-xs font-bold text-slate-500">Ream Rounding:</span>
                                {[
                                    { id: 'HALF_REAM', label: '0.5 Ream' },
                                    { id: 'WHOLE_REAM', label: 'Whole Ream' },
                                    { id: 'EXACT', label: 'Exact' }
                                ].map(rm => (
                                    <button
                                        key={rm.id}
                                        type="button"
                                        onClick={() => setRoundingMode(rm.id as any)}
                                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                                            roundingMode === rm.id
                                                ? 'bg-indigo-600 text-white'
                                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                        }`}
                                    >
                                        {rm.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* RECOMMENDED PAPER & MULTI-CUT OPTIONS */}
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-black text-slate-900 uppercase tracking-tight flex items-center gap-2">
                                <Scissors className="text-indigo-600" size={18} />
                                Recommended Paper & Co-Cut Options ({evaluatedOptions.length})
                            </h3>
                            <span className="text-xs font-bold text-slate-500">
                                Click any option card to customize sizes/reams in a popup or assign to a Cutting Master
                            </span>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                            {evaluatedOptions.map((opt, index) => {
                                const isBest = index === 0;
                                return (
                                    <div
                                        key={opt.id}
                                        className={`bg-white rounded-2xl border-2 transition-all overflow-hidden flex flex-col justify-between ${
                                            isBest
                                                ? 'border-indigo-500 shadow-md'
                                                : 'border-slate-200 hover:border-indigo-300 shadow-xs'
                                        }`}
                                    >
                                        <div>
                                            {/* Card Header: Paper Size, Unit Stock & Reams Required */}
                                            <div
                                                className={`p-4 border-b flex items-center justify-between gap-3 ${
                                                    isBest ? 'bg-indigo-50/70 border-indigo-100' : 'bg-slate-50 border-slate-100'
                                                }`}
                                            >
                                                <div className="flex items-center gap-3">
                                                    <div className="px-3 py-2 rounded-xl bg-slate-900 text-white font-mono font-black text-xl">
                                                        {opt.paperSize}
                                                    </div>
                                                    <div>
                                                        <div className="flex items-center gap-2 flex-wrap">
                                                            <span className="font-black text-slate-900 text-base">
                                                                {opt.paperColour} • {opt.paperGsm}
                                                            </span>
                                                            {isBest && (
                                                                <span className="text-xs font-black text-indigo-700">
                                                                    · Best Match
                                                                </span>
                                                            )}
                                                            {opt.matchedBothTargets && (
                                                                <span className="text-xs font-black text-amber-800">
                                                                    · Cuts Both Targets
                                                                </span>
                                                            )}
                                                        </div>
                                                        <div className="text-xs font-bold text-slate-500 mt-0.5">
                                                            {opt.sourceLabel}
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Reams to Pull */}
                                                <div className="text-right shrink-0 bg-white px-3.5 py-2 rounded-xl border border-slate-200">
                                                    <div className="text-[10px] font-black uppercase text-slate-400">
                                                        Pull Paper
                                                    </div>
                                                    <div className="text-2xl font-mono font-black text-indigo-700">
                                                        {opt.recommendedReams} <span className="text-xs">Reams</span>
                                                    </div>
                                                    <div className="text-[10px] font-mono font-bold text-slate-500">
                                                        {opt.recommendedSheets.toLocaleString()} Sheets
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Storage Unit & Available Stock Bar */}
                                            <div className="px-4 py-2.5 bg-white border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                                                <div className="flex items-center gap-2">
                                                    <span className="font-bold text-slate-500">Paper Stock Location:</span>
                                                    {opt.matchingPaperStocks.length > 0 ? (
                                                        <span className="font-black text-slate-900">
                                                            {opt.matchingPaperStocks
                                                                .map(ps => `Unit ${ps.unit || '1'} (${ps.reams} Reams)`)
                                                                .join(' · ')}
                                                        </span>
                                                    ) : (
                                                        <span className="font-bold text-amber-700">
                                                            Not in stock ({opt.paperSize} {opt.paperColour} {opt.paperGsm})
                                                        </span>
                                                    )}
                                                </div>
                                                <span
                                                    className={`font-black ${
                                                        opt.hasEnoughStock ? 'text-emerald-700' : 'text-rose-600'
                                                    }`}
                                                >
                                                    {opt.hasEnoughStock
                                                        ? `✓ Sufficient Stock (${opt.totalAvailableReams} Reams)`
                                                        : `⚠ Need ${(opt.recommendedReams - opt.totalAvailableReams).toFixed(1)} More Reams`}
                                                </span>
                                            </div>

                                            {/* Envelopes Coming Out Table */}
                                            <div className="p-4 space-y-2">
                                                <div className="flex items-center justify-between text-[11px] font-black uppercase text-slate-400 px-1">
                                                    <span>Envelopes Coming Out of {opt.paperSize}</span>
                                                    <span>Yield / Total Output</span>
                                                </div>

                                                <div className="space-y-2">
                                                    {opt.outputsBreakdown.map((ob, idx) => (
                                                        <div
                                                            key={idx}
                                                            className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                                                                ob.isTarget
                                                                    ? 'bg-indigo-50/70 border-indigo-200'
                                                                    : ob.isSecondaryTarget
                                                                    ? 'bg-amber-50/80 border-amber-300'
                                                                    : 'bg-slate-50 border-slate-200'
                                                            }`}
                                                        >
                                                            <div className="min-w-0">
                                                                <div className="flex items-center gap-2 flex-wrap">
                                                                    <span className="font-mono font-black text-base text-slate-900">
                                                                        {ob.size}
                                                                    </span>
                                                                    <span className="text-xs font-black text-indigo-700">
                                                                        × {ob.ups} Cuts/Sheet ({ob.perReam.toLocaleString()}/Ream)
                                                                    </span>
                                                                    {ob.isTarget && (
                                                                        <span className="text-[11px] font-black text-indigo-800">
                                                                            · Target 1
                                                                        </span>
                                                                    )}
                                                                    {ob.isSecondaryTarget && (
                                                                        <span className="text-[11px] font-black text-amber-900">
                                                                            · Target 2
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <div className="text-xs text-slate-600 font-bold truncate mt-0.5">
                                                                    {ob.matchedProduct?.name || `${ob.size} ${opt.paperGsm} ${opt.paperColour}`}
                                                                    {ob.packingShortage > 0 && (
                                                                        <span className="text-rose-600 font-black ml-2">
                                                                            · Packing Need: {ob.packingShortage.toLocaleString()}
                                                                        </span>
                                                                    )}
                                                                    {ob.isLowStock && ob.packingShortage === 0 && (
                                                                        <span className="text-amber-700 font-black ml-2">
                                                                            · Low Stock ({ob.currentStock.toLocaleString()})
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </div>

                                                            <div className="text-right shrink-0">
                                                                <div className="font-mono font-black text-lg text-slate-900">
                                                                    {ob.totalProduced.toLocaleString()}
                                                                </div>
                                                                <div className="text-[10px] font-bold text-slate-400 uppercase">
                                                                    Pieces
                                                                </div>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>

                                        {/* Card Footer Actions -> Opens Detailed Popup or Quick Assign */}
                                        <div className="p-4 bg-slate-50 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setActiveOptionId(opt.id);
                                                    setShowAddCompanionInModal(false);
                                                    setActivePopup('OPTION_DETAIL');
                                                }}
                                                className="flex-1 py-2.5 px-4 bg-white hover:bg-indigo-50 text-indigo-700 border-2 border-indigo-200 rounded-xl font-black text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                                            >
                                                <Pencil size={14} />
                                                Customize Sizes / Reams (Popup)
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setActiveOptionId(opt.id);
                                                    setShowAddCompanionInModal(false);
                                                    setActivePopup('OPTION_DETAIL');
                                                }}
                                                className="flex-1 py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-black text-xs flex items-center justify-center gap-1.5 shadow-xs transition cursor-pointer"
                                            >
                                                <CheckCircle2 size={15} />
                                                Select & Assign Cut
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            ) : (
                /* SUB-TAB 2: YIELD TRAINING & DATA LOG + EXPORT */
                <div className="space-y-6">
                    {trainSuccessMsg && (
                        <div className="bg-emerald-600 text-white p-4 rounded-2xl shadow-md flex items-center justify-between">
                            <div className="flex items-center gap-2.5 font-black text-sm">
                                <CheckCircle2 size={20} />
                                <span>{trainSuccessMsg}</span>
                            </div>
                            <button onClick={() => setTrainSuccessMsg(null)} className="p-1 hover:bg-white/20 rounded-lg">
                                <X size={18} />
                            </button>
                        </div>
                    )}

                    {/* Action Header for Yield Training & Export */}
                    <div className="bg-white border-2 border-slate-200 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                            <h3 className="text-lg font-black text-slate-900">
                                Paper-to-Envelope Yield Training & Cutting Log
                            </h3>
                            <p className="text-xs text-slate-500 font-medium mt-0.5">
                                Train which envelope sizes & cuttings per ream come out of each paper size, or export your cutting data for forecasting
                            </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                            <button
                                type="button"
                                onClick={() => {
                                    setTrainWizardStep(1);
                                    setActivePopup('TRAIN_WIZARD');
                                }}
                                className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-black text-xs flex items-center gap-2 shadow-sm cursor-pointer"
                            >
                                <Plus size={16} />
                                Train New Paper Yield (Step-by-Step Popup)
                            </button>
                            <button
                                type="button"
                                onClick={handleExportCSV}
                                className="px-3.5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-black text-xs flex items-center gap-1.5 shadow-xs cursor-pointer"
                            >
                                <Download size={15} />
                                Export CSV (Excel)
                            </button>
                            <button
                                type="button"
                                onClick={handleExportJSON}
                                className="px-3.5 py-2.5 bg-slate-800 hover:bg-slate-900 text-white rounded-xl font-black text-xs flex items-center gap-1.5 cursor-pointer"
                            >
                                <Download size={15} />
                                Export JSON
                            </button>
                            <label className="px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 rounded-xl font-black text-xs flex items-center gap-1.5 cursor-pointer">
                                <Upload size={15} />
                                Import CSV / JSON
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept=".csv,.json"
                                    onChange={handleImportFile}
                                    className="hidden"
                                />
                            </label>
                        </div>
                    </div>

                    {/* Filter Bar */}
                    <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
                        <div className="relative w-full sm:w-80">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                            <input
                                type="text"
                                placeholder="Search by paper size, envelope size, GSM..."
                                value={logSearch}
                                onChange={e => setLogSearch(e.target.value)}
                                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold outline-none focus:border-indigo-500"
                            />
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                            {['ALL', ...STANDARD_PAPER_SIZES].map(ps => (
                                <button
                                    key={ps}
                                    type="button"
                                    onClick={() => setLogPaperSizeFilter(ps)}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-mono font-black transition cursor-pointer ${
                                        logPaperSizeFilter === ps
                                            ? 'bg-indigo-600 text-white'
                                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                    }`}
                                >
                                    {ps === 'ALL' ? 'All Papers' : ps}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Trained Yield Recipes Grid */}
                    <div className="bg-white border-2 border-slate-200 rounded-2xl p-5 space-y-4">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                            <h4 className="font-black text-sm text-slate-900 uppercase">
                                Trained Paper-to-Envelope Yield Combinations ({filteredRecipes.length})
                            </h4>
                            <button
                                type="button"
                                onClick={() => {
                                    setTrainWizardStep(1);
                                    setActivePopup('TRAIN_WIZARD');
                                }}
                                className="text-xs font-black text-indigo-600 hover:underline flex items-center gap-1 cursor-pointer"
                            >
                                <Plus size={14} /> Add Combination
                            </button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {filteredRecipes.map(r => (
                                <div
                                    key={r.id}
                                    className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 hover:border-indigo-300 transition flex flex-col justify-between gap-3"
                                >
                                    <div>
                                        <div className="flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-2">
                                                <span className="px-2.5 py-1 rounded-lg bg-slate-900 text-white font-mono font-black text-sm">
                                                    {r.paperSize}
                                                </span>
                                                <span className="font-black text-sm text-slate-900">
                                                    {r.paperColour} • {r.paperGsm}
                                                </span>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={async () => {
                                                    await InventoryService.deleteCuttingRecipe(r.id);
                                                    loadData();
                                                }}
                                                className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                                                title="Delete Recipe"
                                            >
                                                <Trash size={14} />
                                            </button>
                                        </div>

                                        <div className="mt-3 space-y-1.5">
                                            {r.outputs.map((o, idx) => (
                                                <div
                                                    key={idx}
                                                    className="bg-white px-3 py-1.5 rounded-lg border border-slate-200 flex items-center justify-between text-xs"
                                                >
                                                    <span className="font-mono font-black text-slate-900">{o.size}</span>
                                                    <span className="font-mono font-bold text-indigo-700">
                                                        {o.ups} UPS = {(o.perReamYield || o.ups * 500).toLocaleString()} pcs/ream
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="flex items-center justify-between pt-2 border-t border-slate-200/70 text-[11px] text-slate-500 font-bold">
                                        <span>Unit {r.paperUnit || '1'} · Used {r.timesUsed || 1}x</span>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const first = r.outputs[0];
                                                if (first) {
                                                    setTargetSize(first.size);
                                                    if (r.paperColour && r.paperColour !== 'Any') setTargetColour(r.paperColour);
                                                    if (r.paperGsm && r.paperGsm !== 'Any') setTargetGsm(r.paperGsm);
                                                    if (r.outputs[1]) {
                                                        setSecondTarget({ size: r.outputs[1].size, quantity: '15000' });
                                                    }
                                                    setSubTab('PLANNER');
                                                }
                                            }}
                                            className="text-indigo-600 hover:underline font-black cursor-pointer"
                                        >
                                            Use in Planner &rarr;
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Historical Cutting Orders Log Table */}
                    <div className="bg-white border-2 border-slate-200 rounded-2xl overflow-hidden">
                        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
                            <h4 className="font-black text-sm text-slate-900 uppercase">
                                Historical Cutting Orders Log ({filteredLogOrders.length})
                            </h4>
                            <span className="text-xs text-slate-500 font-bold">
                                Automatically feeds the Production Planner
                            </span>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-xs text-left">
                                <thead className="bg-slate-100 text-slate-600 uppercase font-black">
                                    <tr>
                                        <th className="p-3">Date</th>
                                        <th className="p-3">Cutting Master</th>
                                        <th className="p-3">Paper Pulled</th>
                                        <th className="p-3">Reams / Sheets</th>
                                        <th className="p-3">Envelopes Cut & Yield</th>
                                        <th className="p-3">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredLogOrders.slice(0, 40).map(ord => {
                                        const cutterName =
                                            cutters.find(c => c.id === ord.assignedTo)?.name ||
                                            ord.assignedCutter ||
                                            'Master';
                                        const reams = ord.paperReams || (ord.paperQuantity || 500) / 500;
                                        const sheets = ord.paperQuantity || Math.round(reams * 500);
                                        return (
                                            <tr key={ord.id} className="hover:bg-slate-50">
                                                <td className="p-3 font-mono font-bold text-slate-600">
                                                    {(ord.dateCreated || ord.date || '').split('T')[0]}
                                                </td>
                                                <td className="p-3 font-black text-slate-900">{cutterName}</td>
                                                <td className="p-3 font-bold text-slate-800">
                                                    {ord.paperType || `${ord.paperSize} ${ord.paperColour} ${ord.paperGsm}`}
                                                    <span className="text-slate-400 ml-1">
                                                        (Unit {ord.paperUnit || '1'})
                                                    </span>
                                                </td>
                                                <td className="p-3 font-mono font-black text-indigo-700">
                                                    {reams} Rm ({sheets.toLocaleString()} sh)
                                                </td>
                                                <td className="p-3">
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {(ord.outputs || []).map((out, i) => {
                                                            const ups =
                                                                out.ups ||
                                                                (sheets > 0
                                                                    ? Number(((out.plannedQuantity || 0) / sheets).toFixed(2))
                                                                    : 1);
                                                            return (
                                                                <span
                                                                    key={i}
                                                                    className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-900 border border-indigo-200 font-mono font-bold"
                                                                >
                                                                    {out.size || out.productName?.split(' ')[0]}: {ups} UPS (
                                                                    {(out.plannedQuantity || 0).toLocaleString()} pcs)
                                                                </span>
                                                            );
                                                        })}
                                                    </div>
                                                </td>
                                                <td className="p-3 font-black text-slate-700">{ord.status}</td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* ===================================================================== */}
            {/* POPUP 1: VISUAL TARGET ENVELOPE SELECTOR (COLOUR -> GSM -> SIZE)      */}
            {/* ===================================================================== */}
            {activePopup === 'PICK_PRIMARY_TARGET' && (
                <div className="fixed inset-0 bg-black/65 z-50 flex items-center justify-center p-4 animate-in zoom-in duration-150">
                    <div className="bg-white rounded-3xl w-full max-w-3xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
                        <div className="p-5 bg-slate-900 text-white flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                {pickerStep !== 'COLOUR' && (
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setPickerStep(pickerStep === 'SIZE' ? 'GSM' : 'COLOUR')
                                        }
                                        className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                                    >
                                        <ChevronLeft size={20} />
                                    </button>
                                )}
                                <div>
                                    <h3 className="text-lg font-black uppercase">
                                        {pickerStep === 'COLOUR' && 'Step 1: Select Paper Colour'}
                                        {pickerStep === 'GSM' && `Step 2: Select Paper GSM (${targetColour})`}
                                        {pickerStep === 'SIZE' &&
                                            `Step 3: Select Target Envelope Size (${targetColour} • ${targetGsm})`}
                                    </h3>
                                    <div className="flex items-center gap-2 text-xs text-slate-300 font-bold mt-0.5">
                                        <button
                                            type="button"
                                            onClick={() => setPickerStep('COLOUR')}
                                            className={pickerStep === 'COLOUR' ? 'text-amber-400 underline' : ''}
                                        >
                                            1. {targetColour}
                                        </button>
                                        <span>&rarr;</span>
                                        <button
                                            type="button"
                                            onClick={() => setPickerStep('GSM')}
                                            className={pickerStep === 'GSM' ? 'text-amber-400 underline' : ''}
                                        >
                                            2. {targetGsm}
                                        </button>
                                        <span>&rarr;</span>
                                        <button
                                            type="button"
                                            onClick={() => setPickerStep('SIZE')}
                                            className={pickerStep === 'SIZE' ? 'text-amber-400 underline' : ''}
                                        >
                                            3. Size ({targetSize})
                                        </button>
                                    </div>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setActivePopup('NONE')}
                                className="p-2 rounded-full hover:bg-white/10 text-white cursor-pointer"
                            >
                                <X size={22} />
                            </button>
                        </div>

                        <div className="p-6 overflow-y-auto space-y-5 flex-1">
                            {pickerStep === 'COLOUR' && (
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                    {availablePaperColours.map(col => {
                                        const theme = getPaperTheme(col);
                                        const isSel = targetColour.toLowerCase() === col.toLowerCase();
                                        return (
                                            <button
                                                key={col}
                                                type="button"
                                                onClick={() => {
                                                    setTargetColour(col);
                                                    setPickerStep('GSM');
                                                }}
                                                className={`p-5 rounded-2xl border-2 flex flex-col items-center gap-2 transition cursor-pointer ${
                                                    isSel
                                                        ? 'border-indigo-600 ring-2 ring-indigo-300 bg-indigo-50'
                                                        : `${theme.cardBg} ${theme.cardBorder} hover:scale-[1.02]`
                                                }`}
                                            >
                                                <PaperSwatch colour={col} size="md" />
                                                <span className="font-black text-base text-slate-900">{col}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            )}

                            {pickerStep === 'GSM' && (
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                                    {availablePaperGsms.map(g => {
                                        const isSel = targetGsm === g;
                                        return (
                                            <button
                                                key={g}
                                                type="button"
                                                onClick={() => {
                                                    setTargetGsm(g);
                                                    setPickerStep('SIZE');
                                                }}
                                                className={`p-5 rounded-2xl border-2 font-black text-lg transition cursor-pointer ${
                                                    isSel
                                                        ? 'bg-indigo-600 text-white border-indigo-700 shadow-md'
                                                        : 'bg-slate-50 text-slate-900 border-slate-200 hover:border-indigo-400'
                                                }`}
                                            >
                                                {g}
                                            </button>
                                        );
                                    })}
                                </div>
                            )}

                            {pickerStep === 'SIZE' && (
                                <div className="space-y-4">
                                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                                        {availableEnvelopeSizes.map(s => {
                                            const isSel = targetSize === s;
                                            return (
                                                <button
                                                    key={s}
                                                    type="button"
                                                    onClick={() => {
                                                        setTargetSize(s);
                                                        setActivePopup('NONE');
                                                    }}
                                                    className={`py-4 px-3 rounded-xl font-mono font-black text-base border-2 transition cursor-pointer ${
                                                        isSel
                                                            ? 'bg-indigo-600 text-white border-indigo-700 shadow-md'
                                                            : 'bg-slate-50 text-slate-900 border-slate-200 hover:border-indigo-400'
                                                    }`}
                                                >
                                                    {s}
                                                </button>
                                            );
                                        })}
                                    </div>

                                    <div className="pt-3 border-t border-slate-200 flex items-center gap-2">
                                        <input
                                            type="text"
                                            placeholder="Or type custom size (e.g. 9.5x4.25)..."
                                            value={customSizeInput}
                                            onChange={e => setCustomSizeInput(e.target.value)}
                                            className="flex-1 p-3 border-2 border-slate-200 rounded-xl font-mono font-bold text-sm"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (customSizeInput.trim()) {
                                                    setTargetSize(customSizeInput.trim());
                                                    setCustomSizeInput('');
                                                    setActivePopup('NONE');
                                                }
                                            }}
                                            className="px-5 py-3 bg-slate-900 text-white rounded-xl font-black text-xs cursor-pointer"
                                        >
                                            Use Custom Size
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* ===================================================================== */}
            {/* POPUP 2: ADD SECOND TARGET ENVELOPE SIZE FROM THE SAME PAPER          */}
            {/* ===================================================================== */}
            {activePopup === 'ADD_SECOND_TARGET' && (
                <div className="fixed inset-0 bg-black/65 z-50 flex items-center justify-center p-4 animate-in zoom-in duration-150">
                    <div className="bg-white rounded-3xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
                        <div className="p-5 bg-amber-600 text-white flex items-center justify-between">
                            <div>
                                <h3 className="text-lg font-black uppercase">
                                    Add 2nd Envelope Size (From Same {targetColour} {targetGsm} Paper)
                                </h3>
                                <p className="text-xs text-amber-100 font-bold mt-0.5">
                                    Primary Target: {targetSize} ({parseInt(targetQty).toLocaleString()} pcs) — Select another size to cut together
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setActivePopup('NONE')}
                                className="p-1.5 rounded-full hover:bg-white/20 text-white cursor-pointer"
                            >
                                <X size={22} />
                            </button>
                        </div>

                        <div className="p-6 overflow-y-auto space-y-5">
                            <div>
                                <label className="block text-xs font-black uppercase text-slate-500 mb-2">
                                    1. Required Quantity for 2nd Size
                                </label>
                                <div className="flex items-center gap-2">
                                    <input
                                        type="number"
                                        step="500"
                                        value={secondTargetQtyInput}
                                        onChange={e => setSecondTargetQtyInput(e.target.value)}
                                        className="w-40 p-2.5 border-2 border-amber-400 rounded-xl font-mono font-black text-lg text-center"
                                    />
                                    <div className="flex gap-1.5">
                                        {[5000, 10000, 15000, 20000].map(q => (
                                            <button
                                                key={q}
                                                type="button"
                                                onClick={() => setSecondTargetQtyInput(String(q))}
                                                className={`px-3 py-2 rounded-xl font-mono font-black text-xs border cursor-pointer ${
                                                    parseInt(secondTargetQtyInput) === q
                                                        ? 'bg-amber-600 text-white border-amber-700'
                                                        : 'bg-slate-100 text-slate-700 border-slate-200'
                                                }`}
                                            >
                                                {q / 1000}k
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-black uppercase text-slate-500 mb-2">
                                    2. Tap 2nd Envelope Size to Cut Alongside {targetSize}
                                </label>
                                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                                    {compatibleCompanionSizesForPaper.map(s => {
                                        const matchedProd = findMatchingProduct(s, targetColour, targetGsm);
                                        const stock = matchedProd
                                            ? (matchedProd.current_stock_factory || 0) +
                                              (matchedProd.current_stock_office || 0) +
                                              (matchedProd.current_stock_cut || 0)
                                            : 0;
                                        const isLow = matchedProd && stock < 5000;
                                        return (
                                            <button
                                                key={s}
                                                type="button"
                                                onClick={() => {
                                                    setSecondTarget({
                                                        size: s,
                                                        quantity: secondTargetQtyInput || '15000'
                                                    });
                                                    setActivePopup('NONE');
                                                }}
                                                className={`p-3.5 rounded-xl border-2 text-left transition cursor-pointer flex flex-col justify-between ${
                                                    secondTarget?.size === s
                                                        ? 'bg-amber-600 text-white border-amber-700 shadow-md'
                                                        : isLow
                                                        ? 'bg-rose-50/70 border-rose-300 hover:border-amber-500'
                                                        : 'bg-slate-50 border-slate-200 hover:border-amber-500'
                                                }`}
                                            >
                                                <div className="font-mono font-black text-base">{s}</div>
                                                <div
                                                    className={`text-[10px] font-bold mt-1 ${
                                                        secondTarget?.size === s
                                                            ? 'text-amber-100'
                                                            : isLow
                                                            ? 'text-rose-700'
                                                            : 'text-slate-500'
                                                    }`}
                                                >
                                                    {isLow ? `Low Stock: ${stock.toLocaleString()}` : `Stock: ${stock.toLocaleString()}`}
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ===================================================================== */}
            {/* POPUP 3: PICK FROM PACKING SHORTAGES OR LOW STOCK                     */}
            {/* ===================================================================== */}
            {activePopup === 'SHORTAGES_LOW_STOCK' && (
                <div className="fixed inset-0 bg-black/65 z-50 flex items-center justify-center p-4 animate-in zoom-in duration-150">
                    <div className="bg-white rounded-3xl w-full max-w-4xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
                        <div className="p-5 bg-rose-600 text-white flex items-center justify-between">
                            <div>
                                <h3 className="text-lg font-black uppercase">
                                    Select Target from Packing Shortages or Low Stock
                                </h3>
                                <p className="text-xs text-rose-100 font-bold mt-0.5">
                                    Set as Primary Target or add as 2nd Target Size on the same paper
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setActivePopup('NONE')}
                                className="p-1.5 rounded-full hover:bg-white/20 text-white cursor-pointer"
                            >
                                <X size={22} />
                            </button>
                        </div>

                        <div className="p-6 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-6">
                            {/* Left: Packing Shortages */}
                            <div className="space-y-3">
                                <h4 className="font-black text-sm text-rose-900 uppercase border-b pb-2">
                                    Upcoming Packing Order Shortages ({packingShortagesList.length})
                                </h4>
                                {packingShortagesList.length === 0 ? (
                                    <div className="text-xs text-slate-400 font-bold py-8 text-center bg-slate-50 rounded-xl">
                                        No pending packing shortages.
                                    </div>
                                ) : (
                                    <div className="space-y-2.5">
                                        {packingShortagesList.map((item, idx) => {
                                            const specs = extractProductSpecs(item.product);
                                            const sugQty = Math.max(5000, Math.ceil(item.shortage / 1000) * 1000);
                                            return (
                                                <div
                                                    key={idx}
                                                    className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex flex-col gap-2"
                                                >
                                                    <div className="flex justify-between items-start">
                                                        <div>
                                                            <div className="font-black text-sm text-slate-900">
                                                                {item.product.name}
                                                            </div>
                                                            <div className="text-xs font-bold text-rose-700">
                                                                Shortage: {item.shortage.toLocaleString()} pcs (Order Need: {item.reqQty.toLocaleString()})
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <div className="flex gap-2">
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setTargetSize(specs.size);
                                                                setTargetColour(specs.colour);
                                                                setTargetGsm(specs.gsm);
                                                                setTargetQty(String(sugQty));
                                                                setActivePopup('NONE');
                                                            }}
                                                            className="flex-1 py-1.5 px-3 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-black text-xs cursor-pointer"
                                                        >
                                                            Set Primary Target ({sugQty.toLocaleString()})
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setSecondTarget({
                                                                    size: specs.size,
                                                                    quantity: String(sugQty)
                                                                });
                                                                setActivePopup('NONE');
                                                            }}
                                                            className="py-1.5 px-3 bg-amber-100 hover:bg-amber-200 text-amber-900 rounded-lg font-black text-xs cursor-pointer"
                                                        >
                                                            + As 2nd Size
                                                        </button>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>

                            {/* Right: Factory Low Stock */}
                            <div className="space-y-3">
                                <h4 className="font-black text-sm text-amber-900 uppercase border-b pb-2">
                                    Factory Low Stock (&lt; 10,000 Pcs)
                                </h4>
                                <div className="space-y-2.5 max-h-[55vh] overflow-y-auto pr-1">
                                    {lowStockProducts.map(p => {
                                        const specs = extractProductSpecs(p);
                                        const sugQty = Math.max(10000, Math.ceil((15000 - p.totalStock) / 5000) * 5000);
                                        return (
                                            <div
                                                key={p.id}
                                                className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 flex flex-col gap-2"
                                            >
                                                <div className="flex justify-between items-center">
                                                    <div className="font-black text-sm text-slate-900">{p.name}</div>
                                                    <span className="font-mono font-black text-xs text-rose-600">
                                                        Stock: {p.totalStock.toLocaleString()}
                                                    </span>
                                                </div>
                                                <div className="flex gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setTargetSize(specs.size);
                                                            setTargetColour(specs.colour);
                                                            setTargetGsm(specs.gsm);
                                                            setTargetQty(String(sugQty));
                                                            setActivePopup('NONE');
                                                        }}
                                                        className="flex-1 py-1.5 px-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-black text-xs cursor-pointer"
                                                    >
                                                        Set Primary ({sugQty.toLocaleString()})
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setSecondTarget({
                                                                size: specs.size,
                                                                quantity: String(sugQty)
                                                            });
                                                            setActivePopup('NONE');
                                                        }}
                                                        className="py-1.5 px-3 bg-amber-200/80 hover:bg-amber-300 text-amber-950 rounded-lg font-black text-xs cursor-pointer"
                                                    >
                                                        + As 2nd Size
                                                    </button>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ===================================================================== */}
            {/* POPUP 4: OPTION CUSTOMIZATION & DIRECT CUTTING MASTER ASSIGNMENT      */}
            {/* ===================================================================== */}
            {activePopup === 'OPTION_DETAIL' && activeOption && (
                <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4 animate-in zoom-in duration-150">
                    <div className="bg-white rounded-3xl w-full max-w-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
                        <div className="p-5 bg-indigo-600 text-white flex items-center justify-between">
                            <div>
                                <h3 className="text-lg font-black uppercase">
                                    Customize & Assign Cut — {activeOption.paperSize} {activeOption.paperColour} {activeOption.paperGsm}
                                </h3>
                                <p className="text-xs text-indigo-100 font-bold mt-0.5">
                                    Storage Unit {activeOption.bestUnit} ({activeOption.totalAvailableReams} Reams in stock) • Adjust Reams, Co-Cut Sizes & Assign Master
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setActivePopup('NONE')}
                                className="p-1.5 rounded-full hover:bg-white/20 text-white cursor-pointer"
                            >
                                <X size={22} />
                            </button>
                        </div>

                        <div className="p-6 overflow-y-auto space-y-6 flex-1">
                            {/* 1. Reams to Pull Adjuster */}
                            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <div>
                                    <span className="text-xs font-black uppercase text-slate-500 block">
                                        1. Reams to Pull from Unit {activeOption.bestUnit}
                                    </span>
                                    <span className="text-xs font-bold text-slate-500">
                                        1 Ream = 500 Sheets ({activeOption.recommendedSheets.toLocaleString()} Sheets Total)
                                    </span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setCustomReamOverrides(prev => ({
                                                ...prev,
                                                [activeOption.id]: String(Math.max(0.5, activeOption.recommendedReams - 0.5))
                                            }))
                                        }
                                        className="px-3 py-2 bg-white border border-slate-300 rounded-xl font-black text-sm hover:bg-slate-100 cursor-pointer"
                                    >
                                        -0.5
                                    </button>
                                    <input
                                        type="number"
                                        step="0.25"
                                        min="0.5"
                                        value={
                                            customReamOverrides[activeOption.id] !== undefined
                                                ? customReamOverrides[activeOption.id]
                                                : String(activeOption.recommendedReams)
                                        }
                                        onChange={e =>
                                            setCustomReamOverrides(prev => ({
                                                ...prev,
                                                [activeOption.id]: e.target.value
                                            }))
                                        }
                                        className="w-28 p-2.5 border-2 border-indigo-400 rounded-xl font-mono font-black text-xl text-center bg-white"
                                    />
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setCustomReamOverrides(prev => ({
                                                ...prev,
                                                [activeOption.id]: String(activeOption.recommendedReams + 0.5)
                                            }))
                                        }
                                        className="px-3 py-2 bg-white border border-slate-300 rounded-xl font-black text-sm hover:bg-slate-100 cursor-pointer"
                                    >
                                        +0.5
                                    </button>
                                </div>
                            </div>

                            {/* 2. Envelope Sizes Coming Out of This Paper */}
                            <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-black uppercase text-slate-500">
                                        2. Envelope Sizes & Cuts/Sheet (UPS) from {activeOption.paperSize}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => setShowAddCompanionInModal(!showAddCompanionInModal)}
                                        className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-black text-xs flex items-center gap-1 cursor-pointer"
                                    >
                                        <Plus size={14} /> Add Another Size on this Paper
                                    </button>
                                </div>

                                {showAddCompanionInModal && (
                                    <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-300 space-y-3">
                                        <div className="text-xs font-black uppercase text-amber-950">
                                            Tap Envelope Size & Cuts/Sheet to Add on {activeOption.paperSize}
                                        </div>
                                        <div className="flex flex-wrap gap-1.5">
                                            {STANDARD_ENVELOPE_SIZES.map(s => (
                                                <button
                                                    key={s}
                                                    type="button"
                                                    onClick={() => setNewCompanionSize(s)}
                                                    className={`px-2.5 py-1.5 rounded-lg font-mono font-black text-xs border cursor-pointer ${
                                                        newCompanionSize === s
                                                            ? 'bg-amber-600 text-white border-amber-700'
                                                            : 'bg-white text-slate-800 border-slate-200'
                                                    }`}
                                                >
                                                    {s}
                                                </button>
                                            ))}
                                        </div>
                                        <div className="flex items-center justify-between pt-2">
                                            <div className="flex items-center gap-1.5">
                                                <span className="text-xs font-bold text-amber-900">Cuts/Sheet (UPS):</span>
                                                {['1', '2', '3', '4'].map(u => (
                                                    <button
                                                        key={u}
                                                        type="button"
                                                        onClick={() => setNewCompanionUps(u)}
                                                        className={`px-3 py-1 rounded-lg font-mono font-black text-xs border cursor-pointer ${
                                                            newCompanionUps === u
                                                                ? 'bg-slate-900 text-white border-slate-900'
                                                                : 'bg-white text-slate-800 border-slate-300'
                                                        }`}
                                                    >
                                                        {u} UPS
                                                    </button>
                                                ))}
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    handleAddCompanionToOption(
                                                        activeOption.id,
                                                        activeOption.outputsBreakdown.map(o => ({
                                                            size: o.size,
                                                            ups: o.ups
                                                        }))
                                                    )
                                                }
                                                className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-black text-xs cursor-pointer"
                                            >
                                                + Add Size to Sheet
                                            </button>
                                        </div>
                                    </div>
                                )}

                                <div className="space-y-2.5">
                                    {activeOption.outputsBreakdown.map((ob, idx) => {
                                        const baseOuts = activeOption.outputsBreakdown.map(o => ({
                                            size: o.size,
                                            ups: o.ups
                                        }));
                                        return (
                                            <div
                                                key={idx}
                                                className="p-3.5 rounded-2xl border-2 border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                                            >
                                                <div>
                                                    <div className="flex items-center gap-2">
                                                        <span className="font-mono font-black text-lg text-slate-900">
                                                            {ob.size}
                                                        </span>
                                                        <span className="text-xs font-bold text-slate-500">
                                                            ({ob.matchedProduct?.name || `${ob.size} ${activeOption.paperGsm}`})
                                                        </span>
                                                    </div>
                                                    <div className="text-xs font-mono font-bold text-indigo-700 mt-0.5">
                                                        {ob.perReam.toLocaleString()} pcs/ream &rarr; Total:{' '}
                                                        <span className="font-black text-base">
                                                            {ob.totalProduced.toLocaleString()} pcs
                                                        </span>
                                                    </div>
                                                </div>

                                                <div className="flex items-center gap-1.5">
                                                    {[1, 2, 3, 4, 5, 6].map(u => (
                                                        <button
                                                            key={u}
                                                            type="button"
                                                            onClick={() =>
                                                                handleAdjustOptionUps(activeOption.id, baseOuts, idx, u)
                                                            }
                                                            className={`px-2.5 py-1.5 rounded-lg font-mono font-black text-xs border transition cursor-pointer ${
                                                                ob.ups === u
                                                                    ? 'bg-indigo-600 text-white border-indigo-700'
                                                                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                                                            }`}
                                                        >
                                                            {u} UPS
                                                        </button>
                                                    ))}
                                                    {activeOption.outputsBreakdown.length > 1 && (
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                handleRemoveCompanionFromOption(
                                                                    activeOption.id,
                                                                    baseOuts,
                                                                    idx
                                                                )
                                                            }
                                                            className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg ml-1 cursor-pointer"
                                                            title="Remove Size"
                                                        >
                                                            <Trash size={15} />
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* 3. Select Cutting Master */}
                            <div className="space-y-2">
                                <span className="text-xs font-black uppercase text-slate-500 block">
                                    3. Select Cutting Master
                                </span>
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                                    {(cutters || []).map(c => (
                                        <button
                                            key={c.id}
                                            type="button"
                                            onClick={() => setSelectedCutterForDirect(c.id)}
                                            className={`p-3 rounded-xl border-2 text-left font-black text-sm flex items-center gap-2 transition cursor-pointer ${
                                                selectedCutterForDirect === c.id
                                                    ? 'bg-indigo-600 text-white border-indigo-700 shadow-sm'
                                                    : 'bg-slate-50 text-slate-800 border-slate-200 hover:border-indigo-300'
                                            }`}
                                        >
                                            <User size={16} />
                                            <span className="truncate">{c.name}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div className="p-5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row gap-3">
                            {onLoadIntoPlanForm && (
                                <button
                                    type="button"
                                    onClick={() => handleLoadOptionToWizard(activeOption)}
                                    className="flex-1 py-3.5 px-4 bg-white hover:bg-slate-100 text-slate-800 border-2 border-slate-300 rounded-xl font-black text-xs uppercase cursor-pointer"
                                >
                                    Load into Plan Order Wizard
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => handleDirectAssignOrder(activeOption)}
                                className="flex-1 py-3.5 px-6 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-black text-sm uppercase shadow-md flex items-center justify-center gap-2 cursor-pointer"
                            >
                                <CheckCircle2 size={18} />
                                Confirm & Assign Cutting Order ({activeOption.recommendedReams} Reams)
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ===================================================================== */}
            {/* POPUP 5: STEP-BY-STEP YIELD TRAINING WIZARD                           */}
            {/* ===================================================================== */}
            {activePopup === 'TRAIN_WIZARD' && (
                <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4 animate-in zoom-in duration-150">
                    <div className="bg-white rounded-3xl w-full max-w-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
                        <div className="p-5 bg-emerald-700 text-white flex items-center justify-between">
                            <div>
                                <h3 className="text-lg font-black uppercase">
                                    Train Paper-to-Envelope Cutting Yield (Step {trainWizardStep} of 4)
                                </h3>
                                <div className="flex items-center gap-2 text-xs text-emerald-100 font-bold mt-1">
                                    <button
                                        type="button"
                                        onClick={() => setTrainWizardStep(1)}
                                        className={trainWizardStep === 1 ? 'underline text-white font-black' : ''}
                                    >
                                        1. Paper ({customTrainPaperSize || trainPaperSize})
                                    </button>
                                    <span>&rarr;</span>
                                    <button
                                        type="button"
                                        onClick={() => setTrainWizardStep(2)}
                                        className={trainWizardStep === 2 ? 'underline text-white font-black' : ''}
                                    >
                                        2. {trainPaperColour} {trainPaperGsm}
                                    </button>
                                    <span>&rarr;</span>
                                    <button
                                        type="button"
                                        onClick={() => setTrainWizardStep(3)}
                                        className={trainWizardStep === 3 ? 'underline text-white font-black' : ''}
                                    >
                                        3. Envelope Sizes ({trainOutputs.length})
                                    </button>
                                    <span>&rarr;</span>
                                    <button
                                        type="button"
                                        onClick={() => setTrainWizardStep(4)}
                                        className={trainWizardStep === 4 ? 'underline text-white font-black' : ''}
                                    >
                                        4. Cuttings / Ream
                                    </button>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setActivePopup('NONE')}
                                className="p-1.5 rounded-full hover:bg-white/20 text-white cursor-pointer"
                            >
                                <X size={22} />
                            </button>
                        </div>

                        <div className="p-6 overflow-y-auto space-y-5 flex-1">
                            {/* STEP 1: SELECT PAPER SIZE */}
                            {trainWizardStep === 1 && (
                                <div className="space-y-4">
                                    <label className="block text-xs font-black uppercase text-slate-500">
                                        Step 1: Tap Paper Size Being Cut
                                    </label>
                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                        {STANDARD_PAPER_SIZES.map(ps => (
                                            <button
                                                key={ps}
                                                type="button"
                                                onClick={() => {
                                                    setTrainPaperSize(ps);
                                                    setCustomTrainPaperSize('');
                                                    setTrainWizardStep(2);
                                                }}
                                                className={`p-5 rounded-2xl border-2 font-mono font-black text-xl transition cursor-pointer ${
                                                    trainPaperSize === ps && !customTrainPaperSize
                                                        ? 'bg-emerald-600 text-white border-emerald-700 shadow-md'
                                                        : 'bg-slate-50 text-slate-900 border-slate-200 hover:border-emerald-400'
                                                }`}
                                            >
                                                {ps}
                                            </button>
                                        ))}
                                    </div>
                                    <div className="pt-3 border-t border-slate-200 flex items-center gap-2">
                                        <input
                                            type="text"
                                            placeholder="Or enter custom paper size (e.g. 24x36)..."
                                            value={customTrainPaperSize}
                                            onChange={e => setCustomTrainPaperSize(e.target.value)}
                                            className="flex-1 p-3 border-2 border-slate-200 rounded-xl font-mono font-bold text-sm"
                                        />
                                        {customTrainPaperSize.trim() && (
                                            <button
                                                type="button"
                                                onClick={() => setTrainWizardStep(2)}
                                                className="px-5 py-3 bg-emerald-600 text-white rounded-xl font-black text-xs cursor-pointer"
                                            >
                                                Next &rarr;
                                            </button>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* STEP 2: SELECT PAPER COLOUR, GSM & STORAGE UNIT */}
                            {trainWizardStep === 2 && (
                                <div className="space-y-5">
                                    <div>
                                        <label className="block text-xs font-black uppercase text-slate-500 mb-2">
                                            Select Paper Colour
                                        </label>
                                        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                                            {['Kraft', 'White', 'Brown', 'Yellow', 'Pink', 'Green', 'Blue', 'Any'].map(
                                                col => (
                                                    <button
                                                        key={col}
                                                        type="button"
                                                        onClick={() => setTrainPaperColour(col)}
                                                        className={`p-3 rounded-xl border-2 font-black text-sm flex items-center justify-center gap-2 cursor-pointer ${
                                                            trainPaperColour === col
                                                                ? 'bg-emerald-600 text-white border-emerald-700'
                                                                : 'bg-slate-50 text-slate-800 border-slate-200'
                                                        }`}
                                                    >
                                                        {col !== 'Any' && <PaperSwatch colour={col} size="sm" />}
                                                        <span>{col}</span>
                                                    </button>
                                                )
                                            )}
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-black uppercase text-slate-500 mb-2">
                                            Select Paper Quality / GSM
                                        </label>
                                        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                                            {[...STANDARD_GSMS, 'Any'].map(g => (
                                                <button
                                                    key={g}
                                                    type="button"
                                                    onClick={() => setTrainPaperGsm(g)}
                                                    className={`p-3 rounded-xl border-2 font-black text-sm cursor-pointer ${
                                                        trainPaperGsm === g
                                                            ? 'bg-emerald-600 text-white border-emerald-700'
                                                            : 'bg-slate-50 text-slate-800 border-slate-200'
                                                    }`}
                                                >
                                                    {g}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-black uppercase text-slate-500 mb-2">
                                            Preferred Paper Storage Unit
                                        </label>
                                        <div className="grid grid-cols-3 gap-3">
                                            {['1', '2', '3'].map(u => (
                                                <button
                                                    key={u}
                                                    type="button"
                                                    onClick={() => setTrainPaperUnit(u)}
                                                    className={`p-3 rounded-xl border-2 font-black text-sm cursor-pointer ${
                                                        trainPaperUnit === u
                                                            ? 'bg-slate-900 text-white border-slate-900'
                                                            : 'bg-slate-50 text-slate-700 border-slate-200'
                                                    }`}
                                                >
                                                    Unit {u}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* STEP 3: MULTI-SELECT ALL ENVELOPE SIZES THAT COME OUT TOGETHER */}
                            {trainWizardStep === 3 && (
                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-xs font-black uppercase text-slate-500">
                                            Step 3: Tap All Envelope Sizes That Come Out Together from {customTrainPaperSize || trainPaperSize}
                                        </label>
                                        <p className="text-xs text-slate-500 font-medium mt-0.5">
                                            Tap multiple sizes to select/deselect them (e.g., 10x4.5 + 11x5 + 9x4)
                                        </p>
                                    </div>

                                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                                        {availableEnvelopeSizes.map(s => {
                                            const isSelected = trainOutputs.some(
                                                o => o.size.toLowerCase() === s.toLowerCase()
                                            );
                                            return (
                                                <button
                                                    key={s}
                                                    type="button"
                                                    onClick={() => handleToggleTrainSize(s)}
                                                    className={`py-3.5 px-2 rounded-xl font-mono font-black text-sm border-2 transition flex items-center justify-center gap-1 cursor-pointer ${
                                                        isSelected
                                                            ? 'bg-emerald-600 text-white border-emerald-700 shadow-sm'
                                                            : 'bg-slate-50 text-slate-800 border-slate-200 hover:border-emerald-400'
                                                    }`}
                                                >
                                                    {isSelected && <Check size={14} />}
                                                    <span>{s}</span>
                                                </button>
                                            );
                                        })}
                                    </div>

                                    <div className="pt-3 border-t border-slate-200 flex items-center gap-2">
                                        <input
                                            type="text"
                                            placeholder="Add custom envelope size..."
                                            value={customSizeToAdd}
                                            onChange={e => setCustomSizeToAdd(e.target.value)}
                                            className="flex-1 p-2.5 border border-slate-300 rounded-xl font-mono font-bold text-xs"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (customSizeToAdd.trim()) {
                                                    handleToggleTrainSize(customSizeToAdd.trim());
                                                    setCustomSizeToAdd('');
                                                }
                                            }}
                                            className="px-4 py-2.5 bg-slate-900 text-white rounded-xl font-black text-xs cursor-pointer"
                                        >
                                            + Add Custom Size
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* STEP 4: SET CUTS PER SHEET (UPS) OR CUTTINGS PER REAM FOR EACH SELECTED SIZE */}
                            {trainWizardStep === 4 && (
                                <div className="space-y-4">
                                    <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs font-bold text-emerald-900">
                                        Paper: <span className="font-mono font-black">{customTrainPaperSize || trainPaperSize}</span> •{' '}
                                        <span className="font-black">{trainPaperColour} {trainPaperGsm}</span> (Unit {trainPaperUnit})
                                    </div>

                                    <div className="space-y-3">
                                        {trainOutputs.map((out, idx) => (
                                            <div
                                                key={idx}
                                                className="p-4 rounded-2xl border-2 border-slate-200 bg-slate-50/70 space-y-3"
                                            >
                                                <div className="flex items-center justify-between">
                                                    <span className="font-mono font-black text-lg text-slate-900">
                                                        Size {idx + 1}: {out.size}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setTrainOutputs(trainOutputs.filter((_, i) => i !== idx))
                                                        }
                                                        className="text-xs font-bold text-rose-600 hover:underline flex items-center gap-1 cursor-pointer"
                                                    >
                                                        <Trash size={13} /> Remove
                                                    </button>
                                                </div>

                                                {/* Quick-Tap UPS Buttons */}
                                                <div className="flex flex-wrap gap-1.5">
                                                    {[1, 2, 3, 4, 5, 6, 8].map(u => (
                                                        <button
                                                            key={u}
                                                            type="button"
                                                            onClick={() => handleTrainUpsChange(idx, String(u))}
                                                            className={`px-3 py-1.5 rounded-xl font-mono font-black text-xs border transition cursor-pointer ${
                                                                parseFloat(out.ups) === u
                                                                    ? 'bg-emerald-600 text-white border-emerald-700 shadow-2xs'
                                                                    : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-400'
                                                            }`}
                                                        >
                                                            {u} UPS ({u * 500}/rm)
                                                        </button>
                                                    ))}
                                                </div>

                                                <div className="grid grid-cols-2 gap-3">
                                                    <div>
                                                        <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                                                            Cuts per Sheet (UPS)
                                                        </label>
                                                        <input
                                                            type="number"
                                                            step="0.25"
                                                            value={out.ups}
                                                            onChange={e => handleTrainUpsChange(idx, e.target.value)}
                                                            className="w-full p-2.5 border-2 border-slate-300 rounded-xl font-mono font-black text-base bg-white"
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                                                            Cuttings per 1 Ream (500 Sheets)
                                                        </label>
                                                        <input
                                                            type="number"
                                                            step="50"
                                                            value={out.perReam}
                                                            onChange={e => handleTrainPerReamChange(idx, e.target.value)}
                                                            className="w-full p-2.5 border-2 border-emerald-400 rounded-xl font-mono font-black text-base bg-white text-emerald-950"
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    <label className="flex items-center gap-2.5 pt-2 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={alsoLogHistoricalOrder}
                                            onChange={e => setAlsoLogHistoricalOrder(e.target.checked)}
                                            className="w-4 h-4 rounded text-emerald-600"
                                        />
                                        <span className="text-xs font-bold text-slate-700">
                                            Also record as a Completed Cutting Order in the Historical Log
                                        </span>
                                    </label>

                                    {alsoLogHistoricalOrder && (
                                        <div className="grid grid-cols-2 gap-3 p-3 bg-slate-100 rounded-xl">
                                            <div>
                                                <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                                                    Reams Cut
                                                </label>
                                                <input
                                                    type="number"
                                                    step="0.5"
                                                    value={histOrderReams}
                                                    onChange={e => setHistOrderReams(e.target.value)}
                                                    className="w-full p-2 border border-slate-300 rounded-lg font-mono font-black text-sm bg-white"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                                                    Cutting Master
                                                </label>
                                                <select
                                                    value={histOrderCutterId}
                                                    onChange={e => setHistOrderCutterId(e.target.value)}
                                                    className="w-full p-2 border border-slate-300 rounded-lg font-bold text-sm bg-white"
                                                >
                                                    {(cutters || []).map(c => (
                                                        <option key={c.id} value={c.id}>
                                                            {c.name}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        <div className="p-5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
                            {trainWizardStep > 1 ? (
                                <button
                                    type="button"
                                    onClick={() => setTrainWizardStep((trainWizardStep - 1) as any)}
                                    className="px-5 py-3 bg-white border border-slate-300 rounded-xl font-black text-xs text-slate-700 cursor-pointer"
                                >
                                    &larr; Previous Step
                                </button>
                            ) : (
                                <div />
                            )}

                            {trainWizardStep < 4 ? (
                                <button
                                    type="button"
                                    onClick={() => setTrainWizardStep((trainWizardStep + 1) as any)}
                                    className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-black text-xs uppercase shadow-sm cursor-pointer"
                                >
                                    Next Step &rarr;
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => handleSaveTrainedRecipe()}
                                    className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-black text-sm uppercase shadow-md flex items-center gap-2 cursor-pointer"
                                >
                                    <CheckCircle2 size={18} />
                                    Save Trained Yield Combination
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default SmartCuttingPlanner;
