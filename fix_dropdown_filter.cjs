const fs = require('fs');
let code = fs.readFileSync('components/CuttingOrders.tsx', 'utf8');

const regex = /if \(orderType === 'SPECIAL' && p\.category !== 'Sticker'\) return false;\s*if \(orderType === 'NORMAL' && p\.category === 'Sticker'\) return false;/g;
const replacement = `if (out.outputType === 'SPECIAL' && p.category !== 'Sticker') return false;
                                                                if (out.outputType === 'NORMAL' && p.category === 'Sticker') return false;`;

code = code.replace(regex, replacement);
fs.writeFileSync('components/CuttingOrders.tsx', code);
