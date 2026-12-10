import fs from 'fs';

for (const file of ['components/PointOfSale.tsx', 'components/FactoryOutbound.tsx']) {
    let content = fs.readFileSync(file, 'utf8');
    
    // Fix the broken string
    content = content.split("\\\\const PointOfSale = () => {").join("\\\\$&");
    content = content.split("\\\\const FactoryOutbound: React.FC<FactoryOutboundProps> = ({ products, onTransferCreated }) => {").join("\\\\$&");
    content = content.split("\\const PointOfSale = () => {").join("\\$&");
    content = content.split("\\const FactoryOutbound: React.FC<FactoryOutboundProps> = ({ products, onTransferCreated }) => {").join("\\$&");
    
    fs.writeFileSync(file, content);
}
console.log("Fixed again");
