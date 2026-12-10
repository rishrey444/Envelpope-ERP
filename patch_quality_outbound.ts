import fs from 'fs';

let content = fs.readFileSync('components/FactoryOutbound.tsx', 'utf8');

// The render block for QUALITY is trying to use p as a Product, but availableQualities is an array of strings.
// Let's replace the availableQualities map loop to match PointOfSale.tsx style, which is just a string label.

content = content.replace(/\{availableQualities\.map\(p => \([\s\S]*?<\/button>\n                       \)\)\}/,
`{availableQualities.map((qStr, idx) => (
                           <button
                             key={idx}
                             onClick={() => handleQualitySelect(qStr as string)}
                             className="bg-white border-b-8 border-gray-300 p-8 rounded-3xl shadow-lg transform transition-all active:scale-95 active:border-b-0 active:translate-y-2 flex flex-col items-center justify-center min-h-[160px] hover:border-blue-400 relative"
                           >
                               <div className="text-xl font-bold text-gray-400 mb-2">{selectedSizeDisplay}</div>
                               <div className="text-2xl lg:text-3xl font-black text-center text-gray-900 leading-tight mb-2">{qStr as string}</div>
                           </button>
                       ))}`);
                       
fs.writeFileSync('components/FactoryOutbound.tsx', content);
console.log("Quality block fixed in FactoryOutbound.");
