import fs from 'fs';

let content = fs.readFileSync('components/FactoryOutbound.tsx', 'utf8');

// 1. Initial State
content = content.replace(/useState<WizardStep>\(WizardStep\.CATEGORY\)/, 'useState<WizardStep>(WizardStep.QUANTITY)');

// 2. handleNumpadNext
content = content.replace(/if \(parseInt\(qtyInput\) > 0\) setStep\(WizardStep\.SIZE\);/, 'if (parseInt(qtyInput) > 0) setStep(WizardStep.SIZE);');

// 3. handleSizeSelect
content = content.replace(/const handleSizeSelect = \(sizeDisplay: string\) => \{[\s\S]*?\};/, 
`const handleSizeSelect = (sizeDisplay: string) => {
    setSelectedSizeDisplay(sizeDisplay);
    setStep(WizardStep.QUALITY);
};`);

// 4. handleQualitySelect
content = content.replace(/const handleQualitySelect = \(qStr: string\) => \{[\s\S]*?\};/, 
`const handleQualitySelect = (qStr: string) => {
    setSelectedQuality(qStr);
    setStep(WizardStep.CATEGORY);
};`);

// 5. handleCategorySelect
content = content.replace(/const handleCategorySelect = \(cat: string\) => \{[\s\S]*?\};/, 
`const handleCategorySelect = (cat: string) => {
    setSelectedCategory(cat);
    const matching = products.filter(p => getDisplaySize(p) === selectedSizeDisplay && p.category === cat && getQualityLabel(p) === selectedQuality);
    if (matching.length > 0) {
        setSelectedProduct(matching[0]);
        // Immediately add item and reset since we have all data
        const qty = parseInt(qtyInput);
        if (!isNaN(qty) && qty > 0) {
            addItemDirectly(matching[0]);
        }
    }
};`);

// 6. addItemDirectly (reset to QUANTITY instead of CATEGORY)
content = content.replace(/setStep\(WizardStep\.CATEGORY\);/g, 'setStep(WizardStep.QUANTITY);');

// 7. Headers
content = content.replace(/\{step === WizardStep\.CATEGORY && "1\. Select Category"\}/, '{step === WizardStep.QUANTITY && "1. Enter Quantity"}');
content = content.replace(/\{step === WizardStep\.SIZE && `2\. Select Size \(\$\{selectedCategory\}\)`\}/, '{step === WizardStep.SIZE && `2. Select Size (${qtyInput} pcs)`}');
content = content.replace(/\{step === WizardStep\.QUALITY && `3\. Select Quality \(\$\{selectedSizeDisplay\}\)`\}/, '{step === WizardStep.QUALITY && `3. Select Quality (${selectedSizeDisplay})`}');
content = content.replace(/\{step === WizardStep\.QUANTITY && `4\. Enter Quantity \(\$\{selectedQuality\}\)`\}/, '{step === WizardStep.CATEGORY && `4. Select Category (${selectedQuality})`}');

// 8. handleBack
content = content.replace(/const handleBack = \(\) => \{[\s\S]*?\};/, 
`const handleBack = () => {
    if (step === WizardStep.SIZE) {
        setStep(WizardStep.QUANTITY);
    } else if (step === WizardStep.QUALITY) {
        setStep(WizardStep.SIZE);
        setSelectedSizeDisplay(null);
    } else if (step === WizardStep.CATEGORY) {
        setStep(WizardStep.QUALITY);
        setSelectedQuality(null);
    }
};`);

// 9. Fix dependent memos
// availableSizes (depends on NOTHING except stock)
content = content.replace(/const availableSizes = useMemo[\s\S]*?\}, \[.*?\]\);/,
`const availableSizes = useMemo(() => {
    const matching = products.filter(p => getRemainingStock(p) > 0);
    return Array.from(new Set(matching.map(p => getDisplaySize(p)))).sort((a, b) => {
        const numA = parseFloat(a) || 0;
        const numB = parseFloat(b) || 0;
        return numA - numB;
    });
}, [products, items]);`);

// availableQualities (depends on Size)
content = content.replace(/const availableQualities = useMemo[\s\S]*?\}, \[.*?\]\);/,
`const availableQualities = useMemo(() => {
    if (!selectedSizeDisplay) return [];
    const matching = products.filter(p => getDisplaySize(p) === selectedSizeDisplay && getRemainingStock(p) > 0);
    return Array.from(new Set(matching.map(p => getQualityLabel(p))));
}, [products, selectedSizeDisplay, items]);`);

// availableCategories (depends on Size + Quality)
content = content.replace(/const availableCategories = useMemo[\s\S]*?\}, \[.*?\]\);/,
`const availableCategories = useMemo(() => {
    if (!selectedSizeDisplay || !selectedQuality) return [];
    const matching = products.filter(p => getDisplaySize(p) === selectedSizeDisplay && getQualityLabel(p) === selectedQuality && getRemainingStock(p) > 0);
    return Array.from(new Set(matching.map(p => p.category)));
}, [products, selectedSizeDisplay, selectedQuality, items]);`);

// Make sure QUANTITY section is not wrapped in `&& selectedProduct` since selectedProduct is unknown at step 1.
// Change `{step === WizardStep.QUANTITY && selectedProduct && (` to `{step === WizardStep.QUANTITY && (`
content = content.replace(/\{step === WizardStep\.QUANTITY && selectedProduct && \(/, '{step === WizardStep.QUANTITY && (');
// And remove the "Adding Item: {selectedProduct.name}" banner from the Numpad, just show the numpad.
// The easiest way is to use regex to carefully adjust the QUANTITY render block.

fs.writeFileSync('components/FactoryOutbound.tsx', content);
console.log("Re-ordered FactoryOutbound successfully.");
