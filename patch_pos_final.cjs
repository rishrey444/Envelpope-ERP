const fs = require('fs');
let code = fs.readFileSync('components/PointOfSale.tsx', 'utf8');

const targetBtn = `                    <button onClick={() => handleModeSelect('WHOLESALE')} className="flex flex-col items-center justify-center p-12 bg-purple-600 text-white rounded-3xl shadow-xl hover:bg-purple-700 transition-all active:scale-95 group">
                        <div className="bg-white/20 p-4 rounded-full mb-4 group-hover:scale-110 transition-transform"><Upload size={48} /></div>
                        <span className="text-3xl font-black">WHOLESALE</span>
                        <span className="text-purple-100 font-bold mt-2">Inventory Out</span>
                    </button>`;

code = code.replace(targetBtn, '');

// Process sale logic for WHOLESALE
const targetLogic = `        if (mode === 'WHOLESALE') {
            if (!wholesaleBuyer || !wholesaleRef) {
                alert('Please provide buyer and reference for wholesale transfer');
                setIsCheckingOut(false);
                return;
            }
        }`;
code = code.replace(targetLogic, '');

// Wholesale save call
const targetSave = `        try {
            if (mode === 'WHOLESALE') {
                await InventoryService.createSale(wholesaleBuyer, cart, undefined, false, wholesaleRef, parseFloat(wholesaleAmount) || 0, receiptBase64 as string, 'PENDING', undefined, 'OFFICE');
                setReceiptData({
                    id: \`WS-\${Date.now()}\`,
                    customerName: wholesaleBuyer,
                    date: new Date().toISOString(),
                    items: cart,
                    paymentMode: 'WHOLESALE',
                    total: parseFloat(wholesaleAmount) || 0,
                    status: 'PENDING'
                });
            } else {
                const saleId = await InventoryService.createSale(
                    mode === 'RETAIL' ? (retailAccount?.name || 'Walk-in') : 'Walk-in',
                    cart,`;

const newSave = `        try {
            {
                const saleId = await InventoryService.createSale(
                    mode === 'RETAIL' ? (retailAccount?.name || 'Walk-in') : 'Walk-in',
                    cart,`;

code = code.replace(targetSave, newSave);

const targetModal = `            {mode === 'WHOLESALE' && (
                <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-3xl w-full max-w-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
                        <div className="p-6 bg-purple-50 flex justify-between items-center border-b border-purple-100">
                            <h3 className="font-black text-2xl text-purple-900 flex items-center gap-3">
                                <Upload size={28} /> Wholesale Transfer
                            </h3>
                            <button onClick={() => setMode('CASH')} className="p-2 hover:bg-purple-200 rounded-full text-purple-700">
                                <X size={24} />
                            </button>
                        </div>
                        <div className="p-6 overflow-y-auto">
                            <div className="space-y-4 mb-6">
                                <div>
                                    <label className="block text-sm font-bold text-gray-500 uppercase mb-2">Buyer / Consignee</label>
                                    <input 
                                        type="text" 
                                        placeholder="Enter buyer name"
                                        value={wholesaleBuyer}
                                        onChange={(e) => setWholesaleBuyer(e.target.value)}
                                        className="w-full p-4 border-2 border-gray-200 rounded-xl font-bold focus:border-purple-500 outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-gray-500 uppercase mb-2">Reference / Invoice No</label>
                                    <input 
                                        type="text" 
                                        placeholder="Enter ref #"
                                        value={wholesaleRef}
                                        onChange={(e) => setWholesaleRef(e.target.value)}
                                        className="w-full p-4 border-2 border-gray-200 rounded-xl font-bold focus:border-purple-500 outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-gray-500 uppercase mb-2">Amount (Optional)</label>
                                    <input 
                                        type="number" 
                                        placeholder="Enter amount (₹)"
                                        value={wholesaleAmount}
                                        onChange={(e) => setWholesaleAmount(e.target.value)}
                                        className="w-full p-4 border-2 border-gray-200 rounded-xl font-bold focus:border-purple-500 outline-none"
                                    />
                                </div>
                            </div>
                            
                            <div className="bg-gray-50 p-4 rounded-xl border border-gray-200">
                                <h4 className="font-bold text-gray-700 mb-2">Items to Transfer</h4>
                                <div className="space-y-2">
                                    {cart.map((item, idx) => (
                                        <div key={idx} className="flex justify-between items-center text-sm font-bold">
                                            <span className="text-gray-600">{item.productName}</span>
                                            <span className="text-purple-600">{item.quantity} {item.unit}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                        <div className="p-6 bg-gray-50 border-t flex gap-4">
                            <button onClick={() => setMode('CASH')} className="flex-1 py-4 font-bold text-gray-600 bg-white border-2 border-gray-200 rounded-xl hover:bg-gray-100">Cancel</button>
                            <button onClick={processSale} disabled={!wholesaleRef || !wholesaleBuyer} className="flex-1 py-4 font-bold text-white bg-purple-600 rounded-xl hover:bg-purple-700 disabled:opacity-50 shadow-lg">Confirm</button>
                        </div>
                    </div>
                </div>
            )}`;

code = code.replace(targetModal, '');

fs.writeFileSync('components/PointOfSale.tsx', code);
