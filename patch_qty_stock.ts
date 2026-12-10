import fs from 'fs';

let content = fs.readFileSync('components/FactoryOutbound.tsx', 'utf8');

let target = `<div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm mb-6 text-center">
    <h3 className="text-3xl font-black text-gray-900">Enter Quantity</h3>
    <p className="text-gray-500 font-bold mt-2">How many pieces are you sending?</p>
</div>`;

let replacement = `<div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm mb-6 text-center">
    <h3 className="text-3xl font-black text-gray-900">Enter Quantity</h3>
    <p className="text-gray-500 font-bold mt-2">How many pieces are you sending?</p>
    {selectedProduct && <div className="mt-4 p-3 bg-blue-50 text-blue-800 rounded-xl font-bold inline-block border border-blue-200">
        Available Stock: {getRemainingStock(selectedProduct)} pcs
    </div>}
</div>`;

content = content.replace(target, replacement);
fs.writeFileSync('components/FactoryOutbound.tsx', content);

let content2 = fs.readFileSync('components/PointOfSale.tsx', 'utf8');
let target2 = `<div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm mb-6 text-center">
    <h3 className="text-3xl font-black text-gray-900">Enter Quantity</h3>
    <p className="text-gray-500 font-bold mt-2">How many pieces is the customer buying?</p>
</div>`;

let replacement2 = `<div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm mb-6 text-center">
    <h3 className="text-3xl font-black text-gray-900">Enter Quantity</h3>
    <p className="text-gray-500 font-bold mt-2">How many pieces is the customer buying?</p>
    {selectedProduct && <div className="mt-4 p-3 bg-blue-50 text-blue-800 rounded-xl font-bold inline-block border border-blue-200">
        Available Stock: {getRemainingStock(selectedProduct)} pcs
    </div>}
</div>`;

content2 = content2.replace(target2, replacement2);
fs.writeFileSync('components/PointOfSale.tsx', content2);
console.log("Patched qty stock!");
