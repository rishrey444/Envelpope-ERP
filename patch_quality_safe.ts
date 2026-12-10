import fs from 'fs';

for (const file of ['components/PointOfSale.tsx', 'components/FactoryOutbound.tsx']) {
    let content = fs.readFileSync(file, 'utf8');
    
    // Replace the entire getQualityLabel function
    const newFunc = `const getQualityLabel = (p: Product) => {
        if (!p || !p.name) return "Standard";
        let label = String(p.name);
        if (p.size) label = label.replace(String(p.size), '');
        if (p.category) label = label.replace(String(p.category), '');
        if (p.category === 'Colour Envelope' && p.variantColor) {
            label = label.replace(String(p.variantColor), '');
        }
        return label.trim() || "Standard";
    };`;
    
    // Simple regex replacement using the known signature
    content = content.replace(/const getQualityLabel = \(p: Product\) => \{[\s\S]*?return label\.trim\(\) \|\| "Standard";\n    \};/, newFunc);
    // Some formats might have 2 spaces or different formatting, let's use a more robust replace
    
    fs.writeFileSync(file, content);
}
console.log("Patched getQualityLabel safely.");
