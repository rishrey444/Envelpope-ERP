import fs from 'fs';
let content = fs.readFileSync('components/FactoryOutbound.tsx', 'utf8');

// In addItemDirectly, add an alert if stock is exceeded
content = content.replace(/const qty = parseInt\(qtyInput\);\n      if \(isNaN\(qty\) \|\| qty <= 0\) return;/, 
`const qty = parseInt(qtyInput);
      if (isNaN(qty) || qty <= 0) return;
      
      const stock = getRemainingStock(product);
      if (qty > stock) {
          alert(\`Cannot add \${qty} pieces. Only \${stock} available in stock!\`);
          return;
      }`);

fs.writeFileSync('components/FactoryOutbound.tsx', content);
