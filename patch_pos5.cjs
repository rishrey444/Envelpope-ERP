const fs = require('fs');
let code = fs.readFileSync('components/PointOfSale.tsx', 'utf8');

const regex = /\{showInvoicePopup[\s\S]*?<\/button>\s*<\/div>\s*<\/div>\s*<\/div>\s*<\/div>\s*\)\}/g;
code = code.replace(regex, '');

code = code.replace(/\{showInvoicePopup[\s\S]*?<\/div>\s*<\/div>\s*\)\}/g, '');

fs.writeFileSync('components/PointOfSale.tsx', code);
