const fs = require('fs');
let code = fs.readFileSync('components/CuttingOrders.tsx', 'utf8');

// Remove from CuttingOrders
code = code.replace(/    const \[packingOrders, setPackingOrders\] = useState<PackingOrder\[\]>\(\[\]\);\n    const \[lowStockView, setLowStockView\] = useState<'FACTORY' \| 'PACKING_SHORTAGE'>\('FACTORY'\);/g, '');

// Add to PlanOrderView
const targetPlan = `const PlanOrderView = ({ products, cutters, onOrderAdded }: { products: Product[], cutters: Staff[], onOrderAdded: () => void }) => { 
    const [stockThreshold, setStockThreshold] = useState<number>(5000);`;

const newPlan = `const PlanOrderView = ({ products, cutters, onOrderAdded }: { products: Product[], cutters: Staff[], onOrderAdded: () => void }) => { 
    const [packingOrders, setPackingOrders] = useState<PackingOrder[]>([]);
    const [lowStockView, setLowStockView] = useState<'FACTORY' | 'PACKING_SHORTAGE'>('FACTORY');
    useEffect(() => {
        InventoryService.getPackingOrders().then(setPackingOrders);
    }, []);
    const [stockThreshold, setStockThreshold] = useState<number>(5000);`;

code = code.replace(targetPlan, newPlan);

fs.writeFileSync('components/CuttingOrders.tsx', code);
