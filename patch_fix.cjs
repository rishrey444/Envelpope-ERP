const fs = require('fs');

let code = fs.readFileSync('components/FactoryManager.tsx', 'utf8');
code = code.replace(/await InventoryService\.logDistribution\\(workerId, activeProduct\\.id, q, boxesIssued, isSpecial\\);/g, 'await InventoryService.logDistribution(workerId, activeProduct.id, q, boxesIssued);');
// Try another way if it didn't match
code = code.replace(/await InventoryService\.logDistribution\\(.*?, .*?, .*?, .*?, .*?\\);/g, 'await InventoryService.logDistribution(workerId, activeProduct.id, q, boxesIssued);');
fs.writeFileSync('components/FactoryManager.tsx', code);

code = fs.readFileSync('services/inventoryService.ts', 'utf8');
code = code.replace(/await InventoryService\.logCutting\\(staffId, targetProductId, addedQty, orderIsSpecial\\);/g, 'await InventoryService.logCutting(staffId, targetProductId, addedQty);');
code = code.replace(/await InventoryService\.logCutting\\(staffId, targetProductId, addedQty, .*?\\);/g, 'await InventoryService.logCutting(staffId, targetProductId, addedQty);');
fs.writeFileSync('services/inventoryService.ts', code);
