import fs from 'fs';
let pos = fs.readFileSync('components/PointOfSale.tsx', 'utf8');

pos = pos.replace(/const getQualityLabel = \(p: Product\) => \{[\s\S]*?\};/, `const getQualityLabel = (p: Product) => {
        if (!p || !p.name) return "Standard";
        let label = p.name;
        if (p.size) label = label.replace(p.size, '');
        if (p.category) label = label.replace(p.category, '');
        if (p.category === 'Colour Envelope' && p.variantColor) {
            label = label.replace(p.variantColor, '');
        }
        return label.trim() || "Standard";
    };`);
    
pos = pos.replace(/const getDisplaySize = \(p: Product\) => \{[\s\S]*?\};/, `const getDisplaySize = (p: Product) => {
        if (!p || !p.size) return "Unknown Size";
        return String(p.size).replace('null', 'Unknown Size');
    };`);

fs.writeFileSync('components/PointOfSale.tsx', pos);
console.log("Safeguards added.");
