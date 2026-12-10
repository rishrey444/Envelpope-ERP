const fs = require('fs');
let code = fs.readFileSync('services/inventoryService.ts', 'utf8');

const injection = `
  // Special Sticker Products
  const stickers = [
    { name: "11x5 White 90GSM Sticker", size: "11x5", color: "White" },
    { name: "12x10 White 90GSM Sticker", size: "12x10", color: "White" },
    { name: "11x5 Brown 90GSM Sticker", size: "11x5", color: "Brown" },
    { name: "12x10 Brown 90GSM Sticker", size: "12x10", color: "Brown" },
    { name: "11x5 Golden Laminated 90GSM Sticker", size: "11x5", color: "Golden" },
    { name: "12x10 Golden Laminated 90GSM Sticker", size: "12x10", color: "Golden" },
    { name: "12x10 Green Polynet 90GSM Sticker", size: "12x10", color: "Green" }
  ];

  stickers.forEach(s => {
    products.push({
      id: "PROD-" + idCounter++,
      name: s.name,
      category: "Sticker",
      size: s.size,
      price: 0,
      color: s.color,
      gsm: 90,
      current_stock_factory: 0,
      current_stock_factory_outside: 0,
      current_stock_office: 0,
      current_stock_cut: 0,
      current_stock_wip: 0,
      boxType: "NONE",
      makingRate: 0,
      isSpecialProduct: false
    });
  });

  return products;
};
`;

code = code.replace(/  return products;\n\};\n/g, injection);

const initInjection = `
        if (key === STORAGE_KEYS.PRODUCTS && cloudData[key].length < 50) {
            cloudData[key] = INITIAL_PRODUCTS;
            try { await setDoc(dRef, { value: INITIAL_PRODUCTS }); } catch(e) { console.warn("Quota error"); }
        } else if (key === STORAGE_KEYS.PRODUCTS) {
            // Migration for existing users to add the 7 new Stickers if they don't exist
            const hasStickers = cloudData[key].some(p => p.category === 'Sticker');
            if (!hasStickers) {
                const newStickers = INITIAL_PRODUCTS.filter(p => p.category === 'Sticker');
                cloudData[key] = [...cloudData[key], ...newStickers];
                try { await setDoc(dRef, { value: cloudData[key] }); } catch(e) { console.warn("Quota error"); }
            }
        } else if (key === STORAGE_KEYS.STAFF && cloudData[key].length < 5) {
`;

code = code.replace(/        if \(key === STORAGE_KEYS\.PRODUCTS && cloudData\[key\]\.length < 50\) \{\n            cloudData\[key\] = INITIAL_PRODUCTS;\n            try \{ await setDoc\(dRef, \{ value: INITIAL_PRODUCTS \}\); \} catch\(e\) \{ console\.warn\("Quota error"\); \}\n        \} else if \(key === STORAGE_KEYS\.STAFF && cloudData\[key\]\.length < 5\) \{/g, initInjection);

fs.writeFileSync('services/inventoryService.ts', code);
