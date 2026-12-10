const fs = require('fs');
let code = fs.readFileSync('components/PackingOrders.tsx', 'utf8');

const targetButtons = `                                {packingOrderId === order.id ? (
                                    <div className="flex gap-4">
                                        <button onClick={() => setPackingOrderId(null)} className="px-6 py-2 bg-gray-200 text-gray-700 font-bold rounded-lg hover:bg-gray-300 transition">Cancel</button>
                                        <button onClick={() => handlePackOrder(order.id)} className="px-6 py-2 bg-green-600 text-white font-bold rounded-lg hover:bg-green-700 shadow-md transition flex items-center gap-2">
                                            <Check size={18}/> Confirm Packed
                                        </button>
                                    </div>
                                ) : (
                                    <button onClick={() => setPackingOrderId(order.id)} className="px-6 py-3 bg-blue-600 text-white font-bold rounded-lg hover:bg-blue-700 shadow flex items-center gap-2 transition">
                                        <Package size={18}/> Pack Order
                                    </button>
                                )}`;

const newButtons = `                                {(() => {
                                    const canPack = order.items.every(item => {
                                        const p = products.find(prod => prod.id === item.productId);
                                        if (!p) return false;
                                        const reqQty = item.requestedUnit === 'CTN' && p.boxCapacity ? item.requestedQty * p.boxCapacity : item.requestedQty;
                                        return (p.current_stock_office || 0) >= reqQty;
                                    });

                                    return packingOrderId === order.id ? (
                                        <div className="flex gap-4">
                                            <button onClick={() => setPackingOrderId(null)} className="px-6 py-2 bg-gray-200 text-gray-700 font-bold rounded-lg hover:bg-gray-300 transition">Cancel</button>
                                            <button 
                                                onClick={() => handlePackOrder(order.id)} 
                                                disabled={!canPack}
                                                className={\`px-6 py-2 font-bold rounded-lg shadow-md transition flex items-center gap-2 \${canPack ? 'bg-green-600 text-white hover:bg-green-700' : 'bg-gray-400 text-gray-200 cursor-not-allowed'}\`}>
                                                <Check size={18}/> Confirm Packed
                                            </button>
                                        </div>
                                    ) : (
                                        <div className="flex flex-col items-end">
                                            <button 
                                                onClick={() => setPackingOrderId(order.id)} 
                                                disabled={!canPack}
                                                className={\`px-6 py-3 font-bold rounded-lg shadow flex items-center gap-2 transition \${canPack ? 'bg-blue-600 text-white hover:bg-blue-700' : 'bg-gray-400 text-gray-200 cursor-not-allowed'}\`}>
                                                <Package size={18}/> Pack Order
                                            </button>
                                            {!canPack && <span className="text-red-500 text-sm font-bold mt-2">Insufficient Office Stock</span>}
                                        </div>
                                    );
                                })()}`;

code = code.replace(targetButtons, newButtons);
fs.writeFileSync('components/PackingOrders.tsx', code);
