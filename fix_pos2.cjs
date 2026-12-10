const fs = require('fs');
let code = fs.readFileSync('components/PointOfSale.tsx', 'utf8');

const targetFuncRegex = /const processSale = async \(\) => \{[\s\S]*?setLastSale\(\{[\s\S]*?\}\);[\s\S]*?setShowReceipt\(true\);[\s\S]*?\}\s*;/;

const newFunc = `const processSale = async () => {
        setIsCheckingOut(true);
        try {
            await InventoryService.createSale(
                mode === 'RETAIL' ? (selectedCustomer?.name || 'Walk-in') : 'Walk-in',
                cart,
                mode === 'RETAIL' ? selectedCustomer?.id : undefined,
                mode === 'RETAIL', 
                '', 
                undefined, 
                undefined, 
                'DELIVERED', 
                mode === 'RETAIL' ? 'CREDIT' : 'CASH', 
                'OFFICE'
            );
            
            const saleId = Date.now().toString();
            
            setLastSale({
                id: saleId,
                customerName: mode === 'RETAIL' ? (selectedCustomer?.name || 'Walk-in') : 'Walk-in',
                date: new Date().toISOString(),
                items: cart,
                paymentMode: mode === 'RETAIL' ? 'CREDIT' : 'CASH',
                total: subtotal,
                status: mode === 'RETAIL' ? 'PENDING' : 'COMPLETED'
            });

            setCart([]);
            setShowReceipt(true);
            await loadData();
        } catch (error) {
            console.error(error);
            alert("Error processing sale");
        } finally {
            setIsCheckingOut(false);
        }
    };`;

code = code.replace(targetFuncRegex, newFunc);
fs.writeFileSync('components/PointOfSale.tsx', code);
