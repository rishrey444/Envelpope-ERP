const fs = require('fs');
let code = fs.readFileSync('components/PointOfSale.tsx', 'utf8');

// 1. Remove the wholesale button
const targetBtn = `<button onClick={() => handleModeSelect('WHOLESALE')} className="flex flex-col items-center justify-center p-12 bg-purple-600 text-white rounded-3xl shadow-xl hover:bg-purple-700 transition-all active:scale-95 group">
                        <Package size={80} className="mb-6 group-hover:scale-110 transition-transform" />
                        <span className="text-3xl font-black">WHOLESALE</span>
                    </button>`;
code = code.replace(targetBtn, '');

// 2. The entire wholesale modal: <div className="fixed inset-0 ... wholesaleBuyer ... </div>
// Because this might be huge, let's just use regex to remove it.
const modalRegex = /\{mode === 'WHOLESALE' && \([\s\S]*?Confirm<\/button>\s*<\/div>\s*<\/div>\s*<\/div>\s*\)\}/g;
code = code.replace(modalRegex, '');

fs.writeFileSync('components/PointOfSale.tsx', code);
