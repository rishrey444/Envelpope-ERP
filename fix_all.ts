import fs from 'fs';

// --- FACTORY OUTBOUND ---
let content = fs.readFileSync('components/FactoryOutbound.tsx', 'utf8');

content = content.replace(/const handleNumpadNext = \(\) => \{[\s\S]*?addItemDirectly\(selectedProduct\);\n\};/, 
`const handleNumpadNext = () => {
    if (!selectedProduct) return;
    const qty = parseInt(qtyInput);
    if (isNaN(qty) || qty <= 0) return;
    
    const stock = getRemainingStock(selectedProduct);
    if (qty > stock) {
        alert(\`Cannot add \${qty} pieces. Only \${stock} available in stock!\`);
        return;
    }
    
    addItemDirectly(selectedProduct);
    setStep(WizardStep.CATEGORY);
};`);

content = content.replace(/const handleSizeSelect = \(sizeDisplay: string\) => \{[\s\S]*?\};/, 
`const handleSizeSelect = (sizeDisplay: string) => {
    setSelectedSizeDisplay(sizeDisplay);
    const matching = products.filter(p => p.category === selectedCategory && getQualityLabel(p) === selectedQuality && getDisplaySize(p) === sizeDisplay);
    if (matching.length > 0) {
        setSelectedProduct(matching[0]);
        setStep(WizardStep.QUANTITY);
    }
};`);

fs.writeFileSync('components/FactoryOutbound.tsx', content);

// --- POINT OF SALE ---
let pos = fs.readFileSync('components/PointOfSale.tsx', 'utf8');

pos = pos.replace(/const handleColorSelect = \(color: string\) => \{[\s\S]*?\};/, 
`const handleColorSelect = (color: string) => {
    setSelectedColor(color);
    const matching = products.filter(p => p.category === selectedCategory && getQualityLabel(p) === selectedQuality && getDisplaySize(p) === selectedSizeDisplay && p.variantColor === color);
    if (matching.length > 0) {
        setSelectedProduct(matching[0]);
        setStep(WizardStep.QUANTITY);
    }
};`);

pos = pos.replace(/const handleSizeSelect = \(sizeDisplay: string\) => \{[\s\S]*?\};/, 
`const handleSizeSelect = (sizeDisplay: string) => {
    setSelectedSizeDisplay(sizeDisplay);
    const matching = products.filter(p => p.category === selectedCategory && getQualityLabel(p) === selectedQuality && getDisplaySize(p) === sizeDisplay);
    
    if (selectedCategory === 'Colour Envelope') {
        setStep(WizardStep.COLOUR);
    } else {
        if (matching.length > 0) {
            setSelectedProduct(matching[0]);
            setStep(WizardStep.QUANTITY);
        }
    }
};`);

pos = pos.replace(/const handleNumpadNext = \(\) => \{[\s\S]*?\};/, 
`const handleNumpadNext = () => {
    if (!selectedProduct) return;
    const qty = parseInt(qtyInput);
    if (isNaN(qty) || qty <= 0) return;
    
    addToCartDirectly(selectedProduct);
    setStep(WizardStep.CATEGORY);
};`);

fs.writeFileSync('components/PointOfSale.tsx', pos);
console.log("Fixed all handlers");

