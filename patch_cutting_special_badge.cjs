const fs = require('fs');
let code = fs.readFileSync('components/CuttingOrders.tsx', 'utf8');

const targetStr = `<div className="font-black text-lg text-gray-800">{order.paperType || 'Standard Source'}</div>`;
const newStr = `<div className="font-black text-lg text-gray-800 flex items-center gap-2">
    {order.paperType || 'Standard Source'}
    {order.orderType === 'SPECIAL' && <span className="bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded text-[10px] font-black uppercase">Special</span>}
</div>`;

code = code.replace(targetStr, newStr);

fs.writeFileSync('components/CuttingOrders.tsx', code);
