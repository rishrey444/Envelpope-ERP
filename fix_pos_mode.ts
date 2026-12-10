import fs from 'fs';
let content = fs.readFileSync('components/PointOfSale.tsx', 'utf8');

// replace handleNumpadNext with handleAddToCart
content = content.replace(/onClick=\{handleNumpadNext\}/g, 'onClick={handleAddToCart}');

const modeHandler = `
    const handleModeSelect = (m: 'CASH' | 'RETAIL' | 'WHOLESALE') => {
        setMode(m);
        if (m === 'RETAIL') {
            setStage(POSStage.CUSTOMER_SELECT);
        } else {
            setStage(POSStage.WIZARD);
        }
    };

    const handleCustomerSelect = (customer: Customer) => {
        setSelectedCustomer(customer);
        setStage(POSStage.WIZARD);
    };
`;

const insertIndex = content.indexOf('const handleCategorySelect');
if (insertIndex !== -1) {
    content = content.slice(0, insertIndex) + modeHandler + '\n    ' + content.slice(insertIndex);
}

fs.writeFileSync('components/PointOfSale.tsx', content);
console.log("Fixed handleModeSelect");
