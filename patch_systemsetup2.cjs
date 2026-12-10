const fs = require('fs');
let code = fs.readFileSync('components/SystemSetup.tsx', 'utf8');

const targetState = `    const [office, setOffice] = useState(p.current_stock_office || 0);
    const [cut, setCut] = useState(p.current_stock_cut || 0);
    const [wip, setWip] = useState(p.current_stock_wip || 0);
    const [cutSpecial, setCutSpecial] = useState(p.current_stock_cut_special || 0);
    const [factorySpecial, setFactorySpecial] = useState(p.current_stock_factory_special || 0);
    const [wipSpecial, setWipSpecial] = useState(p.current_stock_wip_special || 0);`;

const newState = `    const [office, setOffice] = useState(p.current_stock_office || 0);
    const [cut, setCut] = useState(p.current_stock_cut || 0);
    const [wip, setWip] = useState(p.current_stock_wip || 0);
    const [isSpecial, setIsSpecial] = useState(p.isSpecialProduct || false);`;

code = code.replace(targetState, newState);

const targetChanged = `    const isChanged = factory !== p.current_stock_factory || office !== p.current_stock_office || 
                      cut !== p.current_stock_cut || wip !== p.current_stock_wip || boxes !== p.current_stock_boxes || price !== p.price || makingRate !== (p.makingRate || 0) || boxType !== (p.boxType || 'NONE') || boxCapacity !== p.boxCapacity ||
                      cutSpecial !== (p.current_stock_cut_special || 0) || factorySpecial !== (p.current_stock_factory_special || 0) || wipSpecial !== (p.current_stock_wip_special || 0);`;

const newChanged = `    const isChanged = factory !== p.current_stock_factory || office !== p.current_stock_office || 
                      cut !== p.current_stock_cut || wip !== p.current_stock_wip || boxes !== p.current_stock_boxes || price !== p.price || makingRate !== (p.makingRate || 0) || boxType !== (p.boxType || 'NONE') || boxCapacity !== p.boxCapacity ||
                      isSpecial !== (p.isSpecialProduct || false);`;

code = code.replace(targetChanged, newChanged);

const targetGrid = `                <div className="grid grid-cols-3 gap-2 w-[340px]">
                    <div>
                        <div className="text-[10px] text-gray-400 font-bold uppercase mb-1">Factory</div>
                        <NumberInput value={factory} onChange={setFactory} />
                    </div>
                    <div>
                        <div className="text-[10px] text-gray-400 font-bold uppercase mb-1">Cut WIP</div>
                        <NumberInput value={cut} onChange={setCut} />
                    </div>
                    <div>
                        <div className="text-[10px] text-gray-400 font-bold uppercase mb-1">Making WIP</div>
                        <NumberInput value={wip} onChange={setWip} />
                    </div>
                    <div>
                        <div className="text-[10px] text-purple-400 font-bold uppercase mb-1">Fctry (Spec)</div>
                        <NumberInput value={factorySpecial} onChange={setFactorySpecial} />
                    </div>
                    <div>
                        <div className="text-[10px] text-purple-400 font-bold uppercase mb-1">Cut (Spec)</div>
                        <NumberInput value={cutSpecial} onChange={setCutSpecial} />
                    </div>
                    <div>
                        <div className="text-[10px] text-purple-400 font-bold uppercase mb-1">WIP (Spec)</div>
                        <NumberInput value={wipSpecial} onChange={setWipSpecial} />
                    </div>
                    <div className="col-span-3 mt-1">
                        <div className="text-[10px] text-blue-500 font-bold uppercase mb-1">Office (Ready for Sale)</div>
                        <NumberInput value={office} onChange={setOffice} />
                    </div>
                </div>`;

const newGrid = `                <div className="grid grid-cols-2 gap-2 w-48">
                    <div>
                        <div className="text-[10px] text-gray-400 font-bold uppercase mb-1">Factory</div>
                        <NumberInput value={factory} onChange={setFactory} />
                    </div>
                    <div>
                        <div className="text-[10px] text-gray-400 font-bold uppercase mb-1">Office</div>
                        <NumberInput value={office} onChange={setOffice} />
                    </div>
                    <div>
                        <div className="text-[10px] text-gray-400 font-bold uppercase mb-1">Cut WIP</div>
                        <NumberInput value={cut} onChange={setCut} />
                    </div>
                    <div>
                        <div className="text-[10px] text-gray-400 font-bold uppercase mb-1">Making WIP</div>
                        <NumberInput value={wip} onChange={setWip} />
                    </div>
                </div>`;

code = code.replace(targetGrid, newGrid);

const targetSave = `onClick={() => onSave(p.id, { current_stock_factory: factory, current_stock_office: office, current_stock_cut: cut, current_stock_wip: wip, current_stock_boxes: boxes, price, makingRate, boxType, boxCapacity, current_stock_cut_special: cutSpecial, current_stock_factory_special: factorySpecial, current_stock_wip_special: wipSpecial })}`;

const newSave = `onClick={() => onSave(p.id, { current_stock_factory: factory, current_stock_office: office, current_stock_cut: cut, current_stock_wip: wip, current_stock_boxes: boxes, price, makingRate, boxType, boxCapacity, isSpecialProduct: isSpecial })}`;

code = code.replace(targetSave, newSave);

const targetCheckbox = `{boxType !== 'NONE' && (`;
const newCheckbox = `<div className="mt-4 p-2 bg-purple-50 rounded-lg border border-purple-100 flex items-center gap-2">
                            <input type="checkbox" id={\`spec-\${p.id}\`} checked={isSpecial} onChange={e => setIsSpecial(e.target.checked)} className="w-4 h-4 text-purple-600 rounded" />
                            <label htmlFor={\`spec-\${p.id}\`} className="text-xs font-bold text-purple-800 uppercase cursor-pointer">Special Product (Direct-to-Buyer)</label>
                        </div>
                        {boxType !== 'NONE' && (`;

code = code.replace(targetCheckbox, newCheckbox);

// And new product form
const targetNewProd = `const [newProduct, setNewProduct] = useState<Partial<Product>>({ name: '', category: '', size: '', price: 0, makingRate: 40, boxType: 'BROWN', boxCapacity: 250 });`;
const newNewProd = `const [newProduct, setNewProduct] = useState<Partial<Product>>({ name: '', category: '', size: '', price: 0, makingRate: 40, boxType: 'BROWN', boxCapacity: 250, isSpecialProduct: false });`;
code = code.replace(targetNewProd, newNewProd);

const targetNewProdSave = `const handleAdd = async () => {
        if (!newProduct.name || !newProduct.category || !newProduct.size) {
            alert('Please fill name, category and size.');
            return;
        }
        
        let capacity = newProduct.boxCapacity || 0;`;

const newNewProdSave = `const handleAdd = async () => {
        if (!newProduct.name || !newProduct.category || !newProduct.size) {
            alert('Please fill name, category and size.');
            return;
        }
        
        let capacity = newProduct.boxCapacity || 0;`;

const targetNewProdAddObj = `current_stock_boxes: 0,
            boxCapacity: capacity, boxType: type,
            makingRate: 40, boxSize: 500
        });`;

const newNewProdAddObj = `current_stock_boxes: 0,
            boxCapacity: capacity, boxType: type,
            makingRate: 40, boxSize: 500,
            isSpecialProduct: newProduct.isSpecialProduct
        });`;

code = code.replace(targetNewProdAddObj, newNewProdAddObj);

const targetNewProdUI = `<button onClick={handleAdd} className="mt-4 px-6 py-2 bg-black text-white font-bold rounded-lg w-full">`;
const newNewProdUI = `<div className="mt-4 p-3 bg-purple-50 rounded-lg border border-purple-100 flex items-center gap-2">
                        <input type="checkbox" id="new-spec" checked={newProduct.isSpecialProduct} onChange={e => setNewProduct({...newProduct, isSpecialProduct: e.target.checked})} className="w-5 h-5 text-purple-600 rounded" />
                        <label htmlFor="new-spec" className="text-sm font-bold text-purple-800 uppercase cursor-pointer">Special Product (Direct-to-Buyer)</label>
                    </div>
                    <button onClick={handleAdd} className="mt-4 px-6 py-2 bg-black text-white font-bold rounded-lg w-full">`;

code = code.replace(targetNewProdUI, newNewProdUI);

fs.writeFileSync('components/SystemSetup.tsx', code);
