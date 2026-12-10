const fs = require('fs');
let code = fs.readFileSync('services/inventoryService.ts', 'utf8');

code = code.replace(/boxType: "NONE",/g, 'boxType: "NONE",\n      current_stock_boxes: 0,\n      boxCapacity: null,');

fs.writeFileSync('services/inventoryService.ts', code);
