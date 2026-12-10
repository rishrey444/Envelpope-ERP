import fs from 'fs';
let content = fs.readFileSync('components/FactoryOutbound.tsx', 'utf8');

// Change initial step from QUANTITY to CATEGORY (or whatever it was)
content = content.replace(/const \[step, setStep\] = useState<WizardStep>\(WizardStep\.QUANTITY\);/, 'const [step, setStep] = useState<WizardStep>(WizardStep.CATEGORY);');

// And in handleAddItem, change reset to CATEGORY
content = content.replace(/setStep\(WizardStep\.QUANTITY\);[\s\S]*?setSelectedCategory\(null\);/g, 'setStep(WizardStep.CATEGORY);\n      setSelectedCategory(null);');

fs.writeFileSync('components/FactoryOutbound.tsx', content);
console.log("Fixed initial step in FactoryOutbound.");
