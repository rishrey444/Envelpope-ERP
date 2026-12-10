import fs from 'fs';

let content = fs.readFileSync('components/FactoryOutbound.tsx', 'utf8');

const regex = /\{availableCategories\.map\(cat => \([\s\S]*?<button[\s\S]*?key=\{cat\}[\s\S]*?onClick=\{\(\) => handleCategorySelect\(cat\)\}[\s\S]*?className=\{`\$\{CATEGORY_COLORS\[cat\]\}[\s\S]*?\{cat\.replace\(' Envelope', ''\)\}[\s\S]*?<\/span>[\s\S]*?<\/button>\s*\)\}/;

const safeRender = `{availableCategories.map(cat => {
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
                       })}`;

if (content.match(regex)) {
    content = content.replace(regex, safeRender);
    fs.writeFileSync('components/FactoryOutbound.tsx', content);
    console.log("Fixed availableCategories.map in FactoryOutbound");
} else {
    console.log("Could not find regex match!");
}

