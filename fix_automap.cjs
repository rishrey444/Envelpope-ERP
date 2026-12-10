const fs = require('fs');
let code = fs.readFileSync('components/CuttingOrders.tsx', 'utf8');

const regex = /const baseFilter = \(products \|\| \[\]\)\.filter\(Boolean\)\.filter\(p => orderType === 'SPECIAL' \? p\.isSpecialProduct : \!p\.isSpecialProduct\);/g;
const replacement = `const baseFilter = (products || []).filter(Boolean).filter(p => orderType === 'SPECIAL' ? p.category === 'Sticker' : p.category !== 'Sticker');`;

code = code.replace(regex, replacement);

fs.writeFileSync('components/CuttingOrders.tsx', code);
