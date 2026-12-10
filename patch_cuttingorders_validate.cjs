const fs = require('fs');
let code = fs.readFileSync('components/CuttingOrders.tsx', 'utf8');

const targetBtn = `<button 
                                                                    onClick={() => handleComplete(order.id, out.productId, out.plannedQuantity, out.completedQuantity || 0)}
                                                                    className="px-4 py-3 bg-green-600 text-white font-black rounded-xl hover:bg-green-700 shadow flex items-center gap-2"
                                                                >
                                                                    <CheckCircle2 size={20} /> FINISH
                                                                </button>`;

const newBtn = `<button 
                                                                    onClick={() => {
                                                                        if (!out.productId) {
                                                                            alert('Please map a product before finishing.');
                                                                            return;
                                                                        }
                                                                        handleComplete(order.id, out.productId, out.plannedQuantity, out.completedQuantity || 0);
                                                                    }}
                                                                    className="px-4 py-3 bg-green-600 text-white font-black rounded-xl hover:bg-green-700 shadow flex items-center gap-2"
                                                                >
                                                                    <CheckCircle2 size={20} /> FINISH
                                                                </button>`;

code = code.replace(targetBtn, newBtn);

fs.writeFileSync('components/CuttingOrders.tsx', code);
