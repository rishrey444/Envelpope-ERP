import fs from 'fs';

let content = fs.readFileSync('services/inventoryService.ts', 'utf8');

const replacement = `const generateCatalog = (): Product[] => {
  let products: Product[] = [];
  let idCounter = 1;

  const add = (name: string, cat: string, size: string, price: number, color?: string) => {
    let gsm = 60;
    if (name.includes('50 GSM') || name.includes('19kg')) gsm = 50;
    else if (name.includes('60 GSM') || name.includes('23kg') || name.includes('16kg')) gsm = 60;
    else if (name.includes('70 GSM') || name.includes('28.8kg') || name.includes('27kg')) gsm = 70;
    else if (name.includes('80 GSM') || name.includes('32.9kg') || name.includes('31kg')) gsm = 80;
    else if (name.includes('90 GSM') || name.includes('36kg')) gsm = 90;
    else if (name.includes('120 GSM')) gsm = 120;
    else if (name.includes('95 GSM')) gsm = 95;

    const determineBoxConfig = () => {
        if (cat.includes('Polynet')) return { capacity: null, type: 'NONE' as const };
        if (cat.includes('Clothlined')) return { capacity: null, type: 'NONE' as const };
        if (cat.includes('Lamination')) return { capacity: 250, type: 'PRINTED' as const };
        
        if (cat.includes('Colour')) {
            const isTargetSize = ['6.5x4.5 Top Open', '7x5 Side Open', 'DLP', '7x5 Top Open', '7.5x5.5 Top Open'].some(s => size.includes(s));
            if (isTargetSize) return { capacity: 500, type: 'PRINTED' as const };
            return { capacity: 500, type: 'BROWN' as const };
        }
        
        if (cat.includes('White')) {
            const isHighGSM = gsm >= 80;
            const isStandardSize = ['6x3.5', '6.5x4', '7x4', '7x5', '9x4', '10x4.5', '11x5'].some(s => size.includes(s));
            if (isHighGSM && isStandardSize) return { capacity: 250, type: 'PRINTED' as const };
            return { capacity: 500, type: 'BROWN' as const };
        }
        
        if (cat.includes('Kraft')) {
            const isTargetGSM = gsm >= 70;
            const isTargetSize = ['9x4', '10x4.5', '11x5', '12x5'].some(s => size.includes(s));
            if (isTargetGSM && isTargetSize) return { capacity: 250, type: 'PRINTED' as const };
            return { capacity: 500, type: 'BROWN' as const };
        }
        
        return { capacity: 500, type: 'BROWN' as const };
    };

    const boxConfig = determineBoxConfig();

    products.push({
      id: \`PROD-\${idCounter++}\`,
      name,
      sku: \`SKU-\${Math.random().toString(36).substr(2, 5).toUpperCase()}\`,
      category: cat,
      size,
      variantColor: color,
      price,
      current_stock_factory: 0,
      current_stock_factory_inhouse: 0,
      current_stock_factory_outside: 0,
      current_stock_office: 0,
      current_stock_cut: 0,
      current_stock_wip: 0,
      current_stock_boxes: 0,
      boxCapacity: boxConfig.capacity,
      boxType: boxConfig.type,
      makingRate: 0,
      boxSize: 0 
    });
  };

  // --- KRAFT ---
  add("6x3.5 19kg (50 GSM) Kraft", "Kraft", "6x3.5", 270, "Brown");
  add("9x4 19kg (50 GSM) Kraft", "Kraft", "9x4", 360, "Brown");
  add("10x4.5 19kg (50 GSM) Kraft", "Kraft", "10x4.5", 400, "Brown");
  add("11x5 19kg (50 GSM) Kraft", "Kraft", "11x5", 440, "Brown");
  add("12x5 19kg (50 GSM) Kraft", "Kraft", "12x5", 480, "Brown");

  add("6x3.5 23kg (60 GSM) Kraft", "Kraft", "6x3.5", 350, "Brown");
  add("6.5x4.5 23kg (60 GSM) Kraft", "Kraft", "6.5x4.5", 360, "Brown");
  add("9x4 23kg (60 GSM) Kraft", "Kraft", "9x4", 480, "Brown");
  add("10x4.5 23kg (60 GSM) Kraft", "Kraft", "10x4.5", 530, "Brown");
  add("11x5 23kg (60 GSM) Kraft", "Kraft", "11x5", 580, "Brown");
  add("12x5 23kg (60 GSM) Kraft", "Kraft", "12x5", 640, "Brown");
  add("12x6 23kg (60 GSM) Kraft", "Kraft", "12x6", 900, "Brown");
  add("9x6 23kg (60 GSM) Kraft", "Kraft", "9x6", 660, "Brown");
  add("10x8 23kg (60 GSM) Kraft", "Kraft", "10x8", 920, "Brown");
  add("12x10 23kg (60 GSM) Kraft", "Kraft", "12x10", 1400, "Brown");
  add("14x10 23kg (60 GSM) Kraft", "Kraft", "14x10", 1500, "Brown");
  add("16x12 23kg (60 GSM) Kraft", "Kraft", "16x12", 2200, "Brown");

  add("6x3.5 28.8kg (70 GSM) Kraft", "Kraft", "6x3.5", 400, "Brown");
  add("9x4 28.8kg (70 GSM) Kraft", "Kraft", "9x4", 580, "Brown");
  add("10x4.5 28.8kg (70 GSM) Kraft", "Kraft", "10x4.5", 640, "Brown");
  add("11x5 28.8kg (70 GSM) Kraft", "Kraft", "11x5", 700, "Brown");
  add("12x5 28.8kg (70 GSM) Kraft", "Kraft", "12x5", 760, "Brown");
  add("9x4 Short Size 28.8kg (70 GSM) Kraft", "Kraft", "9x4 Short Size", 460, "Brown");
  add("10x4.5 Short Size 28.8kg (70 GSM) Kraft", "Kraft", "10x4.5 Short Size", 500, "Brown");
  add("11x5 Short Size 28.8kg (70 GSM) Kraft", "Kraft", "11x5 Short Size", 540, "Brown");
  add("12x5 Short Size 28.8kg (70 GSM) Kraft", "Kraft", "12x5 Short Size", 580, "Brown");

  add("6x3.5 32.9kg (80 GSM) Kraft", "Kraft", "6x3.5", 450, "Brown");
  add("9x4 32.9kg (80 GSM) Kraft", "Kraft", "9x4", 680, "Brown");
  add("10x4.5 32.9kg (80 GSM) Kraft", "Kraft", "10x4.5", 740, "Brown");
  add("11x5 32.9kg (80 GSM) Kraft", "Kraft", "11x5", 800, "Brown");
  add("12x5 32.9kg (80 GSM) Kraft", "Kraft", "12x5", 860, "Brown");
  add("12x6 32.9kg (80 GSM) Kraft", "Kraft", "12x6", 1100, "Brown");
  add("9x6 32.9kg (80 GSM) Kraft", "Kraft", "9x6", 850, "Brown");
  add("10x8 32.9kg (80 GSM) Kraft", "Kraft", "10x8", 1200, "Brown");
  add("12x10 32.9kg (80 GSM) Kraft", "Kraft", "12x10", 1700, "Brown");
  add("14x10 32.9kg (80 GSM) Kraft", "Kraft", "14x10", 1900, "Brown");
  add("16x12 32.9kg (80 GSM) Kraft", "Kraft", "16x12", 2700, "Brown");

  // --- WHITE ---
  add("6x3.5 16kg (60 GSM) White", "White", "6x3.5", 300, "White");
  add("6x3.5 Top Open 16kg (60 GSM) White", "White", "6x3.5 Top Open", 330, "White");
  add("6.5x4 Top Open 16kg (60 GSM) White", "White", "6.5x4 Top Open", 340, "White");
  add("6.5x4 Side Open 16kg (60 GSM) White", "White", "6.5x4 Side Open", 420, "White");
  add("7x4 Top Open 16kg (60 GSM) White", "White", "7x4 Top Open", 420, "White");
  add("7x5 Side Open 16kg (60 GSM) White", "White", "7x5 Side Open", 530, "White");
  add("7x5 Top Open 16kg (60 GSM) White", "White", "7x5 Top Open", 540, "White");
  add("9x4 16kg (60 GSM) White", "White", "9x4", 500, "White");
  add("10x4.5 16kg (60 GSM) White", "White", "10x4.5", 560, "White");
  add("11x5 16kg (60 GSM) White", "White", "11x5", 640, "White");
  add("9x4 Short Size 16kg (60 GSM) White", "White", "9x4 Short Size", 420, "White");
  add("10x4.5 Short Size 16kg (60 GSM) White", "White", "10x4.5 Short Size", 460, "White");
  add("11x5 Short Size 16kg (60 GSM) White", "White", "11x5 Short Size", 500, "White");
  add("7.5x5.5 Top Open 16kg (60 GSM) White", "White", "7.5x5.5 Top Open", 550, "White");
  add("7.5x5.5 Side Open 16kg (60 GSM) White", "White", "7.5x5.5 Side Open", 550, "White");
  add("8.5x5.75 Top Open 16kg (60 GSM) White", "White", "8.5x5.75 Top Open", 660, "White");
  add("9x6 Top Open 16kg (60 GSM) White", "White", "9x6 Top Open", 740, "White");
  add("11x8 16kg (60 GSM) White", "White", "11x8", 1150, "White");
  add("DLP 16kg (60 GSM) White", "White", "DLP", 420, "White");
  add("12x10 16kg (60 GSM) White", "White", "12x10", 1400, "White");

  add("6x3.5 27kg Hindusthan (70 GSM) White", "White", "6x3.5", 350, "White");
  add("6.5x4 Top Open 27kg Hindusthan (70 GSM) White", "White", "6.5x4 Top Open", 400, "White");
  add("7x4 Top Open 27kg Hindusthan (70 GSM) White", "White", "7x4 Top Open", 480, "White");
  add("7x5 Side Open 27kg Hindusthan (70 GSM) White", "White", "7x5 Side Open", 580, "White");
  add("7x5 Top Open 27kg Hindusthan (70 GSM) White", "White", "7x5 Top Open", 600, "White");
  add("9x4 27kg Hindusthan (70 GSM) White", "White", "9x4", 560, "White");
  add("10x4.5 27kg Hindusthan (70 GSM) White", "White", "10x4.5", 620, "White");
  add("11x5 27kg Hindusthan (70 GSM) White", "White", "11x5", 700, "White");
  add("7.5x5.5 Top Open 27kg Hindusthan (70 GSM) White", "White", "7.5x5.5 Top Open", 620, "White");
  add("8.5x5.75 Top Open 27kg Hindusthan (70 GSM) White", "White", "8.5x5.75 Top Open", 720, "White");
  add("9x6 Top Open 27kg Hindusthan (70 GSM) White", "White", "9x6 Top Open", 800, "White");
  add("DLP 27kg Hindusthan (70 GSM) White", "White", "DLP", 480, "White");

  add("6x3.5 31kg (80 GSM) White", "White", "6x3.5", 400, "White");
  add("6.5x4 Top Open 31kg (80 GSM) White", "White", "6.5x4 Top Open", 460, "White");
  add("7x4 Top Open 31kg (80 GSM) White", "White", "7x4 Top Open", 540, "White");
  add("7x5 Side Open 31kg (80 GSM) White", "White", "7x5 Side Open", 640, "White");
  add("7x5 Top Open 31kg (80 GSM) White", "White", "7x5 Top Open", 660, "White");
  add("9x4 31kg (80 GSM) White", "White", "9x4", 620, "White");
  add("10x4.5 31kg (80 GSM) White", "White", "10x4.5", 680, "White");
  add("11x5 31kg (80 GSM) White", "White", "11x5", 780, "White");
  add("7.5x5.5 Top Open 31kg (80 GSM) White", "White", "7.5x5.5 Top Open", 680, "White");
  add("7.5x5.5 Side Open 31kg (80 GSM) White", "White", "7.5x5.5 Side Open", 680, "White");
  add("8.5x5.75 Top Open 31kg (80 GSM) White", "White", "8.5x5.75 Top Open", 800, "White");
  add("9x6 Top Open 31kg (80 GSM) White", "White", "9x6 Top Open", 860, "White");
  add("11x8 31kg (80 GSM) White", "White", "11x8", 1400, "White");
  add("DLP 31kg (80 GSM) White", "White", "DLP", 540, "White");
  add("12x10 31kg (80 GSM) White", "White", "12x10", 1600, "White");
  add("14x10 31kg (80 GSM) White", "White", "14x10", 1800, "White");

  add("6x3.5 36kg (90 GSM) White", "White", "6x3.5", 480, "White");
  add("6.5x4 Top Open 36kg (90 GSM) White", "White", "6.5x4 Top Open", 560, "White");
  add("7x4 Top Open 36kg (90 GSM) White", "White", "7x4 Top Open", 620, "White");
  add("7x5 Side Open 36kg (90 GSM) White", "White", "7x5 Side Open", 740, "White");
  add("7x5 Top Open 36kg (90 GSM) White", "White", "7x5 Top Open", 760, "White");
  add("9x4 36kg (90 GSM) White", "White", "9x4", 720, "White");
  add("10x4.5 36kg (90 GSM) White", "White", "10x4.5", 780, "White");
  add("11x5 36kg (90 GSM) White", "White", "11x5", 880, "White");
  add("7.5x5.5 Top Open 36kg (90 GSM) White", "White", "7.5x5.5 Top Open", 780, "White");
  add("8.5x5.75 Top Open 36kg (90 GSM) White", "White", "8.5x5.75 Top Open", 920, "White");
  add("9x6 Top Open 36kg (90 GSM) White", "White", "9x6 Top Open", 960, "White");
  add("DLP 36kg (90 GSM) White", "White", "DLP", 620, "White");
  add("12x10 36kg (90 GSM) White", "White", "12x10", 2000, "White");
  add("14x10 36kg (90 GSM) White", "White", "14x10", 2200, "White");

  add("6x3.5 (120 GSM) White", "White", "6x3.5", 620, "White");
  add("6.5x4 Top Open (120 GSM) White", "White", "6.5x4 Top Open", 740, "White");
  add("7x4 Top Open (120 GSM) White", "White", "7x4 Top Open", 860, "White");
  add("9x4 (120 GSM) White", "White", "9x4", 1020, "White");
  add("10x4.5 (120 GSM) White", "White", "10x4.5", 1140, "White");
  add("11x5 (120 GSM) White", "White", "11x5", 1280, "White");

  // --- COLOUR ---
  add("6.5x4.5 Top Open Colour", "Colour", "6.5x4.5 Top Open", 540, "Colour");
  add("7x5 Side Open Colour", "Colour", "7x5 Side Open", 640, "Colour");
  add("DLP Colour", "Colour", "DLP", 540, "Colour");
  add("10x4.5 Colour", "Colour", "10x4.5", 680, "Colour");
  add("7x5 Top Open Colour", "Colour", "7x5 Top Open", 660, "Colour");
  add("7.5x5.5 Top Open Colour", "Colour", "7.5x5.5 Top Open", 680, "Colour");
  add("9x6 Top Open Colour", "Colour", "9x6 Top Open", 880, "Colour");
  add("9x4 Colour", "Colour", "9x4", 620, "Colour");
  add("6.5x4 Side Open Colour", "Colour", "6.5x4 Side Open", 540, "Colour");

  // --- YELLOW LAMINATED (95 GSM) ---
  add("9x4 (95 GSM) Yellow Laminated", "Yellow Laminated", "9x4", 1100, "Yellow");
  add("10x4.5 (95 GSM) Yellow Laminated", "Yellow Laminated", "10x4.5", 1200, "Yellow");
  add("11x5 (95 GSM) Yellow Laminated", "Yellow Laminated", "11x5", 1300, "Yellow");
  add("12x6 (95 GSM) Yellow Laminated", "Yellow Laminated", "12x6", 1700, "Yellow");
  add("10x8 (95 GSM) Yellow Laminated", "Yellow Laminated", "10x8", 1800, "Yellow");
  add("12x10 (95 GSM) Yellow Laminated", "Yellow Laminated", "12x10", 2400, "Yellow");
  add("14x10 (95 GSM) Yellow Laminated", "Yellow Laminated", "14x10", 2600, "Yellow");
  add("16x12 (95 GSM) Yellow Laminated", "Yellow Laminated", "16x12", 3500, "Yellow");

  // --- GREEN CLOTHLINED (80 GSM) ---
  add("11x5 (80 GSM) Green Clothlined", "Green Clothlined", "11x5", 1900, "Green");
  add("12x6 (80 GSM) Green Clothlined", "Green Clothlined", "12x6", 2400, "Green");
  add("10x8 (80 GSM) Green Clothlined", "Green Clothlined", "10x8", 2600, "Green");
  add("12x10 (80 GSM) Green Clothlined", "Green Clothlined", "12x10", 3500, "Green");
  add("14x10 (80 GSM) Green Clothlined", "Green Clothlined", "14x10", 4000, "Green");
  add("16x12 (80 GSM) Green Clothlined", "Green Clothlined", "16x12", 5500, "Green");
  add("18x14 (80 GSM) Green Clothlined", "Green Clothlined", "18x14", 6800, "Green");

  // --- GREEN POLYNET ---
  add("11x5 Green Polynet", "Green Polynet", "11x5", 3600, "Green");
  add("12x6 Green Polynet", "Green Polynet", "12x6", 4400, "Green");
  add("10x8 Green Polynet", "Green Polynet", "10x8", 4900, "Green");
  add("12x10 Green Polynet", "Green Polynet", "12x10", 6200, "Green");
  add("14x10 Green Polynet", "Green Polynet", "14x10", 7200, "Green");
  add("16x12 Green Polynet", "Green Polynet", "16x12", 9800, "Green");
  add("18x14 Green Polynet", "Green Polynet", "18x14", 14000, "Green");

  return products;
};`;

content = content.replace(/const generateCatalog = \(\): Product\[\] => \{[\s\S]*?return products;\n\};/, replacement);
fs.writeFileSync('services/inventoryService.ts', content);
