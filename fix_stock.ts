import fs from 'fs';

let content = fs.readFileSync('components/FactoryOutbound.tsx', 'utf8');
content = content.replace(/p\.stockFactory/g, 'p.current_stock_factory');
fs.writeFileSync('components/FactoryOutbound.tsx', content);

let contentPos = fs.readFileSync('components/PointOfSale.tsx', 'utf8');
contentPos = contentPos.replace(/p\.stockFactory/g, 'p.current_stock_office');
fs.writeFileSync('components/PointOfSale.tsx', contentPos);

console.log("Fixed stock variable references");
