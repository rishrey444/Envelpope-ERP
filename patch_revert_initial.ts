import fs from 'fs';
let content = fs.readFileSync('components/FactoryOutbound.tsx', 'utf8');

// Change initial step from CATEGORY back to QUANTITY
content = content.replace(/const \[step, setStep\] = useState<WizardStep>\(WizardStep\.CATEGORY\);/, 'const [step, setStep] = useState<WizardStep>(WizardStep.QUANTITY);');

// And in addItemDirectly, change reset back to QUANTITY
content = content.replace(/setStep\(WizardStep\.CATEGORY\);\n      setSelectedCategory\(null\);/g, 'setStep(WizardStep.QUANTITY);\n      setSelectedCategory(null);');

fs.writeFileSync('components/FactoryOutbound.tsx', content);
console.log("Reverted initial step in FactoryOutbound.");
