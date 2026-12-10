const fs = require('fs');
let code = fs.readFileSync('services/inventoryService.ts', 'utf8');

code = code.replace(/gsm: 90,\n/g, '');
code = code.replace(/name: s\.name,\n/g, 'name: s.name,\n      sku: "STK-" + idCounter,\n');

fs.writeFileSync('services/inventoryService.ts', code);
