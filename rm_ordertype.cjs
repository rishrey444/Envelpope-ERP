const fs = require('fs');
let code = fs.readFileSync('components/CuttingOrders.tsx', 'utf8');

code = code.replace(/const \[orderType, setOrderType\] = useState<'NORMAL' \| 'SPECIAL'>\('NORMAL'\);\n/g, '');

fs.writeFileSync('components/CuttingOrders.tsx', code);
