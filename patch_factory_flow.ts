import fs from 'fs';
let content = fs.readFileSync('components/FactoryOutbound.tsx', 'utf8');

// 1. Initial State
content = content.replace(/const \[step, setStep\] = useState<WizardStep>\(WizardStep\.QUANTITY\);/, 'const [step, setStep] = useState<WizardStep>(WizardStep.CATEGORY);');

// 2. handleCategorySelect
content = content.replace(/const handleCategorySelect = \(cat: string\) => \{[\s\S]*?\};/, 
`const handleCategorySelect = (cat: string) => {
      setSelectedCategory(cat);
      setStep(WizardStep.SIZE);
  };`);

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
      // Now we have Category, Size, Quality. Let's find the product.
      const matching = products.filter(p => getDisplaySize(p) === selectedSizeDisplay && p.category === selectedCategory && getQualityLabel(p) === qStr);
      if (matching.length > 0) {
          setSelectedProduct(matching[0]);
          setStep(WizardStep.QUANTITY);
      } else {
          alert("Product not found!");
      }
  };`);

// 5. handleAddItem (Reset to CATEGORY)
content = content.replace(/setStep\(WizardStep\.QUANTITY\);\n      setSelectedCategory\(null\);/g, 'setStep(WizardStep.CATEGORY);\n      setSelectedCategory(null);');

// 6. Headers
content = content.replace(/\{step === WizardStep\.QUANTITY && "1\. Enter Quantity"\}/, '{step === WizardStep.CATEGORY && "1. Select Category"}');
content = content.replace(/\{step === WizardStep\.SIZE && `2\. Select Size \(\$\{qtyInput\} pcs\)`\}/, '{step === WizardStep.SIZE && `2. Select Size (${selectedCategory})`}');
content = content.replace(/\{step === WizardStep\.QUALITY && `3\. Select Quality \(\$\{selectedSizeDisplay\}\)`\}/, '{step === WizardStep.QUALITY && `3. Select Quality (${selectedSizeDisplay})`}');
content = content.replace(/\{step === WizardStep\.CATEGORY && `4\. Select Category \(\$\{selectedQuality\}\)`\}/, '{step === WizardStep.QUANTITY && `4. Enter Quantity (${selectedQuality})`}');

// 7. handleBack
content = content.replace(/const handleBack = \(\) => \{[\s\S]*?\};/, 
`const handleBack = () => {
      if (step === WizardStep.SIZE) {
          setStep(WizardStep.CATEGORY);
          setSelectedCategory(null);
      } else if (step === WizardStep.QUALITY) {
          setStep(WizardStep.SIZE);
          setSelectedSizeDisplay(null);
      } else if (step === WizardStep.QUANTITY) {
          setStep(WizardStep.QUALITY);
          setSelectedQuality(null);
          setSelectedProduct(null);
      }
  };`);

// 8. Fix dependencies of availableSizes, availableQualities, availableCategories
// Categories depends on nothing
content = content.replace(/const availableCategories = useMemo[\s\S]*?\}, \[.*?\]\);/,
`const availableCategories = useMemo(() => {
        return Array.from(new Set(products.filter(p => getRemainingStock(p) > 0).map(p => p.category)));
    }, [products, items]);`);

// Sizes depends on Category
content = content.replace(/const availableSizes = useMemo[\s\S]*?\}, \[.*?\]\);/,
`const availableSizes = useMemo(() => {
    if (!selectedCategory) return [];
    const matching = products.filter(p => p.category === selectedCategory && getRemainingStock(p) > 0);
    return Array.from(new Set(matching.map(p => getDisplaySize(p)))).sort((a, b) => {
        const numA = parseFloat(a) || 0;
        const numB = parseFloat(b) || 0;
        return numA - numB;
    });
}, [products, selectedCategory, items]);`);

// Qualities depends on Size and Category
content = content.replace(/const availableQualities = useMemo[\s\S]*?\}, \[.*?\]\);/,
`const availableQualities = useMemo(() => {
      if (!selectedSizeDisplay || !selectedCategory) return [];
      const matching = products.filter(p => p.category === selectedCategory && getDisplaySize(p) === selectedSizeDisplay && getRemainingStock(p) > 0);
      return Array.from(new Set(matching.map(p => getQualityLabel(p))));
  }, [products, selectedCategory, selectedSizeDisplay, items]);`);

fs.writeFileSync('components/FactoryOutbound.tsx', content);
console.log("Flow fixed in FactoryOutbound.");
