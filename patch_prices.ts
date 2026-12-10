import fs from 'fs';

let content = fs.readFileSync('App.tsx', 'utf8');

const target = `    let changed = false;
    p = p.map(prod => {
        if (prod.name.endsWith(' Envelope') || prod.category.endsWith(' Envelope')) {
            changed = true;
            return {
                ...prod,
                name: prod.name.replace(/ Envelope$/i, '').trim(),
                category: prod.category.replace(/ Envelope$/i, '').trim()
            };
        }
        return prod;
    });`;

const replacement = `    const newPrices: Record<string, number> = {
        "6x3.5 19kg (50 GSM) Kraft": 270,
        "9x4 19kg (50 GSM) Kraft": 360,
        "10x4.5 19kg (50 GSM) Kraft": 400,
        "11x5 19kg (50 GSM) Kraft": 440,
        "12x5 19kg (50 GSM) Kraft": 480,
        
        "6x3.5 23kg (60 GSM) Kraft": 350,
        "6.5x4.5 23kg (60 GSM) Kraft": 360,
        "9x4 23kg (60 GSM) Kraft": 480,
        "10x4.5 23kg (60 GSM) Kraft": 530,
        "11x5 23kg (60 GSM) Kraft": 580,
        "12x5 23kg (60 GSM) Kraft": 640,
        "12x6 23kg (60 GSM) Kraft": 900,
        "9x6 23kg (60 GSM) Kraft": 660,
        "10x8 23kg (60 GSM) Kraft": 920,
        "12x10 23kg (60 GSM) Kraft": 1400,
        "14x10 23kg (60 GSM) Kraft": 1500,
        "16x12 23kg (60 GSM) Kraft": 2200,

        "6x3.5 28.8kg (70 GSM) Kraft": 400,
        "9x4 28.8kg (70 GSM) Kraft": 580,
        "10x4.5 28.8kg (70 GSM) Kraft": 640,
        "11x5 28.8kg (70 GSM) Kraft": 700,
        "12x5 28.8kg (70 GSM) Kraft": 760,
        "9x4 Short Size 28.8kg (70 GSM) Kraft": 460,
        "10x4.5 Short Size 28.8kg (70 GSM) Kraft": 500,
        "11x5 Short Size 28.8kg (70 GSM) Kraft": 540,
        "12x5 Short Size 28.8kg (70 GSM) Kraft": 580,

        "6x3.5 32.9kg (80 GSM) Kraft": 450,
        "9x4 32.9kg (80 GSM) Kraft": 680,
        "10x4.5 32.9kg (80 GSM) Kraft": 740,
        "11x5 32.9kg (80 GSM) Kraft": 800,
        "12x5 32.9kg (80 GSM) Kraft": 860,
        "12x6 32.9kg (80 GSM) Kraft": 1100,
        "9x6 32.9kg (80 GSM) Kraft": 850,
        "10x8 32.9kg (80 GSM) Kraft": 1200,
        "12x10 32.9kg (80 GSM) Kraft": 1700,
        "14x10 32.9kg (80 GSM) Kraft": 1900,
        "16x12 32.9kg (80 GSM) Kraft": 2700,

        "6x3.5 16kg (60 GSM) White": 300,
        "6x3.5 Top Open 16kg (60 GSM) White": 330,
        "6.5x4 Top Open 16kg (60 GSM) White": 340,
        "6.5x4 Side Open 16kg (60 GSM) White": 420,
        "7x4 Top Open 16kg (60 GSM) White": 420,
        "7x5 Side Open 16kg (60 GSM) White": 530,
        "7x5 Top Open 16kg (60 GSM) White": 540,
        "9x4 16kg (60 GSM) White": 500,
        "10x4.5 16kg (60 GSM) White": 560,
        "11x5 16kg (60 GSM) White": 640,
        "9x4 Short Size 16kg (60 GSM) White": 420,
        "10x4.5 Short Size 16kg (60 GSM) White": 460,
        "11x5 Short Size 16kg (60 GSM) White": 500,
        "7.5x5.5 Top Open 16kg (60 GSM) White": 550,
        "7.5x5.5 Side Open 16kg (60 GSM) White": 550,
        "8.5x5.75 Top Open 16kg (60 GSM) White": 660,
        "9x6 Top Open 16kg (60 GSM) White": 740,
        "11x8 16kg (60 GSM) White": 1150, 
        "DLP 16kg (60 GSM) White": 420,
        "12x10 16kg (60 GSM) White": 1400,

        "6x3.5 27kg Hindusthan (70 GSM) White": 350,
        "6.5x4 Top Open 27kg Hindusthan (70 GSM) White": 400,
        "7x4 Top Open 27kg Hindusthan (70 GSM) White": 480,
        "7x5 Side Open 27kg Hindusthan (70 GSM) White": 580,
        "7x5 Top Open 27kg Hindusthan (70 GSM) White": 600,
        "9x4 27kg Hindusthan (70 GSM) White": 560,
        "10x4.5 27kg Hindusthan (70 GSM) White": 620,
        "11x5 27kg Hindusthan (70 GSM) White": 700,
        "7.5x5.5 Top Open 27kg Hindusthan (70 GSM) White": 620,
        "8.5x5.75 Top Open 27kg Hindusthan (70 GSM) White": 720,
        "9x6 Top Open 27kg Hindusthan (70 GSM) White": 800,
        "DLP 27kg Hindusthan (70 GSM) White": 480,

        "6x3.5 31kg (80 GSM) White": 400,
        "6.5x4 Top Open 31kg (80 GSM) White": 460,
        "7x4 Top Open 31kg (80 GSM) White": 540,
        "7x5 Side Open 31kg (80 GSM) White": 640,
        "7x5 Top Open 31kg (80 GSM) White": 660,
        "9x4 31kg (80 GSM) White": 620,
        "10x4.5 31kg (80 GSM) White": 680,
        "11x5 31kg (80 GSM) White": 780,
        "7.5x5.5 Top Open 31kg (80 GSM) White": 680,
        "7.5x5.5 Side Open 31kg (80 GSM) White": 680,
        "8.5x5.75 Top Open 31kg (80 GSM) White": 800,
        "9x6 Top Open 31kg (80 GSM) White": 860,
        "11x8 31kg (80 GSM) White": 1400,
        "DLP 31kg (80 GSM) White": 540,
        "12x10 31kg (80 GSM) White": 1600,
        "14x10 31kg (80 GSM) White": 1800,

        "6x3.5 36kg (90 GSM) White": 480,
        "6.5x4 Top Open 36kg (90 GSM) White": 560,
        "7x4 Top Open 36kg (90 GSM) White": 620,
        "7x5 Side Open 36kg (90 GSM) White": 740,
        "7x5 Top Open 36kg (90 GSM) White": 760,
        "9x4 36kg (90 GSM) White": 720,
        "10x4.5 36kg (90 GSM) White": 780,
        "11x5 36kg (90 GSM) White": 880,
        "7.5x5.5 Top Open 36kg (90 GSM) White": 780,
        "8.5x5.75 Top Open 36kg (90 GSM) White": 920,
        "9x6 Top Open 36kg (90 GSM) White": 960,
        "DLP 36kg (90 GSM) White": 620,
        "12x10 36kg (90 GSM) White": 2000,
        "14x10 36kg (90 GSM) White": 2200,

        "6x3.5 (120 GSM) White": 620,
        "6.5x4 Top Open (120 GSM) White": 740,
        "7x4 Top Open (120 GSM) White": 860,
        "9x4 (120 GSM) White": 1020,
        "10x4.5 (120 GSM) White": 1140,
        "11x5 (120 GSM) White": 1280,

        "6.5x4.5 Top Open Colour": 540,
        "7x5 Side Open Colour": 640,
        "DLP Colour": 540,
        "10x4.5 Colour": 680,
        "7x5 Top Open Colour": 660,
        "7.5x5.5 Top Open Colour": 680,
        "9x6 Top Open Colour": 880,
        "9x4 Colour": 620,
        "6.5x4 Side Open Colour": 540,

        "9x4 (95 GSM) Yellow Laminated": 1100,
        "10x4.5 (95 GSM) Yellow Laminated": 1200,
        "11x5 (95 GSM) Yellow Laminated": 1300,
        "12x6 (95 GSM) Yellow Laminated": 1700,
        "10x8 (95 GSM) Yellow Laminated": 1800,
        "12x10 (95 GSM) Yellow Laminated": 2400,
        "14x10 (95 GSM) Yellow Laminated": 2600,
        "16x12 (95 GSM) Yellow Laminated": 3500,

        "11x5 (80 GSM) Green Clothlined": 1900,
        "12x6 (80 GSM) Green Clothlined": 2400,
        "10x8 (80 GSM) Green Clothlined": 2600,
        "12x10 (80 GSM) Green Clothlined": 3500,
        "14x10 (80 GSM) Green Clothlined": 4000,
        "16x12 (80 GSM) Green Clothlined": 5500,
        "18x14 (80 GSM) Green Clothlined": 6800,

        "11x5 Green Polynet": 3600,
        "12x6 Green Polynet": 4400,
        "10x8 Green Polynet": 4900,
        "12x10 Green Polynet": 6200,
        "14x10 Green Polynet": 7200,
        "16x12 Green Polynet": 9800,
        "18x14 Green Polynet": 14000
    };

    let changed = false;
    p = p.map(prod => {
        let isChanged = false;
        let newName = prod.name;
        let newCat = prod.category;
        
        if (newName.endsWith(' Envelope') || newCat.endsWith(' Envelope')) {
            isChanged = true;
            newName = newName.replace(/ Envelope$/i, '').trim();
            newCat = newCat.replace(/ Envelope$/i, '').trim();
        }

        let newPrice = prod.price;
        if (newPrices[newName] && newPrices[newName] !== prod.price) {
            newPrice = newPrices[newName];
            isChanged = true;
        }

        if (isChanged) {
            changed = true;
            return {
                ...prod,
                name: newName,
                category: newCat,
                price: newPrice
            };
        }
        return prod;
    });`;

if(content.includes(target)) {
    content = content.replace(target, replacement);
    fs.writeFileSync('App.tsx', content);
    console.log("Patched prices in App.tsx!");
} else {
    console.log("Could not find target in App.tsx");
}
