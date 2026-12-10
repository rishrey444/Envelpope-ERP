const fs = require('fs');
let code = fs.readFileSync('components/PackingOrders.tsx', 'utf8');

const packedTarget = `{order.status === 'PACKED' && (
                                            <div className="text-right">
                                                <div className="text-xs font-bold text-gray-400 uppercase">Packed Items</div>
                                                <div className="font-black text-green-600 text-lg flex items-center gap-1 justify-end">
                                                    <CheckCircle size={16}/> {item.packedPieces} pcs
                                                </div>
                                            </div>
                                        )}`;

const packedReplace = `{order.status === 'PACKED' && (
                                            <div className="flex items-center gap-6 text-right">
                                                <div>
                                                    <div className="text-xs font-bold text-gray-400 uppercase">Current Stock</div>
                                                    <div className="font-black text-gray-800 text-lg">
                                                        {availableStock} pcs
                                                    </div>
                                                </div>
                                                <div>
                                                    <div className="text-xs font-bold text-gray-400 uppercase">Inventory Out</div>
                                                    <div className="font-black text-green-600 text-lg flex items-center gap-1 justify-end">
                                                        <CheckCircle size={16}/> {item.packedPieces} pcs
                                                    </div>
                                                </div>
                                            </div>
                                        )}`;

code = code.replace(packedTarget, packedReplace);

fs.writeFileSync('components/PackingOrders.tsx', code);
