const fs = require('fs');
let code = fs.readFileSync('components/PackingOrders.tsx', 'utf8');

const targetRender = `                                const prod = products.find(p => p.id === item.productId);
                                const availableStock = prod?.current_stock_office || 0;
                                
                                return (
                                    <div key={idx} className="flex flex-col md:flex-row items-center justify-between p-4 bg-gray-50 rounded-xl border border-gray-100">
                                        <div className="flex-1">
                                            <div className="font-bold text-lg">{item.productName}</div>
                                            <div className="text-sm font-bold text-gray-500 mt-1">
                                                Requested: <span className="text-blue-600 font-black">{item.requestedQty} {item.requestedUnit}</span>
                                            </div>
                                        </div>
                                        
                                        {order.status === 'PENDING' && (
                                            <div className="w-full md:w-auto mt-4 md:mt-0 md:ml-6 flex items-center gap-6">
                                                <div className="text-right">
                                                    <div className="text-xs font-bold text-gray-400 uppercase">Office Stock</div>
                                                    <div className={\`font-black text-lg \${availableStock > 0 ? 'text-green-600' : 'text-red-500'}\`}>
                                                        {availableStock} pcs
                                                    </div>
                                                </div>`;

const newRender = `                                const prod = products.find(p => p.id === item.productId);
                                const officeStock = prod?.current_stock_office || 0;
                                const factoryStock = prod?.current_stock_factory || 0;
                                const cutStock = prod?.current_stock_cut || 0;
                                
                                return (
                                    <div key={idx} className="flex flex-col md:flex-row items-center justify-between p-4 bg-gray-50 rounded-xl border border-gray-100">
                                        <div className="flex-1">
                                            <div className="font-black text-2xl text-gray-900">{item.productName}</div>
                                            <div className="text-xl font-bold text-gray-500 mt-2 flex items-center gap-2">
                                                <span className="uppercase tracking-widest text-sm text-gray-400">REQUESTED:</span> 
                                                <span className="text-blue-600 font-black text-3xl">{item.requestedQty} {item.requestedUnit}</span>
                                            </div>
                                        </div>
                                        
                                        {order.status === 'PENDING' && (
                                            <div className="w-full md:w-auto mt-4 md:mt-0 md:ml-6 flex flex-wrap md:flex-nowrap items-center gap-4 bg-white p-3 rounded-xl border border-gray-200">
                                                <div className="text-center px-3 border-r border-gray-200">
                                                    <div className="text-[10px] font-black text-gray-400 uppercase">Cut</div>
                                                    <div className="font-black text-xl text-gray-800">{cutStock}</div>
                                                </div>
                                                <div className="text-center px-3 border-r border-gray-200">
                                                    <div className="text-[10px] font-black text-gray-400 uppercase">Factory</div>
                                                    <div className="font-black text-xl text-gray-800">{factoryStock}</div>
                                                </div>
                                                <div className="text-center px-3">
                                                    <div className="text-[10px] font-black text-gray-400 uppercase">Office</div>
                                                    <div className={\`font-black text-2xl \${officeStock > 0 ? 'text-green-600' : 'text-red-500'}\`}>
                                                        {officeStock}
                                                    </div>
                                                </div>`;

code = code.replace(targetRender, newRender);

const targetAvailableStockInPacked = `                                                <div>
                                                    <div className="text-xs font-bold text-gray-400 uppercase">Current Stock</div>
                                                    <div className="font-black text-gray-800 text-lg">
                                                        {availableStock} pcs
                                                    </div>
                                                </div>`;
                                                
const newAvailableStockInPacked = `                                                <div>
                                                    <div className="text-xs font-bold text-gray-400 uppercase">Current Stock</div>
                                                    <div className="font-black text-gray-800 text-lg">
                                                        {officeStock} pcs
                                                    </div>
                                                </div>`;

code = code.replace(targetAvailableStockInPacked, newAvailableStockInPacked);

fs.writeFileSync('components/PackingOrders.tsx', code);
