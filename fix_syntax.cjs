const fs = require('fs');
let code = fs.readFileSync('components/SystemSetup.tsx', 'utf8');

code = code.replace(/boxCapacity !== p\.boxCapacity \|\|\s*return \(/g, 'boxCapacity !== p.boxCapacity;\n    return (');

fs.writeFileSync('components/SystemSetup.tsx', code);
