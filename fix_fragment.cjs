const fs = require('fs');
let code = fs.readFileSync('components/CuttingOrders.tsx', 'utf8');

code = code.replace(/\{lowStockView === 'FACTORY' && \(/g, '{lowStockView === \'FACTORY\' && (\n<>');
code = code.replace(/<\/div>\n                                    \)\}/g, '</div>\n                                    </>\n                                    )}');

fs.writeFileSync('components/CuttingOrders.tsx', code);
