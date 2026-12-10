const fs = require('fs');
let code = fs.readFileSync('components/SystemSetup.tsx', 'utf8');

const targetState = `    const [office, setOffice] = useState(p.current_stock_office || 0);
    const [cut, setCut] = useState(p.current_stock_cut || 0);
    const [wip, setWip] = useState(p.current_stock_wip || 0);`;

const newState = `    const [office, setOffice] = useState(p.current_stock_office || 0);
    const [cut, setCut] = useState(p.current_stock_cut || 0);
    const [wip, setWip] = useState(p.current_stock_wip || 0);
    const [cutSpecial, setCutSpecial] = useState(p.current_stock_cut_special || 0);
    const [factorySpecial, setFactorySpecial] = useState(p.current_stock_factory_special || 0);
    const [wipSpecial, setWipSpecial] = useState(p.current_stock_wip_special || 0);`;

code = code.replace(targetState, newState);

const targetChanged = `    const isChanged = factory !== p.current_stock_factory || office !== p.current_stock_office || 
                      cut !== p.current_stock_cut || wip !== p.current_stock_wip || boxes !== p.current_stock_boxes || price !== p.price || makingRate !== (p.makingRate || 0) || boxType !== (p.boxType || 'NONE') || boxCapacity !== p.boxCapacity;`;

const newChanged = `    const isChanged = factory !== p.current_stock_factory || office !== p.current_stock_office || 
                      cut !== p.current_stock_cut || wip !== p.current_stock_wip || boxes !== p.current_stock_boxes || price !== p.price || makingRate !== (p.makingRate || 0) || boxType !== (p.boxType || 'NONE') || boxCapacity !== p.boxCapacity ||
                      cutSpecial !== (p.current_stock_cut_special || 0) || factorySpecial !== (p.current_stock_factory_special || 0) || wipSpecial !== (p.current_stock_wip_special || 0);`;

code = code.replace(targetChanged, newChanged);

const targetGrid = `                <div className="grid grid-cols-2 gap-2 w-48">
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

const newGrid = `                <div className="grid grid-cols-3 gap-2 w-[340px]">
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

code = code.replace(targetGrid, newGrid);

const targetSave = `onClick={() => onSave(p.id, { current_stock_factory: factory, current_stock_office: office, current_stock_cut: cut, current_stock_wip: wip, current_stock_boxes: boxes, price, makingRate, boxType, boxCapacity })}`;

const newSave = `onClick={() => onSave(p.id, { current_stock_factory: factory, current_stock_office: office, current_stock_cut: cut, current_stock_wip: wip, current_stock_boxes: boxes, price, makingRate, boxType, boxCapacity, current_stock_cut_special: cutSpecial, current_stock_factory_special: factorySpecial, current_stock_wip_special: wipSpecial })}`;

code = code.replace(targetSave, newSave);

fs.writeFileSync('components/SystemSetup.tsx', code);
