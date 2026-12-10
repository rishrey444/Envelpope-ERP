import fs from 'fs';
let out = fs.readFileSync('components/FactoryOutbound.tsx', 'utf8');

// Change WizardStep enum
out = out.replace(/enum WizardStep \{[\s\S]*?\}/, `enum WizardStep {
  QUANTITY = 0,
  SIZE = 1,
  QUALITY = 2,
  CATEGORY = 3
}`);

// Change initial step
out = out.replace(/const \[step, setStep\] = useState<WizardStep>\(WizardStep\.CATEGORY\);/, `const [step, setStep] = useState<WizardStep>(WizardStep.QUANTITY);`);

// Update available qualities to not depend on category
out = out.replace(/const availableQualities = useMemo\(\(\) => \{[\s\S]*?\}, \[products, selectedSizeDisplay, selectedCategory\]\);/, `const availableQualities = useMemo(() => {
        if (!selectedSizeDisplay) return [];
        const matching = products.filter(p => p.size === selectedSizeDisplay);
        const unique = new Set(matching.map(p => {
            let label = p.name.replace(p.size, '').replace(p.category, '');
            if (p.variantColor) label = label.replace(p.variantColor, '');
            return label.trim() || 'Standard';
        }));
        return Array.from(unique);
    }, [products, selectedSizeDisplay]);`);

// Add selectedQuality state
out = out.replace(/const \[selectedCategory, setSelectedCategory\] = useState<string \| null>\(null\);/, `const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedQuality, setSelectedQuality] = useState<string | null>(null);`);

// Extract quality label helper if it doesn't exist, we will use it inline

// Fix Handlers
out = out.replace(/const handleCategorySelect = [\s\S]*?setStep\(WizardStep\.SIZE\);\n      setSizeSearch\(''\);\n  \};/, `const handleNumpadNext = () => {
      if (parseInt(qtyInput) > 0) setStep(WizardStep.SIZE);
  };
  
  const handleSizeSelect = (sizeDisplay: string) => {
      setSelectedSizeDisplay(sizeDisplay);
      setStep(WizardStep.QUALITY);
  };
  
  const getQualityLabel = (p: Product) => {
      let label = p.name.replace(p.size, '').replace(p.category, '');
      if (p.variantColor) label = label.replace(p.variantColor, '');
      return label.trim() || 'Standard';
  };
  
  const handleQualitySelect = (qStr: string) => {
      setSelectedQuality(qStr);
      setStep(WizardStep.CATEGORY);
  };`);

// Update handleQualitySelect -> it was used for Product. Change to handleCategorySelect
out = out.replace(/const handleQualitySelect = \(product: Product\) => \{[\s\S]*?setStep\(WizardStep\.QUANTITY\);\n  \};/, `const handleCategorySelect = (cat: string) => {
      setSelectedCategory(cat);
      const matching = products.filter(p => p.size === selectedSizeDisplay && p.category === cat && getQualityLabel(p) === selectedQuality);
      if (matching.length > 0) {
          const product = matching[0];
          setSelectedProduct(product);
          addItemDirectly(product);
      }
  };
  
  const addItemDirectly = (product: Product) => {
      const qty = parseInt(qtyInput);
      if (isNaN(qty) || qty <= 0) return;
      
      const existing = items.find(i => i.productId === product.id);
      if (existing) {
          setItems(items.map(i => i.productId === product.id ? { ...i, quantity: i.quantity + qty } : i));
      } else {
          setItems([...items, { 
              productId: product.id, 
              productName: \`\${qty} pcs \${product.name}\`, 
              quantity: qty 
          }]);
      }
      
      setStep(WizardStep.QUANTITY);
      setSelectedCategory(null);
      setSelectedSizeDisplay(null);
      setSelectedQuality(null);
      setSelectedProduct(null);
      setQtyInput('');
  };`);

// Fix Reset
out = out.replace(/const handleBack = \(\) => \{[\s\S]*?\n  \};/m, `const handleBack = () => {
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
  
out = out.replace(/setStep\(WizardStep\.CATEGORY\);\n      setSelectedCategory\(null\);\n      setSelectedSizeDisplay\(null\);\n      setSelectedProduct\(null\);\n      setQtyInput\(''\);\n      setSizeSearch\(''\);/, `setStep(WizardStep.QUANTITY);
      setSelectedCategory(null);
      setSelectedSizeDisplay(null);
      setSelectedQuality(null);
      setSelectedProduct(null);
      setQtyInput('');
      setSizeSearch('');`);
      
// Ensure CATEGORIES filter works correctly:
// We need availableCategories based on Size and Quality!
out = out.replace(/const CATEGORIES = \[[\s\S]*?\];/, ''); // Remove global CATEGORIES
out = out.replace(/const availableSizes = useMemo\(\(\) => \{/, `const availableCategories = useMemo(() => {
        if (!selectedSizeDisplay || !selectedQuality) return [];
        const matching = products.filter(p => p.size === selectedSizeDisplay && getQualityLabel(p) === selectedQuality);
        return Array.from(new Set(matching.map(p => p.category)));
    }, [products, selectedSizeDisplay, selectedQuality]);
    
    const availableSizes = useMemo(() => {`);
    
out = out.replace(/CATEGORIES\.map/, `availableCategories.map`);

// Render changes
out = out.replace(/\{step === WizardStep\.CATEGORY && "1\. Select Category"\}[\s\S]*?\{step === WizardStep\.QUANTITY && \`4\. Enter Quantity\`\}/, `{step === WizardStep.QUANTITY && "1. Enter Quantity"}
                       {step === WizardStep.SIZE && \`2. Select Size (\${qtyInput} pcs)\`}
                       {step === WizardStep.QUALITY && \`3. Select Quality (\${selectedSizeDisplay})\`}
                       {step === WizardStep.CATEGORY && \`4. Select Category (\${selectedQuality})\`}`);

out = out.replace(/\{step === WizardStep\.CATEGORY && \([\s\S]*?Step 1 of 4<\/div>\n               \)\}/, ``);

// Remove the old Quantity render block, inject new Numpad block at the top
const numpadUI = `{step === WizardStep.QUANTITY && (
                   <div className="flex flex-col h-full max-w-2xl mx-auto justify-center">
                       <div className="bg-white rounded-3xl p-8 shadow-sm border border-gray-200">
                           <div className="text-center mb-8">
                               <div className="text-gray-500 font-bold uppercase mb-2">Quantity (Pieces)</div>
                               <div className="text-6xl font-black text-gray-900 tracking-tight">{qtyInput || '0'}</div>
                           </div>
                           <div className="grid grid-cols-3 gap-4 mb-8">
                               {['1','2','3','4','5','6','7','8','9','0','00','000'].map(num => (
                                   <button key={num} onClick={() => handleNumpadPress(num)} className="bg-gray-100 hover:bg-gray-200 text-gray-900 text-3xl font-black py-6 rounded-2xl active:scale-95 transition-all">{num}</button>
                               ))}
                               <button onClick={() => handleNumpadPress('clear')} className="bg-red-100 hover:bg-red-200 text-red-600 text-xl font-black py-6 rounded-2xl active:scale-95 transition-all">CLR</button>
                               <button onClick={() => handleNumpadPress('backspace')} className="bg-gray-200 hover:bg-gray-300 text-gray-700 text-xl font-black py-6 rounded-2xl active:scale-95 transition-all flex items-center justify-center col-span-2">DEL</button>
                           </div>
                           <button onClick={handleNumpadNext} disabled={!qtyInput || parseInt(qtyInput) === 0} className="w-full bg-blue-600 hover:bg-blue-700 text-white text-2xl font-black py-6 rounded-2xl shadow-lg active:scale-95 transition-all disabled:opacity-50">
                               Next Step
                           </button>
                       </div>
                   </div>
               )}`;
out = out.replace(/\{step === WizardStep\.QUANTITY && selectedProduct && \([\s\S]*?\}\)/, numpadUI);

// Replace QUALITY UI
const qualityUI = `{step === WizardStep.QUALITY && (
                   <div className="grid grid-cols-2 lg:grid-cols-3 gap-6">
                       {availableQualities.map((qStr, idx) => (
                           <button
                             key={idx}
                             onClick={() => handleQualitySelect(qStr as string)}
                             className="bg-white border-b-8 border-gray-300 p-8 rounded-3xl shadow-lg transform transition-all active:scale-95 active:border-b-0 active:translate-y-2 flex flex-col items-center justify-center min-h-[160px] hover:border-blue-400"
                           >
                               <div className="text-2xl font-black text-center text-gray-900 leading-tight mb-2">{qStr}</div>
                           </button>
                       ))}
                   </div>
               )}`;
out = out.replace(/\{step === WizardStep\.QUALITY && \([\s\S]*?\}\)/, qualityUI);

fs.writeFileSync('components/FactoryOutbound.tsx', out);
console.log("FactoryOutbound updated.");
