const fs = require('fs');
let code = fs.readFileSync('components/CuttingOrders.tsx', 'utf8');

const regex = /                        <\/div>\n                        <div className="p-6 border-t border-gray-200 bg-white flex justify-end items-center gap-4 shrink-0">/g;
const replacement = `                        </div>
                        </div>
                        <div className="p-6 border-t border-gray-200 bg-white flex justify-end items-center gap-4 shrink-0">`;

code = code.replace(regex, replacement);
fs.writeFileSync('components/CuttingOrders.tsx', code);
