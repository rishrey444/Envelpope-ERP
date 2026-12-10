import fs from 'fs';
let pos = fs.readFileSync('components/PointOfSale.tsx', 'utf8');

const qualityOldRegex = /\{step === WizardStep\.QUALITY && \([\s\S]*?<\/div>\n                    \)\}/;

const qualityNew = `{step === WizardStep.QUALITY && (
                        <div className="grid grid-cols-2 lg:grid-cols-3 gap-6 h-full content-start">
                            {availableQualities.map((qStr, idx) => (
                                <button key={idx} onClick={() => handleQualitySelect(qStr as string)} className="bg-white border-b-8 border-gray-300 p-8 rounded-3xl shadow-lg transform transition-all active:scale-95 active:border-b-0 active:translate-y-2 flex flex-col items-center justify-center min-h-[160px] hover:border-blue-400 relative">
                                    <div className="text-2xl font-black text-center text-gray-900 leading-tight mb-2">{qStr as string}</div>
                                </button>
                            ))}
                        </div>
                    )}`;

pos = pos.replace(qualityOldRegex, qualityNew);
fs.writeFileSync('components/PointOfSale.tsx', pos);
console.log("Quality UI fixed.");
