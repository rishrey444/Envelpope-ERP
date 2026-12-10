import fs from 'fs';

let content = fs.readFileSync('components/FactoryOutbound.tsx', 'utf8');

// Replace the buggy getQualityLabel in FactoryOutbound
const newFunc = `const getQualityLabel = (p: Product) => {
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
            if (!w) return;
            try {
                const reg = new RegExp(w.replace(/[.*+?^\${}()|[\\]\\\\]/g, '\\\\$&'), "gi");
                label = label.replace(reg, '');
            } catch (e) {}
        });
    }
    
    label = label.replace(/Envelope/gi, '');
    return label.trim() || "Standard";
};`;

content = content.replace(/const getQualityLabel = \(p: Product\) => \{[\s\S]*?return label\.trim\(\) \|\| "Standard";\n  \};/, newFunc);
fs.writeFileSync('components/FactoryOutbound.tsx', content);
console.log("Fixed getQualityLabel in FactoryOutbound");

