const fs = require('fs');
let code = fs.readFileSync('components/CuttingOrders.tsx', 'utf8');

// 1. Add activeOutputType state and update outputs state
code = code.replace(
    /const \[outputs, setOutputs\] = useState<\{size: string, cuttingsPerSheet: string, product: Product \| null\}\[\]>\(\[\]\);/,
    `const [outputs, setOutputs] = useState<{size: string, cuttingsPerSheet: string, product: Product | null, outputType: 'NORMAL' | 'SPECIAL'}[]>([]);\n    const [activeOutputType, setActiveOutputType] = useState<'NORMAL' | 'SPECIAL'>('NORMAL');`
);

// 2. Remove orderType top level selection from UI (Grid cell)
const regexOrderTypeUI = /<div.*?>\s*<label className="block text-xs font-bold text-gray-500 uppercase mb-2">Order Type<\/label>[\s\S]*?<\/div>\s*<\/div>/;
code = code.replace(regexOrderTypeUI, '<div></div>');

// 3. Update mappedOutputs to include outputType
const regexMappedOutputs = /const mappedOutputs: CuttingOutput\[\] = outputs.map\(o => \(\{\s*productId: o.product\?\.id \|\| `PROD-UNKNOWN-\$\{o.size\}`,\s*productName: o.product\?\.name \|\| `\$\{o.size\} Envelope`,\s*plannedQuantity: Math\.floor\(sheets \* parseFloat\(o\.cuttingsPerSheet\)\),\s*completedQuantity: 0\s*\}\)\);/g;
code = code.replace(regexMappedOutputs, `const mappedOutputs: CuttingOutput[] = outputs.map(o => ({
            productId: o.product?.id || \`PROD-UNKNOWN-\${o.size}\`,
            productName: o.product?.name || \`\${o.size} Envelope\`,
            plannedQuantity: Math.floor(sheets * parseFloat(o.cuttingsPerSheet)),
            completedQuantity: 0,
            outputType: o.outputType
        }));`);

// 4. Update the order object to have dynamic orderType based on outputs
code = code.replace(/orderType\s*};/, `orderType: outputs.some(o => o.outputType === 'SPECIAL') ? 'SPECIAL' : 'NORMAL'
        };`);

fs.writeFileSync('components/CuttingOrders.tsx', code);
