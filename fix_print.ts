import fs from 'fs';

let content = fs.readFileSync('components/SaturdayPayroll.tsx', 'utf8');

// Replace the hidden print area
const oldPrintArea = `            {/* --- HIDDEN PRINT AREA --- */}
            <div className="hidden print:block absolute top-0 left-0 w-full bg-white z-[9999]">
                <PayrollPrintTemplate mode={printMode} data={printData} />
            </div>`;

const newPrintArea = `            {printMode && (
                <div className="fixed inset-0 z-50 bg-gray-900 bg-opacity-90 flex items-center justify-center p-4 print:p-0 print:bg-white print:static print:block overflow-y-auto">
                    <style>{\`
                      @media print { 
                        @page { margin: 0; size: a4 auto; } 
                        body * { visibility: hidden; } 
                        #payroll-print-modal, #payroll-print-modal * { visibility: visible; } 
                        #payroll-print-modal { position: absolute; left: 0; top: 0; width: 100%; margin: 0; padding: 20px; box-shadow: none; border: none; } 
                        .no-print { display: none !important; } 
                      } 
                    \`}</style>
                    <div id="payroll-print-modal" className="bg-white w-full max-w-4xl rounded-xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-300 my-8">
                        <div className="p-8">
                            <PayrollPrintTemplate mode={printMode} data={printData} />
                        </div>
                        <div className="bg-gray-50 p-4 flex flex-col space-y-3 no-print">
                            <div className="flex space-x-3">
                                <button onClick={() => {
                                    try {
                                        window.print();
                                    } catch (e) {
                                        console.error(e);
                                    }
                                }} className="flex-1 bg-gray-900 text-white py-3 rounded-lg font-bold flex items-center justify-center space-x-2 hover:bg-gray-800">
                                    <Printer size={18} /><span>Print Now</span>
                                </button>
                                <button onClick={() => { 
                                    setPrintMode(null);
                                    setPrintData(null);
                                }} className="flex-1 bg-gray-200 text-gray-800 py-3 rounded-lg font-bold hover:bg-gray-300 transition-colors">
                                    Cancel
                                </button>
                            </div>
                            {(() => {
                                const isIframe = window !== window.parent;
                                return isIframe ? (
                                   <div className="text-center text-xs text-red-600 font-bold bg-red-50 p-2 rounded border border-red-200 mt-2">
                                      ⚠️ <b>Browser Print Blocked in Preview.</b><br/>To see the print dialog, click the "Open in New Tab" icon at the top right of this window.
                                   </div>
                                ) : null;
                            })()}
                        </div>
                    </div>
                </div>
            )}`;

content = content.replace(oldPrintArea, newPrintArea);

// Modify handle functions to not auto-print immediately
content = content.replace(/setTimeout\(\(\) => window\.print\(\), 300\);/g, '');

fs.writeFileSync('components/SaturdayPayroll.tsx', content);
console.log("Fixed payroll print");
