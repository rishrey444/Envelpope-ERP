import fs from 'fs';
let ledger = fs.readFileSync('components/CustomerLedger.tsx', 'utf8');

const oldTotalBlock = `<div className="flex justify-end border-t-2 border-black pt-4">
            <div className="text-right">
                <p className="text-xs text-gray-500 uppercase font-bold">Total Amount</p>
                <p className="text-3xl font-black font-mono">₹{data.total.toFixed(2)}</p>
            </div>
        </div>`;

const newTotalBlock = `<div className="w-full flex flex-col items-end border-t-2 border-black pt-4">
            <div className="w-1/2">
                <div className="flex justify-between py-1">
                    <span className="text-gray-500 font-bold uppercase">Previous Due</span>
                    <span className="font-mono font-bold text-gray-500">₹{(customer.currentBalance - data.total).toFixed(2)}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-gray-300">
                    <span className="text-gray-500 font-bold uppercase">Today's Bill</span>
                    <span className="font-mono font-bold text-blue-700">₹{data.total.toFixed(2)}</span>
                </div>
                <div className="flex justify-between py-2">
                    <span className="text-lg font-black uppercase">Total Due</span>
                    <span className="text-2xl font-black font-mono text-red-600">₹{customer.currentBalance.toFixed(2)}</span>
                </div>
            </div>
        </div>`;

ledger = ledger.replace(oldTotalBlock, newTotalBlock);

fs.writeFileSync('components/CustomerLedger.tsx', ledger);
console.log("BillTemplate updated.");
