import fs from 'fs';

for (const file of ['components/PointOfSale.tsx', 'components/FactoryOutbound.tsx']) {
    let content = fs.readFileSync(file, 'utf8');
    
    // Fix the broken string
    content = content.replace(/\\\\const PointOfSale = \(\) => \{/g, '\\\\$&');
    content = content.replace(/\\\\const FactoryOutbound: React\.FC<FactoryOutboundProps> = \(\{ products, onTransferCreated \}\) => \{/g, '\\\\$&');
    
    fs.writeFileSync(file, content);
}
console.log("Fixed $&");
