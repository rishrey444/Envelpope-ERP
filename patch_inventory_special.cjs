const fs = require('fs');
let code = fs.readFileSync('services/inventoryService.ts', 'utf8');

const targetCutting = `  logCutting: async (staffId: string, productId: string, quantity: number, isSpecial: boolean = false) => {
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
      });`;

code = code.replace(targetCutting, newCutting);

const targetDistribution = `  logDistribution: async (staffId: string, productId: string, quantity: number, actualBoxesIssued: number, isSpecial: boolean = false) => {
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

const newDistribution = `  logDistribution: async (staffId: string, productId: string, quantity: number, actualBoxesIssued: number) => {
      const staffList = InventoryService._get(STORAGE_KEYS.STAFF);
      const products = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      const production = InventoryService._get(STORAGE_KEYS.PRODUCTION);
      const staff = staffList.find((s:any) => s.id === staffId);
      const product = products.find((p:any) => p.id === productId);
      if (!staff || !product) throw new Error("Invalid Staff or Product");
      if (product.current_stock_cut < quantity) throw new Error(\`Insufficient Cut Stock! Available: \${product.current_stock_cut}\`);
      let boxesNeeded = 0;
      if (product.boxCapacity && !product.isSpecialProduct) {
          boxesNeeded = Math.ceil(quantity / product.boxCapacity);
          if ((product.current_stock_boxes || 0) < actualBoxesIssued) {
              throw new Error(\`Insufficient Boxes in Inventory! You have \${product.current_stock_boxes || 0}, trying to issue \${actualBoxesIssued}.\`);
          }
      }
      
      const updatedProducts = products.map((p:any) => {
          if (p.id === productId) {
              return { 
                  ...p, 
                  current_stock_cut: Math.max(0, p.current_stock_cut - quantity),
                  current_stock_wip: (p.current_stock_wip || 0) + quantity,
                  current_stock_boxes: Math.max(0, (p.current_stock_boxes || 0) - actualBoxesIssued)
              };
          }
          return p;
      });`;

code = code.replace(targetDistribution, newDistribution);


const targetFinishing = `  logFinishing: async (staffId: string, productId: string, quantity: number, isSpecial: boolean = false) => {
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

const newFinishing = `  logFinishing: async (staffId: string, productId: string, quantity: number) => {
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

code = code.replace(targetFinishing, newFinishing);


const targetProcessOrder = `  processCuttingOrder: async (orderId: string, addedQty: number, staffId: string, outputProductId?: string, isSpecial?: boolean) => {
      const orders: CuttingOrder[] = InventoryService._get(STORAGE_KEYS.CUTTING_ORDERS);
      const order = orders.find(o => o.id === orderId);
      if (!order) return;
      const targetProductId = outputProductId || order.productId;
      if (!targetProductId) return;
      // Log the cutting immediately so it adds to cutting stock (using delta)
      const orderIsSpecial = order.orderType === 'SPECIAL' || isSpecial;
      await InventoryService.logCutting(staffId, targetProductId, addedQty, orderIsSpecial);`;

const newProcessOrder = `  processCuttingOrder: async (orderId: string, addedQty: number, staffId: string, outputProductId?: string) => {
      const orders: CuttingOrder[] = InventoryService._get(STORAGE_KEYS.CUTTING_ORDERS);
      const order = orders.find(o => o.id === orderId);
      if (!order) return;
      const targetProductId = outputProductId || order.productId;
      if (!targetProductId) return;
      
      await InventoryService.logCutting(staffId, targetProductId, addedQty);`;

code = code.replace(targetProcessOrder, newProcessOrder);

// sendSpecialToGumming uses current_stock_factory_special - let's replace it to just current_stock_factory
const targetGumming = `  sendSpecialToGumming: async (productId: string, qty: number, person: 'KAMRAN' | 'GOPU'): Promise<void> => {
      const products = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      const updated = products.map((p: any) => {
          if (p.id === productId) {
              const currentSpecial = p.current_stock_factory_special || 0;
              const deduct = Math.min(qty, currentSpecial);
              
              const newP = { ...p, current_stock_factory_special: currentSpecial - deduct };`;

const newGumming = `  sendSpecialToGumming: async (productId: string, qty: number, person: 'KAMRAN' | 'GOPU'): Promise<void> => {
      const products = InventoryService._get(STORAGE_KEYS.PRODUCTS);
      const updated = products.map((p: any) => {
          if (p.id === productId) {
              const currentFactory = p.current_stock_factory || 0;
              const deduct = Math.min(qty, currentFactory);
              
              const newP = { ...p, current_stock_factory: currentFactory - deduct };`;

code = code.replace(targetGumming, newGumming);

// isSpecial param in newEntry type
code = code.replace(/isSpecial: boolean = false/g, '');
code = code.replace(/isSpecial\,/g, '');

fs.writeFileSync('services/inventoryService.ts', code);
