import React, { useMemo } from 'react';
import { 
  Printer, X, CheckCircle2, Clock, AlertTriangle, 
  Layers, Package, Scissors, Sparkles, Building2, 
  Truck, ArrowRight, ShieldCheck, Download
} from 'lucide-react';
import { ElectionOrderData, ElectionVendorContact } from '../types';

interface ElectionPrintReportModalProps {
  data: ElectionOrderData;
  onClose: () => void;
}

export const ElectionPrintReportModal: React.FC<ElectionPrintReportModalProps> = ({ data, onClose }) => {
  const currentDateStr = useMemo(() => {
    return new Date().toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }, []);

  const reportId = useMemo(() => {
    const d = new Date();
    return `RPT-ELEC-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${d.getHours()}${d.getMinutes()}`;
  }, []);

  // Targets & Ready calculations
  const targetMetrics = useMemo(() => {
    return (data.targets || []).map(target => {
      const factoryMade = (data.makerReceives || [])
        .filter(r => r.size === target.size)
        .reduce((sum, r) => sum + (r.finishedEnvelopesReceived || 0), 0);

      const readyProcured = (data.readyProcurements || [])
        .filter(p => p.size === target.size)
        .reduce((sum, p) => sum + (p.readyPiecesReceived || 0), 0);

      const totalReady = factoryMade + readyProcured;
      const targetQty = target.targetPieces || 0;
      const pendingUnits = Math.max(0, targetQty - totalReady);
      const completionPct = targetQty > 0 ? Math.min(100, Math.round((totalReady / targetQty) * 100)) : 100;

      // Boxes calculation (factory made only by default unless outside explicitly requested)
      const boxesCapacity = target.boxCapacity || (target.size === '10x4.5' ? 2000 : 500);
      const boxesPacked = (data.makerReceives || [])
        .filter(r => r.size === target.size)
        .reduce((sum, r) => sum + (r.boxesPacked || 0), 0);
      
      const remainingFactoryTarget = Math.max(0, targetQty - readyProcured);
      const totalBoxesNeeded = Math.ceil(remainingFactoryTarget / boxesCapacity);
      const pendingBoxes = Math.max(0, totalBoxesNeeded - boxesPacked);

      return {
        ...target,
        targetQty,
        factoryMade,
        readyProcured,
        totalReady,
        pendingUnits,
        completionPct,
        boxesCapacity,
        boxesPacked,
        totalBoxesNeeded,
        pendingBoxes
      };
    });
  }, [data]);

  const overallTargetTotal = useMemo(() => targetMetrics.reduce((s, m) => s + m.targetQty, 0), [targetMetrics]);
  const overallReadyTotal = useMemo(() => targetMetrics.reduce((s, m) => s + m.totalReady, 0), [targetMetrics]);
  const overallFactoryMade = useMemo(() => targetMetrics.reduce((s, m) => s + m.factoryMade, 0), [targetMetrics]);
  const overallReadyProcured = useMemo(() => targetMetrics.reduce((s, m) => s + m.readyProcured, 0), [targetMetrics]);
  const overallPendingTotal = useMemo(() => Math.max(0, overallTargetTotal - overallReadyTotal), [overallTargetTotal, overallReadyTotal]);
  const overallCompletionPct = overallTargetTotal > 0 ? Math.round((overallReadyTotal / overallTargetTotal) * 100) : 100;

  // Manufacturing Pipeline totals
  const pipelineMetrics = useMemo(() => {
    // 1. Raw Paper
    const totalSheetsInward = (data.paperInwards || []).reduce((sum, p) => sum + (p.fullSheetsReceived || 0), 0);
    const totalSheets30x40 = (data.paperInwards || [])
      .filter(p => p.paperSizeInput === '30x40')
      .reduce((sum, p) => sum + (p.sheets30x40 || 0), 0);
    const totalReams30x40 = (data.paperInwards || [])
      .filter(p => p.paperSizeInput === '30x40')
      .reduce((sum, p) => sum + (p.reams30x40 || 0), 0);

    // 2. Printing
    const totalSheetsSentToPress = (data.printDispatches || []).reduce((sum, d) => sum + (d.sheetsSent || 0), 0);
    const totalSheetsReceivedFromPress = (data.printReceives || []).reduce((sum, r) => sum + (r.printedSheetsReceived || 0), 0);
    const totalPrintWastage = (data.printReceives || []).reduce((sum, r) => sum + (r.wastageSheets || 0), 0);
    const pendingAtPress = Math.max(0, totalSheetsSentToPress - totalSheetsReceivedFromPress - totalPrintWastage);

    // 3. Pre-lam Cut & Lamination
    const totalPreLamCut = (data.preLamCuttings || []).reduce((sum, c) => sum + (c.printedSheetsCut || 0), 0);
    const totalCutPiecesSentToLam = (data.laminationDispatches || []).reduce((sum, d) => sum + (d.cutPiecesSent || 0), 0);
    const totalLaminatedPiecesReceived = (data.laminationReceives || []).reduce((sum, r) => sum + (r.laminatedPiecesReceived || 0), 0);
    const totalLamWastage = (data.laminationReceives || []).reduce((sum, r) => sum + (r.wastagePieces || 0), 0);
    const pendingAtLamination = Math.max(0, totalCutPiecesSentToLam - totalLaminatedPiecesReceived - totalLamWastage);

    // 4. Final Shape Cutting & ERP Shift
    const totalReadyCuttingsProduced = (data.finalShapeCuttings || []).reduce((sum, f) => sum + (f.readyCuttingsProduced || 0), 0);
    const totalCuttingsShiftedToMaking = (data.erpShifts || []).reduce((sum, s) => sum + (s.quantity || 0), 0);

    // 5. Envelope Making
    const totalCuttingsIssuedToMakers = (data.makerIssues || []).reduce((sum, m) => sum + (m.cuttingsIssued || 0), 0);
    const totalFinishedFromMakers = (data.makerReceives || []).reduce((sum, m) => sum + (m.finishedEnvelopesReceived || 0), 0);
    const totalMakerDamaged = (data.makerReceives || []).reduce((sum, m) => sum + (m.damagedPieces || 0), 0);
    const pendingWithMakers = Math.max(0, totalCuttingsIssuedToMakers - totalFinishedFromMakers - totalMakerDamaged);

    return {
      totalSheetsInward,
      totalSheets30x40,
      totalReams30x40,
      totalSheetsSentToPress,
      totalSheetsReceivedFromPress,
      totalPrintWastage,
      pendingAtPress,
      totalPreLamCut,
      totalCutPiecesSentToLam,
      totalLaminatedPiecesReceived,
      totalLamWastage,
      pendingAtLamination,
      totalReadyCuttingsProduced,
      totalCuttingsShiftedToMaking,
      totalCuttingsIssuedToMakers,
      totalFinishedFromMakers,
      totalMakerDamaged,
      pendingWithMakers
    };
  }, [data]);

  // Vendor Directory & Financial Balances
  const vendorSummary = useMemo(() => {
    const list: Array<{
      name: string;
      category: string;
      roleBadge: string;
      assignedWork: string;
      deliveredWork: string;
      pendingWork: string;
      totalBilled: number;
      paidAmount: number;
      balanceDue: number;
    }> = [];

    // Map vendor payments
    const paymentsByVendor: Record<string, number> = {};
    (data.vendorPayments || []).forEach(p => {
      const vName = p.vendorName?.trim() || 'Unknown';
      paymentsByVendor[vName] = (paymentsByVendor[vName] || 0) + (p.amount || 0);
    });

    // 1. Printing Presses
    const presses = Array.from(new Set([
      ...(data.printDispatches || []).map(d => d.pressName),
      ...(data.vendors || []).filter(v => v.type === 'PRINTING').map(v => v.name)
    ])).filter(Boolean);

    presses.forEach(name => {
      const dispatches = (data.printDispatches || []).filter(d => d.pressName === name);
      const receives = (data.printReceives || []).filter(r => {
        const d = (data.printDispatches || []).find(disp => disp.id === r.dispatchId);
        return d && d.pressName === name;
      });

      const sheetsSent = dispatches.reduce((s, d) => s + (d.sheetsSent || 0), 0);
      const sheetsReceived = receives.reduce((s, r) => s + (r.printedSheetsReceived || 0), 0);
      const wastage = receives.reduce((s, r) => s + (r.wastageSheets || 0), 0);
      const pendingSheets = Math.max(0, sheetsSent - sheetsReceived - wastage);
      const totalBilled = dispatches.reduce((s, d) => s + (d.totalEstimatedBill || 0), 0);
      const paid = paymentsByVendor[name] || 0;
      const balance = Math.max(0, totalBilled - paid);

      if (sheetsSent > 0 || paid > 0) {
        list.push({
          name,
          category: 'Offset Printing Press',
          roleBadge: 'PRINTING',
          assignedWork: `${sheetsSent.toLocaleString()} sheets sent`,
          deliveredWork: `${sheetsReceived.toLocaleString()} sheets done`,
          pendingWork: `${pendingSheets.toLocaleString()} sheets pending`,
          totalBilled,
          paidAmount: paid,
          balanceDue: balance
        });
      }
    });

    // 2. Laminators
    const laminators = Array.from(new Set([
      ...(data.laminationDispatches || []).map(d => d.laminatorName),
      ...(data.vendors || []).filter(v => v.type === 'LAMINATION').map(v => v.name)
    ])).filter(Boolean);

    laminators.forEach(name => {
      const dispatches = (data.laminationDispatches || []).filter(d => d.laminatorName === name);
      const receives = (data.laminationReceives || []).filter(r => r.laminatorName === name);

      const piecesSent = dispatches.reduce((s, d) => s + (d.cutPiecesSent || 0), 0);
      const piecesReceived = receives.reduce((s, r) => s + (r.laminatedPiecesReceived || 0), 0);
      const wastage = receives.reduce((s, r) => s + (r.wastagePieces || 0), 0);
      const pendingPieces = Math.max(0, piecesSent - piecesReceived - wastage);
      const totalBilled = dispatches.reduce((s, d) => s + (d.totalEstimatedBill || 0), 0);
      const paid = paymentsByVendor[name] || 0;
      const balance = Math.max(0, totalBilled - paid);

      if (piecesSent > 0 || paid > 0) {
        list.push({
          name,
          category: 'Thermal/Cold Lamination',
          roleBadge: 'LAMINATION',
          assignedWork: `${piecesSent.toLocaleString()} pcs sent`,
          deliveredWork: `${piecesReceived.toLocaleString()} pcs laminated`,
          pendingWork: `${pendingPieces.toLocaleString()} pcs pending`,
          totalBilled,
          paidAmount: paid,
          balanceDue: balance
        });
      }
    });

    // 3. Cutters
    const cutters = Array.from(new Set([
      ...(data.finalShapeCuttings || []).map(c => c.cuttingManName),
      ...(data.vendors || []).filter(v => v.type === 'CUTTER').map(v => v.name)
    ])).filter(Boolean);

    cutters.forEach(name => {
      const cuts = (data.finalShapeCuttings || []).filter(c => c.cuttingManName === name);
      const blanksCut = cuts.reduce((s, c) => s + (c.readyCuttingsProduced || 0), 0);
      const totalBilled = cuts.reduce((s, c) => s + Math.round(((c.readyCuttingsProduced || 0) / 1000) * (c.cuttingRatePer1000 || 80)), 0);
      const paid = paymentsByVendor[name] || 0;
      const balance = Math.max(0, totalBilled - paid);

      if (blanksCut > 0 || paid > 0) {
        list.push({
          name,
          category: 'Shape Cutting Operator',
          roleBadge: 'CUTTER',
          assignedWork: `${blanksCut.toLocaleString()} blanks produced`,
          deliveredWork: `${blanksCut.toLocaleString()} completed`,
          pendingWork: `0 (On Floor)`,
          totalBilled,
          paidAmount: paid,
          balanceDue: balance
        });
      }
    });

    // 4. Envelope Makers
    const makers = Array.from(new Set([
      ...(data.makerIssues || []).map(m => m.makerName),
      ...(data.makerReceives || []).map(m => m.makerName),
      ...(data.vendors || []).filter(v => v.type === 'MAKER').map(v => v.name)
    ])).filter(Boolean);

    makers.forEach(name => {
      const issues = (data.makerIssues || []).filter(m => m.makerName === name);
      const receives = (data.makerReceives || []).filter(m => m.makerName === name);

      const cuttingsGiven = issues.reduce((s, i) => s + (i.cuttingsIssued || 0), 0);
      const finishedRec = receives.reduce((s, r) => s + (r.finishedEnvelopesReceived || 0), 0);
      const damaged = receives.reduce((s, r) => s + (r.damagedPieces || 0), 0);
      const pending = Math.max(0, cuttingsGiven - finishedRec - damaged);
      const totalBilled = receives.reduce((s, r) => s + (r.laborAmountCalculated || 0), 0);
      const paid = paymentsByVendor[name] || 0;
      const balance = Math.max(0, totalBilled - paid);

      const isInside = issues[0]?.makerType === 'INSIDE' || receives[0]?.makerType === 'INSIDE';

      if (cuttingsGiven > 0 || finishedRec > 0 || paid > 0) {
        list.push({
          name,
          category: isInside ? 'In-House Envelope Maker' : 'Outside Envelope Maker',
          roleBadge: isInside ? 'INSIDE_MAKER' : 'OUTSIDE_MAKER',
          assignedWork: `${cuttingsGiven.toLocaleString()} cuttings issued`,
          deliveredWork: `${finishedRec.toLocaleString()} finished envelopes`,
          pendingWork: `${pending.toLocaleString()} pcs in progress`,
          totalBilled,
          paidAmount: paid,
          balanceDue: balance
        });
      }
    });

    // 5. Paper Suppliers
    const paperSuppliers = Array.from(new Set([
      ...(data.paperInwards || []).map(p => p.supplierName),
      ...(data.vendors || []).filter(v => v.type === 'PAPER_SUPPLIER').map(v => v.name)
    ])).filter(Boolean);

    paperSuppliers.forEach(name => {
      const inwards = (data.paperInwards || []).filter(p => p.supplierName === name);
      const sheetsReceived = inwards.reduce((s, p) => s + (p.fullSheetsReceived || 0), 0);
      const totalBilled = inwards.reduce((s, p) => s + (p.totalBillCost || 0), 0);
      const paid = paymentsByVendor[name] || 0;
      const balance = Math.max(0, totalBilled - paid);

      if (sheetsReceived > 0 || totalBilled > 0 || paid > 0) {
        list.push({
          name,
          category: 'Paper Mill / Trader',
          roleBadge: 'PAPER_SUPPLIER',
          assignedWork: `${sheetsReceived.toLocaleString()} sheets supplied`,
          deliveredWork: `${sheetsReceived.toLocaleString()} sheets verified`,
          pendingWork: `Completed`,
          totalBilled,
          paidAmount: paid,
          balanceDue: balance
        });
      }
    });

    return list;
  }, [data]);

  const totalFinancialBilled = useMemo(() => vendorSummary.reduce((s, v) => s + v.totalBilled, 0), [vendorSummary]);
  const totalFinancialPaid = useMemo(() => vendorSummary.reduce((s, v) => s + v.paidAmount, 0), [vendorSummary]);
  const totalFinancialDue = useMemo(() => vendorSummary.reduce((s, v) => s + v.balanceDue, 0), [vendorSummary]);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/75 backdrop-blur-xs overflow-y-auto print:p-0 print:bg-white print:static print:inset-auto">
      {/* Container - constrained to standard A4 ratio preview on screen, 100% on print */}
      <div id="election-print-report" className="printable-area bg-white rounded-2xl shadow-2xl max-w-4xl w-full my-auto flex flex-col overflow-hidden border border-slate-200 print:border-none print:shadow-none print:max-w-none print:w-full print:rounded-none">
        
        {/* On-Screen Action Header (Hidden during print) */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between shrink-0 print:hidden">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-amber-500 text-slate-950 rounded-xl font-black">
              <Printer size={20} />
            </div>
            <div>
              <h2 className="text-base font-black tracking-tight flex items-center gap-2">
                Election Orders Status Report (A4 Ready)
                <span className="text-[10px] font-mono uppercase bg-amber-400 text-slate-950 font-black px-2 py-0.5 rounded-full">
                  Executive PDF
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Print or Save as PDF. Optimized for clean 1-2 page A4 printing.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl text-xs shadow-md transition-all active:scale-95"
            >
              <Printer size={16} />
              <span>Print / Save PDF</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 hover:bg-slate-800 text-slate-400 hover:text-white rounded-xl transition-colors"
              title="Close"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Printable Document Body (A4 sheet styling) */}
        <div className="p-6 sm:p-8 bg-white text-slate-900 text-xs overflow-y-auto max-h-[85vh] print:max-h-none print:p-6 print:overflow-visible">
          
          {/* Header Section */}
          <div className="border-b-2 border-slate-900 pb-4 mb-4 flex justify-between items-start">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xl font-black tracking-tight text-slate-950 uppercase">
                  R &amp; R Paper Products
                </span>
                <span className="px-2 py-0.5 bg-slate-100 text-slate-800 border border-slate-300 rounded font-black text-[10px] uppercase tracking-wider">
                  Official Record
                </span>
              </div>
              <h1 className="text-base font-black text-slate-800 mt-1 uppercase tracking-wide">
                Election Orders Fulfillment &amp; Active Vendor Report
              </h1>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Specification: 46kg (120 GSM) White Printed Laminated Envelopes • Manufacturing &amp; Procurement Status
              </p>
            </div>
            <div className="text-right">
              <div className="text-[11px] font-mono font-bold text-slate-700">
                Ref: <span className="font-black text-slate-900">{reportId}</span>
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Date: <span className="font-semibold text-slate-800">{currentDateStr}</span>
              </div>
              <div className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                <ShieldCheck size={12} />
                <span>Verified System Audit</span>
              </div>
            </div>
          </div>

          {/* Key KPI Tiles */}
          <div className="grid grid-cols-4 gap-3 mb-4">
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-center">
              <div className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Target Envelopes</div>
              <div className="text-xl font-black font-mono text-slate-900 mt-0.5">
                {overallTargetTotal.toLocaleString()}
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">Total Order Contract</div>
            </div>

            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-center">
              <div className="text-[10px] uppercase font-bold text-emerald-700 tracking-wider">Total Ready &amp; Packed</div>
              <div className="text-xl font-black font-mono text-emerald-800 mt-0.5">
                {overallReadyTotal.toLocaleString()}
              </div>
              <div className="text-[10px] text-emerald-600 font-bold mt-0.5">
                {overallCompletionPct}% Fulfilled
              </div>
            </div>

            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-center">
              <div className="text-[10px] uppercase font-bold text-amber-700 tracking-wider">Pending Units</div>
              <div className="text-xl font-black font-mono text-amber-800 mt-0.5">
                {overallPendingTotal.toLocaleString()}
              </div>
              <div className="text-[10px] text-amber-600 font-bold mt-0.5">Units in Pipeline</div>
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-center">
              <div className="text-[10px] uppercase font-bold text-blue-700 tracking-wider">Vendor Dues Outstanding</div>
              <div className="text-xl font-black font-mono text-blue-900 mt-0.5">
                ₹{totalFinancialDue.toLocaleString()}
              </div>
              <div className="text-[10px] text-blue-600 font-bold mt-0.5">Paid: ₹{totalFinancialPaid.toLocaleString()}</div>
            </div>
          </div>

          {/* Section 1: Order Specifications & Target Breakdown */}
          <div className="mb-5">
            <div className="flex items-center justify-between mb-2 pb-1 border-b border-slate-200">
              <h3 className="font-black text-slate-900 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                <Package size={14} className="text-slate-700" />
                1. Order Specifications &amp; Completion Status (By Envelope Size)
              </h3>
              <span className="text-[10px] text-slate-500 font-semibold">
                Factory Made + Outside Direct Procurement
              </span>
            </div>

            <table className="w-full text-left border-collapse border border-slate-200 text-[11px]">
              <thead>
                <tr className="bg-slate-100 text-slate-700 font-bold uppercase text-[10px]">
                  <th className="border border-slate-200 px-2.5 py-1.5">Size Specification</th>
                  <th className="border border-slate-200 px-2.5 py-1.5 text-right">Target Pcs</th>
                  <th className="border border-slate-200 px-2.5 py-1.5 text-right">Factory Made</th>
                  <th className="border border-slate-200 px-2.5 py-1.5 text-right">Outside Procured</th>
                  <th className="border border-slate-200 px-2.5 py-1.5 text-right font-black">Total Ready</th>
                  <th className="border border-slate-200 px-2.5 py-1.5 text-right text-amber-700">Pending</th>
                  <th className="border border-slate-200 px-2.5 py-1.5 text-center">Completion</th>
                  <th className="border border-slate-200 px-2.5 py-1.5 text-right">Boxes Needed</th>
                  <th className="border border-slate-200 px-2.5 py-1.5 text-right">Boxes Packed</th>
                </tr>
              </thead>
              <tbody>
                {targetMetrics.map(item => (
                  <tr key={item.id} className="border-b border-slate-200 hover:bg-slate-50">
                    <td className="border border-slate-200 px-2.5 py-2 font-black text-slate-900">
                      {item.size} <span className="font-normal text-slate-500">(120 GSM Laminated)</span>
                    </td>
                    <td className="border border-slate-200 px-2.5 py-2 text-right font-mono font-bold">
                      {item.targetQty.toLocaleString()}
                    </td>
                    <td className="border border-slate-200 px-2.5 py-2 text-right font-mono text-emerald-700">
                      {item.factoryMade.toLocaleString()}
                    </td>
                    <td className="border border-slate-200 px-2.5 py-2 text-right font-mono text-indigo-700">
                      {item.readyProcured.toLocaleString()}
                    </td>
                    <td className="border border-slate-200 px-2.5 py-2 text-right font-mono font-black text-slate-900 bg-emerald-50/50">
                      {item.totalReady.toLocaleString()}
                    </td>
                    <td className="border border-slate-200 px-2.5 py-2 text-right font-mono font-black text-amber-700">
                      {item.pendingUnits.toLocaleString()}
                    </td>
                    <td className="border border-slate-200 px-2.5 py-2 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <div className="w-12 bg-slate-200 rounded-full h-2 overflow-hidden">
                          <div 
                            className="bg-emerald-600 h-full rounded-full" 
                            style={{ width: `${item.completionPct}%` }}
                          />
                        </div>
                        <span className="font-mono font-black text-[10px] text-slate-800">
                          {item.completionPct}%
                        </span>
                      </div>
                    </td>
                    <td className="border border-slate-200 px-2.5 py-2 text-right font-mono text-slate-600">
                      {item.totalBoxesNeeded} <span className="text-[9px] text-slate-400">(@{item.boxesCapacity})</span>
                    </td>
                    <td className="border border-slate-200 px-2.5 py-2 text-right font-mono font-bold text-emerald-700">
                      {item.boxesPacked}
                    </td>
                  </tr>
                ))}
                <tr className="bg-slate-100/80 font-black text-slate-900">
                  <td className="border border-slate-200 px-2.5 py-2 uppercase">Total Portfolio</td>
                  <td className="border border-slate-200 px-2.5 py-2 text-right font-mono">
                    {overallTargetTotal.toLocaleString()}
                  </td>
                  <td className="border border-slate-200 px-2.5 py-2 text-right font-mono text-emerald-800">
                    {overallFactoryMade.toLocaleString()}
                  </td>
                  <td className="border border-slate-200 px-2.5 py-2 text-right font-mono text-indigo-800">
                    {overallReadyProcured.toLocaleString()}
                  </td>
                  <td className="border border-slate-200 px-2.5 py-2 text-right font-mono text-emerald-900 bg-emerald-100/60">
                    {overallReadyTotal.toLocaleString()}
                  </td>
                  <td className="border border-slate-200 px-2.5 py-2 text-right font-mono text-amber-800">
                    {overallPendingTotal.toLocaleString()}
                  </td>
                  <td className="border border-slate-200 px-2.5 py-2 text-center font-mono">
                    {overallCompletionPct}%
                  </td>
                  <td className="border border-slate-200 px-2.5 py-2 text-right font-mono">
                    {targetMetrics.reduce((s, m) => s + m.totalBoxesNeeded, 0)}
                  </td>
                  <td className="border border-slate-200 px-2.5 py-2 text-right font-mono text-emerald-800">
                    {targetMetrics.reduce((s, m) => s + m.boxesPacked, 0)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Section 2: Active Manufacturing Pipeline Status */}
          <div className="mb-5">
            <div className="flex items-center justify-between mb-2 pb-1 border-b border-slate-200">
              <h3 className="font-black text-slate-900 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                <Layers size={14} className="text-slate-700" />
                2. Real-Time Manufacturing Stage Pipeline Status
              </h3>
              <span className="text-[10px] text-slate-500 font-semibold">
                Paper → Printing → Lamination → Cutting → Envelope Making
              </span>
            </div>

            <div className="grid grid-cols-5 gap-2.5 text-[10px]">
              {/* Stage 1 */}
              <div className="border border-slate-200 rounded-xl p-2.5 bg-slate-50">
                <div className="font-black text-slate-700 uppercase tracking-wider text-[9px] mb-1">
                  1. Paper Inward
                </div>
                <div className="text-base font-black font-mono text-slate-900">
                  {pipelineMetrics.totalSheetsInward.toLocaleString()}
                </div>
                <div className="text-slate-500 text-[9px] mt-0.5">Sheets Inwarded</div>
                <div className="mt-2 pt-2 border-t border-slate-200 text-slate-600 space-y-0.5">
                  <div>30x40 Reams: <b>{pipelineMetrics.totalReams30x40}</b></div>
                  <div>Yields: <b>{(pipelineMetrics.totalSheets30x40 * 2).toLocaleString()}</b> 20x30</div>
                </div>
              </div>

              {/* Stage 2 */}
              <div className="border border-slate-200 rounded-xl p-2.5 bg-slate-50">
                <div className="font-black text-slate-700 uppercase tracking-wider text-[9px] mb-1">
                  2. Offset Printing
                </div>
                <div className="text-base font-black font-mono text-slate-900">
                  {pipelineMetrics.totalSheetsReceivedFromPress.toLocaleString()}
                </div>
                <div className="text-slate-500 text-[9px] mt-0.5">Printed Received</div>
                <div className="mt-2 pt-2 border-t border-slate-200 text-slate-600 space-y-0.5">
                  <div>Dispatched: <b>{pipelineMetrics.totalSheetsSentToPress.toLocaleString()}</b></div>
                  <div className={pipelineMetrics.pendingAtPress > 0 ? 'text-amber-700 font-bold' : ''}>
                    At Presses: <b>{pipelineMetrics.pendingAtPress.toLocaleString()}</b>
                  </div>
                  <div>Wastage: {pipelineMetrics.totalPrintWastage.toLocaleString()}</div>
                </div>
              </div>

              {/* Stage 3 */}
              <div className="border border-slate-200 rounded-xl p-2.5 bg-slate-50">
                <div className="font-black text-slate-700 uppercase tracking-wider text-[9px] mb-1">
                  3. Lamination
                </div>
                <div className="text-base font-black font-mono text-slate-900">
                  {pipelineMetrics.totalLaminatedPiecesReceived.toLocaleString()}
                </div>
                <div className="text-slate-500 text-[9px] mt-0.5">Laminated Received</div>
                <div className="mt-2 pt-2 border-t border-slate-200 text-slate-600 space-y-0.5">
                  <div>Sent to Lam: <b>{pipelineMetrics.totalCutPiecesSentToLam.toLocaleString()}</b></div>
                  <div className={pipelineMetrics.pendingAtLamination > 0 ? 'text-amber-700 font-bold' : ''}>
                    At Laminators: <b>{pipelineMetrics.pendingAtLamination.toLocaleString()}</b>
                  </div>
                  <div>Wastage: {pipelineMetrics.totalLamWastage.toLocaleString()}</div>
                </div>
              </div>

              {/* Stage 4 */}
              <div className="border border-slate-200 rounded-xl p-2.5 bg-slate-50">
                <div className="font-black text-slate-700 uppercase tracking-wider text-[9px] mb-1">
                  4. Shape Cutting
                </div>
                <div className="text-base font-black font-mono text-slate-900">
                  {pipelineMetrics.totalReadyCuttingsProduced.toLocaleString()}
                </div>
                <div className="text-slate-500 text-[9px] mt-0.5">Blanks Cut</div>
                <div className="mt-2 pt-2 border-t border-slate-200 text-slate-600 space-y-0.5">
                  <div>Shifted to ERP: <b>{pipelineMetrics.totalCuttingsShiftedToMaking.toLocaleString()}</b></div>
                  <div className="text-emerald-700 font-bold">Category: Printing</div>
                  <div>Line: 46kg 120GSM</div>
                </div>
              </div>

              {/* Stage 5 */}
              <div className="border border-slate-200 rounded-xl p-2.5 bg-slate-50">
                <div className="font-black text-slate-700 uppercase tracking-wider text-[9px] mb-1">
                  5. Envelope Making
                </div>
                <div className="text-base font-black font-mono text-emerald-800">
                  {pipelineMetrics.totalFinishedFromMakers.toLocaleString()}
                </div>
                <div className="text-slate-500 text-[9px] mt-0.5">Finished Envelopes</div>
                <div className="mt-2 pt-2 border-t border-slate-200 text-slate-600 space-y-0.5">
                  <div>Issued to Makers: <b>{pipelineMetrics.totalCuttingsIssuedToMakers.toLocaleString()}</b></div>
                  <div className={pipelineMetrics.pendingWithMakers > 0 ? 'text-amber-700 font-bold' : ''}>
                    With Makers: <b>{pipelineMetrics.pendingWithMakers.toLocaleString()}</b>
                  </div>
                  <div>Damage: {pipelineMetrics.totalMakerDamaged.toLocaleString()}</div>
                </div>
              </div>
            </div>
          </div>

          {/* Section 3: Active Vendor & Contractor Assignments Table */}
          <div className="mb-4">
            <div className="flex items-center justify-between mb-2 pb-1 border-b border-slate-200">
              <h3 className="font-black text-slate-900 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                <Building2 size={14} className="text-slate-700" />
                3. Active Vendor Assignments, Progress &amp; Financial Ledger
              </h3>
              <span className="text-[10px] text-slate-500 font-semibold">
                Assigned Work vs Delivered vs Balances
              </span>
            </div>

            <table className="w-full text-left border-collapse border border-slate-200 text-[11px]">
              <thead>
                <tr className="bg-slate-100 text-slate-700 font-bold uppercase text-[10px]">
                  <th className="border border-slate-200 px-2.5 py-1.5">Vendor / Contractor</th>
                  <th className="border border-slate-200 px-2.5 py-1.5">Service Category</th>
                  <th className="border border-slate-200 px-2.5 py-1.5">Work Assigned</th>
                  <th className="border border-slate-200 px-2.5 py-1.5">Delivered / Done</th>
                  <th className="border border-slate-200 px-2.5 py-1.5">Work Pending</th>
                  <th className="border border-slate-200 px-2.5 py-1.5 text-right">Total Bill (₹)</th>
                  <th className="border border-slate-200 px-2.5 py-1.5 text-right text-emerald-700">Paid (₹)</th>
                  <th className="border border-slate-200 px-2.5 py-1.5 text-right font-black text-amber-800">Due (₹)</th>
                </tr>
              </thead>
              <tbody>
                {vendorSummary.map((v, i) => (
                  <tr key={i} className="border-b border-slate-200 hover:bg-slate-50">
                    <td className="border border-slate-200 px-2.5 py-1.5 font-bold text-slate-900">
                      {v.name}
                    </td>
                    <td className="border border-slate-200 px-2.5 py-1.5 text-slate-600">
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-100 text-slate-700 border border-slate-300">
                        {v.category}
                      </span>
                    </td>
                    <td className="border border-slate-200 px-2.5 py-1.5 font-mono text-slate-700">
                      {v.assignedWork}
                    </td>
                    <td className="border border-slate-200 px-2.5 py-1.5 font-mono text-emerald-700 font-bold">
                      {v.deliveredWork}
                    </td>
                    <td className="border border-slate-200 px-2.5 py-1.5 font-mono text-amber-700">
                      {v.pendingWork}
                    </td>
                    <td className="border border-slate-200 px-2.5 py-1.5 text-right font-mono font-bold text-slate-900">
                      ₹{v.totalBilled.toLocaleString()}
                    </td>
                    <td className="border border-slate-200 px-2.5 py-1.5 text-right font-mono font-bold text-emerald-700">
                      ₹{v.paidAmount.toLocaleString()}
                    </td>
                    <td className={`border border-slate-200 px-2.5 py-1.5 text-right font-mono font-black ${
                      v.balanceDue > 0 ? 'text-amber-800 bg-amber-50/40' : 'text-slate-400'
                    }`}>
                      ₹{v.balanceDue.toLocaleString()}
                    </td>
                  </tr>
                ))}
                {vendorSummary.length === 0 && (
                  <tr>
                    <td colSpan={8} className="text-center py-4 text-slate-400 italic">
                      No vendor transactions recorded yet.
                    </td>
                  </tr>
                )}
                <tr className="bg-slate-100/90 font-black text-slate-900">
                  <td colSpan={5} className="border border-slate-200 px-2.5 py-2 uppercase text-right">
                    Total Vendor Commitments &amp; Dues:
                  </td>
                  <td className="border border-slate-200 px-2.5 py-2 text-right font-mono">
                    ₹{totalFinancialBilled.toLocaleString()}
                  </td>
                  <td className="border border-slate-200 px-2.5 py-2 text-right font-mono text-emerald-800">
                    ₹{totalFinancialPaid.toLocaleString()}
                  </td>
                  <td className="border border-slate-200 px-2.5 py-2 text-right font-mono text-amber-800 bg-amber-100/50">
                    ₹{totalFinancialDue.toLocaleString()}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Section 4: Authorization & Signature Footer */}
          <div className="mt-8 pt-4 border-t border-slate-300 grid grid-cols-3 gap-6 text-[10px] text-slate-600">
            <div>
              <div className="border-b border-slate-400 pb-8 mb-1"></div>
              <div className="font-bold text-slate-800">Factory Supervisor</div>
              <div className="text-[9px] text-slate-400">Shift verified &amp; physical count checked</div>
            </div>
            <div>
              <div className="border-b border-slate-400 pb-8 mb-1"></div>
              <div className="font-bold text-slate-800">Accounts &amp; Vendor Auditor</div>
              <div className="text-[9px] text-slate-400">Payment receipts &amp; bills reconciled</div>
            </div>
            <div>
              <div className="border-b border-slate-400 pb-8 mb-1"></div>
              <div className="font-bold text-slate-800">Factory General Manager</div>
              <div className="text-[9px] text-slate-400">Order fulfillment authorization</div>
            </div>
          </div>

          <div className="mt-6 text-center text-[9px] text-slate-400 border-t border-slate-100 pt-2">
            Generated via R &amp; R Paper Products ERP • Election Order Management System • A4 Formatted Record
          </div>
        </div>

      </div>
    </div>
  );
};

export default ElectionPrintReportModal;
