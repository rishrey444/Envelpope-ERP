const fs = require('fs');
let code = fs.readFileSync('components/PointOfSale.tsx', 'utf8');

code = code.replace(/processCashSale/g, 'initiateCheckout');

fs.writeFileSync('components/PointOfSale.tsx', code);
