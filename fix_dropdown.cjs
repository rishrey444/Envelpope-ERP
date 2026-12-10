const fs = require('fs');
let code = fs.readFileSync('components/CuttingOrders.tsx', 'utf8');

const regex = /if \(orderType === 'SPECIAL' && !p\.isSpecialProduct\) return false;\s*if \(orderType === 'NORMAL' && p\.isSpecialProduct\) return false;/g;
const replace = `if (orderType === 'SPECIAL' && p.category !== 'Sticker') return false;
                                                                if (orderType === 'NORMAL' && p.category === 'Sticker') return false;`;

code = code.replace(regex, replace);

fs.writeFileSync('components/CuttingOrders.tsx', code);
