const fs = require('fs');
let code = fs.readFileSync('components/CuttingOrders.tsx', 'utf8');

// I will look for how many times `Order Type` occurs.
const count = (code.match(/Order Type/g) || []).length;
console.log("Count:", count);
