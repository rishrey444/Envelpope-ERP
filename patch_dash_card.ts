import fs from 'fs';

let content = fs.readFileSync('components/Dashboard.tsx', 'utf8');

const target = `<div key={p.id} className="bg-red-50 border-2 border-red-200 rounded-xl p-4 flex flex-col justify-between hover:shadow-md transition-all group">
                              <div>
                                  <div className="font-black text-gray-900 leading-tight">{p.name}</div>
                                  <div className="text-xs font-bold text-red-500 mt-1">{p.category.replace(' Envelope', '')} • {p.size}</div>
                              </div>
                              <div className="mt-4 pt-2 border-t border-red-200/50">
                                  <div className="text-2xl font-black font-mono text-red-600 animate-pulse">{p.current_stock_office.toLocaleString()}</div>
                              </div>
                          </div>`;

const replacement = `<div key={p.id} className="rounded-xl flex flex-col overflow-hidden shadow border border-gray-200 hover:shadow-md transition-all group">
                              <div className={\`p-3 flex-1 flex flex-col justify-between \${
                                  p.category.includes('White') ? 'bg-white text-gray-900' :
                                  p.category.includes('Kraft') ? 'bg-amber-100 text-amber-900' :
                                  p.category.includes('Colour') ? 'bg-blue-100 text-blue-900' :
                                  p.category.includes('Yellow') ? 'bg-yellow-100 text-yellow-900' :
                                  p.category.includes('Green') ? 'bg-green-100 text-green-900' :
                                  'bg-gray-100 text-gray-900'
                              }\`}>
                                  <div className="font-black leading-tight text-sm">{p.name}</div>
                                  <div className="text-xs font-bold opacity-75 mt-1">{p.category.replace(' Envelope', '')} • {p.size}</div>
                              </div>
                              <div className={\`p-3 flex items-center justify-between \${
                                  p.current_stock_office < 1000 ? 'bg-red-600 text-white' : 
                                  p.current_stock_office < 5000 ? 'bg-red-400 text-white' : 
                                  'bg-green-500 text-white'
                              }\`}>
                                  <div className="text-xs font-bold uppercase tracking-wider">STOCK</div>
                                  <div className="text-xl font-black font-mono">{p.current_stock_office.toLocaleString()}</div>
                              </div>
                          </div>`;

content = content.replace(target, replacement);

fs.writeFileSync('components/Dashboard.tsx', content);
console.log("Patched dashboard cards!");
