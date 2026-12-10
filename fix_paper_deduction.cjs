const fs = require('fs');
let code = fs.readFileSync('components/CuttingOrders.tsx', 'utf8');

// Update paperInfo type
code = code.replace(
    /const \[paperInfo, setPaperInfo\] = useState<\{size: string, colour: string, gsm: string, unit\?: string, reamsAvailable\?: number\} \| null>\(null\);/,
    "const [paperInfo, setPaperInfo] = useState<{size: string, colour: string, gsm: string, unit?: string, reamsAvailable?: number, id?: string} | null>(null);"
);

// Update setPaperInfo call
code = code.replace(
    /setPaperInfo\(\{size: selectedSize, colour: selectedColour, gsm: p\.gsm, unit: p\.unit \|\| '1', reamsAvailable: p\.reams\}\);/,
    "setPaperInfo({size: selectedSize, colour: selectedColour, gsm: p.gsm, unit: p.unit || '1', reamsAvailable: p.reams, id: p.id});"
);

// Add deduction to handleQueueOrder
const regex = /await InventoryService\.addCuttingOrder\(\[order\]\);/;
const replace = `await InventoryService.addCuttingOrder([order]);
        if (paperInfo.id && sheets) {
            await InventoryService.deductPaperStock(paperInfo.id, sheets);
        }`;
code = code.replace(regex, replace);

fs.writeFileSync('components/CuttingOrders.tsx', code);
