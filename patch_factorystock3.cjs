const fs = require('fs');
let code = fs.readFileSync('components/FactoryStock.tsx', 'utf8');

const targetSpecial = `            if (viewMode === 'SPECIAL') {
                if ((p.current_stock_factory_special || 0) > 0) {
                    items.push({
                        id: \`\${p.id}-SPECIAL\`,
                        productId: p.id,
                        name: p.name,
                        category: p.category,
                        size: p.size,
                        sourceType: 'INHOUSE',
                        qty: p.current_stock_factory_special || 0
                    });
                }
            } else if (viewMode === 'BOXES') {`;

const newSpecial = `            if (viewMode === 'SPECIAL') {
                if (p.isSpecialProduct && (p.current_stock_factory || 0) > 0) {
                    items.push({
                        id: \`\${p.id}-SPECIAL\`,
                        productId: p.id,
                        name: p.name,
                        category: p.category,
                        size: p.size,
                        sourceType: 'INHOUSE',
                        qty: p.current_stock_factory || 0
                    });
                }
            } else if (viewMode === 'BOXES') {`;

code = code.replace(targetSpecial, newSpecial);

const targetNormal = `            } else if (p.current_stock_factory > 0) {
                let inhouse = p.current_stock_factory_inhouse || 0;
                let outside = p.current_stock_factory_outside || 0;`;

const newNormal = `            } else if (p.current_stock_factory > 0) {
                if (p.isSpecialProduct) return; // Special products don't show in regular factory stock
                let inhouse = p.current_stock_factory_inhouse || 0;
                let outside = p.current_stock_factory_outside || 0;`;

code = code.replace(targetNormal, newNormal);

fs.writeFileSync('components/FactoryStock.tsx', code);
