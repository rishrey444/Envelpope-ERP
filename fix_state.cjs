const fs = require('fs');
let code = fs.readFileSync('components/CuttingOrders.tsx', 'utf8');

const targetState = `    const [cutters, setCutters] = useState<Staff[]>([]);`;
const newState = `    const [cutters, setCutters] = useState<Staff[]>([]);
    const [packingOrders, setPackingOrders] = useState<PackingOrder[]>([]);
    const [lowStockView, setLowStockView] = useState<'FACTORY' | 'PACKING_SHORTAGE'>('FACTORY');`;

code = code.replace(targetState, newState);

const targetFetch = `        setCutters((window as any).InventoryService._get('staff') || []);`;
const newFetch = `        setCutters((window as any).InventoryService._get('staff') || []);
        setPackingOrders((window as any).InventoryService._get('packing_orders') || []);`;

code = code.replace(targetFetch, newFetch);

fs.writeFileSync('components/CuttingOrders.tsx', code);
