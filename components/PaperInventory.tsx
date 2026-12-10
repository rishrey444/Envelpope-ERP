import React, { useState, useEffect, useMemo } from 'react';
import { InventoryService } from '../services/inventoryService';
import { PaperStock, PaperPurchase, CuttingOrder, Product } from '../types';
import { Plus, Package, FileText, ArrowDownToLine, ClipboardList, Search, Filter, Pencil, Trash, X, AlertTriangle, Cloud, Check, ChevronRight, Hash, Layers, Loader2, Clock, TrendingUp } from 'lucide-react';
import { getPaperTheme } from '../utils';
import PaperSwatch from './PaperSwatch';
import InventoryIntelligence from './InventoryIntelligence';

const BASE_PAPER_COLOURS = [
    "White", 
    "Kraft", 
    "Brown", 
    "Yellow", 
    "Pink", 
    "Blue", 
    "Green", 
    "Golden", 
    "Lamination", 
    "Clothlined",
    "Polynet"
];

const BASE_PAPER_SIZES = [
    "18x23", 
    "19x25", 
    "20x30", 
    "23x36", 
    "25x36", 
    "30x40", 
    "36x46"
];

const BASE_PAPER_GSMS = [
    "50 GSM", 
    "60 GSM", 
    "70 GSM", 
    "80 GSM", 
    "90 GSM", 
    "100 GSM", 
    "110 GSM",
    "120 GSM",
    "130 GSM",
    "140 GSM",
    "150 GSM"
];

const PAPER_UNITS = ["1", "2", "3"];

const PaperInventory: React.FC = () => {
    const [activeTab, setActiveTab] = useState<'STOCK' | 'PURCHASES' | 'VELOCITY'>('STOCK');
    const [stock, setStock] = useState<PaperStock[]>([]);
    const [purchases, setPurchases] = useState<PaperPurchase[]>([]);
    const [cuttingOrders, setCuttingOrders] = useState<CuttingOrder[]>([]);
    const [allProducts, setAllProducts] = useState<Product[]>([]);
    
    // UI states
    const [search, setSearch] = useState("");
    const [selectedCategory, setSelectedCategory] = useState("All");
    const [selectedSize, setSelectedSize] = useState("All");
    const [selectedUnit, setSelectedUnit] = useState("All");
    const [filterLowStockOnly, setFilterLowStockOnly] = useState(false);
    
    // Edit and Delete states
    const [editingPurchase, setEditingPurchase] = useState<PaperPurchase | null>(null);
    const [editPurchaseReams, setEditPurchaseReams] = useState<string>('');
    const [editPurchaseUnit, setEditPurchaseUnit] = useState<string>('1');
    const [deletingPurchase, setDeletingPurchase] = useState<PaperPurchase | null>(null);

    const [editingStock, setEditingStock] = useState<PaperStock | null>(null);
    const [editStockReams, setEditStockReams] = useState<string>('');
    const [editStockUnit, setEditStockUnit] = useState<string>('1');
    const [deletingStock, setDeletingStock] = useState<PaperStock | null>(null);
    const [isAddingPurchase, setIsAddingPurchase] = useState<boolean>(false);

    // Add Modal State
    const [showModal, setShowModal] = useState(false);
    const [wizardStep, setWizardStep] = useState<'COLOUR' | 'SIZE' | 'GSM' | 'REAMS' | 'UNIT'>('COLOUR');
    const [colour, setColour] = useState('');
    const [customColourInput, setCustomColourInput] = useState('');
    const [size, setSize] = useState('');
    const [customSizeInput, setCustomSizeInput] = useState('');
    const [gsm, setGsm] = useState('');
    const [customGsmInput, setCustomGsmInput] = useState('');
    const [reams, setReams] = useState('');
    const [unit, setUnit] = useState('1');

    const refreshData = async () => {
        try {
            const [s, p, co, prods] = await Promise.all([
                InventoryService.getPaperStock(),
                InventoryService.getPaperPurchases(),
                InventoryService.getCuttingOrders().catch(() => []),
                InventoryService.getProducts().catch(() => [])
            ]);
            setStock(s || []);
            setPurchases(p || []);
            setCuttingOrders(co || []);
            setAllProducts(prods || []);
        } catch (err) {
            console.error("Failed to load paper data:", err);
        }
    };

    // Per-paper Uncut Sitting Days & Cutting Demand map
    const paperUncutStatsMap = useMemo(() => {
        const now = new Date();
        const map: Record<string, { uncutDays: number; reamsCutTotal: number; jobsCount: number; lastCutDateStr: string | null }> = {};
        const normKey = (c?: string, sz?: string, g?: string) =>
            `${(c || '').trim().toLowerCase()}__${(sz || '').trim().toLowerCase()}__${(g || '').toString().toLowerCase().replace(/\s+/g, '')}`;

        stock.forEach(s => {
            const key = normKey(s.colour, s.size, s.gsm);
            let lastCut: Date | null = null;
            let lastInward: Date | null = null;
            let reamsCutTotal = 0;
            let jobsCount = 0;

            cuttingOrders.forEach(co => {
                const coKey = normKey(co.paperColour || co.paperType, co.paperSize, co.paperGsm);
                if (coKey === key || co.paperId === s.id) {
                    const reams = co.paperReams !== undefined ? Number(co.paperReams) : ((Number(co.paperQuantity) || 0) / 500);
                    reamsCutTotal += reams;
                    jobsCount += 1;
                    const d = co.dateCreated || co.date ? new Date(co.dateCreated || co.date || '') : null;
                    if (d && !isNaN(d.getTime()) && (!lastCut || d > lastCut)) {
                        lastCut = d;
                    }
                }
            });

            purchases.forEach(pp => {
                const ppKey = normKey(pp.colour, pp.size, pp.gsm);
                if (ppKey === key) {
                    const d = pp.date ? new Date(pp.date) : null;
                    if (d && !isNaN(d.getTime()) && (!lastInward || d > lastInward)) {
                        lastInward = d;
                    }
                }
            });

            let uncutDays = 0;
            if ((s.reams || 0) > 0) {
                const refDate = lastCut || lastInward;
                if (refDate) {
                    uncutDays = Math.max(0, Math.floor(Math.abs(now.getTime() - refDate.getTime()) / (1000 * 60 * 60 * 24)));
                } else {
                    uncutDays = 30;
                }
            }

            map[s.id] = {
                uncutDays,
                reamsCutTotal: Number(reamsCutTotal.toFixed(1)),
                jobsCount,
                lastCutDateStr: lastCut ? (lastCut as Date).toLocaleDateString() : null
            };
        });
        return map;
    }, [stock, cuttingOrders, purchases]);

    useEffect(() => {
        refreshData();
        const handleSync = () => refreshData();
        window.addEventListener('storage-update', handleSync);
        return () => window.removeEventListener('storage-update', handleSync);
    }, []);

    // Dynamically gather all colors currently in system
    const allAvailableColours = useMemo(() => {
        const set = new Set<string>(BASE_PAPER_COLOURS);
        stock.forEach(s => { if (s?.colour) set.add(s.colour); });
        purchases.forEach(p => { if (p?.colour) set.add(p.colour); });
        return Array.from(set);
    }, [stock, purchases]);

    // Dynamically gather all sizes
    const allAvailableSizes = useMemo(() => {
        const set = new Set<string>(BASE_PAPER_SIZES);
        stock.forEach(s => { if (s?.size) set.add(s.size); });
        purchases.forEach(p => { if (p?.size) set.add(p.size); });
        return Array.from(set);
    }, [stock, purchases]);

    // Dynamically gather all GSMs
    const allAvailableGsms = useMemo(() => {
        const set = new Set<string>(BASE_PAPER_GSMS);
        stock.forEach(s => { if (s?.gsm) set.add(s.gsm); });
        purchases.forEach(p => { if (p?.gsm) set.add(p.gsm); });
        return Array.from(set).sort((a, b) => (parseInt(a) || 0) - (parseInt(b) || 0));
    }, [stock, purchases]);

    const handleAddPurchase = async () => {
        if (isAddingPurchase) return;
        if (!colour || !size || !gsm || !reams || !unit) {
            alert("Please fill all fields.");
            return;
        }
        
        const b = parseFloat(reams);
        if (isNaN(b) || b <= 0) {
            alert("Invalid quantity");
            return;
        }

        const newPurchase: PaperPurchase = {
            id: `PUR-${Date.now()}`,
            date: new Date().toISOString(),
            colour: colour.trim(),
            size: size.trim(),
            gsm: gsm.trim(),
            reams: b,
            unit
        };

        // Immediately close modal and reset fields so UI is responsive and prevents confusion / double-clicks
        setShowModal(false);
        setWizardStep('COLOUR');
        setColour('');
        setCustomColourInput('');
        setSize('');
        setCustomSizeInput('');
        setGsm('');
        setCustomGsmInput('');
        setReams('');
        setUnit('1');
        setIsAddingPurchase(true);

        try {
            await InventoryService.addPaperPurchase(newPurchase);
            refreshData();
            setActiveTab('STOCK');
        } catch (err: any) {
            console.error("Failed to add paper purchase:", err);
            alert("Error saving paper purchase: " + (err?.message || "Unknown error"));
        } finally {
            setIsAddingPurchase(false);
        }
    };

    // Derived Data
    const lowStockCount = useMemo(() => {
        return stock.filter(s => (s.reams || 0) < 5).length;
    }, [stock]);

    const filteredStock = useMemo(() => {
        return stock.filter(s => {
            const matchesCat = selectedCategory === "All" || (s.colour || '').toLowerCase() === (selectedCategory || '').toLowerCase();
            const matchesSize = selectedSize === "All" || (s.size || '').toLowerCase() === (selectedSize || '').toLowerCase();
            const matchesUnit = selectedUnit === "All" || (s.unit || '1') === selectedUnit;
            const matchesLow = !filterLowStockOnly || (s.reams || 0) < 5;
            const q = (search || '').toLowerCase().trim();
            const matchesSearch = !q || 
                                  (s.size || '').toLowerCase().includes(q) || 
                                  String(s.gsm || '').toLowerCase().includes(q) ||
                                  (s.colour || '').toLowerCase().includes(q);
            return matchesCat && matchesSize && matchesUnit && matchesLow && matchesSearch;
        }).sort((a, b) => b.reams - a.reams);
    }, [stock, selectedCategory, selectedSize, selectedUnit, search, filterLowStockOnly]);

    const totalReamsInStock = useMemo(() => {
        return stock.reduce((acc, s) => acc + (s.reams || 0), 0);
    }, [stock]);

    // Unique colours present in stock for the filter tabs
    const stockColoursPresent = useMemo(() => {
        const colours = new Set<string>();
        stock.forEach(s => { if (s.colour) colours.add(s.colour); });
        return Array.from(colours);
    }, [stock]);

    // Unique sizes present in stock for the filter tabs
    const stockSizesPresent = useMemo(() => {
        const sizes = new Set<string>();
        stock.forEach(s => { if (s.size) sizes.add(s.size); });
        purchases.forEach(p => { if (p.size) sizes.add(p.size); });
        return Array.from(sizes);
    }, [stock, purchases]);

    return (
        <div className="h-full flex flex-col p-4 gap-4 animate-in fade-in duration-300 overflow-y-auto">
            {/* Header & Tabs */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shrink-0 bg-white p-4 rounded-2xl shadow-sm border border-gray-200">
                <div className="flex flex-wrap items-center gap-3">
                    <div className="flex flex-wrap gap-2 bg-gray-100 p-1 rounded-xl">
                        <button 
                            onClick={() => setActiveTab('STOCK')}
                            className={`px-4 py-2.5 rounded-lg font-black transition-all flex items-center gap-2 text-sm cursor-pointer ${activeTab === 'STOCK' ? 'bg-white shadow-sm text-indigo-700' : 'text-gray-500 hover:text-gray-700'}`}
                        >
                            <Package size={18} /> Current Stock
                        </button>
                        <button 
                            onClick={() => setActiveTab('PURCHASES')}
                            className={`px-4 py-2.5 rounded-lg font-black transition-all flex items-center gap-2 text-sm cursor-pointer ${activeTab === 'PURCHASES' ? 'bg-white shadow-sm text-indigo-700' : 'text-gray-500 hover:text-gray-700'}`}
                        >
                            <ClipboardList size={18} /> Purchase History
                        </button>
                        <button 
                            onClick={() => setActiveTab('VELOCITY')}
                            className={`px-4 py-2.5 rounded-lg font-black transition-all flex items-center gap-2 text-sm cursor-pointer ${activeTab === 'VELOCITY' ? 'bg-indigo-600 shadow-sm text-white' : 'text-indigo-700 hover:bg-indigo-50'}`}
                        >
                            <TrendingUp size={18} /> Paper Demand & Uncut Aging
                        </button>
                    </div>

                    <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700">
                        <Layers size={15} className="text-indigo-600" />
                        <span>Total Warehouse Stock:</span>
                        <span className="font-mono font-black text-indigo-600 text-sm">{totalReamsInStock.toLocaleString()} Reams</span>
                    </div>

                    {lowStockCount > 0 && (
                        <button
                            onClick={() => setFilterLowStockOnly(!filterLowStockOnly)}
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black transition-all shadow-xs ${
                                filterLowStockOnly 
                                    ? 'bg-red-600 text-white ring-2 ring-red-400' 
                                    : 'bg-red-50 text-red-700 border border-red-200 hover:bg-red-100'
                            }`}
                            title="Click to toggle low stock filter (< 5 reams)"
                        >
                            <AlertTriangle size={14} className={filterLowStockOnly ? 'text-white' : 'text-red-600'} />
                            <span>{lowStockCount} Low Stock (&lt; 5 Reams)</span>
                        </button>
                    )}

                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold">
                        <Cloud size={13} className="text-emerald-600" />
                        <span>Cloud Synced</span>
                    </div>
                </div>

                <button 
                    onClick={() => { 
                        setShowModal(true); 
                        setWizardStep('COLOUR'); 
                        setColour('');
                        setCustomColourInput('');
                        setSize('');
                        setCustomSizeInput('');
                        setGsm('');
                        setCustomGsmInput('');
                        setReams('');
                    }}
                    className="w-full md:w-auto px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-xl flex items-center justify-center gap-2 shadow-md transition-all active:scale-95"
                >
                    <Plus size={20} /> Add Paper Stock
                </button>
            </div>

            {/* Low Paper Stock Warning Banner */}
            {activeTab === 'STOCK' && lowStockCount > 0 && (
                <div className={`p-4 rounded-xl border-2 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm transition-all ${
                    filterLowStockOnly 
                        ? 'bg-red-600 border-red-700 text-white' 
                        : 'bg-red-50 border-red-300 text-red-900'
                }`}>
                    <div className="flex items-center gap-3">
                        <div className={`p-2 rounded-lg ${filterLowStockOnly ? 'bg-white/20 text-white' : 'bg-red-100 text-red-700'}`}>
                            <AlertTriangle size={24} />
                        </div>
                        <div>
                            <h4 className="font-black text-base flex items-center gap-2">
                                LOW PAPER STOCK ALERT: {lowStockCount} Paper Specification{lowStockCount > 1 ? 's' : ''} have less than 5 reams!
                            </h4>
                            <p className={`text-xs font-medium ${filterLowStockOnly ? 'text-red-100' : 'text-red-700'}`}>
                                These papers are flagged as low stock (&lt; 5 reams available) and need urgent reordering.
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={() => setFilterLowStockOnly(!filterLowStockOnly)}
                        className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow-xs shrink-0 ${
                            filterLowStockOnly 
                                ? 'bg-white text-red-700 hover:bg-red-50' 
                                : 'bg-red-600 text-white hover:bg-red-700'
                        }`}
                    >
                        {filterLowStockOnly ? 'Show All Papers' : `View ${lowStockCount} Low Stock Papers`}
                    </button>
                </div>
            )}

            {/* Filters */}
            {activeTab === 'STOCK' && (
                <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-200 flex flex-col gap-3 shrink-0">
                    <div className="flex flex-col md:flex-row gap-4 justify-between items-center w-full">
                        <div className="relative w-full md:w-96">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                            <input 
                                type="text" 
                                placeholder="Search paper size, colour, GSM..." 
                                className="w-full pl-10 pr-4 py-2 bg-gray-100 border-none rounded-lg focus:ring-2 focus:ring-indigo-500 font-medium outline-none text-sm"
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                            />
                        </div>
                        <div className="flex items-center gap-3">
                            {/* Low Stock Quick Filter Pill */}
                            <button
                                onClick={() => setFilterLowStockOnly(!filterLowStockOnly)}
                                className={`whitespace-nowrap px-3.5 py-1.5 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 border ${
                                    filterLowStockOnly 
                                        ? 'bg-red-600 text-white border-red-700 shadow-md ring-2 ring-red-300' 
                                        : 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
                                }`}
                            >
                                <AlertTriangle size={13} className={filterLowStockOnly ? 'text-white' : 'text-red-600'} />
                                <span>Low Stock (&lt; 5 Reams)</span>
                                {lowStockCount > 0 && (
                                    <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${filterLowStockOnly ? 'bg-white text-red-700' : 'bg-red-600 text-white'}`}>
                                        {lowStockCount}
                                    </span>
                                )}
                            </button>
                            <div className="text-xs font-bold text-gray-500">
                                Showing {filteredStock.length} paper specifications
                            </div>
                        </div>
                    </div>
                    
                    {/* Category / Colour Filter Bar */}
                    <div className="flex items-center gap-2 overflow-x-auto w-full pb-1 scrollbar-hide pt-1">
                        <span className="text-xs font-black text-gray-400 uppercase tracking-wider flex items-center gap-1 shrink-0 mr-1">
                            <Filter size={13}/> Colour:
                        </span>
                        <button
                            onClick={() => setSelectedCategory("All")}
                            className={`whitespace-nowrap px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${selectedCategory === "All" ? 'bg-indigo-600 text-white shadow' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
                        >
                            All Colours
                        </button>
                        {Array.from(new Set([...BASE_PAPER_COLOURS, ...stockColoursPresent])).map(cat => {
                            const theme = getPaperTheme(cat);
                            const isSelected = (selectedCategory || '').toLowerCase() === (cat || '').toLowerCase();
                            return (
                                <button
                                    key={cat}
                                    onClick={() => setSelectedCategory(cat)}
                                    className={`whitespace-nowrap px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 border ${
                                        isSelected 
                                            ? 'bg-gray-900 text-white border-black shadow' 
                                            : 'bg-white text-gray-700 border-gray-200 hover:border-gray-400'
                                    }`}
                                >
                                    <span 
                                        className="w-2.5 h-2.5 rounded-full border border-black/20" 
                                        style={{ backgroundColor: theme.swatchHex }} 
                                    />
                                    {cat}
                                </button>
                            );
                        })}
                    </div>

                    {/* Size Filter Bar */}
                    <div className="flex items-center gap-2 overflow-x-auto w-full pb-1 scrollbar-hide">
                        <span className="text-xs font-black text-gray-400 uppercase tracking-wider flex items-center gap-1 shrink-0 mr-1">
                            Size:
                        </span>
                        <button
                            onClick={() => setSelectedSize("All")}
                            className={`whitespace-nowrap px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${selectedSize === "All" ? 'bg-indigo-600 text-white shadow' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
                        >
                            All Sizes
                        </button>
                        {Array.from(new Set([...BASE_PAPER_SIZES, ...stockSizesPresent])).map(sz => {
                            const isSelected = (selectedSize || '').toLowerCase() === (sz || '').toLowerCase();
                            return (
                                <button
                                    key={sz}
                                    onClick={() => setSelectedSize(sz)}
                                    className={`whitespace-nowrap px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all border ${
                                        isSelected 
                                            ? 'bg-indigo-600 text-white border-indigo-700 shadow-sm' 
                                            : 'bg-white text-gray-700 border-gray-200 hover:border-gray-400'
                                    }`}
                                >
                                    {sz}
                                </button>
                            );
                        })}
                    </div>
                    
                    {/* Unit Filter Bar (Large Text) */}
                    <div className="flex items-center gap-2 overflow-x-auto w-full pb-1 scrollbar-hide">
                        <span className="text-xs font-black text-gray-500 uppercase tracking-wider flex items-center gap-1 shrink-0 mr-1">
                            Unit Filter:
                        </span>
                        {["All", ...PAPER_UNITS].map(u => (
                            <button
                                key={u}
                                onClick={() => setSelectedUnit(u)}
                                className={`whitespace-nowrap px-4 py-2 rounded-xl text-sm font-black transition-all ${
                                    selectedUnit === u 
                                        ? 'bg-purple-900 text-white shadow-md ring-2 ring-purple-300' 
                                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200 border border-gray-200'
                                }`}
                            >
                                {u === 'All' ? 'All Units' : `Unit ${u}`}
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {/* Main Content Area */}
            <div className="flex-1">
                {activeTab === 'STOCK' ? (
                    filteredStock.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-64 bg-white rounded-2xl border-2 border-dashed border-gray-200 p-8 text-center">
                            <FileText size={48} className="text-gray-300 mb-4" />
                            <h3 className="text-xl font-black text-gray-800 mb-2">No Paper Stock Found</h3>
                            <p className="text-gray-500 font-medium text-sm mb-4">Add your raw paper stock by colour, size, and GSM.</p>
                            <button
                                onClick={() => { setShowModal(true); setWizardStep('COLOUR'); }}
                                className="px-5 py-2.5 bg-indigo-600 text-white font-bold rounded-xl text-sm hover:bg-indigo-700 shadow"
                            >
                                + Add Paper Stock Now
                            </button>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 pb-20">
                            {filteredStock.map(s => {
                                const theme = getPaperTheme(s.colour);
                                const isLowStock = (s.reams || 0) < 5;
                                return (
                                    <div 
                                        key={s.id} 
                                        className={`rounded-2xl p-5 shadow-sm border-2 transition-all hover:shadow-md flex flex-col justify-between relative overflow-hidden group ${
                                            isLowStock 
                                                ? 'border-red-500 bg-red-50/70 ring-2 ring-red-400/60 shadow-md' 
                                                : `${theme.cardBg} ${theme.cardBorder}`
                                        }`}
                                    >
                                        {/* Low Stock Banner on Card */}
                                        {isLowStock && (
                                            <div className="mb-3 bg-red-600 text-white text-[11px] font-black uppercase tracking-wider py-1 px-2.5 rounded-lg flex items-center justify-between shadow-xs">
                                                <span className="flex items-center gap-1.5">
                                                    <AlertTriangle size={13} className="text-white fill-white" />
                                                    LOW STOCK ALERT
                                                </span>
                                                <span className="font-mono bg-white text-red-700 px-1.5 py-0.5 rounded font-extrabold text-[10px]">
                                                    &lt; 5 REAMS
                                                </span>
                                            </div>
                                        )}

                                        {/* Paper Swatch & Colour Badge Header */}
                                        <div className="flex justify-between items-start mb-3">
                                            <div className="flex items-center gap-2.5">
                                                <PaperSwatch colour={s.colour} size="md" />
                                                <div>
                                                    <span 
                                                        className="px-2.5 py-1 rounded-md text-xs font-black uppercase tracking-wider inline-block shadow-sm"
                                                        style={{
                                                            backgroundColor: theme.swatchHex === '#FFFFFF' ? '#0F172A' : theme.swatchHex,
                                                            color: theme.swatchHex === '#FEFCE8' || theme.swatchHex === '#FACC15' || theme.swatchHex === '#EAB308' ? '#000000' : '#FFFFFF'
                                                        }}
                                                    >
                                                        {s.colour}
                                                    </span>
                                                    <div className="mt-1">
                                                        <span className="text-sm font-black px-2 py-0.5 rounded bg-black/10 text-gray-900 border border-black/15">
                                                            {s.gsm}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Reams Count Display */}
                                            <div className={`px-3.5 py-2 rounded-xl text-center border shadow-xs min-w-[75px] ${
                                                isLowStock 
                                                    ? 'bg-red-100 border-2 border-red-500 text-red-700' 
                                                    : 'bg-white/95 backdrop-blur-xs border-black/10'
                                            }`}>
                                                <div className={`text-[10px] font-black uppercase tracking-tight ${isLowStock ? 'text-red-700' : 'text-gray-500'}`}>
                                                    {isLowStock ? '⚠️ Low' : 'Reams'}
                                                </div>
                                                <div className={`text-2xl font-black font-mono leading-none ${isLowStock ? 'text-red-700' : ''}`} style={!isLowStock ? { color: theme.swatchHex === '#FFFFFF' ? '#4F46E5' : theme.swatchHex } : undefined}>
                                                    {s.reams || 0}
                                                </div>
                                            </div>
                                        </div>

                                        {/* Main Size & Prominent GSM Display */}
                                        <div className="my-2 bg-white/70 p-3 rounded-xl border border-black/10 space-y-1">
                                            <div className="flex items-center justify-between">
                                                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Sheet Size</span>
                                                <span className="text-[11px] font-black uppercase tracking-wider text-indigo-700">Quality Spec</span>
                                            </div>
                                            <div className="flex items-baseline justify-between gap-2">
                                                <div className="text-3xl font-black text-gray-900 tracking-tight leading-none">
                                                    {s.size}
                                                </div>
                                                <div className="text-xl font-black font-mono text-indigo-900 bg-indigo-50 border border-indigo-200 px-3 py-1 rounded-lg shadow-xs">
                                                    {s.gsm}
                                                </div>
                                            </div>
                                        </div>

                                        {/* Uncut Dwell Time & Cutting Demand Row */}
                                        {(() => {
                                            const pIntel = paperUncutStatsMap[s.id];
                                            if (!pIntel) return null;
                                            const isLongUncut = (s.reams || 0) > 0 && pIntel.uncutDays >= 21;
                                            return (
                                                <div className="my-1.5 px-3 py-2 rounded-xl bg-white/85 border border-black/10 flex items-center justify-between text-[11px]">
                                                    <div className="flex items-center gap-1.5">
                                                        <Clock size={13} className={isLongUncut ? 'text-red-600' : 'text-amber-700'} />
                                                        <span className={`font-black ${isLongUncut ? 'text-red-700' : 'text-gray-800'}`}>
                                                            {(s.reams || 0) > 0 ? `Uncut: ${pIntel.uncutDays} Days` : '0 Reams'}
                                                        </span>
                                                    </div>
                                                    <div className="font-mono font-black text-indigo-800">
                                                        Cut Demand: {pIntel.reamsCutTotal} Rm ({pIntel.jobsCount} jobs)
                                                    </div>
                                                </div>
                                            );
                                        })()}

                                        {/* Footer: Large Unit & Actions */}
                                        <div className="pt-3 mt-1 border-t border-black/10 flex justify-between items-center text-xs">
                                            <div className="flex items-center gap-1.5">
                                                <span className="text-xs font-bold text-gray-600">Storage:</span>
                                                <span className="text-sm font-black px-3 py-1 rounded-xl bg-purple-900 text-white shadow-xs">
                                                    Unit {s.unit || '1'}
                                                </span>
                                            </div>

                                            <div className="flex items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setEditingStock(s);
                                                        setEditStockReams(String(s.reams || 0));
                                                        setEditStockUnit(s.unit || '1');
                                                    }}
                                                    className="p-1.5 bg-white/90 hover:bg-white text-blue-700 rounded-lg border border-black/15 shadow-xs transition-colors"
                                                    title="Edit Quantity or Unit"
                                                >
                                                    <Pencil size={14}/>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setDeletingStock(s)}
                                                    className="p-1.5 bg-white/90 hover:bg-white text-red-600 rounded-lg border border-black/15 shadow-xs transition-colors"
                                                    title="Delete Paper Stock"
                                                >
                                                    <Trash size={14}/>
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )
                ) : activeTab === 'VELOCITY' ? (
                    <InventoryIntelligence products={allProducts} initialTab="PAPER" />
                ) : (
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-gray-50 border-b-2 border-gray-100 text-xs font-black text-gray-600 uppercase">
                                    <th className="p-4">Date</th>
                                    <th className="p-4">Paper Colour</th>
                                    <th className="p-4">Size</th>
                                    <th className="p-4">GSM</th>
                                    <th className="p-4 text-center">Unit</th>
                                    <th className="p-4 text-right">Quantity</th>
                                    <th className="p-4 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {purchases.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="p-8 text-center text-gray-400 font-bold">No purchase history found.</td>
                                    </tr>
                                ) : (
                                    purchases.map(p => {
                                        const theme = getPaperTheme(p.colour);
                                        return (
                                            <tr key={p.id} className="border-b border-gray-100 hover:bg-gray-50/80 transition-colors">
                                                <td className="p-4 font-bold text-gray-700 text-sm">
                                                    {new Date(p.date).toLocaleDateString()}
                                                </td>
                                                <td className="p-4">
                                                    <div className="flex items-center gap-2">
                                                        <PaperSwatch colour={p.colour} size="sm" />
                                                        <span 
                                                            className="px-2.5 py-0.5 rounded text-xs font-black uppercase"
                                                            style={{
                                                                backgroundColor: theme.swatchHex === '#FFFFFF' ? '#0F172A' : theme.swatchHex,
                                                                color: theme.swatchHex === '#FEFCE8' || theme.swatchHex === '#FACC15' || theme.swatchHex === '#EAB308' ? '#000000' : '#FFFFFF'
                                                            }}
                                                        >
                                                            {p.colour}
                                                        </span>
                                                    </div>
                                                </td>
                                                <td className="p-4 font-black text-gray-900">{p.size}</td>
                                                <td className="p-4 font-bold text-gray-600">{p.gsm}</td>
                                                <td className="p-4 text-center font-bold text-gray-700">Unit {p.unit || '1'}</td>
                                                <td className="p-4 text-right">
                                                    <div className="font-black text-lg text-emerald-600 font-mono">+{p.reams} Reams</div>
                                                </td>
                                                <td className="p-4 text-right">
                                                    <div className="flex items-center justify-end gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setEditingPurchase(p);
                                                                setEditPurchaseReams(String(p.reams));
                                                                setEditPurchaseUnit(p.unit || '1');
                                                            }}
                                                            className="px-2.5 py-1 text-blue-600 hover:bg-blue-50 rounded-lg font-bold text-xs inline-flex items-center gap-1 border border-blue-200"
                                                            title="Edit Purchase"
                                                        >
                                                            <Pencil size={12}/> Edit
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setDeletingPurchase(p)}
                                                            className="px-2.5 py-1 text-red-600 hover:bg-red-50 rounded-lg font-bold text-xs inline-flex items-center gap-1 border border-red-200"
                                                            title="Delete Purchase"
                                                        >
                                                            <Trash size={12}/> Delete
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Add Stock Wizard Modal */}
            {showModal && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
                    <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-200 max-h-[90vh]">
                        <div className="bg-indigo-600 p-5 text-white flex justify-between items-center shrink-0">
                            <div>
                                <h3 className="text-2xl font-black">Add Paper Stock</h3>
                                <p className="text-indigo-100 text-xs font-medium">Record new paper reams coming into factory stock</p>
                            </div>
                            <button 
                                onClick={() => setShowModal(false)} 
                                className="bg-white/20 p-2 rounded-full hover:bg-white/30 transition-colors"
                            >
                                <X size={20} />
                            </button>
                        </div>
                        
                        {/* Progress Bar */}
                        <div className="flex bg-indigo-100 h-1.5 shrink-0">
                            <div 
                                className={`bg-indigo-600 transition-all duration-300 h-full ${
                                    wizardStep === 'COLOUR' ? 'w-1/5' : 
                                    wizardStep === 'SIZE' ? 'w-2/5' : 
                                    wizardStep === 'GSM' ? 'w-3/5' : 
                                    wizardStep === 'REAMS' ? 'w-4/5' : 'w-full'
                                }`}
                            />
                        </div>

                        <div className="p-6 overflow-y-auto flex-1">
                            {/* Step 1: COLOUR */}
                            {wizardStep === 'COLOUR' && (
                                <div className="space-y-6 animate-in slide-in-from-right-4">
                                    <div className="text-center">
                                        <h4 className="font-black text-2xl text-gray-900">Step 1: Select Paper Colour</h4>
                                        <p className="text-gray-500 text-xs mt-1">Select from preset paper colours or add a custom colour (e.g. Brown, Yellow, Kraft)</p>
                                    </div>

                                    {/* Preset Colours Grid */}
                                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                                        {allAvailableColours.map(c => {
                                            const theme = getPaperTheme(c);
                                            return (
                                                <button 
                                                    key={c}
                                                    type="button"
                                                    onClick={() => { 
                                                        setColour(c); 
                                                        setWizardStep('SIZE'); 
                                                    }}
                                                    className={`p-4 rounded-xl border-2 hover:scale-[1.02] active:scale-95 transition-all text-left flex items-center justify-between shadow-xs ${theme.cardBg} ${theme.cardBorder}`}
                                                >
                                                    <div className="flex items-center gap-3">
                                                        <PaperSwatch colour={c} size="sm" />
                                                        <div>
                                                            <div className="font-black text-base text-gray-900">{c}</div>
                                                            <div className="text-[11px] font-bold text-gray-500">Paper</div>
                                                        </div>
                                                    </div>
                                                    <ChevronRight size={18} className="text-gray-400" />
                                                </button>
                                            );
                                        })}
                                    </div>

                                    {/* Add Custom Colour Box */}
                                    <div className="bg-slate-50 border-2 border-dashed border-indigo-200 rounded-2xl p-4">
                                        <label className="block text-xs font-black text-indigo-900 uppercase tracking-wider mb-2">
                                            + Or Add New Paper Colour:
                                        </label>
                                        <div className="flex gap-2">
                                            <div className="relative flex-1">
                                                <input 
                                                    type="text" 
                                                    value={customColourInput}
                                                    onChange={e => setCustomColourInput(e.target.value)}
                                                    placeholder="Type colour name (e.g. Brown, Canary Yellow, Pastel Pink...)"
                                                    className="w-full p-3 bg-white border-2 border-indigo-200 rounded-xl focus:border-indigo-600 outline-none font-bold text-gray-800 text-sm"
                                                    onKeyDown={e => {
                                                        if (e.key === 'Enter' && customColourInput.trim()) {
                                                            setColour(customColourInput.trim());
                                                            setWizardStep('SIZE');
                                                        }
                                                    }}
                                                />
                                            </div>
                                            <button 
                                                type="button"
                                                disabled={!customColourInput.trim()}
                                                onClick={() => {
                                                    if (customColourInput.trim()) {
                                                        setColour(customColourInput.trim());
                                                        setWizardStep('SIZE');
                                                    }
                                                }}
                                                className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed text-white px-5 rounded-xl font-black text-sm shadow transition-all flex items-center gap-1 shrink-0"
                                            >
                                                Use & Continue <ChevronRight size={16}/>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Step 2: SIZE */}
                            {wizardStep === 'SIZE' && (
                                <div className="space-y-6 animate-in slide-in-from-right-4">
                                    <div className="flex items-center justify-between border-b pb-3">
                                        <button 
                                            onClick={() => setWizardStep('COLOUR')} 
                                            className="text-gray-500 hover:text-indigo-600 font-bold text-sm flex items-center gap-1"
                                        >
                                            ← Back to Colour
                                        </button>
                                        <div className="flex items-center gap-2 bg-indigo-50 px-3 py-1 rounded-full border border-indigo-200">
                                            <PaperSwatch colour={colour} size="xs" />
                                            <span className="text-xs font-black text-indigo-900">{colour} Paper</span>
                                        </div>
                                    </div>

                                    <div className="text-center">
                                        <h4 className="font-black text-2xl text-gray-900">Step 2: Select Paper Sheet Size</h4>
                                        <p className="text-gray-500 text-xs mt-1">Select standard sheet size or enter custom dimensions</p>
                                    </div>

                                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                                        {allAvailableSizes.map(s => (
                                            <button 
                                                key={s}
                                                type="button"
                                                onClick={() => { setSize(s); setWizardStep('GSM'); }}
                                                className="p-4 bg-white border-2 border-gray-200 rounded-xl hover:border-indigo-600 hover:bg-indigo-50 font-black text-xl text-gray-800 transition-all active:scale-95 text-center shadow-xs"
                                            >
                                                {s}
                                            </button>
                                        ))}
                                    </div>

                                    <div className="bg-slate-50 border-2 border-dashed border-indigo-200 rounded-2xl p-4">
                                        <label className="block text-xs font-black text-indigo-900 uppercase tracking-wider mb-2">
                                            + Or Enter Custom Sheet Size:
                                        </label>
                                        <div className="flex gap-2">
                                            <input 
                                                type="text" 
                                                value={customSizeInput}
                                                onChange={e => setCustomSizeInput(e.target.value)}
                                                placeholder="e.g. 21x32 or 28x40"
                                                className="flex-1 p-3 bg-white border-2 border-indigo-200 rounded-xl focus:border-indigo-600 outline-none font-bold text-gray-800 text-sm"
                                                onKeyDown={e => {
                                                    if (e.key === 'Enter' && customSizeInput.trim()) {
                                                        setSize(customSizeInput.trim());
                                                        setWizardStep('GSM');
                                                    }
                                                }}
                                            />
                                            <button 
                                                type="button"
                                                disabled={!customSizeInput.trim()}
                                                onClick={() => {
                                                    if (customSizeInput.trim()) {
                                                        setSize(customSizeInput.trim());
                                                        setWizardStep('GSM');
                                                    }
                                                }}
                                                className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed text-white px-5 rounded-xl font-black text-sm shadow transition-all flex items-center gap-1 shrink-0"
                                            >
                                                Next <ChevronRight size={16}/>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Step 3: GSM */}
                            {wizardStep === 'GSM' && (
                                <div className="space-y-6 animate-in slide-in-from-right-4">
                                    <div className="flex items-center justify-between border-b pb-3">
                                        <button 
                                            onClick={() => setWizardStep('SIZE')} 
                                            className="text-gray-500 hover:text-indigo-600 font-bold text-sm flex items-center gap-1"
                                        >
                                            ← Back to Size
                                        </button>
                                        <div className="flex items-center gap-2 bg-indigo-50 px-3 py-1 rounded-full border border-indigo-200">
                                            <PaperSwatch colour={colour} size="xs" />
                                            <span className="text-xs font-black text-indigo-900">{colour} • {size}</span>
                                        </div>
                                    </div>

                                    <div className="text-center">
                                        <h4 className="font-black text-2xl text-gray-900">Step 3: Select GSM / Paper Weight</h4>
                                        <p className="text-gray-500 text-xs mt-1">Select standard GSM or type custom paper GSM</p>
                                    </div>

                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                        {allAvailableGsms.map(g => (
                                            <button 
                                                key={g}
                                                type="button"
                                                onClick={() => { setGsm(g); setWizardStep('REAMS'); }}
                                                className="p-3.5 bg-white border-2 border-gray-200 rounded-xl hover:border-indigo-600 hover:bg-indigo-50 font-black text-base text-gray-800 transition-all active:scale-95 text-center shadow-xs"
                                            >
                                                {g}
                                            </button>
                                        ))}
                                    </div>

                                    <div className="bg-slate-50 border-2 border-dashed border-indigo-200 rounded-2xl p-4">
                                        <label className="block text-xs font-black text-indigo-900 uppercase tracking-wider mb-2">
                                            + Or Enter New / Custom GSM:
                                        </label>
                                        <div className="flex gap-2">
                                            <input 
                                                type="text" 
                                                value={customGsmInput}
                                                onChange={e => setCustomGsmInput(e.target.value)}
                                                placeholder="e.g. 55 GSM or 85 GSM"
                                                className="flex-1 p-3 bg-white border-2 border-indigo-200 rounded-xl focus:border-indigo-600 outline-none font-bold text-gray-800 text-sm"
                                                onKeyDown={e => {
                                                    if (e.key === 'Enter' && customGsmInput.trim()) {
                                                        const val = customGsmInput.trim().toUpperCase().endsWith('GSM') 
                                                            ? customGsmInput.trim() 
                                                            : `${customGsmInput.trim()} GSM`;
                                                        setGsm(val);
                                                        setWizardStep('REAMS');
                                                    }
                                                }}
                                            />
                                            <button 
                                                type="button"
                                                disabled={!customGsmInput.trim()}
                                                onClick={() => {
                                                    if (customGsmInput.trim()) {
                                                        const val = customGsmInput.trim().toUpperCase().endsWith('GSM') 
                                                            ? customGsmInput.trim() 
                                                            : `${customGsmInput.trim()} GSM`;
                                                        setGsm(val);
                                                        setWizardStep('REAMS');
                                                    }
                                                }}
                                                className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed text-white px-5 rounded-xl font-black text-sm shadow transition-all flex items-center gap-1 shrink-0"
                                            >
                                                Next <ChevronRight size={16}/>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Step 4: REAMS */}
                            {wizardStep === 'REAMS' && (
                                <div className="space-y-6 animate-in slide-in-from-right-4">
                                    <div className="flex items-center justify-between border-b pb-3">
                                        <button 
                                            onClick={() => setWizardStep('GSM')} 
                                            className="text-gray-500 hover:text-indigo-600 font-bold text-sm flex items-center gap-1"
                                        >
                                            ← Back to GSM
                                        </button>
                                        <div className="text-xs font-black text-gray-500">Step 4 of 5</div>
                                    </div>

                                    {/* Paper Specification Preview in Actual Color */}
                                    {(() => {
                                        const theme = getPaperTheme(colour);
                                        return (
                                            <div className={`p-5 rounded-2xl border-2 shadow-sm flex items-center gap-4 ${theme.cardBg} ${theme.cardBorder}`}>
                                                <PaperSwatch colour={colour} size="lg" />
                                                <div className="flex-1">
                                                    <span 
                                                        className="px-2.5 py-0.5 rounded text-xs font-black uppercase tracking-wider"
                                                        style={{
                                                            backgroundColor: theme.swatchHex === '#FFFFFF' ? '#0F172A' : theme.swatchHex,
                                                            color: theme.swatchHex === '#FEFCE8' || theme.swatchHex === '#FACC15' || theme.swatchHex === '#EAB308' ? '#000000' : '#FFFFFF'
                                                        }}
                                                    >
                                                        {colour} Paper
                                                    </span>
                                                    <div className="text-3xl font-black text-gray-900 mt-1">{size}</div>
                                                    <div className="text-sm font-bold text-gray-600">Weight: {gsm}</div>
                                                </div>
                                            </div>
                                        );
                                    })()}

                                    <div>
                                        <label className="block text-sm font-black text-gray-700 uppercase tracking-wider text-center mb-2">
                                            Enter Number of Reams Received:
                                        </label>
                                        <input 
                                            type="number"
                                            className="w-full p-4 border-2 border-indigo-200 rounded-2xl focus:border-indigo-600 focus:ring-4 focus:ring-indigo-100 outline-none text-4xl font-black font-mono text-center transition-all bg-white"
                                            placeholder="0 Reams"
                                            value={reams}
                                            onChange={e => setReams(e.target.value)}
                                            autoFocus
                                            onKeyDown={e => {
                                                if (e.key === 'Enter' && parseFloat(reams) > 0) {
                                                    setWizardStep('UNIT');
                                                }
                                            }}
                                        />
                                    </div>

                                    <button 
                                        type="button"
                                        disabled={!reams || parseFloat(reams) <= 0}
                                        className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl font-black text-lg transition-all shadow flex justify-center items-center gap-2"
                                        onClick={() => {
                                            if (parseFloat(reams) > 0) setWizardStep('UNIT');
                                            else alert("Please enter valid reams quantity");
                                        }}
                                    >
                                        Continue to Select Unit <ChevronRight size={20}/>
                                    </button>
                                </div>
                            )}

                            {/* Step 5: UNIT */}
                            {wizardStep === 'UNIT' && (
                                <div className="space-y-6 animate-in slide-in-from-right-4">
                                    <div className="flex items-center justify-between border-b pb-3">
                                        <button 
                                            onClick={() => setWizardStep('REAMS')} 
                                            className="text-gray-500 hover:text-indigo-600 font-bold text-sm flex items-center gap-1"
                                        >
                                            ← Back to Reams
                                        </button>
                                        <div className="text-xs font-black text-gray-500">Step 5 of 5</div>
                                    </div>

                                    <div className="text-center">
                                        <h4 className="font-black text-2xl text-gray-900">Final Step: Select Factory Storage Unit</h4>
                                        <p className="text-gray-500 text-xs mt-1">Which factory unit is this paper stored in?</p>
                                    </div>

                                    <div className="grid grid-cols-3 gap-4">
                                        {PAPER_UNITS.map(u => (
                                            <button 
                                                key={u}
                                                type="button"
                                                onClick={() => setUnit(u)}
                                                className={`p-6 rounded-2xl border-2 font-black text-2xl transition-all shadow-xs flex flex-col items-center justify-center gap-1 ${
                                                    unit === u 
                                                        ? 'bg-indigo-600 text-white border-indigo-600 scale-[1.03] shadow-md' 
                                                        : 'bg-white text-gray-800 border-gray-200 hover:border-indigo-400'
                                                }`}
                                            >
                                                <span>Unit {u}</span>
                                                <span className={`text-xs font-normal ${unit === u ? 'text-indigo-100' : 'text-gray-400'}`}>Factory Floor</span>
                                            </button>
                                        ))}
                                    </div>

                                    {/* Confirmation Summary */}
                                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-sm space-y-1">
                                        <div className="flex justify-between font-bold text-gray-600">
                                            <span>Paper:</span>
                                            <span className="text-gray-900">{colour} • {size} • {gsm}</span>
                                        </div>
                                        <div className="flex justify-between font-bold text-gray-600">
                                            <span>Quantity:</span>
                                            <span className="text-emerald-700 font-black">{reams} Reams</span>
                                        </div>
                                        <div className="flex justify-between font-bold text-gray-600">
                                            <span>Storage:</span>
                                            <span className="text-indigo-700 font-black">Unit {unit}</span>
                                        </div>
                                    </div>

                                    <button 
                                        type="button"
                                        disabled={isAddingPurchase}
                                        onClick={handleAddPurchase}
                                        className="w-full py-4 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl font-black text-lg transition-all shadow-lg flex justify-center items-center gap-2 active:scale-95"
                                    >
                                        {isAddingPurchase ? <Loader2 className="animate-spin" size={22} /> : <Check size={22} />}
                                        {isAddingPurchase ? "Adding to Paper Stock..." : "Confirm & Add to Paper Stock"}
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* EDIT PURCHASE MODAL */}
            {editingPurchase && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
                    <div className="bg-white max-w-md w-full rounded-3xl p-6 shadow-2xl space-y-4 animate-in zoom-in-95 duration-200">
                        <div className="flex justify-between items-center border-b pb-3">
                            <h3 className="text-xl font-black text-gray-800">Edit Paper Purchase</h3>
                            <button onClick={() => setEditingPurchase(null)} className="p-1 rounded-full hover:bg-gray-100"><X size={20}/></button>
                        </div>
                        <div className="space-y-3">
                            <div className="p-3 bg-gray-50 rounded-xl border border-gray-200 text-sm">
                                <div className="font-bold text-gray-500 text-xs">Paper:</div>
                                <div className="font-black text-gray-900">{editingPurchase.colour} {editingPurchase.size} ({editingPurchase.gsm})</div>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Reams Quantity</label>
                                <input
                                    type="number"
                                    step="any"
                                    value={editPurchaseReams}
                                    onChange={e => setEditPurchaseReams(e.target.value)}
                                    className="w-full p-3 border-2 border-gray-200 rounded-xl font-mono font-bold text-xl focus:border-indigo-500 outline-none"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Storage Unit</label>
                                <div className="grid grid-cols-3 gap-2">
                                    {PAPER_UNITS.map(u => (
                                        <button
                                            key={u}
                                            type="button"
                                            onClick={() => setEditPurchaseUnit(u)}
                                            className={`py-2 rounded-lg font-bold text-sm border-2 ${editPurchaseUnit === u ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-gray-50 border-gray-200'}`}
                                        >
                                            Unit {u}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                        <div className="flex gap-3 justify-end pt-3 border-t">
                            <button
                                type="button"
                                onClick={() => setEditingPurchase(null)}
                                className="px-4 py-2.5 rounded-xl border border-gray-300 font-bold text-gray-600 hover:bg-gray-100"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={async () => {
                                    const r = parseFloat(editPurchaseReams);
                                    if (isNaN(r) || r <= 0) {
                                        alert("Please enter a valid quantity");
                                        return;
                                    }
                                    const pId = editingPurchase.id;
                                    const unit = editPurchaseUnit;
                                    setEditingPurchase(null);
                                    await InventoryService.updatePaperPurchase(pId, { reams: r, unit });
                                    refreshData();
                                }}
                                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black shadow"
                            >
                                Save Changes
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* DELETE PURCHASE MODAL */}
            {deletingPurchase && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
                    <div className="bg-white max-w-md w-full rounded-3xl p-6 shadow-2xl space-y-4">
                        <div className="flex items-center gap-3 text-red-600">
                            <div className="p-3 bg-red-100 rounded-full">
                                <AlertTriangle size={24} />
                            </div>
                            <div>
                                <h3 className="text-lg font-black text-gray-900">Delete Purchase Record?</h3>
                                <p className="text-xs text-gray-500">This will also deduct {deletingPurchase.reams} reams from stock.</p>
                            </div>
                        </div>
                        <div className="p-4 bg-gray-50 rounded-xl space-y-2 border border-gray-200 text-sm">
                            <div className="flex justify-between">
                                <span className="text-gray-500 font-bold">Paper:</span>
                                <span className="font-black text-gray-800">{deletingPurchase.colour} {deletingPurchase.size}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-gray-500 font-bold">Quantity:</span>
                                <span className="font-black text-red-600 font-mono">-{deletingPurchase.reams} Reams</span>
                            </div>
                        </div>
                        <div className="flex gap-3 justify-end pt-2">
                            <button
                                type="button"
                                onClick={() => setDeletingPurchase(null)}
                                className="px-4 py-2.5 rounded-xl border border-gray-300 font-bold text-gray-700 hover:bg-gray-100"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={async () => {
                                    const pId = deletingPurchase.id;
                                    setDeletingPurchase(null);
                                    await InventoryService.deletePaperPurchase(pId);
                                    refreshData();
                                }}
                                className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-black shadow flex items-center gap-2"
                            >
                                <Trash size={16}/> Delete
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* EDIT PAPER STOCK MODAL */}
            {editingStock && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
                    <div className="bg-white max-w-md w-full rounded-3xl p-6 shadow-2xl space-y-4 animate-in zoom-in-95 duration-200">
                        <div className="flex justify-between items-center border-b pb-3">
                            <h3 className="text-xl font-black text-gray-800">Adjust Current Stock</h3>
                            <button onClick={() => setEditingStock(null)} className="p-1 rounded-full hover:bg-gray-100"><X size={20}/></button>
                        </div>
                        <div className="space-y-3">
                            <div className="p-3 bg-gray-50 rounded-xl border border-gray-200 text-sm">
                                <div className="font-bold text-gray-500 text-xs">Paper:</div>
                                <div className="font-black text-gray-900">{editingStock.colour} {editingStock.size} ({editingStock.gsm})</div>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Reams in Stock</label>
                                <input
                                    type="number"
                                    step="any"
                                    value={editStockReams}
                                    onChange={e => setEditStockReams(e.target.value)}
                                    className="w-full p-3 border-2 border-gray-200 rounded-xl font-mono font-bold text-xl focus:border-indigo-500 outline-none"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Storage Unit</label>
                                <div className="grid grid-cols-3 gap-2">
                                    {PAPER_UNITS.map(u => (
                                        <button
                                            key={u}
                                            type="button"
                                            onClick={() => setEditStockUnit(u)}
                                            className={`py-2 rounded-lg font-bold text-sm border-2 ${editStockUnit === u ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-gray-50 border-gray-200'}`}
                                        >
                                            Unit {u}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                        <div className="flex gap-3 justify-end pt-3 border-t">
                            <button
                                type="button"
                                onClick={() => setEditingStock(null)}
                                className="px-4 py-2.5 rounded-xl border border-gray-300 font-bold text-gray-600 hover:bg-gray-100"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={async () => {
                                    const r = parseFloat(editStockReams);
                                    if (isNaN(r) || r < 0) {
                                        alert("Please enter a valid quantity");
                                        return;
                                    }
                                    const sId = editingStock.id;
                                    const unit = editStockUnit;
                                    setEditingStock(null);
                                    await InventoryService.updatePaperStockItem(sId, { reams: r, unit });
                                    refreshData();
                                }}
                                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black shadow"
                            >
                                Update Stock
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* DELETE PAPER STOCK MODAL */}
            {deletingStock && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
                    <div className="bg-white max-w-md w-full rounded-3xl p-6 shadow-2xl space-y-4">
                        <div className="flex items-center gap-3 text-red-600">
                            <div className="p-3 bg-red-100 rounded-full">
                                <AlertTriangle size={24} />
                            </div>
                            <div>
                                <h3 className="text-lg font-black text-gray-900">Remove from Paper Stock?</h3>
                                <p className="text-xs text-gray-500">This will delete this stock item record.</p>
                            </div>
                        </div>
                        <div className="p-4 bg-gray-50 rounded-xl space-y-2 border border-gray-200 text-sm">
                            <div className="flex justify-between">
                                <span className="text-gray-500 font-bold">Paper:</span>
                                <span className="font-black text-gray-800">{deletingStock.colour} {deletingStock.size} {deletingStock.gsm}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-gray-500 font-bold">Current Quantity:</span>
                                <span className="font-black text-gray-800 font-mono">{deletingStock.reams} Reams</span>
                            </div>
                        </div>
                        <div className="flex gap-3 justify-end pt-2">
                            <button
                                type="button"
                                onClick={() => setDeletingStock(null)}
                                className="px-4 py-2.5 rounded-xl border border-gray-300 font-bold text-gray-700 hover:bg-gray-100"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={async () => {
                                    await InventoryService.deletePaperStockItem(deletingStock.id);
                                    setDeletingStock(null);
                                    refreshData();
                                }}
                                className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-black shadow flex items-center gap-2"
                            >
                                <Trash size={16}/> Remove
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default PaperInventory;
