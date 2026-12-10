const fs = require('fs');
let code = fs.readFileSync('components/CuttingOrders.tsx', 'utf8');

const regex = /const matchedProducts = \(products \|\| \[\]\)\.filter\(Boolean\)\.filter\(matchesColour\);\s*return Array\.from\(new Set\(matchedProducts\.map\(getDisplaySize\)\)\)\.sort\(\);\s*\}, \[products, paperInfo\]\);/g;
const replace = `const matchedProducts = (products || []).filter(Boolean).filter(matchesColour)
            .filter(p => activeOutputType === 'SPECIAL' ? p.category === 'Sticker' : p.category !== 'Sticker');
        return Array.from(new Set(matchedProducts.map(getDisplaySize))).sort();
    }, [products, paperInfo, activeOutputType]);`;

code = code.replace(regex, replace);
fs.writeFileSync('components/CuttingOrders.tsx', code);
