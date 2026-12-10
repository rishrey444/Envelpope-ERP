import fs from 'fs';

let content = fs.readFileSync('components/FactoryOutbound.tsx', 'utf8');

content = content.replace(
    'className="grid grid-cols-12 gap-6 h-[calc(100vh-140px)] animate-in fade-in duration-300"',
    'className="flex flex-row gap-6 h-[calc(100vh-140px)] animate-in fade-in duration-300"'
);

content = content.replace(
    'className="col-span-7 flex flex-col bg-white rounded-3xl shadow-xl overflow-hidden border border-gray-200"',
    'className="w-7/12 flex flex-col bg-white rounded-3xl shadow-xl overflow-hidden border border-gray-200"'
);

content = content.replace(
    'className="col-span-5 flex flex-col bg-gray-900 rounded-3xl shadow-2xl overflow-hidden border border-gray-800"',
    'className="w-5/12 flex flex-col bg-gray-900 rounded-3xl shadow-2xl overflow-hidden border border-gray-800"'
);

fs.writeFileSync('components/FactoryOutbound.tsx', content);

let posContent = fs.readFileSync('components/PointOfSale.tsx', 'utf8');
posContent = posContent.replace(
    'className="grid grid-cols-12 gap-6 h-[calc(100vh-140px)] animate-in fade-in duration-300"',
    'className="flex flex-row gap-6 h-[calc(100vh-140px)] animate-in fade-in duration-300"'
);

posContent = posContent.replace(
    'className="col-span-7 flex flex-col bg-white rounded-3xl shadow-xl overflow-hidden border border-gray-200"',
    'className="w-7/12 flex flex-col bg-white rounded-3xl shadow-xl overflow-hidden border border-gray-200"'
);

posContent = posContent.replace(
    'className="col-span-5 flex flex-col bg-gray-900 rounded-3xl shadow-2xl overflow-hidden border border-gray-900 text-white"',
    'className="w-5/12 flex flex-col bg-gray-900 rounded-3xl shadow-2xl overflow-hidden border border-gray-900 text-white"'
);

fs.writeFileSync('components/PointOfSale.tsx', posContent);

console.log("Patched flex layout!");
