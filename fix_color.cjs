const fs = require('fs');
let code = fs.readFileSync('services/inventoryService.ts', 'utf8');

code = code.replace(/color: s\.color,/g, 'variantColor: s.color,');

fs.writeFileSync('services/inventoryService.ts', code);
