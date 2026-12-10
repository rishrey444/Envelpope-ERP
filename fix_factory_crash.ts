import fs from 'fs';
let content = fs.readFileSync('components/FactoryOutbound.tsx', 'utf8');

// Replace the buggy QUANTITY header
content = content.replace(/<div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm mb-6 text-center">[\s\S]*?<\/div>/, 
`<div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm mb-6 text-center">
    <h3 className="text-3xl font-black text-gray-900">Enter Quantity</h3>
    <p className="text-gray-500 font-bold mt-2">How many pieces are you sending?</p>
</div>`);

// Change isStockExceeded because we don't know the stock yet at step 1!
content = content.replace(/const isStockExceeded = .*?;/, 'const isStockExceeded = false; // Stock checked at the end');

// The handleAddItem function is currently attached to the "ADD" button, but wait, the "ADD" button is on the QUANTITY page!
// Wait! In the new flow, the Numpad should have a "NEXT" button, not "ADD"!
content = content.replace(/onClick=\{handleAddItem\}/, 'onClick={handleNumpadNext}');
content = content.replace(/disabled=\{!qtyInput \|\| isStockExceeded\}/, 'disabled={!qtyInput}');
content = content.replace(/ADD <ArrowRight size=\{48\} strokeWidth=\{3\} \/>/, 'NEXT <ArrowRight size={48} strokeWidth={3} />');

fs.writeFileSync('components/FactoryOutbound.tsx', content);
console.log("Fixed FactoryOutbound crash.");
