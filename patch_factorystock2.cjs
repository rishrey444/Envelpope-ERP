const fs = require('fs');
let code = fs.readFileSync('components/FactoryStock.tsx', 'utf8');

const targetSpecial = `        [...products].sort((a,b) => a.name.localeCompare(b.name)).forEach(p => {
            if (viewMode === 'SPECIAL') {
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
                return;
            }`;

const newSpecial = `        [...products].sort((a,b) => a.name.localeCompare(b.name)).forEach(p => {
            if (viewMode === 'SPECIAL') {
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
                return;
            }`;

code = code.replace(targetSpecial, newSpecial);

const targetNormal = `            if (category !== 'All' && p.category !== category) return;`;

const newNormal = `            if (p.isSpecialProduct) return; // Hide special products from Normal view
            if (category !== 'All' && p.category !== category) return;`;

code = code.replace(targetNormal, newNormal);

fs.writeFileSync('components/FactoryStock.tsx', code);
