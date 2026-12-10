import fs from 'fs';
let content = fs.readFileSync('components/PointOfSale.tsx', 'utf8');

const newFunc = `  const getQualityLabel = (p: Product) => {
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
                      const escaped = w.replace(/[.*+?^\${}()|[\\]\\\\]/g, '\\\\$&');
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
  };`;

content = content.replace(/const getQualityLabel = \(p: Product\) => \{[\s\S]*?return label\.trim\(\) \|\| "Standard";\n    \};/, newFunc);

fs.writeFileSync('components/PointOfSale.tsx', content);
console.log("Fixed PointOfSale getQualityLabel");
