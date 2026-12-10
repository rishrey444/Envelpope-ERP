const fs = require('fs');
let code = fs.readFileSync('components/PointOfSale.tsx', 'utf8');

code = code.replace(/                status: mode === 'RETAIL' \? 'PENDING' : 'COMPLETED'/g, '                subtotal: subtotal');

fs.writeFileSync('components/PointOfSale.tsx', code);
