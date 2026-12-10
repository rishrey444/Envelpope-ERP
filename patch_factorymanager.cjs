const fs = require('fs');
let code = fs.readFileSync('components/FactoryManager.tsx', 'utf8');

const targetAvailableCuts = `    const availableCuttings = useMemo(() => {
        const cuts: { product: Product, type: 'NORMAL' | 'SPECIAL', stock: number }[] = [];
        products.forEach(p => {
            if (p.current_stock_cut > 0) {
                cuts.push({ product: p, type: 'NORMAL', stock: p.current_stock_cut });
            }
            if ((p.current_stock_cut_special || 0) > 0) {
                cuts.push({ product: p, type: 'SPECIAL', stock: p.current_stock_cut_special || 0 });
            }
        });
        return cuts.sort((a,b) => a.product.name.localeCompare(b.product.name));
    }, [products]);`;

const newAvailableCuts = `    const availableCuttings = useMemo(() => {
        const cuts: { product: Product, type: 'NORMAL' | 'SPECIAL', stock: number }[] = [];
        products.forEach(p => {
            if (p.current_stock_cut > 0) {
                cuts.push({ product: p, type: p.isSpecialProduct ? 'SPECIAL' : 'NORMAL', stock: p.current_stock_cut });
            }
        });
        return cuts.sort((a,b) => a.product.name.localeCompare(b.product.name));
    }, [products]);`;

code = code.replace(targetAvailableCuts, newAvailableCuts);

// For execution making log, removing isSpecial:
const targetExecMaking = `    const executeMakingLog = async (q: number, boxesIssued: number, isSpecial: boolean = false) => {
        if (!workerId || !activeProduct) return;
        try {
            await InventoryService.logDistribution(workerId, activeProduct.id, q, boxesIssued, isSpecial);`;

const newExecMaking = `    const executeMakingLog = async (q: number, boxesIssued: number) => {
        if (!workerId || !activeProduct) return;
        try {
            await InventoryService.logDistribution(workerId, activeProduct.id, q, boxesIssued);`;

code = code.replace(targetExecMaking, newExecMaking);

code = code.replace(/executeMakingLog\(q, boxesIssued, issueType === 'SPECIAL'\);/, `executeMakingLog(q, boxesIssued);`);

code = code.replace(/disabled={!qty \|\| isNaN\(parseInt\(qty\)\) \|\| parseInt\(qty\) <= 0 \|\| parseInt\(qty\) > \(issueType === 'SPECIAL' \? \(activeProduct.current_stock_cut_special \|\| 0\) : activeProduct.current_stock_cut\)}/, `disabled={!qty || isNaN(parseInt(qty)) || parseInt(qty) <= 0 || parseInt(qty) > activeProduct.current_stock_cut}`);

const targetExecFinishing = `    const handleReceiveProduct = async (q: number, isSpecial: boolean = false) => {
        if (!receiveMakerId || !actualProductId) return;
        try {
            await InventoryService.logFinishing(receiveMakerId, actualProductId, q, isSpecial);`;

const newExecFinishing = `    const handleReceiveProduct = async (q: number) => {
        if (!receiveMakerId || !actualProductId) return;
        try {
            await InventoryService.logFinishing(receiveMakerId, actualProductId, q);`;

code = code.replace(targetExecFinishing, newExecFinishing);

code = code.replace(/onClick={() => handleReceiveProduct\(parseInt\(receiveQty\), receiveModalType === 'SPECIAL'\)}/, `onClick={() => handleReceiveProduct(parseInt(receiveQty))}`);


// Now update LargeStockGrid category filters
const targetLargeStockGrid = `    const LargeStockGrid = ({ type }: { type: 'CUTTING' | 'FACTORY' }) => {
        const relevantProducts = sortedProducts.filter(p => type === 'CUTTING' ? p.current_stock_cut > 0 : p.current_stock_factory > 0);
        
        const filteredProducts = type === 'CUTTING' && cuttingCategory !== 'All' 
            ? relevantProducts.filter(p => p.category === cuttingCategory) 
            : relevantProducts;`;

const newLargeStockGrid = `    const LargeStockGrid = ({ type }: { type: 'CUTTING' | 'FACTORY' }) => {
        const relevantProducts = sortedProducts.filter(p => type === 'CUTTING' ? p.current_stock_cut > 0 : p.current_stock_factory > 0);
        
        const filteredProducts = type === 'CUTTING' && cuttingCategory !== 'All' 
            ? relevantProducts.filter(p => cuttingCategory === 'SPECIAL' ? p.isSpecialProduct : (!p.isSpecialProduct && p.category === cuttingCategory))
            : relevantProducts;`;

code = code.replace(targetLargeStockGrid, newLargeStockGrid);

const targetCategories = `<div className="flex gap-2">
                        {['All', 'White Envelope', 'Kraft Envelope', 'Colour Envelope'].map(cat => (
                            <button
                                key={cat}
                                onClick={() => setCuttingCategory(cat)}
                                className={\`px-3 py-1.5 rounded-lg text-sm font-bold transition-colors \${cuttingCategory === cat ? 'bg-blue-600 text-white shadow-md' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}\`}
                            >
                                {cat === 'All' ? 'All' : cat.split(' ')[0]}
                            </button>
                        ))}
                    </div>`;

const newCategories = `<div className="flex gap-2">
                        {['All', 'White Envelope', 'Kraft Envelope', 'Colour Envelope', 'SPECIAL'].map(cat => (
                            <button
                                key={cat}
                                onClick={() => setCuttingCategory(cat)}
                                className={\`px-3 py-1.5 rounded-lg text-sm font-bold transition-colors \${cuttingCategory === cat ? (cat === 'SPECIAL' ? 'bg-purple-600 text-white shadow-md' : 'bg-blue-600 text-white shadow-md') : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}\`}
                            >
                                {cat === 'All' ? 'All' : (cat === 'SPECIAL' ? 'Special Orders' : cat.split(' ')[0])}
                            </button>
                        ))}
                    </div>`;

code = code.replace(targetCategories, newCategories);

// Add Special badge to product cards in LargeStockGrid
const targetProdCard = `<div className="font-black text-gray-900 leading-tight mb-2 group-hover:text-blue-600 transition-colors">{p.name}</div>
                                <div className="mt-auto">
                                    <div className="text-[10px] font-bold text-gray-400 uppercase mb-1">AVAILABLE QUANTITY</div>`;

const newProdCard = `<div className="font-black text-gray-900 leading-tight mb-2 group-hover:text-blue-600 transition-colors flex justify-between items-start">
                                    {p.name}
                                    {p.isSpecialProduct && <span className="bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded text-[10px] font-black uppercase shrink-0 ml-2">Special</span>}
                                </div>
                                <div className="mt-auto">
                                    <div className="text-[10px] font-bold text-gray-400 uppercase mb-1">AVAILABLE QUANTITY</div>`;

code = code.replace(targetProdCard, newProdCard);

fs.writeFileSync('components/FactoryManager.tsx', code);
