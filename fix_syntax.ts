import fs from 'fs';
let content = fs.readFileSync('components/FactoryOutbound.tsx', 'utf8');

// The extra </div> is right after the one we inserted.
content = content.replace(/<\/div>\n                       <\/div>/, '</div>');

fs.writeFileSync('components/FactoryOutbound.tsx', content);
