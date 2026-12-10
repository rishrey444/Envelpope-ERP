import fs from 'fs';

let content = fs.readFileSync('components/Dashboard.tsx', 'utf8');

content = content.replace(/Low Stock Alerts \(< 5000 pcs\)/g, 'Office Inventory Status');
content = content.replace(/return products\.filter\(p => p\.current_stock_office < 5000\)/g, 'return products');

fs.writeFileSync('components/Dashboard.tsx', content);
console.log("Patched dashboard filter!");
