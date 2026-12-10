const fs = require('fs');
const code = fs.readFileSync('services/inventoryService.ts', 'utf8');
const match = code.match(/function generateCatalog[\s\S]*?return catalog;\s*\}/);
if(match) console.log(match[0].substring(0, 500) + '...');
