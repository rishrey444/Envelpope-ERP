const fs = require('fs');
let code = fs.readFileSync('types.ts', 'utf8');

code = code.replace(/current_stock_factory_special\?: number;/g, 'isSpecialProduct?: boolean;');
code = code.replace(/current_stock_cut_special\?: number;\n/g, '');
code = code.replace(/current_stock_wip_special\?: number;\n/g, '');

fs.writeFileSync('types.ts', code);
