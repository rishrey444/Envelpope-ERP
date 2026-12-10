import { InventoryService } from './services/inventoryService';

async function test() {
    try {
        const products = await InventoryService.getProducts();
        console.log("Total Products:", products.length);
        const badSize = products.filter(p => !p.size || String(p.size) === 'null' || p.size === 'Unknown Size');
        console.log("Bad Size Products:", badSize.length);
        
        let errorFound = false;
        
        // Test getDisplaySize from FactoryOutbound
        const getDisplaySize = (p) => {
            let s = p.size;
            if (!p.name) return s;
            const lowerName = p.name.toLowerCase();
            if (lowerName.includes("top open")) s += " Top";
            else if (lowerName.includes("side open")) s += " Side";
            else if (lowerName.includes("short") && !s.toLowerCase().includes("short")) s += " Short";
            return s;
        };
        
        products.forEach(p => {
            try {
                getDisplaySize(p);
            } catch (e) {
                console.error("Error in getDisplaySize for product:", p.name, e);
                errorFound = true;
            }
        });
        
        // Test getQualityLabel from FactoryOutbound
        const getQualityLabel = (p) => {
            if (!p || !p.name) return "Standard";
            let label = p.name;
            if (p.category) {
                const catWords = p.category.split(' ');
                catWords.forEach(w => {
                    if (w === 'Envelope') return;
                    const reg = new RegExp(w, "gi");
                    label = label.replace(reg, '');
                });
                label = label.replace(/Envelope/gi, '');
            }
            if (p.size) {
                const sreg = new RegExp(p.size, "gi");
                label = label.replace(sreg, '');
            }
            if (p.variantColor) {
                const creg = new RegExp(p.variantColor, "gi");
                label = label.replace(creg, '');
            }
            label = label.replace(/\s+/g, ' ');
            return label.trim() || 'Standard';
        };

        products.forEach(p => {
            try {
                getQualityLabel(p);
            } catch (e) {
                console.error("Error in getQualityLabel for product:", p.name, e);
                errorFound = true;
            }
        });
        
        if (!errorFound) console.log("No rendering errors found in functions!");
    } catch (e) {
        console.error(e);
    }
}
test();
