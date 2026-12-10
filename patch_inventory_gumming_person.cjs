const fs = require('fs');
let code = fs.readFileSync('services/inventoryService.ts', 'utf8');

const target = `  sendSpecialToGumming: async (productId: string, qty: number): Promise<void> => {
      const products = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      const updated = products.map((p: any) => {
          if (p.id === productId) {
              const currentSpecial = p.current_stock_factory_special || 0;
              const currentGumming = p.current_stock_factory_gumming || 0;
              const deduct = Math.min(qty, currentSpecial);
              return { 
                  ...p, 
                  current_stock_factory_special: currentSpecial - deduct,
                  current_stock_factory_gumming: currentGumming + deduct
              };
          }
          return p;
      });`;

const replace = `  sendSpecialToGumming: async (productId: string, qty: number, person: 'KAMRAN' | 'GOPU'): Promise<void> => {
      const products = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      const updated = products.map((p: any) => {
          if (p.id === productId) {
              const currentSpecial = p.current_stock_factory_special || 0;
              const deduct = Math.min(qty, currentSpecial);
              
              const newP = { ...p, current_stock_factory_special: currentSpecial - deduct };
              if (person === 'KAMRAN') {
                  newP.current_stock_gumming_kamran = (newP.current_stock_gumming_kamran || 0) + deduct;
              } else {
                  newP.current_stock_gumming_gopu = (newP.current_stock_gumming_gopu || 0) + deduct;
              }
              return newP;
          }
          return p;
      });`;

code = code.replace(target, replace);

fs.writeFileSync('services/inventoryService.ts', code);
