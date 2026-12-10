const fs = require('fs');
let code = fs.readFileSync('services/inventoryService.ts', 'utf8');

code = code.replace(/boxCapacity: null,/g, 'boxCapacity: null,\n      boxSize: null,');

fs.writeFileSync('services/inventoryService.ts', code);
