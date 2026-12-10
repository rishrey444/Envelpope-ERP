import fs from 'fs';
let content = fs.readFileSync('components/PointOfSale.tsx', 'utf8');

// I'll just write a script that doesn't use `replace` with strings containing $&.
// Instead I'll use a replacer function!

const targetRegex = /const getQualityLabel = \(p: Product\) => \{[\s\S]*?return label\.trim\(\) \|\| "Standard";\n  \};/;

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
                      // Using a safe escaping method
                      const escaped = w.replace(/[.*+?^\\$\\{\\}()|[\\]\\\\]/g, '\\\\$&');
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

// Wait, the file is currently corrupted! I need to just slice it from '  const getQualityLabel = (p: Product) => {'
const startIdx = content.indexOf('  const getQualityLabel = (p: Product) => {');
const endIdx = content.indexOf('  const handleSizeSelect =', startIdx);
const endIdx2 = content.indexOf('  const handleQualitySelect =', startIdx);
const actualEnd = Math.min(
    endIdx > -1 ? endIdx : Infinity,
    endIdx2 > -1 ? endIdx2 : Infinity
);

if (startIdx > -1 && actualEnd !== Infinity) {
    content = content.slice(0, startIdx) + newFunc + '\\n\\n' + content.slice(actualEnd);
} else {
    console.error("Could not find boundaries.");
}

fs.writeFileSync('components/PointOfSale.tsx', content);
console.log("Fixed PointOfSale getQualityLabel again");
