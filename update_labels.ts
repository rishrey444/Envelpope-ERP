import fs from 'fs';

const qualityLabelStr = `const getQualityLabel = (p: Product) => {
    if (p.category === 'Colour' || p.category === 'Colour Envelope') return 'Standard';
    if (p.name.includes('50 GSM') || p.name.includes('19kg')) return "50 GSM";
    if (p.name.includes('60 GSM') || p.name.includes('23kg') || p.name.includes('16kg')) return "60 GSM";
    if (p.name.includes('70 GSM') || p.name.includes('28.8kg') || p.name.includes('27kg')) return "70 GSM";
    if (p.name.includes('80 GSM') || p.name.includes('32.9kg') || p.name.includes('31kg')) return "80 GSM";
    if (p.name.includes('90 GSM') || p.name.includes('36kg')) return "90 GSM";
    if (p.name.includes('120 GSM')) return "120 GSM";
    if (p.name.includes('95 GSM')) return "95 GSM";
    return "Standard";
};`;

const displaySizeStr = `const getDisplaySize = (p: Product) => {
    return p.size || 'Standard';
};`;

function patchFile(filepath: string) {
    let content = fs.readFileSync(filepath, 'utf8');
    
    // Replace getQualityLabel
    content = content.replace(/const getQualityLabel = \(p: Product\) => \{[\s\S]*?\n\};/g, qualityLabelStr);
    
    // Replace getDisplaySize
    content = content.replace(/const getDisplaySize = \(p: Product\) => \{[\s\S]*?\n\};/g, displaySizeStr);

    fs.writeFileSync(filepath, content);
}

patchFile('components/FactoryOutbound.tsx');
patchFile('components/PointOfSale.tsx');
patchFile('components/CuttingOrders.tsx');
console.log("Labels patched!");
