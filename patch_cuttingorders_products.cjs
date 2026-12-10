const fs = require('fs');
let code = fs.readFileSync('components/CuttingOrders.tsx', 'utf8');

const targetDropdown = `                                                            <option value="">-- No Product Mapped --</option>
                                                            {(products || []).filter(p => p.size === out.size || p.name.includes(out.size) || getDisplaySize(p) === out.size).map(p => (
                                                                <option key={p.id} value={p.id}>{p.name}</option>
                                                            ))}
                                                        </select>`;

const newDropdown = `                                                            <option value="">-- No Product Mapped --</option>
                                                            {(products || []).filter(p => {
                                                                if (orderType === 'SPECIAL' && !p.isSpecialProduct) return false;
                                                                if (orderType === 'NORMAL' && p.isSpecialProduct) return false;
                                                                return p.size === out.size || p.name.includes(out.size) || getDisplaySize(p) === out.size;
                                                            }).map(p => (
                                                                <option key={p.id} value={p.id}>{p.name}</option>
                                                            ))}
                                                        </select>`;

code = code.replace(targetDropdown, newDropdown);

// there's also the exact match in auto-match
const targetAutoMatch = `                                                        const exactProduct = (products || []).filter(Boolean).find(p => matchesColour(p) && getDisplaySize(p) === size && p.name.includes(paperInfo?.gsm || '')) || 
                                                                             (products || []).filter(Boolean).find(p => matchesColour(p) && getDisplaySize(p) === size);`;

const newAutoMatch = `                                                        const baseFilter = (products || []).filter(Boolean).filter(p => orderType === 'SPECIAL' ? p.isSpecialProduct : !p.isSpecialProduct);
                                                        const exactProduct = baseFilter.find(p => matchesColour(p) && getDisplaySize(p) === size && p.name.includes(paperInfo?.gsm || '')) || 
                                                                             baseFilter.find(p => matchesColour(p) && getDisplaySize(p) === size);`;

code = code.replace(targetAutoMatch, newAutoMatch);

fs.writeFileSync('components/CuttingOrders.tsx', code);
