const fs = require('fs');
let code = fs.readFileSync('components/CuttingOrders.tsx', 'utf8');

const regex = /<span className=\{\`px-3 py-1 text-sm font-bold rounded-lg uppercase tracking-wider \$\{orderType === 'SPECIAL' \? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'\}\`\}>\{orderType\} ORDER<\/span>/g;
const replacement = `<span className={\`px-3 py-1 text-sm font-bold rounded-lg uppercase tracking-wider \${outputs.some(o => o.outputType === 'SPECIAL') ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'}\`}>{outputs.some(o => o.outputType === 'SPECIAL') ? 'SPECIAL' : 'NORMAL'} ORDER</span>`;

code = code.replace(regex, replacement);

const regex2 = /\{total > 0 && out\.product && out\.product\.boxType === 'PRINTED' && orderType !== 'SPECIAL' && \(/g;
const replacement2 = `{total > 0 && out.product && out.product.boxType === 'PRINTED' && out.outputType !== 'SPECIAL' && (`;

code = code.replace(regex2, replacement2);

fs.writeFileSync('components/CuttingOrders.tsx', code);
