import React, { useState, useMemo } from 'react';
import { Product } from '../types';
import { InventoryService } from '../services/inventoryService';
import { Search, Lock, Edit2, Check, X, Printer, Plus, Tag } from 'lucide-react';
import BulkRatesModal from './BulkRatesModal';

interface PriceListProps {
  products: Product[];
  onUpdate: () => void;
}

const CATEGORIES_ORDER = [
  "White Envelope", 
  "Kraft Envelope", 
  "Window Envelope",
  "Colour Envelope", 
  "Lamination Envelope", 
  "Clothlined Envelope",
  "Polynet Envelope",
  "Green Polynet",
  "Sticker"
];

const PriceList: React.FC<PriceListProps> = ({ products, onUpdate }) => {
    const [search, setSearch] = useState("");
    const [selectedCategory, setSelectedCategory] = useState<string>("All");
    const [selectedSize, setSelectedSize] = useState<string>("All Sizes");
    const [editingId, setEditingId] = useState<string | null>(null);
    const [tempPrice, setTempPrice] = useState<string>("");
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [passwordInput, setPasswordInput] = useState("");
    const [showAuthModal, setShowAuthModal] = useState(false);
    const [showAddModal, setShowAddModal] = useState(false);
    const [showBulkRatesModal, setShowBulkRatesModal] = useState(false);

    // Group products by category
    
    const availableSizes = useMemo(() => {
        let base = products;
        if (selectedCategory !== "All") base = base.filter(p => p.category === selectedCategory);
        const sizes = Array.from(new Set(base.map(p => p.size || 'Standard'))).sort();
        return ["All Sizes", ...sizes];
    }, [products, selectedCategory]);

    const groupedProducts = useMemo(() => {

        const groups: Record<string, Product[]> = {};
        
        products.forEach(p => {
            
            const matchesSearch = (p.name || '').toLowerCase().includes((search || '').toLowerCase()) || (p.category || '').toLowerCase().includes((search || '').toLowerCase());
            const matchesCat = selectedCategory === "All" || p.category === selectedCategory;
            const matchesSize = selectedSize === "All Sizes" || p.size === selectedSize;
            
            if (matchesSearch && matchesCat && matchesSize) {
                if (!groups[p.category]) groups[p.category] = [];
                groups[p.category].push(p);
            }
        });

        Object.keys(groups).forEach(key => {
            groups[key].sort((a,b) => a.name.localeCompare(b.name, undefined, {numeric: true}));
        });

        return groups;
    }, [products, search, selectedCategory, selectedSize]);

    const allDisplayCategories = useMemo(() => {
        const standard = CATEGORIES_ORDER.filter(c => groupedProducts[c] && groupedProducts[c].length > 0);
        const dynamicOthers = Object.keys(groupedProducts).filter(c => !CATEGORIES_ORDER.includes(c) && groupedProducts[c].length > 0).sort();
        return [...standard, ...dynamicOthers];
    }, [groupedProducts]);

    const handleAuth = (e: React.FormEvent) => {
        e.preventDefault();
        if (passwordInput === '8888') {
            setIsAuthenticated(true);
            setShowAuthModal(false);
            setPasswordInput('');
        } else {
            alert('Incorrect Admin PIN');
        }
    };

    const handleSavePrice = async (p: Product) => {
        const newPrice = parseFloat(tempPrice);
        if (isNaN(newPrice) || newPrice < 0) return;
        
        await InventoryService.updateProductPrice(p.id, newPrice);
        setEditingId(null);
        onUpdate();
    };

    return (
        <div className="flex flex-col h-full bg-gray-50/50 p-2 gap-4 animate-in fade-in duration-300 print:h-auto">
            {/* Header */}
            <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-200 flex flex-col md:flex-row gap-4 justify-between items-center shrink-0 print:hidden">
                <div className="flex flex-col md:flex-row gap-4 w-full md:w-auto flex-1">
                <div className="relative w-full md:w-64 print:hidden">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                    <input 
                        type="text" 
                        inputMode="search"
                        placeholder="Search items..." 
                        className="w-full pl-10 pr-4 py-2 bg-gray-100 border-none rounded-lg focus:ring-2 focus:ring-blue-500 font-medium outline-none"
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                    />
                </div>
                
                <div className="w-full md:w-48 print:hidden">
                    <select 
                        value={selectedCategory} 
                        onChange={e => setSelectedCategory(e.target.value)}
                        className="w-full px-4 py-2 bg-gray-100 border-none rounded-lg focus:ring-2 focus:ring-blue-500 font-medium outline-none text-gray-700"
                    >
                        <option value="All">All Papers</option>
                        {Array.from(new Set(products.map(p => p.category))).sort().map(cat => (
                            <option key={cat} value={cat}>{cat}</option>
                        ))}
                    </select>
                </div>

                <div className="w-full md:w-48 print:hidden">
                    <select 
                        value={selectedSize} 
                        onChange={e => setSelectedSize(e.target.value)}
                        className="w-full px-4 py-2 bg-gray-100 border-none rounded-lg focus:ring-2 focus:ring-blue-500 font-medium outline-none text-gray-700"
                    >
                        {availableSizes.map(size => (
                            <option key={size} value={size}>{size}</option>
                        ))}
                    </select>
                </div>
                </div>
                
                <div className="flex items-center gap-2 w-full md:w-auto">
                    {!isAuthenticated ? (
                        <button 
                            onClick={() => setShowAuthModal(true)}
                            className="flex-1 md:flex-none px-4 py-2 bg-gray-900 text-white font-bold rounded-lg hover:bg-black flex items-center justify-center gap-2 shadow-sm"
                        >
                            <Lock size={16} /> Edit Prices
                        </button>
                    ) : (
                        <div className="flex flex-wrap gap-2 w-full">
                            <span className="flex-1 md:flex-none px-3 py-2 bg-green-100 text-green-700 font-bold rounded-lg flex items-center justify-center gap-1.5 text-xs">
                                <Check size={16} /> Admin Mode
                            </span>
                            <button 
                                onClick={() => setShowBulkRatesModal(true)}
                                className="px-3 py-2 bg-indigo-600 text-white font-bold rounded-lg hover:bg-indigo-700 flex items-center gap-1.5 shadow-sm text-xs cursor-pointer"
                            >
                                <Tag size={14} /> Bulk Rate Editor
                            </button>
                            <button 
                                onClick={() => setIsAuthenticated(false)}
                                className="px-3 py-2 bg-red-100 text-red-600 font-bold rounded-lg hover:bg-red-200 text-xs cursor-pointer"
                            >
                                Lock
                            </button>
                        </div>
                    )}
                    <button 
                        onClick={() => {
                            try { window.print(); } catch(e) {}
                        }}
                        className="px-4 py-2 bg-white border-2 border-gray-200 text-gray-700 font-bold rounded-lg hover:bg-gray-50 flex items-center justify-center gap-2 shadow-sm"
                    >
                        <Printer size={16} /> Print
                    </button>
                </div>
            </div>

            {/* Content area: Table view grouped by category */}
            <div className="flex-1 bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden flex flex-col print:border-none print:shadow-none print:overflow-visible print:h-auto">
                <div className="overflow-x-auto flex-1 p-4 print:p-0 print:overflow-visible print:h-auto">
                    <div className="print:block print:w-full">
                        <div className="hidden print:block text-center mb-6">
                            <h1 className="text-2xl font-black uppercase mb-1">Official Price List</h1>
                        </div>
                        
                        <table className="w-full text-sm text-left border-collapse">
                            <thead className="bg-gray-100 text-xs uppercase text-gray-600 font-bold sticky top-0 z-10 print:static print:bg-white print:border-b-2 print:border-black">
                                <tr>
                                    <th className="px-4 py-3 border-b">Item Name</th>
                                    <th className="px-4 py-3 border-b">Size</th>
                                    <th className="px-4 py-3 border-b text-right">Wholesale Price (₹)</th>
                                    {isAuthenticated && <th className="px-4 py-3 border-b text-center print:hidden">Action</th>}
                                </tr>
                            </thead>
                            <tbody>
                                {allDisplayCategories.map(category => {
                                    const catProducts = groupedProducts[category];
                                    if (!catProducts || catProducts.length === 0) return null;
                                    
                                    return (
                                        <React.Fragment key={category}>
                                            <tr className="bg-gray-50 print:bg-white print:border-b">
                                                <td colSpan={isAuthenticated ? 4 : 3} className="px-4 py-3 font-black text-gray-800 uppercase bg-blue-50/50 print:bg-transparent">
                                                    {category}
                                                </td>
                                            </tr>
                                            {catProducts.map(p => (
                                                <tr key={p.id} className="hover:bg-gray-50 border-b border-gray-100 print:border-gray-300">
                                                    <td className="px-4 py-3 font-bold text-gray-900">{p.name}</td>
                                                    <td className="px-4 py-3 font-mono text-gray-500">{p.size}</td>
                                                    <td className="px-4 py-3 text-right">
                                                        {editingId === p.id ? (
                                                            <input 
                                                                type="number" 
                                                                inputMode="decimal"
                                                                pattern="[0-9]*"
                                                                className="w-24 px-2 py-1 border-2 border-blue-500 rounded text-right font-bold"
                                                                value={tempPrice}
                                                                onChange={e => setTempPrice(e.target.value)}
                                                                autoFocus
                                                                onKeyDown={e => e.key === 'Enter' && handleSavePrice(p)}
                                                            />
                                                        ) : (
                                                            <span className="font-mono font-bold text-lg text-blue-700">₹{p.price.toFixed(2)}</span>
                                                        )}
                                                    </td>
                                                    {isAuthenticated && (
                                                        <td className="px-4 py-3 text-center print:hidden">
                                                            {editingId === p.id ? (
                                                                <div className="flex items-center justify-center gap-2">
                                                                    <button onClick={() => handleSavePrice(p)} className="p-1 bg-green-100 text-green-700 rounded hover:bg-green-200"><Check size={16}/></button>
                                                                    <button onClick={() => setEditingId(null)} className="p-1 bg-gray-100 text-gray-600 rounded hover:bg-gray-200"><X size={16}/></button>
                                                                </div>
                                                            ) : (
                                                                <button 
                                                                    onClick={() => { setEditingId(p.id); setTempPrice(p.price.toString()); }}
                                                                    className="p-1 text-gray-400 hover:text-blue-600 transition-colors"
                                                                >
                                                                    <Edit2 size={16} />
                                                                </button>
                                                            )}
                                                        </td>
                                                    )}
                                                </tr>
                                            ))}
                                        </React.Fragment>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* Auth Modal */}
            {showAuthModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl shadow-2xl p-6 w-full max-w-sm">
                        <div className="flex justify-between items-center mb-6">
                            <h3 className="font-bold text-lg flex items-center gap-2"><Lock size={20} className="text-blue-600"/> Admin Access</h3>
                            <button onClick={() => setShowAuthModal(false)} className="text-gray-400 hover:text-gray-600"><X size={20}/></button>
                        </div>
                        <form onSubmit={handleAuth}>
                            <input 
                                type="password" 
                                placeholder="Enter Admin PIN"
                                className="w-full p-3 border-2 rounded-lg font-mono text-center text-xl tracking-widest mb-4 focus:border-blue-500 outline-none"
                                value={passwordInput}
                                onChange={e => setPasswordInput(e.target.value)}
                                autoFocus
                            />
                            <button type="submit" className="w-full bg-blue-600 text-white font-bold py-3 rounded-lg hover:bg-blue-700">
                                Verify
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Bulk Rates Modal */}
            {showBulkRatesModal && (
                <BulkRatesModal
                    products={products}
                    onClose={() => setShowBulkRatesModal(false)}
                    onSaved={onUpdate}
                />
            )}
        </div>
    );
};

export default PriceList;
