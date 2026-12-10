const fs = require('fs');
let code = fs.readFileSync('components/PointOfSale.tsx', 'utf8');

// Remove showInvoicePopup state if present
code = code.replace(/const \[showInvoicePopup, setShowInvoicePopup\] = useState\(false\);/g, '');

// Process sale logic for wholesale popup trigger
code = code.replace(/if \(mode === 'WHOLESALE'\) \{[\s\S]*?setShowInvoicePopup\(true\);[\s\S]*?return;[\s\S]*?\}/g, '');

// The entire showInvoicePopup render block
code = code.replace(/\{showInvoicePopup && \([\s\S]*?\}\)/g, '');

// Also ensure the wholesale ModeSelect button is gone if it's somehow still there (we successfully removed it earlier)

fs.writeFileSync('components/PointOfSale.tsx', code);
