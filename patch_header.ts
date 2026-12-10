import fs from 'fs';

let pos = fs.readFileSync('components/PointOfSale.tsx', 'utf8');
pos = pos.replace(/step > WizardStep.CATEGORY/g, 'step > WizardStep.QUANTITY');
pos = pos.replace(/step === WizardStep.CATEGORY/g, 'step === WizardStep.QUANTITY');
// But wait! There is a rendering block `{step === WizardStep.CATEGORY && (` - I don't want to replace that!
