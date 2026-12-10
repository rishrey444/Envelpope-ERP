const fs = require('fs');
let code = fs.readFileSync('components/CuttingOrders.tsx', 'utf8');

const regex = /if \(\!out\.productId\) \{\s*alert\('Please map a product before finishing\.'\);\s*return;\s*\}/g;
const replacement = `if (!out.productId || out.productId.startsWith('PROD-UNKNOWN')) {
                                                                            alert('Please map a product before finishing. (You may need to recreate this order)');
                                                                            return;
                                                                        }`;
code = code.replace(regex, replacement);

fs.writeFileSync('components/CuttingOrders.tsx', code);
