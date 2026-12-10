const fs = require('fs');
let code = fs.readFileSync('components/CuttingOrders.tsx', 'utf8');

const targetImport = `import { PaperStock, CuttingOrder, Product, Staff } from '../types';`;
const newImport = `import { PaperStock, CuttingOrder, Product, Staff, PackingOrder } from '../types';`;
if (code.includes(targetImport)) code = code.replace(targetImport, newImport);

const targetState = `    const [staff, setStaff] = useState<Staff[]>([]);`;
const newState = `    const [staff, setStaff] = useState<Staff[]>([]);
    const [packingOrders, setPackingOrders] = useState<PackingOrder[]>([]);
    const [lowStockView, setLowStockView] = useState<'FACTORY' | 'PACKING_SHORTAGE'>('FACTORY');`;
if (code.includes(targetState)) code = code.replace(targetState, newState);

const targetFetch = `        setStaff((window as any).InventoryService._get('staff') || []);`;
const newFetch = `        setStaff((window as any).InventoryService._get('staff') || []);
        setPackingOrders((window as any).InventoryService._get('packing_orders') || []);`;
if (code.includes(targetFetch)) code = code.replace(targetFetch, newFetch);

const targetHeader = `<h3 className="text-2xl font-black text-gray-800 flex items-center gap-2"><TrendingDown className="text-red-500" /> Low Stock Alerts</h3>
                                    </div>
                                    <div className="flex gap-2 w-full overflow-x-auto pb-2">`;
const newHeader = `<h3 className="text-2xl font-black text-gray-800 flex items-center gap-2"><TrendingDown className="text-red-500" /> Low Stock Alerts</h3>
                                    </div>
                                    <div className="flex gap-2 mb-4 bg-gray-100 p-1 rounded-lg">
                                        <button onClick={() => setLowStockView('FACTORY')} className={\`flex-1 py-2 text-sm font-bold rounded \${lowStockView === 'FACTORY' ? 'bg-white shadow text-blue-600' : 'text-gray-500'}\`}>Factory Limits</button>
                                        <button onClick={() => setLowStockView('PACKING_SHORTAGE')} className={\`flex-1 py-2 text-sm font-bold rounded \${lowStockView === 'PACKING_SHORTAGE' ? 'bg-white shadow text-red-600' : 'text-gray-500'}\`}>Packing Shortages</button>
                                    </div>
                                    {lowStockView === 'FACTORY' && (
                                    <div className="flex gap-2 w-full overflow-x-auto pb-2">`;
if (code.includes(targetHeader)) code = code.replace(targetHeader, newHeader);

const targetEnd = `                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>`;

const newEnd = `                                        </div>
                                    </div>
                                    )}
                                    {lowStockView === 'PACKING_SHORTAGE' && (
                                        <div className="space-y-3 pr-2">
                                            {(() => {
                                                const shortages: Record<string, number> = {};
                                                packingOrders.filter(o => o.status === 'PENDING').forEach(order => {
                                                    order.items.forEach(item => {
                                                        const p = products.find(prod => prod.id === item.productId);
                                                        if (!p) return;
                                                        // Request qty: if PCS, use it. If CTN, multiply by boxCapacity.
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

                                                return shortageItems.map((item, idx) => (
                                                    <div key={idx} className="bg-red-50 border-l-4 border-red-500 p-3 rounded-r-lg shadow-sm">
                                                        <div className="flex justify-between items-start mb-1">
                                                            <span className="font-bold text-gray-500 text-xs uppercase">{item.product.size}</span>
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
                                                ));
                                            })()}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>`;

// Use strict search and replace to ensure it gets the right divs. Let's find the exact end block.
