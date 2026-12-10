import fs from 'fs';
let out = fs.readFileSync('components/FactoryOutbound.tsx', 'utf8');

out = out.replace(/const getQualityLabel = \(p: Product\) => \{[\s\S]*?return label\.trim\(\) \|\| 'Standard';\n  \};/, `const getQualityLabel = (p: Product) => {
      if (!p || !p.name) return "Standard";
      let label = p.name;
      
      if (p.category) {
          const catWords = p.category.split(' ');
          catWords.forEach(w => {
              if (w === 'Envelope') return;
              const reg = new RegExp(w, "gi");
              label = label.replace(reg, '');
          });
          label = label.replace(/Envelope/gi, '');
      }
      
      if (p.size) {
          const sreg = new RegExp(p.size, "gi");
          label = label.replace(sreg, '');
      }
      
      if (p.variantColor) {
          const creg = new RegExp(p.variantColor, "gi");
          label = label.replace(creg, '');
      }

      label = label.replace(/\\s+/g, ' ');
      return label.trim() || 'Standard';
  };`);

fs.writeFileSync('components/FactoryOutbound.tsx', out);
console.log("Safeguards added to FactoryOutbound.");
