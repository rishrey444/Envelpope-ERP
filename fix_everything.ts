import fs from 'fs';

const helpers = `
const getDisplaySize = (p: Product) => {
    if (!p) return "Unknown Size";
    let s = p.size ? String(p.size) : "Unknown Size";
    if (s === "null") s = "Unknown Size";
    
    if (p.name) {
        const lowerName = String(p.name).toLowerCase();
        if (lowerName.includes("top open") && !s.toLowerCase().includes("top")) s += " Top";
        else if (lowerName.includes("side open") && !s.toLowerCase().includes("side")) s += " Side";
        else if (lowerName.includes("short") && !s.toLowerCase().includes("short")) s += " Short";
    }
    return s;
};

const getQualityLabel = (p: Product) => {
    if (!p || !p.name) return "Standard";
    let label = String(p.name);
    
    if (p.category) {
        const catWords = String(p.category).split(' ');
        catWords.forEach(w => {
            if (w === 'Envelope') return;
            try {
                const reg = new RegExp(w, "gi");
                label = label.replace(reg, '');
            } catch (e) {}
        });
    }
    
    if (p.size) {
        const sizeWords = String(p.size).split(' ');
        sizeWords.forEach(w => {
            if (w.length > 1) {
                try {
                    const escaped = w.replace(/[.*+?^\\$\\{\\}()|[\\]\\\\]/g, '\\\\$&');
                    const reg = new RegExp(escaped, "gi");
                    label = label.replace(reg, '');
                } catch (e) {}
            }
        });
    }
    
    label = label.replace(/Envelope/gi, '');
    label = label.replace(/Top Open/gi, '').replace(/Side Open/gi, '').replace(/Top/gi, '').replace(/Side/gi, '').replace(/Short/gi, '');
    label = label.replace(/\\s+/g, ' ').trim();
    if (label === '' || label === '()') return "Standard";
    return label;
};

const getRemainingStock = (p: Product) => {
    return p.stockFactory || 0;
};
`;

function fixFile(file, isPos) {
    let content = fs.readFileSync(file, 'utf8');

    // Remove broken ones if they exist
    content = content.replace(/const getDisplaySize = \(p: Product\) => \{[\s\S]*?\n\};/g, '');
    content = content.replace(/const getQualityLabel = \(p: Product\) => \{[\s\S]*?return label;\n\s*\};/g, '');
    content = content.replace(/const getRemainingStock = \(p: Product\) => \{[\s\S]*?\n\};/g, '');
    
    // Inject at top
    if (isPos) {
        content = content.replace('const PointOfSale = () => {', 'const PointOfSale = () => {\n' + helpers);
    } else {
        content = content.replace('const FactoryOutbound: React.FC<FactoryOutboundProps> = ({ products, onTransferCreated }) => {', 'const FactoryOutbound: React.FC<FactoryOutboundProps> = ({ products, onTransferCreated }) => {\n' + helpers);
    }

    fs.writeFileSync(file, content);
}

fixFile('components/PointOfSale.tsx', true);
fixFile('components/FactoryOutbound.tsx', false);
console.log("Done fixing");

