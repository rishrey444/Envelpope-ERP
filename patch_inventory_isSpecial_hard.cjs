const fs = require('fs');
let code = fs.readFileSync('services/inventoryService.ts', 'utf8');

// Fix the failed replacement in logCutting
const targetCuttingFail = `          if (p.id === productId) {
              if (isSpecial) {
                  return { 
                      ...p, 
                      current_stock_wip_special: Math.max(0, (p.current_stock_wip_special || 0) - quantity),
                      current_stock_factory_special: (p.current_stock_factory_special || 0) + quantity
                  };
              }
              const isOutside = staff.role === 'MAKER_OUTSIDE';
              return { 
                  ...p, 
                  current_stock_wip: Math.max(0, p.current_stock_wip - quantity),
                  current_stock_factory: p.current_stock_factory + quantity,
                  current_stock_factory_inhouse: (p.current_stock_factory_inhouse || 0) + (!isOutside ? quantity : 0),
                  current_stock_factory_outside: (p.current_stock_factory_outside || 0) + (isOutside ? quantity : 0)
              };
          }`;

const newCuttingFail = `          if (p.id === productId) {
              return { 
                  ...p, 
                  current_stock_cut: (p.current_stock_cut || 0) + quantity
              };
          }`;
code = code.replace(targetCuttingFail, newCuttingFail);

code = code.replace(/type: 'CUTTING', isSpecial/g, `type: 'CUTTING'`);

// processCuttingOrder 4 params
const targetProc = `processCuttingOrder: async (orderId: string, addedQty: number, staffId: string, outputProductId?: string, isSpecial?: boolean) => {
      const orders: CuttingOrder[] = InventoryService._get(STORAGE_KEYS.CUTTING_ORDERS);
      const order = orders.find(o => o.id === orderId);
      if (!order) return;
      const targetProductId = outputProductId || order.productId;
      if (!targetProductId) return;
      // Log the cutting immediately so it adds to cutting stock (using delta)
      const orderIsSpecial = order.orderType === 'SPECIAL' || isSpecial;
      await InventoryService.logCutting(staffId, targetProductId, addedQty, orderIsSpecial);`;

const newProc = `processCuttingOrder: async (orderId: string, addedQty: number, staffId: string, outputProductId?: string) => {
      const orders: CuttingOrder[] = InventoryService._get(STORAGE_KEYS.CUTTING_ORDERS);
      const order = orders.find(o => o.id === orderId);
      if (!order) return;
      const targetProductId = outputProductId || order.productId;
      if (!targetProductId) return;
      
      await InventoryService.logCutting(staffId, targetProductId, addedQty);`;

code = code.replace(targetProc, newProc);

fs.writeFileSync('services/inventoryService.ts', code);
