const fs = require('fs');
let code = fs.readFileSync('components/CuttingOrders.tsx', 'utf8');

const regex = /const baseFilter = \(products \|\| \[\]\)\.filter\(Boolean\)\.filter\(p => orderType === 'SPECIAL' \? p\.category === 'Sticker' : p\.category !== 'Sticker'\);\s*const exactProduct = baseFilter\.find\(p => matchesColour\(p\) && getDisplaySize\(p\) === size && p\.name\.includes\(paperInfo\?\.gsm \|\| ''\)\) \|\|\s*baseFilter\.find\(p => matchesColour\(p\) && getDisplaySize\(p\) === size\);\s*setOutputs\(\[\.\.\.outputs, \{ size, cuttingsPerSheet: '', product: exactProduct \|\| null \}\]\);/g;

const replacement = `const baseFilter = (products || []).filter(Boolean).filter(p => activeOutputType === 'SPECIAL' ? p.category === 'Sticker' : p.category !== 'Sticker');
                                                        const exactProduct = baseFilter.find(p => matchesColour(p) && getDisplaySize(p) === size && p.name.includes(paperInfo?.gsm || '')) || 
                                                                             baseFilter.find(p => matchesColour(p) && getDisplaySize(p) === size);
                                                        setOutputs([...outputs, { size, cuttingsPerSheet: '', product: exactProduct || null, outputType: activeOutputType }]);`;

code = code.replace(regex, replacement);

// We should also display the outputType in the Plan New Cutting Order outputs list so user knows what's what.
// Let's find where we map over `outputs` to render them.
// "4. Output Envelopes (Sizes)"
const regexOutputsRender = /<div className="text-xs font-bold text-gray-500 uppercase mb-1">\{out.size\} - Mapped Product<\/div>/g;
const replacementOutputsRender = `<div className="text-xs font-bold text-gray-500 uppercase mb-1">{out.size} - Mapped Product {out.outputType === 'SPECIAL' && <span className="text-purple-600 bg-purple-100 px-1 rounded ml-2">Sticker</span>}</div>`;

code = code.replace(regexOutputsRender, replacementOutputsRender);

// Also need to fix the dropdown mapping when changing products in the outputs list
const regexOutputsDropdownFilter = /const baseFilter = \(products \|\| \[\]\)\.filter\(Boolean\)\.filter\(p => orderType === 'SPECIAL' \? p\.category === 'Sticker' : p\.category !== 'Sticker'\);/g;
const replacementOutputsDropdownFilter = `const baseFilter = (products || []).filter(Boolean).filter(p => out.outputType === 'SPECIAL' ? p.category === 'Sticker' : p.category !== 'Sticker');`;

code = code.replace(regexOutputsDropdownFilter, replacementOutputsDropdownFilter);

// We had already removed orderType state, so we should make sure we don't have errors.
// Did I remove `const [orderType, setOrderType] = useState`? No, I just removed the UI.
// Let's check if there are any remaining usages of `orderType` that should be changed.

fs.writeFileSync('components/CuttingOrders.tsx', code);
