import fs from 'fs';

for (const file of ['components/PointOfSale.tsx', 'components/FactoryOutbound.tsx']) {
    let content = fs.readFileSync(file, 'utf8');

    // Extract getDisplaySize
    const displaySizeRegex = /const getDisplaySize = \(p: Product\) => \{[\s\S]*?\n\s*};\n/;
    const displaySizeMatch = content.match(displaySizeRegex);
    if (displaySizeMatch) {
        content = content.replace(displaySizeMatch[0], '');
    }

    // Extract getQualityLabel
    const qualityLabelRegex = /const getQualityLabel = \(p: Product\) => \{[\s\S]*?\n\s*};\n/;
    const qualityLabelMatch = content.match(qualityLabelRegex);
    if (qualityLabelMatch) {
        content = content.replace(qualityLabelMatch[0], '');
    }

    // Extract getRemainingStock if present
    const remainingStockRegex = /const getRemainingStock = \(p: Product\) => \{[\s\S]*?\n\s*};\n/;
    const remainingStockMatch = content.match(remainingStockRegex);
    if (remainingStockMatch) {
        content = content.replace(remainingStockMatch[0], '');
    }

    // Insert at top of component
    const compName = file.includes('PointOfSale') ? 'export default function PointOfSale' : 'export default function FactoryOutbound';
    // Actually they might be defined as `const PointOfSale = ({...}) => {`
    const insertRegex = /(const PointOfSale = \(.*?\) => \{|export default function PointOfSale\(.*?\) \{|const FactoryOutbound = \(.*?\) => \{|export default function FactoryOutbound\(.*?\) \{)/;
    
    const toInsert = [
        displaySizeMatch ? displaySizeMatch[0] : '',
        qualityLabelMatch ? qualityLabelMatch[0] : '',
        remainingStockMatch ? remainingStockMatch[0] : ''
    ].join('\n');

    content = content.replace(insertRegex, `$1\n${toInsert}\n`);
    
    fs.writeFileSync(file, content);
}
console.log("Fixed hoisting");
