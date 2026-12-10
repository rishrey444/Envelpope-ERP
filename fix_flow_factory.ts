import fs from 'fs';
let content = fs.readFileSync('components/FactoryOutbound.tsx', 'utf8');

// 1. Update Enum
content = content.replace(/enum WizardStep \{[\s\S]*?\}/, 
`enum WizardStep {
  CATEGORY = 0,
  QUALITY = 1,
  SIZE = 2,
  QUANTITY = 3
}`);

// 2. Initial State
content = content.replace(/useState<WizardStep>\(WizardStep.QUANTITY\)/, 'useState<WizardStep>(WizardStep.CATEGORY)');

// 3. Selection Handlers
content = content.replace(/const handleCategorySelect = \(cat: string\) => \{[\s\S]*?\};/, 
`const handleCategorySelect = (cat: string) => {
    setSelectedCategory(cat);
    setStep(WizardStep.QUALITY);
};`);

content = content.replace(/const handleQualitySelect = \(qStr: string\) => \{[\s\S]*?\};/, 
`const handleQualitySelect = (qStr: string) => {
    setSelectedQuality(qStr);
    setStep(WizardStep.SIZE);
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

content = content.replace(/const handleNumpadNext = \(\) => \{[\s\S]*?\};/,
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
};`);

// addItemDirectly should reset to CATEGORY
content = content.replace(/setStep\(WizardStep.QUANTITY\);/g, 'setStep(WizardStep.CATEGORY);');

// 4. Back Handler
content = content.replace(/const handleBack = \(\) => \{[\s\S]*?\};/,
`const handleBack = () => {
    if (step === WizardStep.QUANTITY) {
        setStep(WizardStep.SIZE);
    } else if (step === WizardStep.SIZE) {
        setStep(WizardStep.QUALITY);
        setSelectedSizeDisplay(null);
    } else if (step === WizardStep.QUALITY) {
        setStep(WizardStep.CATEGORY);
        setSelectedQuality(null);
    }
};`);

// 5. Memos
// Categories depend on NOTHING except stock
content = content.replace(/const availableCategories = useMemo[\s\S]*?\}, \[.*?\]\);/,
`const availableCategories = useMemo(() => {
    const matching = products.filter(p => getRemainingStock(p) > 0);
    return Array.from(new Set(matching.map(p => p.category)));
}, [products, items]);`);

// Qualities depend on Category
content = content.replace(/const availableQualities = useMemo[\s\S]*?\}, \[.*?\]\);/,
`const availableQualities = useMemo(() => {
    if (!selectedCategory) return [];
    const matching = products.filter(p => p.category === selectedCategory && getRemainingStock(p) > 0);
    return Array.from(new Set(matching.map(p => getQualityLabel(p))));
}, [products, selectedCategory, items]);`);

// Sizes depend on Category + Quality
content = content.replace(/const availableSizes = useMemo[\s\S]*?\}, \[.*?\]\);/,
`const availableSizes = useMemo(() => {
    if (!selectedCategory || !selectedQuality) return [];
    const matching = products.filter(p => p.category === selectedCategory && getQualityLabel(p) === selectedQuality && getRemainingStock(p) > 0);
    return Array.from(new Set(matching.map(p => getDisplaySize(p)))).sort((a, b) => {
        const numA = parseFloat(a) || 0;
        const numB = parseFloat(b) || 0;
        return numA - numB;
    });
}, [products, selectedCategory, selectedQuality, items]);`);

// Headers display
content = content.replace(/<h2 className="text-2xl font-black text-gray-800 uppercase tracking-wide">[\s\S]*?<\/h2>/,
`<h2 className="text-2xl font-black text-gray-800 uppercase tracking-wide">
    {step === WizardStep.CATEGORY && "1. Select Category"}
    {step === WizardStep.QUALITY && \`2. Select Quality (\${selectedCategory})\`}
    {step === WizardStep.SIZE && \`3. Select Size (\${selectedQuality})\`}
    {step === WizardStep.QUANTITY && \`4. Enter Quantity (\${selectedSizeDisplay})\`}
</h2>`);

content = content.replace(/\{step > WizardStep\.QUANTITY && \(/, '{step > WizardStep.CATEGORY && (');
content = content.replace(/\{step === WizardStep\.QUANTITY && \(\n.*?<button onClick=\{resetToStart\}/, '{step === WizardStep.CATEGORY && (\n                       <button onClick={resetToStart}');

fs.writeFileSync('components/FactoryOutbound.tsx', content);
console.log("Refactored FactoryOutbound");
