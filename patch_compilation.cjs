const fs = require('fs');

// 1. FactoryManager.tsx
let code = fs.readFileSync('components/FactoryManager.tsx', 'utf8');
code = code.replace(/await InventoryService\.logDistribution\(workerId, activeProduct\.id, q, boxesIssued, isSpecial\);/g, 'await InventoryService.logDistribution(workerId, activeProduct.id, q, boxesIssued);');
code = code.replace(/await InventoryService\.logFinishing\(receiveMakerId, actualProductId, q, isSpecial\);/g, 'await InventoryService.logFinishing(receiveMakerId, actualProductId, q);');
fs.writeFileSync('components/FactoryManager.tsx', code);

// 2. PackingOrders.tsx
code = fs.readFileSync('components/PackingOrders.tsx', 'utf8');
code = code.replace(/p\.current_stock_factory_special/g, '0');
code = code.replace(/p\.current_stock_wip_special/g, '0');
code = code.replace(/p\.current_stock_cut_special/g, '0');
fs.writeFileSync('components/PackingOrders.tsx', code);

// 3. inventoryService.ts (isSpecial in logCutting, processCuttingOrder)
code = fs.readFileSync('services/inventoryService.ts', 'utf8');
// Fix missing isSpecial inside logCutting
code = code.replace(/if \\(isSpecial\\) \\{\\s+return \\{ \\s+\\.\\.\\.p, \\s+current_stock_wip_special: Math\\.max\\(0, \\(p\\.current_stock_wip_special \\|\\| 0\\) - quantity\\),\\s+current_stock_factory_special: \\(p\\.current_stock_factory_special \\|\\| 0\\) \\+ quantity\\s+\\};\\s+\\}/g, '');

// The actual bug is in logCutting which I failed to replace fully earlier?
// Let's rewrite logCutting in inventoryService.ts
