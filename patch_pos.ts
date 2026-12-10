import fs from 'fs';
let pos = fs.readFileSync('components/PointOfSale.tsx', 'utf8');

pos = pos.replace(/const handleNumpadNext = \(\) => \{[\s\S]*?\};/, `const handleNumpadNext = () => {
        const qty = parseInt(qtyInput);
        if (!isNaN(qty) && qty > 0) setStep(WizardStep.SIZE);
    };`);

fs.writeFileSync('components/PointOfSale.tsx', pos);
console.log("Fixed handleNumpadNext.");
