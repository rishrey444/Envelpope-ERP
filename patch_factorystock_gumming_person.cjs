const fs = require('fs');
let code = fs.readFileSync('components/FactoryStock.tsx', 'utf8');

code = code.replace(
    /const \[gummingQty, setGummingQty\] = useState\(''\);/,
    `const [gummingQty, setGummingQty] = useState('');
    const [gummingPerson, setGummingPerson] = useState<'KAMRAN' | 'GOPU'>('KAMRAN');`
);

// We need to fetch current_stock_gumming_kamran and current_stock_gumming_gopu
code = code.replace(
    /const gummingItems = useMemo\(\(\) => \{[\s\S]*?return items;\n    \}, \[products, viewMode, category\]\);/,
    `const gummingItems = useMemo(() => {
        if (viewMode !== 'SPECIAL') return [];
        const items: (FactoryStockItem & { gummingKamran: number, gummingGopu: number })[] = [];
        [...products].sort((a,b) => a.name.localeCompare(b.name)).forEach(p => {
            const kamran = (p as any).current_stock_gumming_kamran || 0;
            const gopu = (p as any).current_stock_gumming_gopu || 0;
            if (kamran > 0 || gopu > 0) {
                if (category !== 'All' && p.category !== category) return;
                items.push({
                    id: \`\${p.id}-GUMMING\`,
                    productId: p.id,
                    name: p.name,
                    category: p.category,
                    size: p.size,
                    sourceType: 'INHOUSE',
                    qty: kamran + gopu,
                    gummingKamran: kamran,
                    gummingGopu: gopu
                });
            }
        });
        return items;
    }, [products, viewMode, category]);`
);

code = code.replace(
    /await \(window as any\).InventoryService.sendSpecialToGumming\(gummingModalItem.productId, q\);/,
    `await (window as any).InventoryService.sendSpecialToGumming(gummingModalItem.productId, q, gummingPerson);`
);

// We need to show kamran and gopu breakdown
code = code.replace(
    /\{item\.qty\.toLocaleString\(\)\}\n                                        <\/span>\n                                    <\/div>\n                                <\/div>\n                            \)\)}/g,
    `{item.qty.toLocaleString()}
                                        </span>
                                    </div>
                                    <div className="flex justify-between mt-2 text-xs font-bold text-gray-500">
                                        <span>Kamran: {(item as any).gummingKamran}</span>
                                        <span>Gopu: {(item as any).gummingGopu}</span>
                                    </div>
                                </div>
                            ))}`
);

// We need to add select to the modal
const formTarget = `<input 
                                        type="number" 
                                        required `;
const formReplace = `<select 
                                        value={gummingPerson}
                                        onChange={e => setGummingPerson(e.target.value as any)}
                                        className="w-full text-xl font-bold p-4 border-2 border-purple-200 rounded-xl focus:border-purple-600 outline-none bg-purple-50 text-purple-900 mb-4"
                                    >
                                        <option value="KAMRAN">Send to Kamran</option>
                                        <option value="GOPU">Send to Gopu</option>
                                    </select>
                                    <input 
                                        type="number" 
                                        required `;

code = code.replace(formTarget, formReplace);

fs.writeFileSync('components/FactoryStock.tsx', code);
