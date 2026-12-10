import fs from 'fs';

let content = fs.readFileSync('components/FactoryOutbound.tsx', 'utf8');

// replace the getRemainingStock(p) > 0 checks in the filters
content = content.replace(/products\.filter\(p => getRemainingStock\(p\) > 0\)/g, 'products');
content = content.replace(/&& getRemainingStock\(p\) > 0/g, '');
content = content.replace(/&& \n                 getRemainingStock\(p\) > 0/g, '');

fs.writeFileSync('components/FactoryOutbound.tsx', content);
console.log("Stock filters removed from FactoryOutbound hooks.");
