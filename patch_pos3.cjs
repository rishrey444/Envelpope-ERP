const fs = require('fs');
let code = fs.readFileSync('components/PointOfSale.tsx', 'utf8');

code = code.replace(/<button[^>]*handleModeSelect\('WHOLESALE'\)[\s\S]*?<\/button>/g, '');

code = code.replace(/\{mode === 'WHOLESALE' && \([\s\S]*?Confirm<\/button>\s*<\/div>\s*<\/div>\s*<\/div>\s*\)\}/g, '');

fs.writeFileSync('components/PointOfSale.tsx', code);
