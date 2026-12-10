import fs from 'fs';

let content = fs.readFileSync('components/FactoryOutbound.tsx', 'utf8');

const target = `  const handleCategorySelect = (cat: string) => {
      setSelectedCategory(cat);
      setStep(WizardStep.QUALITY);
  };`;

const replacement = `  const handleCategorySelect = (cat: string) => {
      setSelectedCategory(cat);
      const matchingProducts = products.filter(p => p.category === cat && getRemainingStock(p) > 0);
      const qualities = Array.from(new Set(matchingProducts.map(p => getQualityLabel(p))));
      if (qualities.length === 1) {
          setSelectedQuality(qualities[0]);
          setStep(WizardStep.SIZE);
      } else {
          setStep(WizardStep.QUALITY);
      }
  };`;

content = content.replace(target, replacement);
fs.writeFileSync('components/FactoryOutbound.tsx', content);

let content2 = fs.readFileSync('components/PointOfSale.tsx', 'utf8');
const target2 = `  const handleCategorySelect = (cat: string) => {
      setSelectedCategory(cat);
      setStep(WizardStep.QUALITY);
  };`;

const replacement2 = `  const handleCategorySelect = (cat: string) => {
      setSelectedCategory(cat);
      const matchingProducts = products.filter(p => p.category === cat);
      const qualities = Array.from(new Set(matchingProducts.map(p => getQualityLabel(p))));
      if (qualities.length === 1) {
          setSelectedQuality(qualities[0]);
          setStep(WizardStep.SIZE);
      } else {
          setStep(WizardStep.QUALITY);
      }
  };`;

content2 = content2.replace(target2, replacement2);
fs.writeFileSync('components/PointOfSale.tsx', content2);
console.log("Patched category select!");
