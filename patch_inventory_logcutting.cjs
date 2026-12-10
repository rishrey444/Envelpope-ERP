const fs = require('fs');
let code = fs.readFileSync('services/inventoryService.ts', 'utf8');

const targetCutting = `  logCutting: async (staffId: string, productId: string, quantity: number, ) => {
      const staffList: Staff[] = InventoryService._get(STORAGE_KEYS.STAFF);
      const products: Product[] = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      const production: ProductionEntry[] = InventoryService._get(STORAGE_KEYS.PRODUCTION);
      const staff = staffList.find(s => s.id === staffId);
      const product = products.find(p => p.id === productId);
      if (!staff || !product) throw new Error("Invalid Staff or Product");
      
      const updatedProducts = products.map(p => {
          if (p.id === productId) {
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
          }
          return p;
      });
      const newEntry: ProductionEntry = {
          id: \`CUT-\${Date.now()}\`,
          date: new Date().toISOString(),
          staffId, staffName: staff.name, productId, productName: product.name, quantity, type: 'CUTTING', isSpecial
      };`;

const newCutting = `  logCutting: async (staffId: string, productId: string, quantity: number) => {
      const staffList: Staff[] = InventoryService._get(STORAGE_KEYS.STAFF);
      const products: Product[] = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      const production: ProductionEntry[] = InventoryService._get(STORAGE_KEYS.PRODUCTION);
      const staff = staffList.find(s => s.id === staffId);
      const product = products.find(p => p.id === productId);
      if (!staff || !product) throw new Error("Invalid Staff or Product");
      
      const updatedProducts = products.map(p => {
          if (p.id === productId) {
              return { 
                  ...p, 
                  current_stock_cut: (p.current_stock_cut || 0) + quantity
              };
          }
          return p;
      });
      const newEntry: ProductionEntry = {
          id: \`CUT-\${Date.now()}\`,
          date: new Date().toISOString(),
          staffId, staffName: staff.name, productId, productName: product.name, quantity, type: 'CUTTING'
      };`;

code = code.replace(targetCutting, newCutting);

const targetDistError = `              if (isSpecial) {
                  return { 
                      ...p, 
                      current_stock_wip_special: Math.max(0, (p.current_stock_wip_special || 0) - quantity),
                      current_stock_office: (p.current_stock_office || 0) + quantity
                  };
              }`;
const newDistError = ``;
code = code.replace(targetDistError, newDistError);

fs.writeFileSync('services/inventoryService.ts', code);
