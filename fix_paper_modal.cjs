const fs = require('fs');
let code = fs.readFileSync('components/CuttingOrders.tsx', 'utf8');

const target = `                        <div className="flex-1 flex flex-col bg-gray-50/50">
                            <div className="p-4 border-b border-gray-200 bg-white flex justify-center">
                                <div className="flex gap-4 w-full max-w-md">
                                    <button type="button" onClick={() => setActiveOutputType('NORMAL')} className={\`flex-1 py-3 rounded-xl font-bold border-2 transition-all \${activeOutputType === 'NORMAL' ? 'bg-blue-600 text-white border-blue-600' : 'bg-gray-50 text-gray-500 border-gray-200'}\`}>Normal Envelopes</button>
                                    <button type="button" onClick={() => setActiveOutputType('SPECIAL')} className={\`flex-1 py-3 rounded-xl font-bold border-2 transition-all \${activeOutputType === 'SPECIAL' ? 'bg-purple-600 text-white border-purple-600' : 'bg-gray-50 text-gray-500 border-gray-200'}\`}>Sticker Envelopes</button>
                                </div>
                            </div>
                            <div className="flex-1 overflow-y-auto p-6">
                            {paperStep === 0 && (`;

const replace = `                        <div className="flex-1 overflow-y-auto p-6 bg-gray-50/50">
                            {paperStep === 0 && (`;

code = code.replace(target, replace);
fs.writeFileSync('components/CuttingOrders.tsx', code);
