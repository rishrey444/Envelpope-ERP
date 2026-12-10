const fs = require('fs');
let code = fs.readFileSync('types.ts', 'utf8');

code = code.replace(/export interface CuttingOutput {\n  productId: string;\n  productName: string;\n  plannedQuantity: number;\n  completedQuantity: number;\n}/g, 'export interface CuttingOutput {\n  productId: string;\n  productName: string;\n  plannedQuantity: number;\n  completedQuantity: number;\n  outputType?: "NORMAL" | "SPECIAL";\n}');

fs.writeFileSync('types.ts', code);
