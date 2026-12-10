const fs = require('fs');
let code = fs.readFileSync('components/CuttingOrders.tsx', 'utf8');

// 1. Fix dropdown to show ALL products of the matching type (Special vs Normal) without size restriction
const targetDropdown = `                                                            <option value="">-- No Product Mapped --</option>
                                                            {(products || []).filter(p => {
                                                                if (orderType === 'SPECIAL' && !p.isSpecialProduct) return false;
                                                                if (orderType === 'NORMAL' && p.isSpecialProduct) return false;
                                                                return p.size === out.size || p.name.includes(out.size) || getDisplaySize(p) === out.size;
                                                            }).map(p => (
                                                                <option key={p.id} value={p.id}>{p.name}</option>
                                                            ))}
                                                        </select>`;

const newDropdown = `                                                            <option value="">-- No Product Mapped --</option>
                                                            {(products || []).filter(p => {
                                                                if (orderType === 'SPECIAL' && !p.isSpecialProduct) return false;
                                                                if (orderType === 'NORMAL' && p.isSpecialProduct) return false;
                                                                return true; // Show all products of matching type to allow manual mapping
                                                            }).map(p => (
                                                                <option key={p.id} value={p.id}>{p.name}</option>
                                                            ))}
                                                        </select>`;
code = code.replace(targetDropdown, newDropdown);

// Also change auto-match to map the first product of matching type if sizes don't match, or just leave it empty if no exact match.
// Wait, if no exact match, it's better to leave it unmapped so user can map it.
// Let's make sure the dropdown is fixed.

fs.writeFileSync('components/CuttingOrders.tsx', code);
