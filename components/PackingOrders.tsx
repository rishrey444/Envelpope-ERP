import React, { useState, useEffect } from 'react';
import { PackingOrder, PackingOrderItem, Product } from '../types';
import { InventoryService } from '../services/inventoryService';
import { Package, Plus, CheckCircle, Truck, Search, ChevronDown, Check, X, Edit2, Trash2 } from 'lucide-react';
import { cleanSize, normalizeProductName, normalizeCategory, getQualityLabel, getPaperTheme } from '../utils';

export const PackingOrders = ({ products: initialProducts }: { products: Product[] }) => {
    const [orders, setOrders] = useState<PackingOrder[]>([]);
    const [activeTab, setActiveTab] = useState<'PENDING' | 'PACKED'>('PENDING');
    const [liveProducts, setLiveProducts] = useState<Product[]>(initialProducts || []);
    
    // Add Order State
    const [showAdd, setShowAdd] = useState(false);
    const [customerName, setCustomerName] = useState('');
    const [transportName, setTransportName] = useState('');
    const [marking, setMarking] = useState('');
    const [orderType, setOrderType] = useState<'WHOLESALE' | 'CASH'>('WHOLESALE');
    
    // Cart for new order
    const [cart, setCart] = useState<PackingOrderItem[]>([]);

    // Edit Order State
    const [editingOrder, setEditingOrder] = useState<PackingOrder | null>(null);
    const [editCustomerName, setEditCustomerName] = useState('');
    const [editTransportName, setEditTransportName] = useState('');
    const [editMarking, setEditMarking] = useState('');
    const [editOrderType, setEditOrderType] = useState<'WHOLESALE' | 'CASH'>('WHOLESALE');
    const [editItems, setEditItems] = useState<PackingOrderItem[]>([]);

    // --- Product Selection State ---
    const [showProductModal, setShowProductModal] = useState(false);
    const [isProductPickerForEdit, setIsProductPickerForEdit] = useState(false);
    const [selCategory, setSelCategory] = useState<string | null>(null);
    const [selSize, setSelSize] = useState<string | null>(null);
    const [selColour, setSelColour] = useState<string | null>(null);
    const [selProduct, setSelProduct] = useState<Product | null>(null);
    const [selQty, setSelQty] = useState('');
    const [selUnit, setSelUnit] = useState<'PCS' | 'CTN'>('PCS');
    
    const CATEGORIES = ["White Envelope", "Kraft Envelope", "Colour Envelope", "Lamination Envelope", "Clothlined Envelope", "Polynet", "Sticker"];

    // Helper: calculate single product effective factory stock
    const getSingleProductFactoryStock = (p: Product): number => {
        const directFactory = p.current_stock_factory || 0;
        const subMakersFactory = (p.current_stock_factory_outside || 0) + (p.current_stock_factory_inhouse || 0);
        const stickerFactory = p.current_stock_sticker_received || 0;
        return Math.max(directFactory, subMakersFactory, stickerFactory);
    };

    const handleSelectColour = (colorName: string) => {
        setSelColour(colorName);
        const matchProds = liveProducts.filter(p => {
            const isCat = normalizeCategory(p.category) === 'Colour';
            const isSize = cleanSize(p.size) === cleanSize(selSize) || cleanSize(p.name).includes(cleanSize(selSize));
            if (!isCat || !isSize) return false;
            if (colorName === 'Assorted / Multi-Colour' || colorName === 'Colour') return true;
            const pCol = (p.variantColor || '').toLowerCase();
            const pName = cleanSize(p.name);
            return pCol === colorName.toLowerCase() || pName.includes(colorName.toLowerCase());
        });

        if (matchProds.length === 1) {
            setSelProduct(matchProds[0]);
        } else if (matchProds.length === 0) {
            const baseProd = liveProducts.find(p => normalizeCategory(p.category) === 'Colour' && (cleanSize(p.size) === cleanSize(selSize) || cleanSize(p.name).includes(cleanSize(selSize))));
            if (baseProd) {
                setSelProduct({
                    ...baseProd,
                    id: baseProd.id,
                    name: colorName === 'Assorted / Multi-Colour' ? `${selSize} Colour` : `${selSize} ${colorName}`,
                    variantColor: colorName
                });
            }
        }
    };

    // Synchronize products prop with liveProducts
    useEffect(() => {
        if (initialProducts && initialProducts.length > 0) {
            setLiveProducts(initialProducts);
        }
    }, [initialProducts]);

    useEffect(() => {
        loadData();

        const handleSync = () => {
            loadData();
        };
        window.addEventListener('storage-update', handleSync);
        return () => {
            window.removeEventListener('storage-update', handleSync);
        };
    }, []);

    const loadData = async () => {
        const [ordersData, prodsData] = await Promise.all([
            InventoryService.getPackingOrders(),
            InventoryService.getProducts()
        ]);
        setOrders(ordersData || []);
        if (prodsData && prodsData.length > 0) {
            setLiveProducts(prodsData);
        }
    };

    // Resilient Product Stock & Alias Aggregation
    const getProductStockInfo = (item: PackingOrderItem) => {
        const productList = liveProducts.length > 0 ? liveProducts : initialProducts;
        
        const rawName = item.productName || '';
        const itemClean = cleanSize(rawName);
        const itemNorm = normalizeProductName(rawName);
        const itemCat = normalizeCategory(rawName);

        // Extract dimension from item name (e.g. 7x5 top open, 10x4.5, 9x4, 9x6, etc.)
        const sizeMatch = itemClean.match(/([0-9.]+\s*x\s*[0-9.]+(?:\s*(?:top|side)\s*open)?|\bdlp\b)/i);
        const itemSize = sizeMatch ? sizeMatch[1].trim() : itemClean.split(' ')[0];
        
        // Extract GSM/weight if present (e.g. 16kg, 28.8kg, 70 gsm, 80 gsm, etc.)
        const gsmMatch = itemClean.match(/(\d+(?:\.\d+)?\s*(?:kg|gsm))/i);
        const itemGsm = gsmMatch ? gsmMatch[1].replace(/\s+/g, '') : '';

        // Extract Color if present (e.g. pink, green, blue, yellow, etc.)
        const COLOR_NAMES = ['pink', 'green', 'blue', 'yellow', 'orange', 'red', 'purple', 'white', 'brown', 'kraft'];
        const itemColor = COLOR_NAMES.find(c => itemClean.includes(c));

        // 1. Direct ID match
        let matched = productList.find(p => p.id === item.productId || (item.productId && p.id.toLowerCase() === item.productId.toLowerCase()));
        
        // 2. Direct name or clean name match
        if (!matched && itemClean) {
            matched = productList.find(p => {
                const pClean = cleanSize(p.name);
                return pClean === itemClean || pClean.includes(itemClean) || itemClean.includes(pClean);
            });
        }

        // 3. Match by Size + Category + Specific Color / GSM
        if (!matched && itemSize) {
            matched = productList.find(p => {
                const pSizeClean = cleanSize(p.size);
                const pNameClean = cleanSize(p.name);
                const isSizeMatch = pSizeClean === itemSize || pNameClean.includes(itemSize);
                const isCatMatch = normalizeCategory(p.category) === itemCat;
                if (!isSizeMatch || !isCatMatch) return false;
                
                if (itemColor) {
                    const pCol = (p.variantColor || '').toLowerCase();
                    return pCol === itemColor || pNameClean.includes(itemColor);
                }
                if (itemGsm) {
                    return pNameClean.includes(itemGsm);
                }
                return true;
            });
        }

        // 4. Find all matching/related alias products to aggregate any fragmented stocks
        const related = productList.filter(p => {
            // Direct ID or matched ID match
            if (matched && p.id === matched.id) return true;
            if (item.productId && (p.id === item.productId || p.id.toLowerCase() === item.productId.toLowerCase())) return true;
            
            const pSizeClean = cleanSize(p.size);
            const pNameClean = cleanSize(p.name);
            const pNorm = normalizeProductName(p.name);
            const pCat = normalizeCategory(p.category);

            // Exact normalized name match
            if (itemNorm && (pNorm === itemNorm || pNameClean === itemClean)) return true;

            // Size + Category grouping (e.g. All 7x5 Top Open Colour envelopes, or 10x4.5 28.8kg Kraft envelopes)
            if (itemSize && (pSizeClean === itemSize || pNameClean.includes(itemSize)) && pCat === itemCat) {
                if (itemCat === 'Colour') {
                    if (itemColor) {
                        const pCol = (p.variantColor || '').toLowerCase();
                        // Match specific color variant OR generic base color if it holds the stock
                        return pCol === itemColor || pNameClean.includes(itemColor) || (!p.variantColor && pNameClean.endsWith('colour'));
                    }
                    // For generic colour envelopes with the same size, aggregate all color variants together
                    return true;
                }
                if (itemGsm) {
                    return pNameClean.includes(itemGsm);
                }
                return true;
            }

            return false;
        });

        const cutStock = related.reduce((sum, p) => sum + (p.current_stock_cut || 0), 0);
        const makingStock = related.reduce((sum, p) => sum + (p.current_stock_wip || 0), 0);
        const factoryStock = related.reduce((sum, p) => sum + getSingleProductFactoryStock(p), 0);
        const officeStock = related.reduce((sum, p) => sum + (p.current_stock_office || 0), 0);

        // Pick best product object with highest available stock or fallback to matched/first related
        let bestProd = matched;
        if (!bestProd && related.length > 0) {
            bestProd = related.slice().sort((a, b) => getSingleProductFactoryStock(b) - getSingleProductFactoryStock(a))[0];
        }

        return {
            product: bestProd || related[0],
            cutStock,
            makingStock,
            factoryStock,
            officeStock
        };
    };

    const handleConfirmProduct = () => {
        if (!selProduct || !selQty) return;
        const newItem: PackingOrderItem = {
            productId: selProduct.id,
            productName: selProduct.name,
            requestedQty: parseInt(selQty) || 0,
            requestedUnit: selUnit
        };

        if (isProductPickerForEdit) {
            setEditItems([...editItems, newItem]);
        } else {
            setCart([...cart, newItem]);
        }

        setShowProductModal(false);
        setIsProductPickerForEdit(false);
        setSelCategory(null);
        setSelSize(null);
        setSelColour(null);
        setSelProduct(null);
        setSelQty('');
    };

    // Pack Order State
    const [packingOrderId, setPackingOrderId] = useState<string | null>(null);
    const [packedInputs, setPackedInputs] = useState<Record<string, string>>({}); // productId -> packed pieces

    const handleStartEditOrder = (order: PackingOrder) => {
        setEditingOrder(order);
        setEditCustomerName(order.customerName);
        setEditTransportName(order.transportName);
        setEditMarking(order.marking);
        setEditOrderType(order.orderType);
        setEditItems([...order.items]);
    };

    const handleSaveEditOrder = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        if (!editingOrder) return;
        if (!editCustomerName.trim() || !editTransportName.trim() || !editMarking.trim()) {
            alert("Please fill all required fields");
            return;
        }
        if (editItems.length === 0) {
            alert("Order must have at least one product");
            return;
        }

        try {
            await InventoryService.updatePackingOrder(editingOrder.id, {
                customerName: editCustomerName.trim(),
                transportName: editTransportName.trim(),
                marking: editMarking.trim(),
                orderType: editOrderType,
                items: editItems
            });
            setEditingOrder(null);
            await loadData();
        } catch (err: any) {
            alert(err.message || "Failed to update order");
        }
    };

    const handleDeleteOrder = async (orderId: string, custName: string) => {
        if (!window.confirm(`Are you sure you want to delete order #${orderId.slice(-4)} for "${custName}"? This will remove the order permanently.`)) {
            return;
        }
        try {
            await InventoryService.deletePackingOrder(orderId);
            if (packingOrderId === orderId) {
                setPackingOrderId(null);
                setPackedInputs({});
            }
            await loadData();
        } catch (err: any) {
            alert(err.message || "Failed to delete order");
        }
    };

    const handleCreateOrder = async (e?: any) => {
        if (e) e.preventDefault();
        if (!customerName || !transportName || !marking) { alert("Please fill all fields"); return; }
        e.preventDefault();
        if (cart.length === 0) {
            alert('Add at least one item');
            return;
        }
        await InventoryService.createPackingOrder({
            customerName,
            transportName,
            marking,
            orderType,
            items: cart
        });
        
        setShowAdd(false);
        setCustomerName('');
        setTransportName('');
        setMarking('');
        setCart([]);
        loadData();
    };

    const handlePackOrder = async (orderId: string) => {
        const order = orders.find(o => o.id === orderId);
        if (!order) return;
        
        const updates = order.items.map(item => ({
            productId: item.productId,
            packedPieces: Number(packedInputs[item.productId]) || 0
        }));
        
        await InventoryService.updatePackingOrderPackedStatus(orderId, updates);
        setPackingOrderId(null);
        setPackedInputs({});
        loadData();
    };

    const filteredOrders = orders.filter(o => o.status === activeTab);

    return (
        <div className="flex-1 flex flex-col p-6 overflow-hidden bg-gray-50">
            <div className="flex justify-between items-center mb-6">
                <h2 className="text-3xl font-black text-gray-800 flex items-center gap-3">
                    <Package className="text-blue-600" size={32}/> Packing Orders
                </h2>
                <button 
                    onClick={() => setShowAdd(true)}
                    className="bg-blue-600 text-white px-6 py-3 rounded-xl font-bold hover:bg-blue-700 shadow-md flex items-center gap-2 transition"
                >
                    <Plus size={20}/> Create Packing Order
                </button>
            </div>
            
            <div className="flex gap-4 mb-6">
                <button 
                    onClick={() => setActiveTab('PENDING')}
                    className={`px-6 py-2 rounded-xl font-bold shadow-sm transition ${activeTab === 'PENDING' ? 'bg-white text-blue-600' : 'bg-gray-200 text-gray-500'}`}
                >
                    To Be Packed ({orders.filter(o => o.status === 'PENDING').length})
                </button>
                <button 
                    onClick={() => setActiveTab('PACKED')}
                    className={`px-6 py-2 rounded-xl font-bold shadow-sm transition ${activeTab === 'PACKED' ? 'bg-white text-green-600' : 'bg-gray-200 text-gray-500'}`}
                >
                    Completed ({orders.filter(o => o.status === 'PACKED').length})
                </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-4 pr-2">
                {filteredOrders.length === 0 && (
                    <div className="text-center py-12 text-gray-400 font-bold text-xl">
                        No {activeTab.toLowerCase()} orders found.
                    </div>
                )}
                {filteredOrders.map(order => (
                    <div key={order.id} className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200">
                        <div className="flex justify-between items-start mb-4 border-b pb-4">
                            <div>
                                <div className="flex items-center gap-3">
        <h3 className="text-2xl font-black text-gray-800">{order.customerName}</h3>
        <span className={`text-[10px] uppercase font-bold px-2 py-1 rounded-md ${order.orderType === 'WHOLESALE' ? 'bg-purple-100 text-purple-700' : 'bg-emerald-100 text-emerald-700'}`}>
            {order.orderType}
        </span>
    </div>
                                <div className="text-sm font-bold text-gray-500 mt-1 flex items-center gap-4">
                                    <span className="flex items-center gap-1"><Truck size={14}/> Transport: {order.transportName}</span>
                                    <span className="flex items-center gap-1">Marking: <span className="bg-yellow-100 text-yellow-800 px-2 py-0.5 rounded">{order.marking}</span></span>
                                </div>
                            </div>
                            <div className="text-right flex flex-col items-end">
                                <div className="flex items-center gap-1.5 mb-1.5">
                                    <button 
                                        onClick={() => handleStartEditOrder(order)} 
                                        className="p-1.5 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors border border-gray-200 bg-white shadow-sm" 
                                        title="Edit Order"
                                    >
                                        <Edit2 size={16} />
                                    </button>
                                    <button 
                                        onClick={() => handleDeleteOrder(order.id, order.customerName)} 
                                        className="p-1.5 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors border border-gray-200 bg-white shadow-sm" 
                                        title="Delete Order"
                                    >
                                        <Trash2 size={16} />
                                    </button>
                                </div>
                                <div className="text-sm font-bold text-gray-400">Order #{order.id.slice(-4)}</div>
                                <div className="text-xs text-gray-400">{new Date(order.date).toLocaleDateString()}</div>
                            </div>
                        </div>

                        <div className="space-y-3">
                            {order.items.map((item, idx) => {
                                const stockInfo = getProductStockInfo(item);
                                const cutStock = stockInfo.cutStock;
                                const makingStock = stockInfo.makingStock;
                                const factoryStock = stockInfo.factoryStock;
                                const officeStock = stockInfo.officeStock;
                                
                                return (
                                    <div key={idx} className="flex flex-col xl:flex-row items-stretch xl:items-center justify-between p-4 bg-gray-50 rounded-2xl border border-gray-200 gap-4">
                                        <div className="flex-1">
                                            <div className="font-black text-xl text-gray-900 leading-tight">{item.productName}</div>
                                            <div className="text-base font-bold text-gray-500 mt-1.5 flex items-center gap-2">
                                                <span className="uppercase tracking-wider text-xs font-black text-gray-400">REQUESTED:</span> 
                                                <span className="text-blue-600 font-black text-2xl font-mono">{item.requestedQty.toLocaleString()} {item.requestedUnit}</span>
                                            </div>
                                        </div>
                                        
                                        {order.status === 'PENDING' && (
                                            <div className="w-full xl:w-auto flex flex-wrap items-center gap-2.5 bg-white p-3 rounded-xl border border-gray-200 shadow-2xs">
                                                {/* 1. CUT STOCK */}
                                                <div className="text-center px-2.5 py-1 rounded-lg bg-blue-50/60 border border-blue-100 min-w-[70px]">
                                                    <div className="text-[9px] font-black text-blue-800 uppercase tracking-wider">1. Cut</div>
                                                    <div className="font-black text-base font-mono text-blue-950">{cutStock.toLocaleString()}</div>
                                                </div>

                                                {/* 2. MAKING STOCK (WITH MAKER) */}
                                                <div className="text-center px-2.5 py-1 rounded-lg bg-amber-50/60 border border-amber-100 min-w-[80px]">
                                                    <div className="text-[9px] font-black text-amber-800 uppercase tracking-wider">2. Making</div>
                                                    <div className="font-black text-base font-mono text-amber-950">{makingStock.toLocaleString()}</div>
                                                </div>

                                                {/* 3. FACTORY STOCK (READY FOR VAN) */}
                                                <div className="text-center px-2.5 py-1 rounded-lg bg-indigo-50/60 border border-indigo-100 min-w-[85px]">
                                                    <div className="text-[9px] font-black text-indigo-800 uppercase tracking-wider flex items-center justify-center gap-0.5">
                                                        3. Factory <Truck size={10}/>
                                                    </div>
                                                    <div className="font-black text-base font-mono text-indigo-950">{factoryStock.toLocaleString()}</div>
                                                </div>

                                                {/* 4. OFFICE STOCK */}
                                                <div className="text-center px-3 py-1 rounded-lg bg-gray-50 border border-gray-200 min-w-[75px]">
                                                    <div className="text-[9px] font-black text-gray-500 uppercase tracking-wider">4. Office</div>
                                                    <div className={`font-black text-lg font-mono ${officeStock > 0 ? 'text-green-600' : 'text-red-500'}`}>
                                                        {officeStock.toLocaleString()}
                                                    </div>
                                                </div>
                                                
                                                {packingOrderId === order.id && (
                                                    <div className="bg-blue-50 p-2 rounded-lg border-2 border-blue-300 ml-auto xl:ml-2">
                                                        <div className="text-[10px] font-black text-blue-900 uppercase mb-1">Packed Pieces</div>
                                                        <input 
                                                            type="number" 
                                                            placeholder="Pieces packed"
                                                            value={packedInputs[item.productId] || ''}
                                                            onChange={e => setPackedInputs({...packedInputs, [item.productId]: e.target.value})}
                                                            className="w-32 p-1.5 border-2 border-blue-400 bg-white rounded-lg font-black text-center outline-none focus:border-blue-600 text-base"
                                                        />
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                        
                                        {order.status === 'PACKED' && (
                                            <div className="flex items-center gap-6 text-right">
                                                <div>
                                                    <div className="text-xs font-bold text-gray-400 uppercase">Office Stock</div>
                                                    <div className="font-black text-gray-800 text-lg font-mono">
                                                        {officeStock.toLocaleString()} pcs
                                                    </div>
                                                </div>
                                                <div>
                                                    <div className="text-xs font-bold text-gray-400 uppercase">Inventory Out</div>
                                                    <div className="font-black text-green-600 text-lg flex items-center gap-1 justify-end font-mono">
                                                        <CheckCircle size={16}/> {item.packedPieces.toLocaleString()} pcs
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                        
                        {order.status === 'PENDING' && (
                            <div className="mt-6 flex justify-end">
                                {(() => {
                                    const canPack = order.items.every(item => {
                                        const stockInfo = getProductStockInfo(item);
                                        const p = stockInfo.product;
                                        if (!p) return stockInfo.officeStock >= item.requestedQty;
                                        const reqQty = item.requestedUnit === 'CTN' && p.boxType !== 'NONE' && p.boxCapacity ? item.requestedQty * p.boxCapacity : item.requestedQty;
                                        return stockInfo.officeStock >= reqQty;
                                    });

                                    return packingOrderId === order.id ? (
                                        <div className="flex gap-4">
                                            <button onClick={() => setPackingOrderId(null)} className="px-6 py-2 bg-gray-200 text-gray-700 font-bold rounded-lg hover:bg-gray-300 transition">Cancel</button>
                                            <button 
                                                onClick={() => handlePackOrder(order.id)} 
                                                disabled={!canPack}
                                                className={`px-6 py-2 font-bold rounded-lg shadow-md transition flex items-center gap-2 ${canPack ? 'bg-green-600 text-white hover:bg-green-700' : 'bg-gray-400 text-gray-200 cursor-not-allowed'}`}>
                                                <Check size={18}/> Confirm Packed
                                            </button>
                                        </div>
                                    ) : (
                                        <div className="flex flex-col items-end">
                                            <button 
                                                onClick={() => setPackingOrderId(order.id)} 
                                                disabled={!canPack}
                                                className={`px-6 py-3 font-bold rounded-lg shadow flex items-center gap-2 transition ${canPack ? 'bg-blue-600 text-white hover:bg-blue-700' : 'bg-gray-400 text-gray-200 cursor-not-allowed'}`}>
                                                <Package size={18}/> Pack Order
                                            </button>
                                            {!canPack && <span className="text-red-500 text-sm font-bold mt-2">Insufficient Office Stock</span>}
                                        </div>
                                    );
                                })()}
                            </div>
                        )}
                    </div>
                ))}
            </div>


            {/* Product Selection Modal */}
            {showProductModal && (
                <div className="fixed inset-0 bg-black/60 z-[60] flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl w-full max-w-4xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
                        <div className="p-4 border-b flex justify-between items-center bg-gray-50">
                            <h3 className="font-black text-xl text-gray-800">Select Product</h3>
                            <button onClick={() => setShowProductModal(false)} className="p-2 hover:bg-gray-200 rounded-full"><X size={20}/></button>
                        </div>
                        <div className="p-6 overflow-y-auto flex-1 bg-gray-50/50">
                            {!selCategory ? (
                                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                                    {CATEGORIES.map(c => (
                                        <button key={c} onClick={() => setSelCategory(c)} className="p-6 rounded-2xl border-2 border-gray-200 hover:border-blue-500 hover:bg-blue-50 bg-white font-bold text-gray-700 transition">
                                            {c}
                                        </button>
                                    ))}
                                </div>
                            ) : !selSize ? (
                                <div>
                                    <div className="flex items-center gap-4 mb-4">
                                        <button onClick={() => setSelCategory(null)} className="text-blue-600 font-bold hover:underline">&larr; Back to Categories</button>
                                        <h4 className="font-black text-gray-800 uppercase">{selCategory} - Select Size</h4>
                                    </div>
                                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                                        {[...new Set(liveProducts.filter(p => normalizeCategory(p.category) === normalizeCategory(selCategory)).map(p => p.size || p.name.split(' ')[0]))].filter(Boolean).sort().map(s => (
                                            <button key={s} onClick={() => setSelSize(s)} className="p-4 rounded-xl border-2 border-gray-200 hover:border-blue-500 hover:bg-blue-50 bg-white font-bold text-gray-700 transition shadow-2xs">
                                                {s}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            ) : normalizeCategory(selCategory) === 'Colour' && !selColour ? (
                                <div>
                                    <div className="flex items-center gap-4 mb-4">
                                        <button onClick={() => setSelSize(null)} className="text-blue-600 font-bold hover:underline">&larr; Back to Sizes</button>
                                        <h4 className="font-black text-gray-800 uppercase">{selCategory} ({selSize}) - Select Colour</h4>
                                    </div>
                                    {(() => {
                                        const standardColours = ['Pink', 'Green', 'Blue', 'Yellow', 'Assorted / Multi-Colour'];
                                        const dbColours = [...new Set(liveProducts.filter(p => normalizeCategory(p.category) === 'Colour' && (cleanSize(p.size) === cleanSize(selSize) || cleanSize(p.name).includes(cleanSize(selSize)))).map(p => p.variantColor).filter(Boolean))] as string[];
                                        const displayColours: string[] = Array.from(new Set([...standardColours, ...dbColours]));

                                        return (
                                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                                                {displayColours.map((c: string) => {
                                                    const theme = getPaperTheme(c);
                                                    return (
                                                        <button 
                                                            key={c} 
                                                            onClick={() => handleSelectColour(c)} 
                                                            className={`p-5 rounded-2xl border-2 ${theme.cardBorder} ${theme.cardBg} hover:shadow-lg transition-all active:scale-95 flex flex-col items-center justify-center gap-3 text-center cursor-pointer`}
                                                        >
                                                            <div 
                                                                className="w-12 h-12 rounded-full border-2 border-white shadow-md flex items-center justify-center" 
                                                                style={{ backgroundColor: theme.swatchHex }}
                                                            >
                                                                {selColour === c && <Check className="text-white" size={22} strokeWidth={3} />}
                                                            </div>
                                                            <div>
                                                                <span className={`font-black text-lg ${theme.textDark} block uppercase`}>{c}</span>
                                                                <span className={`text-[10px] font-black px-2.5 py-0.5 rounded-full ${theme.badgeBg} ${theme.badgeText} mt-1 inline-block shadow-2xs`}>
                                                                    Colour Envelope
                                                                </span>
                                                            </div>
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        );
                                    })()}
                                </div>
                            ) : !selProduct ? (
                                <div>
                                    <div className="flex items-center gap-4 mb-4">
                                        <button onClick={() => {
                                            if (normalizeCategory(selCategory) === 'Colour') setSelColour(null);
                                            else setSelSize(null);
                                        }} className="text-blue-600 font-bold hover:underline">&larr; Back</button>
                                        <h4 className="font-black text-gray-800 uppercase">
                                            {normalizeCategory(selCategory) === 'Colour' ? `${selSize} ${selColour} - Confirm Product` : 'Select Quality'}
                                        </h4>
                                    </div>
                                    {(() => {
                                        let matchedList = liveProducts.filter(p => {
                                            const isCat = normalizeCategory(p.category) === normalizeCategory(selCategory);
                                            const isSize = cleanSize(p.size) === cleanSize(selSize) || cleanSize(p.name).includes(cleanSize(selSize));
                                            if (!isCat || !isSize) return false;
                                            if (normalizeCategory(selCategory) === 'Colour') {
                                                if (!selColour || selColour === 'Assorted / Multi-Colour' || selColour === 'Colour') return true;
                                                const pCol = (p.variantColor || '').toLowerCase();
                                                const pName = cleanSize(p.name);
                                                return pCol === selColour.toLowerCase() || pName.includes(selColour.toLowerCase());
                                            }
                                            return true;
                                        });

                                        if (matchedList.length === 0) {
                                            const base = liveProducts.find(p => normalizeCategory(p.category) === normalizeCategory(selCategory) && (cleanSize(p.size) === cleanSize(selSize) || cleanSize(p.name).includes(cleanSize(selSize))));
                                            if (base) {
                                                matchedList = [{
                                                    ...base,
                                                    id: base.id,
                                                    name: selColour && selColour !== 'Assorted / Multi-Colour' ? `${selSize} ${selColour}` : base.name,
                                                    variantColor: selColour || base.variantColor
                                                }];
                                            }
                                        }

                                        return (
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                {matchedList.map(p => (
                                                    <button key={p.id} onClick={() => { setSelProduct(p); if (p.boxType === 'NONE') setSelUnit('PCS'); }} className="p-4 rounded-2xl border-2 border-gray-200 hover:border-blue-500 hover:bg-blue-50/50 bg-white text-left transition flex flex-col justify-between gap-3 shadow-2xs">
                                                        <div>
                                                            <span className="font-black text-gray-950 text-base">{p.name}</span>
                                                            {p.size && <span className="text-xs font-mono text-gray-500 block">Size: {p.size} {p.variantColor ? `• Colour: ${p.variantColor}` : ''}</span>}
                                                        </div>
                                                        <div className="grid grid-cols-4 gap-1.5 bg-gray-50 p-2 rounded-xl border border-gray-200 text-center">
                                                            <div className="bg-blue-50 rounded p-1">
                                                                <div className="text-[8px] font-black text-blue-800 uppercase">Cut</div>
                                                                <div className="text-xs font-mono font-black text-blue-950">{p.current_stock_cut || 0}</div>
                                                            </div>
                                                            <div className="bg-amber-50 rounded p-1">
                                                                <div className="text-[8px] font-black text-amber-800 uppercase">Making</div>
                                                                <div className="text-xs font-mono font-black text-amber-950">{p.current_stock_wip || 0}</div>
                                                            </div>
                                                            <div className="bg-indigo-50 rounded p-1">
                                                                <div className="text-[8px] font-black text-indigo-800 uppercase">Factory</div>
                                                                <div className="text-xs font-mono font-black text-indigo-950">{getSingleProductFactoryStock(p)}</div>
                                                            </div>
                                                            <div className="bg-emerald-50 rounded p-1">
                                                                <div className="text-[8px] font-black text-emerald-800 uppercase">Office</div>
                                                                <div className="text-xs font-mono font-black text-emerald-950">{p.current_stock_office || 0}</div>
                                                            </div>
                                                        </div>
                                                    </button>
                                                ))}
                                            </div>
                                        );
                                    })()}
                                </div>
                            ) : (
                                <div className="max-w-md mx-auto">
                                    <div className="flex items-center gap-4 mb-4">
                                        <button onClick={() => setSelProduct(null)} className="text-blue-600 font-bold hover:underline">&larr; Back to Quality List</button>
                                    </div>
                                    <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-200 mb-6">
                                        <h4 className="font-black text-xl text-gray-900 mb-3 text-center">{selProduct.name}</h4>
                                        <div className="grid grid-cols-4 gap-2 text-center">
                                            <div className="bg-blue-50 p-2 rounded-xl border border-blue-200">
                                                <div className="text-[9px] font-black text-blue-800 uppercase">1. Cut Stock</div>
                                                <div className="text-base font-black font-mono text-blue-950">{(selProduct.current_stock_cut || 0).toLocaleString()}</div>
                                            </div>
                                            <div className="bg-amber-50 p-2 rounded-xl border border-amber-200">
                                                <div className="text-[9px] font-black text-amber-800 uppercase">2. Making WIP</div>
                                                <div className="text-base font-black font-mono text-amber-950">{(selProduct.current_stock_wip || 0).toLocaleString()}</div>
                                            </div>
                                            <div className="bg-indigo-50 p-2 rounded-xl border border-indigo-200">
                                                <div className="text-[9px] font-black text-indigo-800 uppercase">3. Factory Ready</div>
                                                <div className="text-base font-black font-mono text-indigo-950">{getSingleProductFactoryStock(selProduct).toLocaleString()}</div>
                                            </div>
                                            <div className="bg-emerald-50 p-2 rounded-xl border border-emerald-200">
                                                <div className="text-[9px] font-black text-emerald-800 uppercase">4. Office Stock</div>
                                                <div className="text-base font-black font-mono text-emerald-700">{(selProduct.current_stock_office || 0).toLocaleString()}</div>
                                            </div>
                                        </div>
                                    </div>
                                    
                                    <div className="space-y-4">
                                        <div>
                                            <label className="block font-bold text-gray-700 mb-2">Quantity</label>
                                            <div className="flex gap-2">
                                                <input 
                                                    type="number" 
                                                    value={selQty} 
                                                    onChange={e => setSelQty(e.target.value)} 
                                                    className="flex-1 p-4 border-2 border-gray-300 rounded-xl font-black text-2xl outline-none focus:border-blue-500"
                                                    autoFocus
                                                />
                                                <select value={selProduct.boxType === 'NONE' ? 'PCS' : selUnit} onChange={e => setSelUnit(e.target.value as 'PCS'|'CTN')} className="w-32 p-4 border-2 border-gray-300 rounded-xl font-bold outline-none focus:border-blue-500">
                                                    <option value="PCS">PCS</option>
                                                    {selProduct.boxType !== 'NONE' && <option value="CTN">CTN</option>}
                                                </select>
                                            </div>
                                        </div>
                                        <button 
                                            onClick={handleConfirmProduct}
                                            disabled={!selQty || parseInt(selQty) <= 0}
                                            className="w-full bg-blue-600 text-white font-black text-xl p-4 rounded-xl hover:bg-blue-700 disabled:opacity-50"
                                        >
                                            ADD TO ORDER
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Add Modal */}
            {showAdd && (
                <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
                        <div className="p-6 bg-blue-600 text-white flex justify-between items-center shrink-0">
                            <h3 className="font-black text-xl flex items-center gap-2"><Package/> New Packing Order</h3>
                            <button onClick={() => setShowAdd(false)} className="hover:bg-white/20 p-1 rounded"><X size={20}/></button>
                        </div>
                        
                        <div className="p-6 overflow-y-auto flex-1">
                            <form id="packingForm" className="space-y-6">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Customer Name</label>
                                        <input required value={customerName} onChange={e => setCustomerName(e.target.value)} className="w-full border-2 border-gray-200 rounded-xl p-3 font-bold focus:border-blue-500 outline-none" placeholder="e.g. Acme Corp"/>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Transport Name</label>
                                        <input required value={transportName} onChange={e => setTransportName(e.target.value)} className="w-full border-2 border-gray-200 rounded-xl p-3 font-bold focus:border-blue-500 outline-none" placeholder="e.g. VRL Logistics"/>
                                    </div>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Carton Marking (Marker)</label>
                                        <input required value={marking} onChange={e => setMarking(e.target.value)} className="w-full border-2 border-gray-200 rounded-xl p-3 font-bold focus:border-blue-500 outline-none text-xl" placeholder="e.g. DEL-123"/>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Order Type</label>
                                        <select value={orderType} onChange={e => setOrderType(e.target.value as any)} className="w-full border-2 border-gray-200 rounded-xl p-3 font-bold focus:border-blue-500 outline-none text-xl">
                                            <option value="WHOLESALE">Wholesale</option>
                                            <option value="CASH">Cash</option>
                                        </select>
                                    </div>
                                </div>
                            </form>
                            
                            <hr className="my-6 border-gray-200" />
                            
                                                        <div className="flex items-center justify-between mb-4">
                                <h4 className="font-bold text-gray-800">Order Items</h4>
                                <button type="button" onClick={() => setShowProductModal(true)} className="bg-blue-100 text-blue-700 font-bold px-4 py-2 rounded-lg hover:bg-blue-200 flex items-center gap-2">
                                    <Plus size={16}/> Browse Products
                                </button>
                            </div>
                            
                            {cart.length > 0 && (
                                <div className="bg-blue-50 rounded-xl p-4 border border-blue-100">
                                    <h5 className="font-bold text-blue-900 mb-2">Cart</h5>
                                    {cart.map((c, i) => (
                                        <div key={i} className="flex justify-between items-center bg-white p-2 rounded-lg mb-2 shadow-sm">
                                            <span className="font-bold text-sm text-gray-800">{c.productName}</span>
                                            <span className="text-blue-600 font-black">{c.requestedQty} {c.requestedUnit}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                        
                        <div className="p-6 bg-gray-50 border-t shrink-0">
                            <button type="button" onClick={handleCreateOrder}
                                className="w-full bg-blue-600 text-white font-black py-4 rounded-xl shadow-lg hover:bg-blue-700 transition"
                            >
                                CREATE PACKING ORDER
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Edit Order Modal */}
            {editingOrder && (
                <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
                        <div className="p-6 bg-gray-900 text-white flex justify-between items-center shrink-0">
                            <h3 className="font-black text-xl flex items-center gap-2">
                                <Edit2 size={20} className="text-blue-400"/> Edit Packing Order #{editingOrder.id.slice(-4)}
                            </h3>
                            <button onClick={() => setEditingOrder(null)} className="hover:bg-white/20 p-1.5 rounded-full"><X size={20}/></button>
                        </div>
                        
                        <div className="p-6 overflow-y-auto flex-1 space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Customer Name</label>
                                    <input 
                                        required 
                                        value={editCustomerName} 
                                        onChange={e => setEditCustomerName(e.target.value)} 
                                        className="w-full border-2 border-gray-200 rounded-xl p-3 font-bold focus:border-blue-500 outline-none" 
                                        placeholder="Customer Name"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Transport Name</label>
                                    <input 
                                        required 
                                        value={editTransportName} 
                                        onChange={e => setEditTransportName(e.target.value)} 
                                        className="w-full border-2 border-gray-200 rounded-xl p-3 font-bold focus:border-blue-500 outline-none" 
                                        placeholder="e.g. VRL Logistics"
                                    />
                                </div>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Carton Marking (Marker)</label>
                                    <input 
                                        required 
                                        value={editMarking} 
                                        onChange={e => setEditMarking(e.target.value)} 
                                        className="w-full border-2 border-gray-200 rounded-xl p-3 font-bold focus:border-blue-500 outline-none text-xl" 
                                        placeholder="e.g. DEL-123"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Order Type</label>
                                    <select 
                                        value={editOrderType} 
                                        onChange={e => setEditOrderType(e.target.value as any)} 
                                        className="w-full border-2 border-gray-200 rounded-xl p-3 font-bold focus:border-blue-500 outline-none text-xl"
                                    >
                                        <option value="WHOLESALE">Wholesale</option>
                                        <option value="CASH">Cash</option>
                                    </select>
                                </div>
                            </div>

                            <hr className="border-gray-200" />

                            <div>
                                <div className="flex items-center justify-between mb-4">
                                    <h4 className="font-bold text-gray-800 text-base">Order Items ({editItems.length})</h4>
                                    <button 
                                        type="button" 
                                        onClick={() => {
                                            setIsProductPickerForEdit(true);
                                            setShowProductModal(true);
                                        }} 
                                        className="bg-blue-100 text-blue-700 font-bold px-3 py-1.5 rounded-lg hover:bg-blue-200 flex items-center gap-1.5 text-sm"
                                    >
                                        <Plus size={16}/> Add Product
                                    </button>
                                </div>

                                <div className="space-y-3">
                                    {editItems.map((item, idx) => (
                                        <div key={idx} className="flex items-center justify-between p-3.5 bg-gray-50 rounded-xl border border-gray-200 gap-4">
                                            <div className="flex-1 font-bold text-gray-800 text-sm">
                                                {item.productName}
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <input 
                                                    type="number"
                                                    value={item.requestedQty}
                                                    onChange={e => {
                                                        const val = parseInt(e.target.value) || 0;
                                                        setEditItems(editItems.map((it, i) => i === idx ? { ...it, requestedQty: val } : it));
                                                    }}
                                                    className="w-24 p-2 border border-gray-300 rounded-lg font-bold text-center outline-none focus:border-blue-500"
                                                />
                                                <select
                                                    value={item.requestedUnit}
                                                    onChange={e => {
                                                        const val = e.target.value as 'PCS' | 'CTN';
                                                        setEditItems(editItems.map((it, i) => i === idx ? { ...it, requestedUnit: val } : it));
                                                    }}
                                                    className="p-2 border border-gray-300 rounded-lg font-bold outline-none focus:border-blue-500"
                                                >
                                                    <option value="PCS">PCS</option>
                                                    <option value="CTN">CTN</option>
                                                </select>
                                                <button 
                                                    type="button" 
                                                    onClick={() => setEditItems(editItems.filter((_, i) => i !== idx))}
                                                    className="p-2 text-red-500 hover:bg-red-50 rounded-lg hover:text-red-700 transition-colors"
                                                    title="Remove Item"
                                                >
                                                    <Trash2 size={18} />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                    {editItems.length === 0 && (
                                        <div className="p-4 text-center text-red-500 font-bold bg-red-50 rounded-xl">
                                            No items in order. Please add at least one item.
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="p-6 bg-gray-50 border-t flex gap-3 shrink-0">
                            <button 
                                type="button" 
                                onClick={() => setEditingOrder(null)} 
                                className="flex-1 py-3.5 bg-white border border-gray-300 text-gray-700 font-bold rounded-xl hover:bg-gray-100"
                            >
                                Cancel
                            </button>
                            <button 
                                type="button" 
                                onClick={() => handleSaveEditOrder()} 
                                className="flex-1 py-3.5 bg-blue-600 text-white font-black rounded-xl hover:bg-blue-700 shadow-md"
                            >
                                Save Changes
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default PackingOrders;
