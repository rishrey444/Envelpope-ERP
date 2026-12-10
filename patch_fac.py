import re

with open('components/FactoryManager.tsx', 'r') as f:
    content = f.read()

# 1. Update LargeStockGrid for CUTTING mode to include Cutter Name and categories
large_stock_grid_new = """
    const [cuttingCategory, setCuttingCategory] = useState<string>("All");

    const LargeStockGrid = ({ type }: { type: 'CUTTING' | 'FACTORY' }) => {
        const relevantProducts = sortedProducts.filter(p => type === 'CUTTING' ? p.current_stock_cut > 0 : p.current_stock_factory > 0);
        
        const filteredProducts = type === 'CUTTING' && cuttingCategory !== 'All' 
            ? relevantProducts.filter(p => p.category === cuttingCategory)
            : relevantProducts;

        if (filteredProducts.length === 0) {
            return (
                <div className="flex flex-col flex-1 h-full">
                    {type === 'CUTTING' && (
                        <div className="flex gap-2 p-2 overflow-x-auto shrink-0 border-b border-blue-100 bg-blue-50/50">
                            {["All", ...CATEGORIES].map(c => (
                                <button key={c} onClick={() => setCuttingCategory(c)} className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap ${cuttingCategory === c ? 'bg-blue-600 text-white' : 'bg-white text-blue-600 border border-blue-200'}`}>{c.replace(' Envelope', '')}</button>
                            ))}
                        </div>
                    )}
                    <div className="flex flex-col items-center justify-center flex-1 h-64 text-gray-400 bg-gray-50 rounded-2xl border-2 border-dashed border-gray-200 m-2">
                        <Boxes size={48} className="mb-4 opacity-20"/>
                        <p className="text-xl font-bold">No {type === 'CUTTING' ? 'Cut' : 'Factory'} Stock</p>
                    </div>
                </div>
            );
        }

        return (
            <div className="flex flex-col h-full">
                {type === 'CUTTING' && (
                    <div className="flex gap-2 p-2 overflow-x-auto shrink-0 border-b border-blue-100 bg-blue-50/50">
                        {["All", ...CATEGORIES].map(c => (
                            <button key={c} onClick={() => setCuttingCategory(c)} className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap ${cuttingCategory === c ? 'bg-blue-600 text-white' : 'bg-white text-blue-600 border border-blue-200'}`}>{c.replace(' Envelope', '')}</button>
                        ))}
                    </div>
                )}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 overflow-y-auto p-4 flex-1">
                    {filteredProducts.map(p => {
                        const count = type === 'CUTTING' ? p.current_stock_cut : p.current_stock_factory;
                        let bgColor = 'bg-white';
                        let borderColor = 'border-gray-200';

                        if (p.category.includes('White')) { bgColor = 'bg-white'; }
                        else if (p.category.includes('Kraft')) { bgColor = 'bg-[#f0e6d2]'; borderColor = 'border-[#d89f5b]'; }
                        else if (p.category.includes('Colour')) { bgColor = 'bg-purple-50'; borderColor = 'border-purple-200'; }
                        else if (p.category.includes('Lamination')) { bgColor = 'bg-yellow-50'; borderColor = 'border-yellow-200'; }
                        else if (p.category.includes('Clothlined')) { bgColor = 'bg-green-50'; borderColor = 'border-green-200'; }

                        // Find Cutter name for CUTTING
                        let cutterName = "Unknown Cutter";
                        if (type === 'CUTTING') {
                            const lastCut = productionLog.find(l => l.productId === p.id && l.type === 'CUTTING');
                            if (lastCut) cutterName = lastCut.staffName;
                        }

                        return (
                            <div key={p.id} className={`${bgColor} border-2 ${borderColor} rounded-2xl p-4 shadow-sm flex flex-col justify-between min-h-[140px]`}>
                                <div>
                                    <div className="font-black text-lg leading-tight text-gray-900 line-clamp-2">{p.name}</div>
                                    <div className="text-sm font-bold text-gray-500 mt-1">{p.size}</div>
                                    {type === 'CUTTING' && <div className="text-xs font-bold text-blue-700 bg-blue-100/50 inline-block px-2 py-1 rounded mt-2">✂️ {cutterName}</div>}
                                </div>
                                <div className="text-right mt-4">
                                    <span className={`text-4xl font-black font-mono ${type === 'CUTTING' ? 'text-blue-600' : 'text-emerald-600'}`}>
                                        {count.toLocaleString()}
                                    </span>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        );
    }
"""

content = re.sub(r'const LargeStockGrid = \({ type }:.*?}\)', large_stock_grid_new, content, flags=re.DOTALL)


# 2. Update Pending WIP mapping (in MAKING)
wip_new = """
                            <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 gap-4">
                                {pendingMakers.map((maker, idx) => (
                                    <div key={idx} className="bg-purple-50 p-4 rounded-xl border border-purple-200">
                                        <div className="font-black text-xl text-purple-900 mb-4 pb-2 border-b border-purple-200">{maker.name}</div>
                                        <div className="space-y-3">
                                            {Object.entries(maker.items).map(([pid, count]) => {
                                                const p = products.find(p => p.id === pid);
                                                const pName = p?.name || 'Unknown';
                                                
                                                let bgColor = 'bg-white';
                                                let borderColor = 'border-gray-200';
                                                if (p?.category.includes('White')) { bgColor = 'bg-white'; }
                                                else if (p?.category.includes('Kraft')) { bgColor = 'bg-[#f0e6d2]'; borderColor = 'border-[#d89f5b]'; }
                                                else if (p?.category.includes('Colour')) { bgColor = 'bg-purple-50'; borderColor = 'border-purple-200'; }

                                                return (
                                                <div key={pid} className={`${bgColor} border-2 ${borderColor} flex justify-between items-center p-3 rounded-xl shadow-sm`}>
                                                    <div className="flex flex-col">
                                                        <span className="text-gray-900 font-black text-lg">{pName}</span>
                                                        <span className="text-xs font-bold text-gray-500">{p?.category.replace(' Envelope', '')}</span>
                                                    </div>
                                                    <span className="font-mono font-black text-2xl text-purple-700 bg-purple-100 px-3 py-1 rounded-lg">{count}</span>
                                                </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                ))}
                                {pendingMakers.length === 0 && <div className="col-span-full text-center text-gray-400 py-10 font-bold text-xl">No pending returns.</div>}
                            </div>
"""

content = re.sub(r'<div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">.*?</div>\s*</div>\s*</div>\s*</div>\s*\}\)', wip_new + '\n                        </div>\n                    </div>\n                </div>\n            )}', content, flags=re.DOTALL)


with open('components/FactoryManager.tsx', 'w') as f:
    f.write(content)

