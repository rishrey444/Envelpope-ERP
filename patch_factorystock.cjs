const fs = require('fs');
let code = fs.readFileSync('components/FactoryStock.tsx', 'utf8');

const targetSpecialFilteredItems = `        if (viewMode === 'SPECIAL') {
            [...products].sort((a,b) => a.name.localeCompare(b.name)).forEach(p => {
                if ((p.current_stock_factory_special || 0) > 0) {
                    if (category !== 'All' && p.category !== category) return;
                    items.push({
                        id: \`\${p.id}-SPEC\`,
                        productId: p.id,
                        name: p.name,
                        category: p.category,
                        size: p.size,
                        sourceType: 'INHOUSE',
                        qty: p.current_stock_factory_special || 0
                    });
                }
            });
            return items;
        }`;

const newSpecialFilteredItems = `        if (viewMode === 'SPECIAL') {
            [...products].sort((a,b) => a.name.localeCompare(b.name)).forEach(p => {
                if (p.isSpecialProduct && (p.current_stock_factory || 0) > 0) {
                    if (category !== 'All' && p.category !== category) return;
                    items.push({
                        id: \`\${p.id}-SPEC\`,
                        productId: p.id,
                        name: p.name,
                        category: p.category,
                        size: p.size,
                        sourceType: 'INHOUSE',
                        qty: p.current_stock_factory || 0
                    });
                }
            });
            return items;
        }`;

code = code.replace(targetSpecialFilteredItems, newSpecialFilteredItems);

const targetNormalFilteredItems = `        [...products].sort((a,b) => a.name.localeCompare(b.name)).forEach(p => {
            if (category !== 'All' && p.category !== category) return;`;

const newNormalFilteredItems = `        [...products].sort((a,b) => a.name.localeCompare(b.name)).forEach(p => {
            if (p.isSpecialProduct) return; // Hide special products from Normal view
            if (category !== 'All' && p.category !== category) return;`;

code = code.replace(targetNormalFilteredItems, newNormalFilteredItems);

// the gumming Items are already filtering based on gumming_kamran and gumming_gopu, which is fine!
// But just in case, we only show it if p.isSpecialProduct.
const targetGummingItems = `const gummingItems = useMemo(() => {
        if (viewMode !== 'SPECIAL') return [];
        const items: (FactoryStockItem & { gummingKamran: number, gummingGopu: number })[] = [];
        [...products].sort((a,b) => a.name.localeCompare(b.name)).forEach(p => {`;

const newGummingItems = `const gummingItems = useMemo(() => {
        if (viewMode !== 'SPECIAL') return [];
        const items: (FactoryStockItem & { gummingKamran: number, gummingGopu: number })[] = [];
        [...products].sort((a,b) => a.name.localeCompare(b.name)).forEach(p => {
            if (!p.isSpecialProduct) return;`;

code = code.replace(targetGummingItems, newGummingItems);

fs.writeFileSync('components/FactoryStock.tsx', code);
