import React, { useState, useMemo } from 'react';
import { Product } from '../types';
import { InventoryService } from '../services/inventoryService';
import { X, Search, Tag, Check, Filter, Save, Layers, IndianRupee, Sparkles } from 'lucide-react';
import { normalizeCategory } from '../utils';

interface BulkRatesModalProps {
    products: Product[];
    onClose: () => void;
    onSaved: () => void | Promise<void>;
}

export const BulkRatesModal: React.FC<BulkRatesModalProps> = ({ products, onClose, onSaved }) => {
    // Editable local map of product updates
    // { [productId]: { price: number, makingRate: number } }
    const [rateEdits, setRateEdits] = useState<Record<string, { price: number; makingRate: number }>>(() => {
        const init: Record<string, { price: number; makingRate: number }> = {};
        products.forEach(p => {
            init[p.id] = {
                price: p.price || 0,
                makingRate: p.makingRate || 0
            };
        });
        return init;
    });

    const [search, setSearch] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('All');
    const [selectedSize, setSelectedSize] = useState('All');
    const [isSaving, setIsSaving] = useState(false);
    const [notice, setNotice] = useState<{ type: 'info' | 'error'; text: string } | null>(null);

    // Quick bulk-fill inputs
    const [bulkPriceInput, setBulkPriceInput] = useState('');
    const [bulkMakingRateInput, setBulkMakingRateInput] = useState('');

    // Available categories
    const categories = useMemo(() => {
        const cats = new Set<string>();
        products.forEach(p => {
            if (p.category) cats.add(normalizeCategory(p.category));
        });
        return ['All', ...Array.from(cats).sort()];
    }, [products]);

    // Available sizes
    const availableSizes = useMemo(() => {
        let base = products;
        if (selectedCategory !== 'All') {
            base = base.filter(p => normalizeCategory(p.category) === selectedCategory);
        }
        const sizes = Array.from(new Set(base.map(p => p.size || 'Standard'))).filter(Boolean).sort();
        return ['All', ...sizes];
    }, [products, selectedCategory]);

    // Filtered products to display in the list form
    const filteredProducts = useMemo(() => {
        return products.filter(p => {
            const normCat = normalizeCategory(p.category);
            const matchesCat = selectedCategory === 'All' || normCat === selectedCategory;
            const matchesSize = selectedSize === 'All' || p.size === selectedSize;
            const q = search.trim().toLowerCase();
            const matchesSearch = !q || 
                (p.name || '').toLowerCase().includes(q) || 
                (p.sku || '').toLowerCase().includes(q) ||
                (p.size || '').toLowerCase().includes(q);
            return matchesCat && matchesSize && matchesSearch;
        }).sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { numeric: true }));
    }, [products, selectedCategory, selectedSize, search]);

    // Apply quick bulk values to all currently filtered items
    const handleApplyQuickFill = () => {
        const pVal = bulkPriceInput.trim() !== '' ? parseFloat(bulkPriceInput) : null;
        const mVal = bulkMakingRateInput.trim() !== '' ? parseFloat(bulkMakingRateInput) : null;

        if (pVal === null && mVal === null) {
            setNotice({ type: 'error', text: 'Please enter a Selling Price or Making Rate to bulk apply.' });
            return;
        }

        setRateEdits(prev => {
            const next = { ...prev };
            filteredProducts.forEach(p => {
                const current = next[p.id] || { price: p.price || 0, makingRate: p.makingRate || 0 };
                next[p.id] = {
                    price: pVal !== null && !isNaN(pVal) ? pVal : current.price,
                    makingRate: mVal !== null && !isNaN(mVal) ? mVal : current.makingRate
                };
            });
            return next;
        });

        setNotice({
            type: 'info',
            text: `Filled rates for ${filteredProducts.length} filtered items. Review and click "Save All Rates to System" to finalize.`
        });
    };

    // Save all edits to the system in one atomic batch write
    const handleSaveAll = async () => {
        if (isSaving) return;
        setNotice(null);
        setIsSaving(true);
        try {
            const updates: Array<{ id: string; price: number; makingRate: number }> = [];
            for (const p of products) {
                const edit = rateEdits[p.id];
                if (!edit) continue;
                const priceChanged = edit.price !== (p.price || 0);
                const makingRateChanged = edit.makingRate !== (p.makingRate || 0);

                if (priceChanged || makingRateChanged) {
                    updates.push({
                        id: p.id,
                        price: Number.isFinite(edit.price) ? edit.price : 0,
                        makingRate: Number.isFinite(edit.makingRate) ? edit.makingRate : 0
                    });
                }
            }

            if (updates.length > 0) {
                await InventoryService.bulkUpdateProductRates(updates);
            }
            await onSaved();
            onClose();
        } catch (err: any) {
            console.error('Failed to save bulk rates:', err);
            setNotice({ type: 'error', text: 'Error saving rates: ' + (err?.message || 'Unknown error') });
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-2 sm:p-4 animate-in zoom-in duration-200">
            <div className="bg-white w-full max-w-5xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
                {/* Header */}
                <div className="p-5 sm:p-6 bg-gradient-to-r from-indigo-700 via-indigo-800 to-purple-800 text-white flex justify-between items-center shrink-0">
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 bg-white/15 rounded-2xl">
                            <Tag size={24} className="text-indigo-200" />
                        </div>
                        <div>
                            <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight">Bulk Rates & Making Rates Editor</h2>
                            <p className="text-xs sm:text-sm text-indigo-200 font-medium">Update envelope selling prices and making labor rates in bulk across all products</p>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-2 rounded-xl hover:bg-white/20 text-white transition-colors cursor-pointer"
                    >
                        <X size={22} />
                    </button>
                </div>

                {/* Filters & Quick Fill Bar */}
                <div className="p-4 bg-gray-50 border-b border-gray-200 space-y-3 shrink-0">
                    {/* Top Row: Search & Filters */}
                    <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
                        <div className="relative flex-1">
                            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={17} />
                            <input
                                type="text"
                                placeholder="Search by envelope name, size, or quality..."
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                                className="w-full pl-10 pr-4 py-2.5 bg-white border border-gray-300 rounded-xl font-medium text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                            />
                        </div>

                        <div className="flex flex-wrap gap-2 items-center">
                            <select
                                value={selectedCategory}
                                onChange={e => {
                                    setSelectedCategory(e.target.value);
                                    setSelectedSize('All');
                                }}
                                className="p-2.5 bg-white border border-gray-300 rounded-xl font-bold text-xs text-gray-700 outline-none focus:ring-2 focus:ring-indigo-500"
                            >
                                {categories.map(c => (
                                    <option key={c} value={c}>{c === 'All' ? 'All Categories' : `${c} Envelope`}</option>
                                ))}
                            </select>

                            <select
                                value={selectedSize}
                                onChange={e => setSelectedSize(e.target.value)}
                                className="p-2.5 bg-white border border-gray-300 rounded-xl font-bold text-xs text-gray-700 outline-none focus:ring-2 focus:ring-indigo-500"
                            >
                                <option value="All">All Sizes</option>
                                {availableSizes.filter(s => s !== 'All').map(s => (
                                    <option key={s} value={s}>{s}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {/* Quick Bulk-Fill Bar */}
                    <div className="p-3 bg-indigo-50 rounded-2xl border border-indigo-200 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-2 text-indigo-900 font-bold text-xs">
                            <Sparkles size={16} className="text-indigo-600 shrink-0" />
                            <span>Quick Fill ({filteredProducts.length} filtered items):</span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <div className="flex items-center gap-1.5 bg-white px-2.5 py-1.5 rounded-xl border border-indigo-300">
                                <span className="text-[11px] font-bold text-gray-500">Sell Price (₹):</span>
                                <input
                                    type="number"
                                    min="0"
                                    step="1"
                                    placeholder="e.g. 550"
                                    value={bulkPriceInput}
                                    onChange={e => setBulkPriceInput(e.target.value)}
                                    className="w-20 font-mono font-black text-sm outline-none text-indigo-950"
                                />
                            </div>

                            <div className="flex items-center gap-1.5 bg-white px-2.5 py-1.5 rounded-xl border border-indigo-300">
                                <span className="text-[11px] font-bold text-gray-500">Making Rate (₹):</span>
                                <input
                                    type="number"
                                    min="0"
                                    step="1"
                                    placeholder="e.g. 85"
                                    value={bulkMakingRateInput}
                                    onChange={e => setBulkMakingRateInput(e.target.value)}
                                    className="w-20 font-mono font-black text-sm outline-none text-purple-950"
                                />
                            </div>

                            <button
                                type="button"
                                onClick={handleApplyQuickFill}
                                className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-xl text-xs shadow-xs transition-all cursor-pointer whitespace-nowrap"
                            >
                                Apply to Filtered
                            </button>
                        </div>
                    </div>

                    {notice && (
                        <div className={`px-3.5 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-between ${
                            notice.type === 'error'
                                ? 'bg-red-50 border-red-200 text-red-800'
                                : 'bg-indigo-100/70 border-indigo-300 text-indigo-900'
                        }`}>
                            <span>{notice.text}</span>
                            <button type="button" onClick={() => setNotice(null)} className="p-0.5 rounded hover:bg-black/5">
                                <X size={14} />
                            </button>
                        </div>
                    )}
                </div>

                {/* Table Form List */}
                <div className="flex-1 overflow-y-auto">
                    <table className="w-full text-sm text-left">
                        <thead className="bg-gray-100 text-xs uppercase text-gray-600 font-black sticky top-0 z-10 border-b border-gray-200">
                            <tr>
                                <th className="p-3.5">Product Name</th>
                                <th className="p-3.5">Category</th>
                                <th className="p-3.5">Size</th>
                                <th className="p-3.5 text-center bg-indigo-50/70 text-indigo-950">
                                    Selling Price (₹ / 1k)
                                </th>
                                <th className="p-3.5 text-center bg-purple-50/70 text-purple-950">
                                    Making Rate (₹ / 1k)
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {filteredProducts.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="text-center py-12 text-gray-400 font-bold">
                                        No envelope products found matching current filters.
                                    </td>
                                </tr>
                            ) : (
                                filteredProducts.map(p => {
                                    const edit = rateEdits[p.id] || { price: p.price || 0, makingRate: p.makingRate || 0 };
                                    const isPriceChanged = edit.price !== (p.price || 0);
                                    const isMakingRateChanged = edit.makingRate !== (p.makingRate || 0);
                                    const isRowModified = isPriceChanged || isMakingRateChanged;

                                    return (
                                        <tr key={p.id} className={`hover:bg-indigo-50/30 transition-colors ${isRowModified ? 'bg-amber-50/40' : ''}`}>
                                            <td className="p-3.5">
                                                <div className="font-bold text-gray-900 text-sm">{p.name}</div>
                                                <div className="text-[11px] font-mono text-gray-400">{p.sku || '-'}</div>
                                            </td>
                                            <td className="p-3.5">
                                                <span className="px-2 py-0.5 rounded text-xs font-bold bg-gray-100 text-gray-700 border border-gray-200">
                                                    {normalizeCategory(p.category)}
                                                </span>
                                            </td>
                                            <td className="p-3.5 font-mono font-bold text-gray-800 text-xs">
                                                {p.size || 'Standard'}
                                            </td>
                                            <td className="p-3.5 text-center bg-indigo-50/30">
                                                <div className="inline-flex items-center gap-1">
                                                    <span className="text-gray-400 font-bold text-xs">₹</span>
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        step="1"
                                                        value={edit.price}
                                                        onChange={e => {
                                                            const val = parseFloat(e.target.value) || 0;
                                                            setRateEdits(prev => ({
                                                                ...prev,
                                                                [p.id]: {
                                                                    ...prev[p.id],
                                                                    price: val
                                                                }
                                                            }));
                                                        }}
                                                        className={`w-28 p-2 border-2 rounded-xl font-mono font-black text-center text-sm outline-none transition-all ${
                                                            isPriceChanged 
                                                                ? 'border-indigo-600 bg-indigo-50 text-indigo-950 ring-2 ring-indigo-200' 
                                                                : 'border-gray-300 bg-white text-gray-900 focus:border-indigo-500'
                                                        }`}
                                                    />
                                                </div>
                                            </td>
                                            <td className="p-3.5 text-center bg-purple-50/30">
                                                <div className="inline-flex items-center gap-1">
                                                    <span className="text-gray-400 font-bold text-xs">₹</span>
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        step="1"
                                                        value={edit.makingRate}
                                                        onChange={e => {
                                                            const val = parseFloat(e.target.value) || 0;
                                                            setRateEdits(prev => ({
                                                                ...prev,
                                                                [p.id]: {
                                                                    ...prev[p.id],
                                                                    makingRate: val
                                                                }
                                                            }));
                                                        }}
                                                        className={`w-24 p-2 border-2 rounded-xl font-mono font-black text-center text-sm outline-none transition-all ${
                                                            isMakingRateChanged 
                                                                ? 'border-purple-600 bg-purple-50 text-purple-950 ring-2 ring-purple-200' 
                                                                : 'border-gray-300 bg-white text-gray-900 focus:border-purple-500'
                                                        }`}
                                                    />
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Footer Controls */}
                <div className="p-4 bg-gray-50 border-t border-gray-200 flex flex-col sm:flex-row justify-between items-center gap-3 shrink-0">
                    <div className="text-xs font-bold text-gray-500">
                        Showing {filteredProducts.length} items • Changes will update product pricing and factory making labor rates across the ERP.
                    </div>
                    <div className="flex items-center gap-3 w-full sm:w-auto">
                        <button
                            onClick={onClose}
                            disabled={isSaving}
                            className="flex-1 sm:flex-none px-5 py-2.5 bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold rounded-xl text-sm transition-colors cursor-pointer"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleSaveAll}
                            disabled={isSaving}
                            className="flex-1 sm:flex-none px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-xl text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                        >
                            <Save size={16} />
                            <span>{isSaving ? 'Saving Rates...' : 'Save All Rates to System'}</span>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
export default BulkRatesModal;
