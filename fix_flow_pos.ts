import fs from 'fs';
let content = fs.readFileSync('components/PointOfSale.tsx', 'utf8');

// 1. Update Enum
content = content.replace(/enum WizardStep \{[\s\S]*?\}/, 
`enum WizardStep {
    CATEGORY = 0,
    QUALITY = 1,
    SIZE = 2,
    COLOUR = 3,
    QUANTITY = 4
}`);

// 2. Initial State
content = content.replace(/useState<WizardStep>\(WizardStep.QUANTITY\)/, 'useState<WizardStep>(WizardStep.CATEGORY)');

// 3. Selection Handlers
content = content.replace(/const handleCategorySelect = \(cat: string\) => \{[\s\S]*?\};/, 
`const handleCategorySelect = (cat: string) => {
    setSelectedCategory(cat);
    setStep(WizardStep.QUALITY);
};`);

content = content.replace(/const handleQualitySelect = \(qualityStr: string\) => \{[\s\S]*?\};/, 
`const handleQualitySelect = (qualityStr: string) => {
    setSelectedQuality(qualityStr);
    setStep(WizardStep.SIZE);
};`);

content = content.replace(/const handleSizeSelect = \(sizeDisplay: string\) => \{[\s\S]*?\};/, 
`const handleSizeSelect = (sizeDisplay: string) => {
    setSelectedSizeDisplay(sizeDisplay);
    const matching = products.filter(p => p.category === selectedCategory && getQualityLabel(p) === selectedQuality && getDisplaySize(p) === sizeDisplay);
    
    // Check if colour is needed
    if (selectedCategory === 'Colour Envelope') {
        setStep(WizardStep.COLOUR);
    } else {
        if (matching.length > 0) {
            setSelectedProduct(matching[0]);
            setStep(WizardStep.QUANTITY);
        }
    }
};`);

content = content.replace(/const handleColorSelect = \(color: string\) => \{[\s\S]*?\};/,
`const handleColorSelect = (color: string) => {
    setSelectedColor(color);
    const matching = products.filter(p => p.category === selectedCategory && getQualityLabel(p) === selectedQuality && getDisplaySize(p) === selectedSizeDisplay && p.variantColor === color);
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
    addToCartDirectly(selectedProduct);
};`);

// addToCartDirectly resets to CATEGORY
content = content.replace(/setStep\(WizardStep.QUANTITY\);/g, 'setStep(WizardStep.CATEGORY);');
// In resetToStart
content = content.replace(/const resetToStart = \(\) => \{\n        setStep\(WizardStep\.CATEGORY\);/, 'const resetToStart = () => {\n        setStep(WizardStep.CATEGORY);');

// 4. Back Handler
content = content.replace(/const handleBack = \(\) => \{[\s\S]*?\};/,
`const handleBack = () => {
    if (step === WizardStep.QUANTITY) {
        if (selectedCategory === 'Colour Envelope') setStep(WizardStep.COLOUR);
        else setStep(WizardStep.SIZE);
    } else if (step === WizardStep.COLOUR) {
        setStep(WizardStep.SIZE);
        setSelectedColor(null);
    } else if (step === WizardStep.SIZE) {
        setStep(WizardStep.QUALITY);
        setSelectedSizeDisplay(null);
    } else if (step === WizardStep.QUALITY) {
        setStep(WizardStep.CATEGORY);
        setSelectedQuality(null);
    }
};`);

// 5. Memos
// Categories (All)
content = content.replace(/const availableCategories = useMemo[\s\S]*?\}, \[.*?\]\);/,
`const availableCategories = useMemo(() => {
    return Array.from(new Set(products.map(p => p.category)));
}, [products]);`);

// Qualities (depend on Category)
content = content.replace(/const availableQualities = useMemo[\s\S]*?\}, \[.*?\]\);/,
`const availableQualities = useMemo(() => {
    if (!selectedCategory) return [];
    const matching = products.filter(p => p.category === selectedCategory);
    return Array.from(new Set(matching.map(p => getQualityLabel(p))));
}, [products, selectedCategory]);`);

// Sizes (depend on Category + Quality)
content = content.replace(/const availableSizes = useMemo[\s\S]*?\}, \[.*?\]\);/,
`const availableSizes = useMemo(() => {
    if (!selectedCategory || !selectedQuality) return [];
    const matching = products.filter(p => p.category === selectedCategory && getQualityLabel(p) === selectedQuality);
    return Array.from(new Set(matching.map(p => getDisplaySize(p)))).sort((a, b) => {
        const numA = parseFloat(a) || 0;
        const numB = parseFloat(b) || 0;
        return numA - numB;
    });
}, [products, selectedCategory, selectedQuality]);`);

// Filtered sizes needs to exist
content = content.replace(/const filteredSizes = useMemo[\s\S]*?\}, \[.*?\]\);/,
`const filteredSizes = useMemo(() => {
    if (!sizeSearch) return availableSizes;
    return availableSizes.filter(s => s.toLowerCase().includes(sizeSearch.toLowerCase()));
}, [availableSizes, sizeSearch]);`);


// Colors (depend on Category + Quality + Size)
content = content.replace(/const availableColors = useMemo[\s\S]*?\}, \[.*?\]\);/,
`const availableColors = useMemo(() => {
    if (!selectedCategory || !selectedQuality || !selectedSizeDisplay) return [];
    const matching = products.filter(p => p.category === selectedCategory && getQualityLabel(p) === selectedQuality && getDisplaySize(p) === selectedSizeDisplay && p.variantColor);
    return Array.from(new Set(matching.map(p => p.variantColor as string)));
}, [products, selectedCategory, selectedQuality, selectedSizeDisplay]);`);

// Headers
content = content.replace(/<h2 className="text-2xl font-black text-gray-800 uppercase tracking-wide">[\s\S]*?<\/h2>/,
`<h2 className="text-2xl font-black text-gray-800 uppercase tracking-wide">
    {step === WizardStep.CATEGORY && '1. Select Category'}
    {step === WizardStep.QUALITY && \`2. Select Quality (\${selectedCategory})\`}
    {step === WizardStep.SIZE && \`3. Select Size (\${selectedQuality})\`}
    {step === WizardStep.COLOUR && \`4. Select Colour (\${selectedSizeDisplay})\`}
    {step === WizardStep.QUANTITY && '5. Enter Quantity'}
</h2>`);

content = content.replace(/\{step > WizardStep\.QUANTITY && \(/, '{step > WizardStep.CATEGORY && (');
content = content.replace(/\{step === WizardStep\.QUANTITY && \(\n.*?<button onClick=\{resetToStart\}/, '{step === WizardStep.CATEGORY && (\n                        <button onClick={resetToStart}');

fs.writeFileSync('components/PointOfSale.tsx', content);
console.log("Refactored PointOfSale");
