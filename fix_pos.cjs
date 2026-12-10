const fs = require('fs');
let code = fs.readFileSync('components/PointOfSale.tsx', 'utf8');

code = code.replace(/setReceiptData/g, 'setLastSale');

const targetCall = `            const saleId = await InventoryService.createSale(
                mode === 'RETAIL' ? (selectedCustomer?.name || 'Walk-in') : 'Walk-in',
                cart,
                false /* mode === UPI */ || mode === 'CASH' ? subtotal : 0,
                false /* mode === UPI */ || mode === 'CASH',
                '',
                0,
                undefined,
                mode === 'RETAIL' ? 'PENDING' : 'COMPLETED',
                undefined,
                'OFFICE'
            );`;

const newCall = `            await InventoryService.createSale(
                mode === 'RETAIL' ? (selectedCustomer?.name || 'Walk-in') : 'Walk-in',
                cart,
                mode === 'RETAIL' ? selectedCustomer?.id : undefined,
                mode === 'RETAIL', // isCredit
                '', // externalReference
                undefined, // totalOverride
                undefined, // transportReceipt
                'DELIVERED', // dispatchStatus
                mode === 'RETAIL' ? 'CREDIT' : 'CASH', // paymentModeOverride
                'OFFICE' // sourceLocation
            );
            const saleId = Date.now().toString();`;

code = code.replace(targetCall, newCall);

fs.writeFileSync('components/PointOfSale.tsx', code);
