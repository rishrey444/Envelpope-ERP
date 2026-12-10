const fs = require('fs');
let code = fs.readFileSync('services/inventoryService.ts', 'utf8');

const cuttingTarget = `  logCutting: async (staffId: string, productId: string, quantity: number, isSpecial: boolean = false) => {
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
      });`;

const newCutting = `  logCutting: async (staffId: string, productId: string, quantity: number, isSpecial: boolean = false) => {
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
                      current_stock_cut_special: (p.current_stock_cut_special || 0) + quantity
                  };
              } else {
                  return { 
                      ...p, 
                      current_stock_cut: (p.current_stock_cut || 0) + quantity
                  };
              }
          }
          return p;
      });`;

code = code.replace(cuttingTarget, newCutting);

const distributionTarget = `  logDistribution: async (staffId: string, productId: string, quantity: number, actualBoxesIssued: number, isSpecial: boolean = false) => {
      const staffList = InventoryService._get(STORAGE_KEYS.STAFF);
      const products = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      const production = InventoryService._get(STORAGE_KEYS.PRODUCTION);
      const staff = staffList.find((s:any) => s.id === staffId);
      const product = products.find((p:any) => p.id === productId);
      if (!staff || !product) throw new Error("Invalid Staff or Product");
      if (product.current_stock_cut < quantity) throw new Error(\`Insufficient Cut Stock! Available: \${product.current_stock_cut}\`);
      let boxesNeeded = 0;
      if (product.boxCapacity) {
          boxesNeeded = Math.ceil(quantity / product.boxCapacity);
          if ((product.current_stock_boxes || 0) < actualBoxesIssued) {
              throw new Error(\`Insufficient Boxes in Inventory! You have \${product.current_stock_boxes || 0}, trying to issue \${actualBoxesIssued}.\`);
          }
      }
      
      const updatedProducts = products.map((p:any) => {
          if (p.id === productId) {
              if (isSpecial) {
                  return { 
                      ...p, 
                      current_stock_wip_special: Math.max(0, (p.current_stock_wip_special || 0) - quantity),
                      current_stock_office: (p.current_stock_office || 0) + quantity
                  };
              }
              const newWip = Math.max(0, (p.current_stock_wip || 0) - quantity);
              const isOutside = staff.role === 'MAKER_OUTSIDE';
              return { 
                  ...p, 
                  current_stock_wip: newWip, 
                  current_stock_factory: (p.current_stock_factory || 0) + quantity,
                  current_stock_factory_inhouse: (p.current_stock_factory_inhouse || 0) + (isOutside ? 0 : quantity),
                  current_stock_factory_outside: (p.current_stock_factory_outside || 0) + (isOutside ? quantity : 0)
              };
          }
          return p;
      });`;

const newDistribution = `  logDistribution: async (staffId: string, productId: string, quantity: number, actualBoxesIssued: number, isSpecial: boolean = false) => {
      const staffList = InventoryService._get(STORAGE_KEYS.STAFF);
      const products = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      const production = InventoryService._get(STORAGE_KEYS.PRODUCTION);
      const staff = staffList.find((s:any) => s.id === staffId);
      const product = products.find((p:any) => p.id === productId);
      if (!staff || !product) throw new Error("Invalid Staff or Product");
      if (isSpecial && (product.current_stock_cut_special || 0) < quantity) throw new Error(\`Insufficient Cut Stock (Special)! Available: \${product.current_stock_cut_special}\`);
      if (!isSpecial && product.current_stock_cut < quantity) throw new Error(\`Insufficient Cut Stock! Available: \${product.current_stock_cut}\`);
      let boxesNeeded = 0;
      if (product.boxCapacity) {
          boxesNeeded = Math.ceil(quantity / product.boxCapacity);
          if ((product.current_stock_boxes || 0) < actualBoxesIssued) {
              throw new Error(\`Insufficient Boxes in Inventory! You have \${product.current_stock_boxes || 0}, trying to issue \${actualBoxesIssued}.\`);
          }
      }
      
      const updatedProducts = products.map((p:any) => {
          if (p.id === productId) {
              if (isSpecial) {
                  return { 
                      ...p, 
                      current_stock_cut_special: Math.max(0, (p.current_stock_cut_special || 0) - quantity),
                      current_stock_wip_special: (p.current_stock_wip_special || 0) + quantity
                  };
              } else {
                  return { 
                      ...p, 
                      current_stock_cut: Math.max(0, p.current_stock_cut - quantity),
                      current_stock_wip: (p.current_stock_wip || 0) + quantity,
                      current_stock_boxes: Math.max(0, (p.current_stock_boxes || 0) - actualBoxesIssued)
                  };
              }
          }
          return p;
      });`;

code = code.replace(distributionTarget, newDistribution);

const finishingTarget = `  logFinishing: async (staffId: string, productId: string, quantity: number, isSpecial: boolean = false) => {
      const staffList = InventoryService._get(STORAGE_KEYS.STAFF);
      const products = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      const production = InventoryService._get(STORAGE_KEYS.PRODUCTION);
      const staff = staffList.find((s:any) => s.id === staffId);
      const product = products.find((p:any) => p.id === productId);
      if (!staff || !product) throw new Error("Invalid Staff or Product");
      const totalCost = (quantity / 1000) * (product.makingRate || 0);
      const updatedProducts = products.map((p:any) => {
          if (p.id === productId) {
              const newWip = Math.max(0, (p.current_stock_wip || 0) - quantity);
              const isOutside = staff.role === 'MAKER_OUTSIDE';
              return { 
                  ...p, 
                  current_stock_wip: newWip, 
                  current_stock_factory: (p.current_stock_factory || 0) + quantity,
                  current_stock_factory_inhouse: (p.current_stock_factory_inhouse || 0) + (isOutside ? 0 : quantity),
                  current_stock_factory_outside: (p.current_stock_factory_outside || 0) + (isOutside ? quantity : 0)
              };
          }
          return p;
      });`;

const newFinishing = `  logFinishing: async (staffId: string, productId: string, quantity: number, isSpecial: boolean = false) => {
      const staffList = InventoryService._get(STORAGE_KEYS.STAFF);
      const products = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      const production = InventoryService._get(STORAGE_KEYS.PRODUCTION);
      const staff = staffList.find((s:any) => s.id === staffId);
      const product = products.find((p:any) => p.id === productId);
      if (!staff || !product) throw new Error("Invalid Staff or Product");
      const totalCost = (quantity / 1000) * (product.makingRate || 0);
      const updatedProducts = products.map((p:any) => {
          if (p.id === productId) {
              if (isSpecial) {
                  return { 
                      ...p, 
                      current_stock_wip_special: Math.max(0, (p.current_stock_wip_special || 0) - quantity),
                      current_stock_factory_special: (p.current_stock_factory_special || 0) + quantity
                  };
              } else {
                  const newWip = Math.max(0, (p.current_stock_wip || 0) - quantity);
                  const isOutside = staff.role === 'MAKER_OUTSIDE';
                  return { 
                      ...p, 
                      current_stock_wip: newWip, 
                      current_stock_factory: (p.current_stock_factory || 0) + quantity,
                      current_stock_factory_inhouse: (p.current_stock_factory_inhouse || 0) + (isOutside ? 0 : quantity),
                      current_stock_factory_outside: (p.current_stock_factory_outside || 0) + (isOutside ? quantity : 0)
                  };
              }
          }
          return p;
      });`;

code = code.replace(finishingTarget, newFinishing);

fs.writeFileSync('services/inventoryService.ts', code);
