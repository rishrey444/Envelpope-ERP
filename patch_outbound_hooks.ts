import fs from 'fs';

let content = fs.readFileSync('components/FactoryOutbound.tsx', 'utf8');

// fix availableSizes
content = content.replace(/const availableSizes = useMemo\(\(\) => \{[\s\S]*?\}, \[products, selectedCategory, items\]\);/,
`const availableSizes = useMemo(() => {
    // Return all sizes available in factory stock
    return Array.from(new Set(products.filter(p => getRemainingStock(p) > 0).map(p => getDisplaySize(p)))).sort((a, b) => {
        const numA = parseFloat(a) || 0;
        const numB = parseFloat(b) || 0;
        return numA - numB;
    });
}, [products, items]);`);

// fix availableQualities
content = content.replace(/const availableQualities = useMemo\(\(\) => \{[\s\S]*?\}, \[products, selectedCategory, selectedSizeDisplay, items\]\);/,
`const availableQualities = useMemo(() => {
      if (!selectedSizeDisplay) return [];
      
      const matching = products.filter(p => {
          return getDisplaySize(p) === selectedSizeDisplay && 
                 getRemainingStock(p) > 0;
      });
      return Array.from(new Set(matching.map(p => getQualityLabel(p))));
  }, [products, selectedSizeDisplay, items]);`);
  
// fix availableCategories
content = content.replace(/const availableCategories = useMemo\(\(\) => \{[\s\S]*?\}, \[products, selectedSizeDisplay, selectedQuality\]\);/,
`const availableCategories = useMemo(() => {
        if (!selectedSizeDisplay || !selectedQuality) return [];
        const matching = products.filter(p => getDisplaySize(p) === selectedSizeDisplay && getQualityLabel(p) === selectedQuality && getRemainingStock(p) > 0);
        return Array.from(new Set(matching.map(p => p.category)));
    }, [products, selectedSizeDisplay, selectedQuality, items]);`);

fs.writeFileSync('components/FactoryOutbound.tsx', content);
console.log("Hooks fixed in FactoryOutbound.");
