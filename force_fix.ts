import fs from 'fs';

let content = fs.readFileSync('components/FactoryOutbound.tsx', 'utf8');

const startIdx = content.indexOf('  const getQualityLabel = (p: Product) => {');
const endIdx = content.indexOf('  const handleNumpadPress =', startIdx);
const endIdx2 = content.indexOf('  const handleNumpadNext =', startIdx);
const endIdx3 = content.indexOf('  const handleSizeSelect =', startIdx);

const actualEnd = Math.min(
    endIdx > -1 ? endIdx : Infinity, 
    endIdx2 > -1 ? endIdx2 : Infinity,
    endIdx3 > -1 ? endIdx3 : Infinity
);

if (startIdx === -1 || actualEnd === Infinity) {
    console.error("Could not find bounds", startIdx, endIdx, endIdx2, endIdx3);
    process.exit(1);
}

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
  };\n\n`;

content = content.slice(0, startIdx) + newFunc + content.slice(actualEnd);

fs.writeFileSync('components/FactoryOutbound.tsx', content);
console.log("FORCE REPLACED GETQUALITYLABEL!");
