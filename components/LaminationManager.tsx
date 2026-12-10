import React, { useState, useEffect, useMemo } from 'react';
import { LaminationEntry, LaminationPayment, PaperStock, Product, Staff, CuttingOutput } from '../types';
import { InventoryService } from '../services/inventoryService';
import { 
  Layers, Plus, Truck, ArrowDownToLine, Scissors, DollarSign, Calendar, 
  CheckCircle2, Clock, AlertTriangle, Search, Filter, Trash2, Edit3, 
  ChevronRight, RefreshCw, FileText, ArrowRight, Package, Sparkles, X
} from 'lucide-react';

interface LaminationManagerProps {
  products: Product[];
  onUpdate?: () => void;
}

const STANDARD_SIZES = [
  '10x4.5',
  '11x5',
  '12x6',
  '10x8',
  '12x10',
  '14x10',
  '16x12',
  '18x14'
];

export const LaminationManager: React.FC<LaminationManagerProps> = ({ products, onUpdate }) => {
  const [entries, setEntries] = useState<LaminationEntry[]>([]);
  const [payments, setPayments] = useState<LaminationPayment[]>([]);
  const [paperStock, setPaperStock] = useState<PaperStock[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [activeTab, setActiveTab] = useState<'ENTRIES' | 'READY_TO_CUT' | 'PAYMENTS'>('ENTRIES');
  const [searchTerm, setSearchTerm] = useState('');
  const [sizeFilter, setSizeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Modals
  const [isDispatchModalOpen, setIsDispatchModalOpen] = useState(false);
  const [isReceiveModalOpen, setIsReceiveModalOpen] = useState(false);
  const [isCutModalOpen, setIsCutModalOpen] = useState(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState<LaminationEntry | null>(null);

  // Dispatch Form State
  const [vendorName, setVendorName] = useState('Standard Lamination Works');
  const [envelopeSize, setEnvelopeSize] = useState('11x5');
  const [customSize, setCustomSize] = useState('');
  const [isCustomSize, setIsCustomSize] = useState(false);
  const [selectedPaperId, setSelectedPaperId] = useState('');
  const [customPaperType, setCustomPaperType] = useState('Yellow 95 GSM Paper');
  const [reamsSent, setReamsSent] = useState('');
  const [sheetsSent, setSheetsSent] = useState('');
  const [ratePerReam, setRatePerReam] = useState('');
  const [dispatchDate, setDispatchDate] = useState(new Date().toISOString().split('T')[0]);
  const [dispatchNotes, setDispatchNotes] = useState('');

  // Receive Form State
  const [receivedSheets, setReceivedSheets] = useState('');
  const [receivedReams, setReceivedReams] = useState('');
  const [receiveDate, setReceiveDate] = useState(new Date().toISOString().split('T')[0]);

  // Send to Cutting Form State
  const [selectedCutterId, setSelectedCutterId] = useState('');
  const [upsMultiplier, setUpsMultiplier] = useState('2');
  const [targetProductId, setTargetProductId] = useState('');

  // Payment Form State
  const [payVendorName, setPayVendorName] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState<'CASH' | 'UPI'>('CASH');
  const [payDate, setPayDate] = useState(new Date().toISOString().split('T')[0]);
  const [payNotes, setPayNotes] = useState('');

  const refreshAll = async () => {
    const e = await InventoryService.getLaminationEntries();
    const p = await InventoryService.getLaminationPayments();
    const ps = await InventoryService.getPaperStock();
    const s = await InventoryService.getStaff();
    setEntries(e);
    setPayments(p);
    setPaperStock(ps);
    setStaff(s);
    if (onUpdate) onUpdate();
  };

  useEffect(() => {
    refreshAll();
    const handleSync = () => refreshAll();
    window.addEventListener('storage-update', handleSync);
    return () => window.removeEventListener('storage-update', handleSync);
  }, []);

  const cutters = useMemo(() => staff.filter(s => s.role === 'CUTTER'), [staff]);

  // Handle auto-conversions in Dispatch Modal
  const handleReamsChange = (val: string) => {
    setReamsSent(val);
    const r = parseFloat(val);
    if (!isNaN(r)) {
      setSheetsSent(String(Math.round(r * 500)));
    } else {
      setSheetsSent('');
    }
  };

  const handleSheetsChange = (val: string) => {
    setSheetsSent(val);
    const s = parseInt(val);
    if (!isNaN(s)) {
      setReamsSent(String(parseFloat((s / 500).toFixed(2))));
    } else {
      setReamsSent('');
    }
  };

  // Dispatch Submit
  const handleDispatchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalSize = isCustomSize ? customSize.trim() : envelopeSize;
    if (!finalSize) {
      alert("Please specify envelope size for lamination.");
      return;
    }
    const s = parseInt(sheetsSent);
    const r = parseFloat(reamsSent) || (s / 500);
    if (isNaN(s) || s <= 0) {
      alert("Please enter a valid quantity of paper sent.");
      return;
    }

    let paperName = customPaperType;
    if (selectedPaperId) {
      const pObj = paperStock.find(p => p.id === selectedPaperId);
      if (pObj) paperName = `${pObj.colour} ${pObj.gsm} GSM (${pObj.size})`;
    }

    const rate = parseFloat(ratePerReam) || 0;
    const totalCost = rate > 0 ? (r * rate) : 0;

    // Find mapped yellow laminated product if available
    const yellowProducts = products.filter(p => p.category === 'Yellow' || p.category.includes('Lamination') || p.name.toLowerCase().includes('yellow') || p.name.toLowerCase().includes('laminated'));
    const matchedProd = yellowProducts.find(p => p.size === finalSize || p.name.includes(finalSize));

    try {
      await InventoryService.addLaminationEntry({
        date: dispatchDate,
        vendorName: vendorName.trim(),
        envelopeSize: finalSize,
        paperType: paperName,
        paperId: selectedPaperId || undefined,
        reamsSent: r,
        sheetsSent: s,
        status: 'SENT_TO_LAMINATION',
        ratePerReamOrSheet: rate,
        rateType: 'PER_REAM',
        totalCost,
        notes: dispatchNotes,
        mappedProductId: matchedProd?.id,
        mappedProductName: matchedProd?.name || `${finalSize} Yellow Laminated Envelope`
      });

      setIsDispatchModalOpen(false);
      resetDispatchForm();
      alert(`✅ Successfully logged ${s.toLocaleString()} sheets (${r} reams) sent to ${vendorName} for size ${finalSize}!`);
      refreshAll();
    } catch (err: any) {
      alert(err.message || "Failed to log dispatch");
    }
  };

  const resetDispatchForm = () => {
    setReamsSent('');
    setSheetsSent('');
    setCustomSize('');
    setIsCustomSize(false);
    setRatePerReam('');
    setDispatchNotes('');
  };

  // Receive Submit
  const handleReceiveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEntry) return;
    const s = parseInt(receivedSheets);
    if (isNaN(s) || s <= 0) {
      alert("Please enter a valid received sheets quantity.");
      return;
    }
    const r = parseFloat(receivedReams) || (s / 500);

    try {
      await InventoryService.receiveLaminationEntry(selectedEntry.id, s, r);
      setIsReceiveModalOpen(false);
      setSelectedEntry(null);
      alert(`✅ Received ${s.toLocaleString()} laminated sheets into Factory ready for cutting!`);
      refreshAll();
    } catch (err: any) {
      alert(err.message || "Failed to receive laminated paper");
    }
  };

  // Send to Cutting Submit
  const handleSendToCuttingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEntry) return;
    const cid = selectedCutterId || cutters[0]?.id || 'ST-CUT-1';
    const ups = parseInt(upsMultiplier) || 2;

    const availableSheets = (selectedEntry.sheetsReceived || selectedEntry.sheetsSent) - (selectedEntry.sheetsCut || 0);
    if (availableSheets <= 0) {
      alert("No available laminated sheets left in this batch.");
      return;
    }

    const plannedQty = availableSheets * ups;
    
    // Matched product
    const targetProd = products.find(p => p.id === targetProductId) || 
                       products.find(p => p.size === selectedEntry.envelopeSize && (p.category === 'Yellow' || p.name.includes('Yellow'))) ||
                       products[0];

    const plannedOutput: CuttingOutput = {
      productId: targetProd?.id || `PROD-LAM-${selectedEntry.envelopeSize}`,
      productName: targetProd?.name || `${selectedEntry.envelopeSize} Yellow Laminated Envelope`,
      size: selectedEntry.envelopeSize,
      plannedQuantity: plannedQty,
      completedQuantity: 0,
      outputType: 'NORMAL'
    };

    try {
      await InventoryService.createCuttingOrderFromLamination(
        selectedEntry.id,
        [plannedOutput],
        cid
      );

      setIsCutModalOpen(false);
      setSelectedEntry(null);
      const targetCutter = staff.find(s => s.id === cid);
      alert(`✂️ Cutting Order created! Assigned to ${targetCutter?.name || 'Cutter'} for ${plannedQty.toLocaleString()} pcs (${ups} UPS from ${availableSheets} sheets).`);
      refreshAll();
    } catch (err: any) {
      alert(err.message || "Failed to create cutting order");
    }
  };

  // Payment Submit
  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(payAmount);
    if (!payVendorName.trim() || isNaN(amt) || amt <= 0) {
      alert("Please enter vendor name and valid amount.");
      return;
    }

    try {
      await InventoryService.addLaminationPayment({
        date: payDate,
        vendorName: payVendorName.trim(),
        amount: amt,
        paymentMode: payMode,
        notes: payNotes
      });
      setIsPaymentModalOpen(false);
      setPayAmount('');
      setPayNotes('');
      alert(`✅ Payment of ₹${amt.toLocaleString()} recorded for ${payVendorName}!`);
      refreshAll();
    } catch (err: any) {
      alert(err.message || "Failed to record payment");
    }
  };

  // Summary Metrics
  const metrics = useMemo(() => {
    let pendingSheetsAtVendor = 0;
    let receivedSheetsInFactory = 0;
    let readyToCutSheets = 0;
    let totalCostBilled = 0;

    entries.forEach(e => {
      const rec = e.sheetsReceived || 0;
      const sent = e.sheetsSent || 0;
      const cut = e.sheetsCut || 0;
      
      const unrec = Math.max(0, sent - rec);
      pendingSheetsAtVendor += unrec;

      receivedSheetsInFactory += rec;
      readyToCutSheets += Math.max(0, rec - cut);
      totalCostBilled += (e.totalCost || 0);
    });

    const totalPaid = payments.reduce((sum, p) => sum + (p.amount || 0), 0);
    const balanceDue = totalCostBilled - totalPaid;

    return {
      pendingSheetsAtVendor,
      pendingReamsAtVendor: parseFloat((pendingSheetsAtVendor / 500).toFixed(2)),
      receivedSheetsInFactory,
      receivedReamsInFactory: parseFloat((receivedSheetsInFactory / 500).toFixed(2)),
      readyToCutSheets,
      readyToCutReams: parseFloat((readyToCutSheets / 500).toFixed(2)),
      totalCostBilled,
      totalPaid,
      balanceDue
    };
  }, [entries, payments]);

  // Filtered entries
  const filteredEntries = useMemo(() => {
    return entries.filter(e => {
      const matchesSearch = !searchTerm || 
        e.vendorName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        e.envelopeSize.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (e.paperType && e.paperType.toLowerCase().includes(searchTerm.toLowerCase()));

      const matchesSize = sizeFilter === 'ALL' || e.envelopeSize === sizeFilter;
      
      let matchesStatus = true;
      if (statusFilter === 'AT_VENDOR') matchesStatus = e.status === 'SENT_TO_LAMINATION' || e.status === 'PARTIAL_RECEIVED';
      else if (statusFilter === 'IN_FACTORY') matchesStatus = e.status === 'RECEIVED_IN_FACTORY' || ((e.sheetsReceived || 0) > (e.sheetsCut || 0));
      else if (statusFilter === 'IN_CUTTING') matchesStatus = e.status === 'IN_CUTTING' || e.status === 'COMPLETED';

      return matchesSearch && matchesSize && matchesStatus;
    });
  }, [entries, searchTerm, sizeFilter, statusFilter]);

  return (
    <div className="w-full space-y-6 animate-in fade-in duration-300">
      
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-amber-600 via-yellow-600 to-amber-700 rounded-3xl p-6 sm:p-8 text-white shadow-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <div className="inline-flex items-center gap-2 bg-white/20 backdrop-blur-md px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider mb-2">
            <Layers size={14} /> Envelope Lamination Outbound & Factory Flow
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">Lamination Tracker</h1>
          <p className="text-amber-100 text-xs sm:text-sm font-medium mt-1 max-w-xl">
            Track paper sent for outside lamination by size (10x4.5, 11x5, 12x6, 10x8, 12x10, 14x10, 16x12, 18x14), 
            factory receipt, and 1-click cutting assignment mapped directly to Yellow Laminated products.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => setIsDispatchModalOpen(true)}
            className="px-5 py-3.5 bg-white text-amber-900 hover:bg-amber-50 font-black rounded-2xl shadow-lg transition-all flex items-center gap-2 text-sm cursor-pointer active:scale-95"
          >
            <Truck size={18} /> Send Paper to Lamination
          </button>
          <button
            onClick={() => setIsPaymentModalOpen(true)}
            className="px-4 py-3.5 bg-amber-800/80 hover:bg-amber-900 text-white font-bold rounded-2xl border border-white/20 shadow-md transition-all flex items-center gap-2 text-sm cursor-pointer active:scale-95"
          >
            <DollarSign size={18} /> Record Vendor Payment
          </button>
        </div>
      </div>

      {/* KPI Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl shadow-sm border border-amber-200 flex flex-col justify-between">
          <div className="flex items-center justify-between text-amber-600 mb-2">
            <span className="text-xs font-black uppercase tracking-wider">At Lamination Vendor</span>
            <Truck size={20} />
          </div>
          <div>
            <div className="text-2xl sm:text-3xl font-mono font-black text-amber-950">
              {metrics.pendingSheetsAtVendor.toLocaleString()} <span className="text-sm font-bold text-gray-400">Sheets</span>
            </div>
            <div className="text-xs font-bold text-amber-700 mt-1">
              ≈ {metrics.pendingReamsAtVendor} Reams Pending Return
            </div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl shadow-sm border border-green-200 flex flex-col justify-between">
          <div className="flex items-center justify-between text-green-600 mb-2">
            <span className="text-xs font-black uppercase tracking-wider">Ready in Factory to Cut</span>
            <Package size={20} />
          </div>
          <div>
            <div className="text-2xl sm:text-3xl font-mono font-black text-green-900">
              {metrics.readyToCutSheets.toLocaleString()} <span className="text-sm font-bold text-gray-400">Sheets</span>
            </div>
            <div className="text-xs font-bold text-green-700 mt-1">
              ≈ {metrics.readyToCutReams} Reams Laminated Paper
            </div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl shadow-sm border border-blue-200 flex flex-col justify-between">
          <div className="flex items-center justify-between text-blue-600 mb-2">
            <span className="text-xs font-black uppercase tracking-wider">Total Received Back</span>
            <CheckCircle2 size={20} />
          </div>
          <div>
            <div className="text-2xl sm:text-3xl font-mono font-black text-blue-900">
              {metrics.receivedSheetsInFactory.toLocaleString()} <span className="text-sm font-bold text-gray-400">Sheets</span>
            </div>
            <div className="text-xs font-bold text-blue-700 mt-1">
              ≈ {metrics.receivedReamsInFactory} Reams Total
            </div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl shadow-sm border border-purple-200 flex flex-col justify-between">
          <div className="flex items-center justify-between text-purple-600 mb-2">
            <span className="text-xs font-black uppercase tracking-wider">Vendor Balance Due</span>
            <DollarSign size={20} />
          </div>
          <div>
            <div className="text-2xl sm:text-3xl font-mono font-black text-purple-900">
              ₹{metrics.balanceDue.toLocaleString()}
            </div>
            <div className="text-xs font-bold text-gray-500 mt-1 flex justify-between">
              <span>Billed: ₹{metrics.totalCostBilled.toLocaleString()}</span>
              <span>Paid: ₹{metrics.totalPaid.toLocaleString()}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs & Filters */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl shadow-sm border border-gray-200 flex flex-col md:flex-row justify-between items-center gap-4">
        
        {/* Tab switch */}
        <div className="flex bg-gray-100 p-1.5 rounded-xl w-full md:w-auto">
          <button
            onClick={() => setActiveTab('ENTRIES')}
            className={`flex-1 md:flex-none px-5 py-2 rounded-lg font-black text-xs sm:text-sm transition-all cursor-pointer ${
              activeTab === 'ENTRIES' ? 'bg-white shadow-sm text-amber-900' : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            📋 All Lamination Orders ({entries.length})
          </button>
          <button
            onClick={() => setActiveTab('READY_TO_CUT')}
            className={`flex-1 md:flex-none px-5 py-2 rounded-lg font-black text-xs sm:text-sm transition-all cursor-pointer ${
              activeTab === 'READY_TO_CUT' ? 'bg-white shadow-sm text-green-700' : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            ✂️ Ready to Cut ({entries.filter(e => ((e.sheetsReceived || 0) > (e.sheetsCut || 0))).length})
          </button>
          <button
            onClick={() => setActiveTab('PAYMENTS')}
            className={`flex-1 md:flex-none px-5 py-2 rounded-lg font-black text-xs sm:text-sm transition-all cursor-pointer ${
              activeTab === 'PAYMENTS' ? 'bg-white shadow-sm text-purple-700' : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            💳 Vendor Ledger ({payments.length})
          </button>
        </div>

        {/* Search & Filters */}
        {activeTab !== 'PAYMENTS' && (
          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
            <div className="relative flex-1 sm:w-48">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search vendor / size..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs font-bold border border-gray-200 rounded-xl outline-none focus:border-amber-500"
              />
            </div>

            <select
              value={sizeFilter}
              onChange={e => setSizeFilter(e.target.value)}
              className="py-2 px-3 text-xs font-bold border border-gray-200 rounded-xl bg-white text-gray-700 outline-none"
            >
              <option value="ALL">All Sizes</option>
              {STANDARD_SIZES.map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="py-2 px-3 text-xs font-bold border border-gray-200 rounded-xl bg-white text-gray-700 outline-none"
            >
              <option value="ALL">All Statuses</option>
              <option value="AT_VENDOR">At Vendor</option>
              <option value="IN_FACTORY">In Factory (Received)</option>
              <option value="IN_CUTTING">In Cutting / Cut</option>
            </select>
          </div>
        )}
      </div>

      {/* Content Area */}
      {activeTab === 'ENTRIES' && (
        <div className="space-y-4">
          {filteredEntries.length === 0 ? (
            <div className="bg-white p-12 rounded-3xl border border-gray-200 text-center space-y-3">
              <div className="w-16 h-16 bg-amber-50 text-amber-600 rounded-full flex items-center justify-center mx-auto">
                <Layers size={32} />
              </div>
              <h3 className="text-lg font-black text-gray-900">No Lamination Entries Found</h3>
              <p className="text-gray-500 text-xs max-w-md mx-auto">
                No orders match your search criteria. Click "Send Paper to Lamination" to log your first batch!
              </p>
              <button
                onClick={() => setIsDispatchModalOpen(true)}
                className="mt-2 px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-black rounded-xl text-xs shadow-sm inline-flex items-center gap-2"
              >
                <Plus size={16} /> Create Lamination Dispatch
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredEntries.map(entry => {
                const rec = entry.sheetsReceived || 0;
                const sent = entry.sheetsSent || 0;
                const cut = entry.sheetsCut || 0;
                const ready = Math.max(0, rec - cut);
                const isReceived = entry.status === 'RECEIVED_IN_FACTORY' || rec >= sent;
                const isCutting = entry.status === 'IN_CUTTING';

                return (
                  <div 
                    key={entry.id}
                    className="bg-white rounded-2xl border-2 border-gray-100 hover:border-amber-300 shadow-sm p-5 flex flex-col justify-between transition-all space-y-4"
                  >
                    <div>
                      {/* Header Badge & Date */}
                      <div className="flex justify-between items-start mb-2">
                        <span className="inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-200">
                          📏 Size: {entry.envelopeSize}
                        </span>
                        <div className="text-right">
                          <span className={`text-[10px] font-black px-2 py-0.5 rounded-full uppercase ${
                            isCutting
                              ? 'bg-blue-100 text-blue-800'
                              : isReceived 
                                ? 'bg-green-100 text-green-800' 
                                : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}>
                            {isCutting ? '✂️ In Cutting' : isReceived ? '✓ In Factory' : '🚚 At Lamination'}
                          </span>
                          <div className="text-[10px] text-gray-400 font-bold mt-0.5">{entry.date}</div>
                        </div>
                      </div>

                      {/* Vendor & Paper Info */}
                      <h3 className="font-black text-lg text-gray-900 leading-tight">
                        {entry.vendorName}
                      </h3>
                      <p className="text-xs font-bold text-gray-500 mt-0.5">
                        {entry.paperType || 'Yellow Lamination Paper'}
                      </p>

                      {/* Quantities & Pipeline Progress */}
                      <div className="mt-4 p-3 bg-gray-50 rounded-xl border border-gray-200 space-y-2 text-xs">
                        <div className="flex justify-between items-center">
                          <span className="font-bold text-gray-500">Sent Out:</span>
                          <span className="font-mono font-black text-gray-900">
                            {sent.toLocaleString()} sheets ({entry.reamsSent} reams)
                          </span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="font-bold text-gray-500">Received Back:</span>
                          <span className="font-mono font-black text-green-700">
                            {rec > 0 ? `${rec.toLocaleString()} sheets` : 'Pending return'}
                          </span>
                        </div>
                        {cut > 0 && (
                          <div className="flex justify-between items-center">
                            <span className="font-bold text-gray-500">Sent to Cut:</span>
                            <span className="font-mono font-black text-blue-700">
                              {cut.toLocaleString()} sheets
                            </span>
                          </div>
                        )}
                        {ready > 0 && (
                          <div className="flex justify-between items-center pt-1 border-t border-gray-200">
                            <span className="font-black text-amber-900">Available to Cut:</span>
                            <span className="font-mono font-black text-amber-900 bg-amber-100 px-1.5 py-0.5 rounded">
                              {ready.toLocaleString()} sheets
                            </span>
                          </div>
                        )}
                      </div>

                      {entry.mappedProductName && (
                        <div className="mt-2 text-[11px] font-bold text-gray-600 bg-yellow-50 p-2 rounded-lg border border-yellow-200">
                          📦 Maps to: <span className="font-black text-yellow-900">{entry.mappedProductName}</span>
                        </div>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="pt-3 border-t border-gray-100 flex items-center gap-2">
                      {!isReceived && (
                        <button
                          onClick={() => {
                            setSelectedEntry(entry);
                            setReceivedSheets(String(sent - rec));
                            setReceivedReams(String(parseFloat(((sent - rec) / 500).toFixed(2))));
                            setIsReceiveModalOpen(true);
                          }}
                          className="flex-1 py-2 px-3 bg-green-600 hover:bg-green-700 text-white font-black rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-sm transition cursor-pointer"
                        >
                          <ArrowDownToLine size={14} /> Receive in Factory
                        </button>
                      )}

                      {ready > 0 && (
                        <button
                          onClick={() => {
                            setSelectedEntry(entry);
                            setSelectedCutterId(cutters[0]?.id || 'ST-CUT-1');
                            setUpsMultiplier('2');
                            setIsCutModalOpen(true);
                          }}
                          className="flex-1 py-2 px-3 bg-blue-600 hover:bg-blue-700 text-white font-black rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-sm transition cursor-pointer"
                        >
                          <Scissors size={14} /> Send to Cut
                        </button>
                      )}

                      <button
                        onClick={async () => {
                          if (confirm(`Delete this lamination record for ${entry.vendorName} (${entry.envelopeSize})? Any paper sent will be refunded to paper stock.`)) {
                            await InventoryService.deleteLaminationEntry(entry.id);
                            refreshAll();
                          }
                        }}
                        className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition cursor-pointer"
                        title="Delete record"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Ready to Cut View */}
      {activeTab === 'READY_TO_CUT' && (
        <div className="space-y-4">
          <div className="bg-green-50 border border-green-200 rounded-2xl p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-green-600 text-white rounded-xl shadow-xs">
                <Scissors size={20} />
              </div>
              <div>
                <h3 className="text-sm font-black text-green-950">Laminated Paper Stock Ready in Factory</h3>
                <p className="text-xs text-green-800">
                  Paper that has returned from lamination and is available to assign to cutting masters.
                </p>
              </div>
            </div>
            <div className="text-right">
              <span className="font-mono font-black text-xl text-green-950">
                {metrics.readyToCutSheets.toLocaleString()}
              </span>
              <div className="text-[10px] font-bold text-green-700">Total Sheets Ready</div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {entries.filter(e => ((e.sheetsReceived || 0) > (e.sheetsCut || 0))).map(entry => {
              const ready = (entry.sheetsReceived || 0) - (entry.sheetsCut || 0);
              return (
                <div key={entry.id} className="bg-white rounded-2xl border-2 border-green-200 p-5 space-y-4 shadow-xs flex flex-col justify-between">
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-xs font-black bg-amber-100 text-amber-900 px-2.5 py-0.5 rounded-full">
                        Size: {entry.envelopeSize}
                      </span>
                      <span className="text-[10px] font-bold text-gray-400">{entry.date}</span>
                    </div>
                    <h4 className="font-black text-base text-gray-900">{entry.paperType || 'Yellow Laminated Paper'}</h4>
                    <p className="text-xs text-gray-500 font-bold">From Vendor: {entry.vendorName}</p>

                    <div className="mt-3 p-3 bg-green-50/60 rounded-xl border border-green-200">
                      <div className="text-xs font-bold text-green-800">Available to Cut:</div>
                      <div className="text-2xl font-mono font-black text-green-950">
                        {ready.toLocaleString()} <span className="text-xs font-bold text-gray-500">sheets ({parseFloat((ready/500).toFixed(2))} reams)</span>
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      setSelectedEntry(entry);
                      setSelectedCutterId(cutters[0]?.id || 'ST-CUT-1');
                      setUpsMultiplier('2');
                      setIsCutModalOpen(true);
                    }}
                    className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-black rounded-xl text-xs flex items-center justify-center gap-2 shadow-md transition cursor-pointer"
                  >
                    <Scissors size={16} /> Create Cutting Order ({entry.envelopeSize})
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Vendor Ledger View */}
      {activeTab === 'PAYMENTS' && (
        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
          <div className="p-5 border-b border-gray-200 flex justify-between items-center bg-gray-50/50">
            <div>
              <h3 className="font-black text-gray-900 text-base">Lamination Vendor Payments</h3>
              <p className="text-xs text-gray-500">History of settlements and cash/UPI payouts to lamination units</p>
            </div>
            <button
              onClick={() => setIsPaymentModalOpen(true)}
              className="px-4 py-2 bg-purple-700 hover:bg-purple-800 text-white font-black rounded-xl text-xs flex items-center gap-2 shadow-sm"
            >
              <Plus size={16} /> Add Payment Record
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-100 text-gray-600 font-black uppercase tracking-wider border-b border-gray-200">
                <tr>
                  <th className="p-3.5">Date</th>
                  <th className="p-3.5">Vendor Name</th>
                  <th className="p-3.5">Payment Mode</th>
                  <th className="p-3.5">Notes</th>
                  <th className="p-3.5 text-right">Amount (₹)</th>
                  <th className="p-3.5 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 font-medium">
                {payments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-gray-400 font-bold">
                      No payment records recorded yet.
                    </td>
                  </tr>
                ) : (
                  payments.map(p => (
                    <tr key={p.id} className="hover:bg-gray-50">
                      <td className="p-3.5 font-bold text-gray-600">{p.date}</td>
                      <td className="p-3.5 font-black text-gray-900">{p.vendorName}</td>
                      <td className="p-3.5">
                        <span className={`px-2 py-0.5 rounded font-black text-[10px] ${
                          p.paymentMode === 'UPI' ? 'bg-indigo-100 text-indigo-700' : 'bg-emerald-100 text-emerald-700'
                        }`}>
                          {p.paymentMode}
                        </span>
                      </td>
                      <td className="p-3.5 text-gray-500">{p.notes || '-'}</td>
                      <td className="p-3.5 text-right font-mono font-black text-purple-900 text-sm">
                        ₹{p.amount.toLocaleString()}
                      </td>
                      <td className="p-3.5 text-center">
                        <button
                          onClick={async () => {
                            if (confirm(`Delete payment record of ₹${p.amount} for ${p.vendorName}?`)) {
                              await InventoryService.deleteLaminationPayment(p.id);
                              refreshAll();
                            }
                          }}
                          className="text-red-400 hover:text-red-600 p-1"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* DISPATCH TO LAMINATION MODAL */}
      {isDispatchModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-amber-100 text-amber-800 rounded-xl">
                  <Truck size={20} />
                </div>
                <div>
                  <h3 className="font-black text-lg text-gray-900">Send Paper to Lamination</h3>
                  <p className="text-xs text-gray-500">Outbound dispatch of factory paper for lamination coating</p>
                </div>
              </div>
              <button 
                onClick={() => setIsDispatchModalOpen(false)}
                className="p-1 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleDispatchSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-black uppercase text-gray-700 mb-1">
                  Lamination Vendor / Unit Name
                </label>
                <input
                  type="text"
                  required
                  value={vendorName}
                  onChange={e => setVendorName(e.target.value)}
                  placeholder="e.g. Standard Lamination, Shree Lamination"
                  className="w-full text-sm font-bold p-3 border-2 border-gray-200 rounded-xl outline-none focus:border-amber-500"
                />
              </div>

              {/* Envelope Size Selection */}
              <div>
                <label className="block text-xs font-black uppercase text-gray-700 mb-1.5">
                  Target Envelope Size for this Lamination
                </label>
                <div className="flex flex-wrap gap-2 mb-2">
                  {STANDARD_SIZES.map(s => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => {
                        setEnvelopeSize(s);
                        setIsCustomSize(false);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer border ${
                        !isCustomSize && envelopeSize === s 
                          ? 'bg-amber-600 text-white border-amber-600 shadow-xs' 
                          : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setIsCustomSize(true)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer border ${
                      isCustomSize 
                        ? 'bg-amber-600 text-white border-amber-600 shadow-xs' 
                        : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                    }`}
                  >
                    ➕ + Custom Size
                  </button>
                </div>

                {isCustomSize && (
                  <input
                    type="text"
                    required
                    placeholder="Enter custom size (e.g. 11x8 or 9x4)"
                    value={customSize}
                    onChange={e => setCustomSize(e.target.value)}
                    className="w-full text-sm font-bold p-2.5 border-2 border-amber-400 rounded-xl outline-none bg-amber-50/50"
                  />
                )}
              </div>

              {/* Paper Source */}
              <div>
                <label className="block text-xs font-black uppercase text-gray-700 mb-1">
                  Paper Source from Factory Stock
                </label>
                <select
                  value={selectedPaperId}
                  onChange={e => {
                    setSelectedPaperId(e.target.value);
                    if (!e.target.value) setCustomPaperType('Yellow 95 GSM Paper');
                  }}
                  className="w-full text-xs font-bold p-3 border-2 border-gray-200 rounded-xl bg-white outline-none focus:border-amber-500 mb-2"
                >
                  <option value="">-- Choose from Available Paper Stock (Auto Deducts) --</option>
                  {paperStock.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.colour} {p.gsm} GSM ({p.size}) — Available: {p.reams} Reams
                    </option>
                  ))}
                </select>

                {!selectedPaperId && (
                  <input
                    type="text"
                    placeholder="Or enter paper description (e.g. Yellow 95 GSM)"
                    value={customPaperType}
                    onChange={e => setCustomPaperType(e.target.value)}
                    className="w-full text-xs font-bold p-2.5 border border-gray-300 rounded-xl"
                  />
                )}
              </div>

              {/* Quantities (Reams & Sheets Dual Input) */}
              <div className="grid grid-cols-2 gap-3 p-3 bg-amber-50/50 border border-amber-200 rounded-2xl">
                <div>
                  <label className="block text-[10px] font-black uppercase text-amber-900 mb-1">
                    Reams Sent
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    placeholder="e.g. 10"
                    value={reamsSent}
                    onChange={e => handleReamsChange(e.target.value)}
                    className="w-full text-base font-mono font-black p-2.5 bg-white border border-amber-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase text-amber-900 mb-1">
                    Total Sheets (1 Ream = 500)
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="e.g. 5000"
                    value={sheetsSent}
                    onChange={e => handleSheetsChange(e.target.value)}
                    className="w-full text-base font-mono font-black p-2.5 bg-white border border-amber-300 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Dispatch Date</label>
                  <input
                    type="date"
                    value={dispatchDate}
                    onChange={e => setDispatchDate(e.target.value)}
                    className="w-full text-xs font-bold p-2.5 border border-gray-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Rate per Ream (₹)</label>
                  <input
                    type="number"
                    step="1"
                    placeholder="Optional (e.g. 250)"
                    value={ratePerReam}
                    onChange={e => setRatePerReam(e.target.value)}
                    className="w-full text-xs font-bold p-2.5 border border-gray-200 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Notes / Challan Ref</label>
                <input
                  type="text"
                  placeholder="e.g. Sent via Tempo / Challan #104"
                  value={dispatchNotes}
                  onChange={e => setDispatchNotes(e.target.value)}
                  className="w-full text-xs font-bold p-2.5 border border-gray-200 rounded-xl"
                />
              </div>

              <div className="flex gap-3 justify-end pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsDispatchModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-gray-300 text-gray-700 font-bold text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-black rounded-xl text-xs shadow-md"
                >
                  Confirm & Send Paper
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RECEIVE IN FACTORY MODAL */}
      {isReceiveModalOpen && selectedEntry && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <div className="flex items-center gap-2">
                <ArrowDownToLine className="text-green-600" size={20} />
                <h3 className="font-black text-lg text-gray-900">Receive Laminated Paper</h3>
              </div>
              <button 
                onClick={() => setIsReceiveModalOpen(false)}
                className="p-1 text-gray-400 hover:text-gray-600 rounded-full"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-3.5 bg-gray-50 rounded-xl border border-gray-200 text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-gray-500 font-bold">Vendor:</span>
                <span className="font-black text-gray-900">{selectedEntry.vendorName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500 font-bold">Size:</span>
                <span className="font-black text-amber-900">{selectedEntry.envelopeSize}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500 font-bold">Total Sent:</span>
                <span className="font-mono font-bold text-gray-800">{selectedEntry.sheetsSent} sheets ({selectedEntry.reamsSent} reams)</span>
              </div>
            </div>

            <form onSubmit={handleReceiveSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-black uppercase text-gray-700 mb-1">
                  Received Sheets in Factory
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  value={receivedSheets}
                  onChange={e => {
                    setReceivedSheets(e.target.value);
                    const s = parseInt(e.target.value);
                    if (!isNaN(s)) setReceivedReams(String(parseFloat((s/500).toFixed(2))));
                  }}
                  className="w-full text-xl font-mono font-black p-3 border-2 border-green-500 rounded-xl outline-none"
                />
                <p className="text-[11px] text-gray-500 font-bold mt-1">
                  ≈ {receivedReams || 0} Reams (500 sheets/ream)
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Receive Date</label>
                <input
                  type="date"
                  value={receiveDate}
                  onChange={e => setReceiveDate(e.target.value)}
                  className="w-full text-xs font-bold p-2.5 border border-gray-200 rounded-xl"
                />
              </div>

              <div className="flex gap-3 justify-end pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsReceiveModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-gray-300 text-gray-700 font-bold text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-green-600 hover:bg-green-700 text-white font-black rounded-xl text-xs shadow-md"
                >
                  Confirm Receipt in Factory
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE CUTTING ORDER MODAL */}
      {isCutModalOpen && selectedEntry && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <div className="flex items-center gap-2">
                <Scissors className="text-blue-600" size={20} />
                <h3 className="font-black text-lg text-gray-900">Create Cutting Order for Laminated Paper</h3>
              </div>
              <button 
                onClick={() => setIsCutModalOpen(false)}
                className="p-1 text-gray-400 hover:text-gray-600 rounded-full"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-xl text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="font-bold text-blue-900">Envelope Size:</span>
                <span className="font-black text-blue-950 text-sm">{selectedEntry.envelopeSize}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-bold text-blue-900">Laminated Paper Available:</span>
                <span className="font-mono font-black text-blue-950">
                  {((selectedEntry.sheetsReceived || selectedEntry.sheetsSent) - (selectedEntry.sheetsCut || 0)).toLocaleString()} Sheets
                </span>
              </div>
            </div>

            <form onSubmit={handleSendToCuttingSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-black uppercase text-gray-700 mb-1">
                  Assign to Cutter Master
                </label>
                <select
                  value={selectedCutterId}
                  onChange={e => setSelectedCutterId(e.target.value)}
                  className="w-full text-sm font-bold p-3 border-2 border-gray-200 rounded-xl bg-white outline-none focus:border-blue-500"
                >
                  {cutters.map(c => (
                    <option key={c.id} value={c.id}>{c.name} (Cutter)</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-black uppercase text-gray-700 mb-1">
                  UPS (Envelopes Cut per Sheet)
                </label>
                <div className="flex gap-2">
                  {['1', '2', '3', '4', '6'].map(u => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => setUpsMultiplier(u)}
                      className={`flex-1 py-2.5 rounded-xl font-mono font-black text-sm border transition ${
                        upsMultiplier === u 
                          ? 'bg-blue-600 text-white border-blue-600 shadow-xs' 
                          : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                      }`}
                    >
                      {u} UPS
                    </button>
                  ))}
                </div>
              </div>

              {/* Total Planned Output Preview */}
              {(() => {
                const sheets = (selectedEntry.sheetsReceived || selectedEntry.sheetsSent) - (selectedEntry.sheetsCut || 0);
                const ups = parseInt(upsMultiplier) || 2;
                const totalPl = sheets * ups;
                return (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex justify-between items-center text-xs">
                    <span className="font-bold text-amber-900">Planned Output Envelopes:</span>
                    <span className="font-mono font-black text-amber-950 text-base">
                      {totalPl.toLocaleString()} Envelopes
                    </span>
                  </div>
                );
              })()}

              <div className="flex gap-3 justify-end pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsCutModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-gray-300 text-gray-700 font-bold text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-black rounded-xl text-xs shadow-md"
                >
                  Generate Cutting Order
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RECORD PAYMENT MODAL */}
      {isPaymentModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <div className="flex items-center gap-2">
                <DollarSign className="text-purple-600" size={20} />
                <h3 className="font-black text-lg text-gray-900">Record Vendor Payment</h3>
              </div>
              <button 
                onClick={() => setIsPaymentModalOpen(false)}
                className="p-1 text-gray-400 hover:text-gray-600 rounded-full"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handlePaymentSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-black uppercase text-gray-700 mb-1">
                  Vendor Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Standard Lamination Works"
                  value={payVendorName}
                  onChange={e => setPayVendorName(e.target.value)}
                  className="w-full text-sm font-bold p-3 border border-gray-200 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-black uppercase text-gray-700 mb-1">
                  Amount Paid (₹)
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  step="1"
                  placeholder="e.g. 5000"
                  value={payAmount}
                  onChange={e => setPayAmount(e.target.value)}
                  className="w-full text-xl font-mono font-black p-3 border-2 border-purple-500 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Mode</label>
                  <select
                    value={payMode}
                    onChange={e => setPayMode(e.target.value as any)}
                    className="w-full text-xs font-bold p-2.5 border border-gray-200 rounded-xl bg-white"
                  >
                    <option value="CASH">Cash</option>
                    <option value="UPI">UPI / Online</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Payment Date</label>
                  <input
                    type="date"
                    value={payDate}
                    onChange={e => setPayDate(e.target.value)}
                    className="w-full text-xs font-bold p-2.5 border border-gray-200 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Notes</label>
                <input
                  type="text"
                  placeholder="Optional reference / invoice number"
                  value={payNotes}
                  onChange={e => setPayNotes(e.target.value)}
                  className="w-full text-xs font-bold p-2.5 border border-gray-200 rounded-xl"
                />
              </div>

              <div className="flex gap-3 justify-end pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsPaymentModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-gray-300 text-gray-700 font-bold text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-purple-700 hover:bg-purple-800 text-white font-black rounded-xl text-xs shadow-md"
                >
                  Save Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};

export default LaminationManager;
