const fs = require('fs');
let code = fs.readFileSync('components/PointOfSale.tsx', 'utf8');

const targetButtons = `                    <button onClick={() => handleModeSelect('WHOLESALE')} className="flex flex-col items-center justify-center p-12 bg-purple-600 text-white rounded-3xl shadow-xl hover:bg-purple-700 transition-all active:scale-95 group">
                        <Package size={80} className="mb-6 group-hover:scale-110 transition-transform" />
                        <span className="text-3xl font-black">WHOLESALE</span>
                    </button>`;

code = code.replace(targetButtons, '');

const targetCartModeCondition = `{mode !== 'WHOLESALE' && (`;
code = code.replace(new RegExp(targetCartModeCondition.replace(/[.*+?^\${}()|[\]\\]/g, '\\$&'), 'g'), '');

code = code.replace(/\{mode !== 'WHOLESALE' && cart\.length > 0 && \(/g, '{cart.length > 0 && (');

// Also there are a lot of closing braces that need fixing.
