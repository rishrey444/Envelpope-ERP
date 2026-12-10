const fs = require('fs');
let code = fs.readFileSync('components/CuttingOrders.tsx', 'utf8');

const regex = /<div className="text-center border-l border-r border-gray-200">/;
const replacement = `<div className="col-span-1 border-l border-gray-200 pl-4 text-right">
                                            <button onClick={async () => { if(confirm('Delete this order?')) { await InventoryService.deleteCuttingOrder(order.id); onRefresh(); } }} className="text-red-500 hover:bg-red-50 p-2 rounded-lg inline-flex items-center gap-2 font-bold text-sm">
                                                <Trash size={16}/> Delete
                                            </button>
                                        </div>
                                        <div className="text-center border-l border-r border-gray-200">`;
code = code.replace(regex, replacement);

fs.writeFileSync('components/CuttingOrders.tsx', code);
