import fs from 'fs';

let content = fs.readFileSync('components/FactoryOutbound.tsx', 'utf8');

const oldStr = `               {step === WizardStep.CATEGORY && (
                   <div className="grid grid-cols-2 gap-6 h-full content-start">
                       {availableCategories.map(cat => {
                           const safeCat = String(cat || 'Unknown');
                           const isNull = safeCat === 'null' || safeCat === 'Unknown';
                           const displayCat = isNull ? 'Unknown' : safeCat.replace(' Envelope', '');
                           
                           return (
                           <button
                             key={safeCat}
                             onClick={() => handleCategorySelect(safeCat)}
                             className={\`\${CATEGORY_COLORS[safeCat] || 'bg-gray-100 text-gray-900 border-gray-300'} border-b-8 p-8 rounded-3xl shadow-lg transform transition-all active:scale-95 active:border-b-0 active:translate-y-2 flex flex-col items-center justify-center min-h-[180px]\`}
                           >
                               <span className="text-2xl lg:text-3xl font-black uppercase text-center leading-tight">
                                   {displayCat}
                               </span>
                               <span className="text-lg opacity-70 font-bold mt-2">Envelope</span>
                           </button>
                           )
                       })}
                       </div>
                       
                       {filteredSizes.length === 0 ? (`;

const newStr = `               {step === WizardStep.CATEGORY && (
                   <div className="grid grid-cols-2 gap-6 h-full content-start">
                       {availableCategories.map(cat => {
                           const safeCat = String(cat || 'Unknown');
                           const isNull = safeCat === 'null' || safeCat === 'Unknown';
                           const displayCat = isNull ? 'Unknown' : safeCat.replace(' Envelope', '');
                           
                           return (
                           <button
                             key={safeCat}
                             onClick={() => handleCategorySelect(safeCat)}
                             className={\`\${CATEGORY_COLORS[safeCat] || 'bg-gray-100 text-gray-900 border-gray-300'} border-b-8 p-8 rounded-3xl shadow-lg transform transition-all active:scale-95 active:border-b-0 active:translate-y-2 flex flex-col items-center justify-center min-h-[180px]\`}
                           >
                               <span className="text-2xl lg:text-3xl font-black uppercase text-center leading-tight">
                                   {displayCat}
                               </span>
                               <span className="text-lg opacity-70 font-bold mt-2">Envelope</span>
                           </button>
                           )
                       })}
                   </div>
               )}

               {/* STEP 2: SIZES */}
               {step === WizardStep.SIZE && (
                   <div className="flex flex-col h-full">
                       <div className="mb-6 relative">
                           <Search size={32} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                           <input 
                             type="text" 
                             placeholder="Search Size..." 
                             className="w-full pl-16 pr-6 py-6 text-2xl font-bold rounded-2xl border-2 border-gray-300 bg-gray-900 text-white placeholder-gray-400 focus:border-blue-500 outline-none shadow-sm"
                             value={sizeSearch}
                             onChange={(e) => setSizeSearch(e.target.value)}
                           />
                           {sizeSearch && (
                               <button onClick={() => setSizeSearch('')} className="absolute right-4 top-1/2 -translate-y-1/2 p-2 bg-gray-200 rounded-full">
                                   <X size={24} />
                               </button>
                           )}
                       </div>
                       
                       {filteredSizes.length === 0 ? (`;

content = content.replace(oldStr, newStr);
fs.writeFileSync('components/FactoryOutbound.tsx', content);
console.log("Restored lost SIZE step UI");
