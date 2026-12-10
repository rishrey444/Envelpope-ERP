import fs from 'fs';

let content = fs.readFileSync('components/FactoryOutbound.tsx', 'utf8');

const target = `  const getQualityLabel = (p: Product) => {
      // Logic: Start with Name, Remove Category, Remove Size. Result is Quality.
      let label = String(p.name);
      
      // Remove Category
      const catWords = p.category.split(' ');
      catWords.forEach(w => {
          if (w === 'Envelope') return; // handle separately
          const reg = new RegExp(w, "gi");
          label = label.replace(reg, '');
      });
      
      // Remove Size
      const sizeWords = p.size.split(' ');
      sizeWords.forEach(w => {
           if (w.length > 1) { // avoid removing 'x'
             const reg = new RegExp(w, "gi");
             label = label.replace(reg, '');
           }
      });
      
      // Cleanup
      label = label.replace(/Envelope/gi, '');
      label = label.replace(/Top Open/gi, '').replace(/Side Open/gi, '').replace(/Top/gi, '').replace(/Side/gi, '').replace(/Short/gi, '');
      label = label.replace(/\\s+/g, ' ').trim(); // remove double spaces
      if (label === '' || label === '()') return "Standard";
      return label;
  };`;

const replacement = `  const getQualityLabel = (p: Product) => {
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

content = content.replace(target, replacement);

fs.writeFileSync('components/FactoryOutbound.tsx', content);
console.log("Rewrote getQualityLabel!");

