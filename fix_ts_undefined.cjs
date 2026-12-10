const fs = require('fs');
let code = fs.readFileSync('components/CuttingOrders.tsx', 'utf8');

code = code.replace(/paperUnit: paperInfo\.unit,/g, 'paperUnit: paperInfo.unit || "reams",');

fs.writeFileSync('components/CuttingOrders.tsx', code);
