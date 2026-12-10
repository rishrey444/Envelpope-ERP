import fs from 'fs';
let pos = fs.readFileSync('components/PointOfSale.tsx', 'utf8');

// Change the initial step to QUANTITY
pos = pos.replace(/const \[step, setStep\] = useState<WizardStep>\(WizardStep\.SIZE\);/, `const [step, setStep] = useState<WizardStep>(WizardStep.QUANTITY);`);

// Update the reset back logic
pos = pos.replace(/const resetToStart = \(\) => \{[\s\S]*?\};/, `const resetToStart = () => {
        setStep(WizardStep.QUANTITY);
        setSelectedCategory(null);
        setSelectedSizeDisplay(null);
        setSelectedColor(null);
        setSelectedQuality(null);
        setSelectedProduct(null);
        setQtyInput('');
    };`);

// Update handleBack
pos = pos.replace(/const handleBack = \(\) => \{[\s\S]*?else if \(step === WizardStep\.SIZE\) \{[\s\S]*?\}\n    \};/, `const handleBack = () => {
        if (step === WizardStep.QUANTITY) {
            if (mode === 'RETAIL') setStage(POSStage.CUSTOMER_SELECT);
            else setStage(POSStage.MODE_SELECT);
        }
        else if (step === WizardStep.SIZE) { setStep(WizardStep.QUANTITY); }
        else if (step === WizardStep.QUALITY) { setStep(WizardStep.SIZE); setSelectedSizeDisplay(null); }
        else if (step === WizardStep.CATEGORY) { setStep(WizardStep.QUALITY); setSelectedQuality(null); }
        else if (step === WizardStep.COLOUR) { setStep(WizardStep.CATEGORY); setSelectedCategory(null); }
    };`);

// Update step titles
pos = pos.replace(/\{step === WizardStep\.SIZE && '1\. Select Size'\}[\s\S]*?\{step === WizardStep\.QUANTITY && 'Enter Quantity'\}/, `{step === WizardStep.QUANTITY && '1. Enter Quantity'}
                            {step === WizardStep.SIZE && \`2. Select Size (\${qtyInput} pcs)\`}
                            {step === WizardStep.QUALITY && \`3. Select Quality (\${selectedSizeDisplay})\`}
                            {step === WizardStep.CATEGORY && \`4. Select Category (\${selectedQuality})\`}
                            {step === WizardStep.COLOUR && \`5. Select Colour (\${selectedCategory})\`}`);

// Replace the QUANTITY step UI to be just the numpad, not the "Selling: product" view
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
                                    <button onClick={() => handleNumpadPress('backspace')} className="bg-gray-200 hover:bg-gray-300 text-gray-700 text-xl font-black py-6 rounded-2xl active:scale-95 transition-all flex items-center justify-center col-span-2"><ChevronLeft size={28}/> DEL</button>
                                </div>
                                <button onClick={handleNumpadNext} disabled={!qtyInput || parseInt(qtyInput) === 0} className="w-full bg-blue-600 hover:bg-blue-700 text-white text-2xl font-black py-6 rounded-2xl shadow-lg active:scale-95 transition-all disabled:opacity-50 flex items-center justify-center gap-2">
                                    Next Step <ArrowRight size={28}/>
                                </button>
                            </div>
                        </div>
                    )}`;

pos = pos.replace(/\{step === WizardStep\.QUANTITY && selectedProduct && \([\s\S]*?\}\)/, numpadUI);

// Replace QUALITY UI to map over string qualities instead of products
const qualityUI = `{step === WizardStep.QUALITY && (
                        <div className="grid grid-cols-2 lg:grid-cols-3 gap-6 h-full content-start">
                            {availableQualities.map((qStr, idx) => (
                                <button key={idx} onClick={() => handleQualitySelect(qStr as string)} className="bg-white border-b-8 border-gray-300 p-8 rounded-3xl shadow-lg transform transition-all active:scale-95 active:border-b-0 active:translate-y-2 flex flex-col items-center justify-center min-h-[160px] hover:border-blue-400">
                                    <div className="text-2xl font-black text-center text-gray-900 leading-tight mb-2">{qStr}</div>
                                </button>
                            ))}
                        </div>
                    )}`;

pos = pos.replace(/\{step === WizardStep\.QUALITY && \([\s\S]*?\}\)/, qualityUI);

// Reorder rendering: QUANTITY -> SIZE -> QUALITY -> CATEGORY -> COLOUR
// They are rendered sequentially via step check anyway, so order in JSX doesn't matter too much, but I'll make sure they don't crash.

fs.writeFileSync('components/PointOfSale.tsx', pos);
console.log("PointOfSale UI updated.");
