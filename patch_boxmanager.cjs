const fs = require('fs');
let code = fs.readFileSync('components/BoxManager.tsx', 'utf8');

const target = `        cuttingOrders.forEach(order => {
            const itemsToProcess = order.outputs || (order.productId ? [{ productId: order.productId, plannedQuantity: order.plannedQuantity || 0 }] : []);`;

const replace = `        cuttingOrders.forEach(order => {
            // SPECIAL orders don't need printed/brown boxes generated from the normal flow
            if (order.orderType === 'SPECIAL') return;

            const itemsToProcess = order.outputs || (order.productId ? [{ productId: order.productId, plannedQuantity: order.plannedQuantity || 0 }] : []);`;

code = code.replace(target, replace);

fs.writeFileSync('components/BoxManager.tsx', code);
