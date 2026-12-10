const fs = require('fs');
let code = fs.readFileSync('components/PointOfSale.tsx', 'utf8');

code = code.replace(/processCashSale/g, 'initiateCheckout');
code = code.replace(/retailAccount\?\.name/g, 'selectedCustomer?.name');
code = code.replace(/mode === 'UPI'/g, 'false /* mode === UPI */');
code = code.replace(/mode === 'CASH' \? 'CASH' : 'UPI'/g, "'CASH'");
code = code.replace(/const \[mode, setMode\] = useState<'CASH' \| 'RETAIL' \| 'WHOLESALE' \| 'PENDING'>\('CASH'\);/g, "const [mode, setMode] = useState<'CASH' | 'RETAIL' | 'PENDING'>('CASH');");
code = code.replace(/const handleModeSelect = \(m: 'CASH' \| 'RETAIL' \| 'WHOLESALE'\) => \{/g, "const handleModeSelect = (m: 'CASH' | 'RETAIL') => {");

fs.writeFileSync('components/PointOfSale.tsx', code);
