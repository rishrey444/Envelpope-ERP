import fs from 'fs';

for (const file of ['components/PointOfSale.tsx', 'components/FactoryOutbound.tsx']) {
    let content = fs.readFileSync(file, 'utf8');
    content = content.replace(/let label = p\.name;/, 'let label = String(p.name);');
    fs.writeFileSync(file, content);
    console.log("Patched " + file);
}
