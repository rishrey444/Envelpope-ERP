import fs from 'fs';
let content = fs.readFileSync('components/PointOfSale.tsx', 'utf8');

const resetFunc = `
    const resetToStart = () => {
        setStage(POSStage.MODE_SELECT);
        setStep(WizardStep.CATEGORY);
        setSelectedCategory(null);
        setSelectedSizeDisplay(null);
        setSelectedColor(null);
        setSelectedQuality(null);
        setSelectedProduct(null);
        setSelectedCustomer(null);
        setCart([]);
        setQtyInput('');
    };
`;

content = content.replace(/const handleBack = \(\) => \{/, resetFunc + '\n    const handleBack = () => {');
fs.writeFileSync('components/PointOfSale.tsx', content);
