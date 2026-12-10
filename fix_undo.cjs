const fs = require('fs');
let code = fs.readFileSync('components/CuttingOrders.tsx', 'utf8');

// Undo the bad fragment closing
code = code.replace(/<\/div>\n                                    <\/>\n                                    \)\}/g, '</div>\n                                    )}');

// Wait, the one in Low Stock Alerts SHOULD be `</>`, so we can leave it broken here and fix it manually.
// Actually, let's just undo it everywhere, and then fix the Low Stock one manually.

fs.writeFileSync('components/CuttingOrders.tsx', code);
