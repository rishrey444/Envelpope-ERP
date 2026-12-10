import fs from 'fs';
let content = fs.readFileSync('components/PointOfSale.tsx', 'utf8');
content = content.replace(/\\n\\n/g, '\n\n');
fs.writeFileSync('components/PointOfSale.tsx', content);
