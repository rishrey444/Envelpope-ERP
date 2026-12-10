const fs = require('fs');
let code = fs.readFileSync('components/SystemSetup.tsx', 'utf8');

const regex = /<div className="mt-4 p-2 bg-purple-50 rounded-lg border border-purple-100 flex items-center gap-2">[\s\S]*?<\/label>\s*<\/div>/g;
code = code.replace(regex, '');

// There is also the definition of isSpecial and the save handler we should fix.
// Let's remove any remaining isSpecial lines.
code = code.replace(/const \[isSpecial, setIsSpecial\] = useState\(p.isSpecialProduct \|\| false\);/g, '');
code = code.replace(/isSpecial !== \(p.isSpecialProduct \|\| false\);/g, 'false;');
code = code.replace(/isSpecialProduct: isSpecial,/g, '');

fs.writeFileSync('components/SystemSetup.tsx', code);
