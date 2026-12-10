const fs = require('fs');
let code = fs.readFileSync('components/SystemSetup.tsx', 'utf8');

// We just replace the lines.
code = code.replace(/    const \[isSpecial, setIsSpecial\] = useState\(p\.isSpecialProduct \|\| false\);\n/g, '');
code = code.replace(/                      isSpecial !== \(p\.isSpecialProduct \|\| false\);\n/g, '');

const checkboxRegex = /                            <div className="flex items-center gap-2 mt-3">\n                                <input type="checkbox" id=\{`spec-\$\{p\.id\}`\} checked=\{isSpecial\} onChange=\{e => setIsSpecial\(e\.target\.checked\)\} className="w-4 h-4 text-purple-600 rounded" \/>\n                                <label htmlFor=\{`spec-\$\{p\.id\}`\} className="text-sm font-bold text-gray-700">Is Special Envelope\?<\/label>\n                            <\/div>\n/g;

code = code.replace(checkboxRegex, '');

// Don't save it if we also need to remove it from the save handlers.
fs.writeFileSync('components/SystemSetup.tsx', code);
