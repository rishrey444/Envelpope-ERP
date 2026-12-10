const fs = require('fs');
let code = fs.readFileSync('components/PointOfSale.tsx', 'utf8');

const regex = /const initiateCheckout = \(\) => \{[\s\S]*?const processSale = async \(\) => \{[\s\S]*?\}\s*\}\s*;/g;

const newFunctions = `    const processSale = async () => {
        setIsCheckingOut(true);
        try {
            const saleId = await InventoryService.createSale(
                mode === 'RETAIL' ? (retailAccount?.name || 'Walk-in') : 'Walk-in',
                cart,
                mode === 'CASH' || mode === 'UPI' ? subtotal : 0,
                mode === 'CASH' || mode === 'UPI',
                '',
                0,
                undefined,
                mode === 'RETAIL' ? 'PENDING' : 'COMPLETED',
                undefined,
                'OFFICE'
            );
            
            setReceiptData({
                id: saleId,
                customerName: mode === 'RETAIL' ? (retailAccount?.name || 'Walk-in') : 'Walk-in',
                date: new Date().toISOString(),
                items: cart,
                paymentMode: mode === 'RETAIL' ? 'CREDIT' : (mode === 'CASH' ? 'CASH' : 'UPI'),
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
    };

    const initiateCheckout = () => {
        if (cart.length === 0) return;
        processSale();
    };

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            setReceiptFile(e.target.files[0]);
        }
    };`;

code = code.replace(regex, newFunctions);
fs.writeFileSync('components/PointOfSale.tsx', code);
