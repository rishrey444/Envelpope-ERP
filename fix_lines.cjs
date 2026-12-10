const fs = require('fs');
let code = fs.readFileSync('components/CuttingOrders.tsx', 'utf8');

const regex = /\}\)\(\)\n    \)\}<\/div>\n                                                \)\n                                            \}\)\}/g;
const replacement = `        })()
    )}
</div>
                                                )
                                            })}`;

code = code.replace(regex, replacement);
fs.writeFileSync('components/CuttingOrders.tsx', code);
