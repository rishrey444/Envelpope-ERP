const fs = require('fs');
let code = fs.readFileSync('services/inventoryService.ts', 'utf8');

const injection = `
  deleteCuttingOrder: async (orderId: string) => {
      const orders = InventoryService._get(STORAGE_KEYS.CUTTING_ORDERS);
      const filtered = orders.filter((o: any) => o.id !== orderId);
      await InventoryService._save(STORAGE_KEYS.CUTTING_ORDERS, filtered);
  },
  processCuttingOrder:`;

code = code.replace(/  processCuttingOrder:/g, injection);
fs.writeFileSync('services/inventoryService.ts', code);
