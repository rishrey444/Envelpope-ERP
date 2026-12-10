import fs from 'fs';

for (const file of ['components/FactoryOutbound.tsx', 'components/PointOfSale.tsx']) {
    let content = fs.readFileSync(file, 'utf8');

    // Fix getDisplaySize
    content = content.replace(/const getDisplaySize = \(p: Product\) => \{([\s\S]*?)\};/, 
`const getDisplaySize = (p: Product) => {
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
};`);

    fs.writeFileSync(file, content);
}
console.log("Fixed getDisplaySize");
