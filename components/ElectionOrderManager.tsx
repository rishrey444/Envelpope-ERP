import React, { useState, useEffect, useMemo } from 'react';
import { 
  ElectionOrderData, 
  ElectionEnvelopeTarget, 
  ElectionPaperSheetDefinition, 
  ElectionPaperInward, 
  ElectionPrintDispatch, 
  ElectionPrintReceive, 
  ElectionPreLamCutting, 
  ElectionLaminationDispatch, 
  ElectionLaminationReceive, 
  ElectionFinalShapeCutting, 
  ElectionMakerIssue, 
  ElectionMakerReceive, 
  ElectionVendorPayment,
  ElectionVendorContact,
  ElectionReadyProcurement,
  Staff,
  Product
} from '../types';
import { InventoryService } from '../services/inventoryService';
import ElectionEditModal from './ElectionEditModal';
import ElectionVendorDirectoryModal from './ElectionVendorDirectoryModal';
import { 
  Vote, 
  Printer, 
  Layers, 
  Scissors, 
  Users, 
  Boxes, 
  FileText, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  Search, 
  Filter, 
  Plus, 
  Trash2, 
  Edit3, 
  Calculator, 
  TrendingUp, 
  IndianRupee, 
  Truck, 
  ArrowDownToLine, 
  PackageCheck, 
  Package, 
  Download, 
  CheckSquare, 
  X, 
  ChevronRight, 
  RefreshCw, 
  Settings,
  Sparkles,
  ArrowRight,
  ArrowRightLeft,
  ShieldCheck,
  ChevronDown
} from 'lucide-react';
import { ElectionPrintReportModal } from './ElectionPrintReportModal';

interface ElectionOrderManagerProps {
  products?: Product[];
  onUpdate?: () => void;
}

type ElectionActiveTab = 
  | 'OVERVIEW' 
  | 'DIRECT_READY'
  | 'PAPER_INWARD' 
  | 'PRINTING' 
  | 'PRE_LAM_CUTTING' 
  | 'LAMINATION' 
  | 'FINAL_CUTTING' 
  | 'MAKERS' 
  | 'PAYMENTS' 
  | 'CALCULATOR' 
  | 'CONFIG';

export const ElectionOrderManager: React.FC<ElectionOrderManagerProps> = ({ products, onUpdate }) => {
  const [data, setData] = useState<ElectionOrderData | null>(null);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<ElectionActiveTab>('OVERVIEW');
  const [printingSubTab, setPrintingSubTab] = useState<'DISPATCH' | 'RECEIVE' | 'SUMMARY'>('DISPATCH');
  const [laminationSubTab, setLaminationSubTab] = useState<'DISPATCH' | 'RECEIVE' | 'SUMMARY'>('DISPATCH');
  const [makerSubTab, setMakerSubTab] = useState<'ISSUE' | 'RECEIVE' | 'SUMMARY'>('ISSUE');
  const [paymentsCategoryFilter, setPaymentsCategoryFilter] = useState<string>('ALL');
  
  // Search and filter
  const [searchTerm, setSearchTerm] = useState('');
  const [isPrintReportOpen, setIsPrintReportOpen] = useState(false);
  
  // Modals
  const [activeModal, setActiveModal] = useState<
    | null 
    | 'PAPER_INWARD' 
    | 'PRINT_DISPATCH' 
    | 'PRINT_RECEIVE' 
    | 'PRE_LAM_CUT' 
    | 'LAM_DISPATCH' 
    | 'LAM_RECEIVE' 
    | 'FINAL_CUT' 
    | 'MAKER_ISSUE' 
    | 'MAKER_RECEIVE' 
    | 'PAYMENT' 
    | 'ADD_SHEET_DEF' 
    | 'ADD_TARGET'
    | 'GATE_PASS'
    | 'READY_PROCUREMENT'
    | 'SHIFT_TO_ERP'
  >(null);

  const [editingData, setEditingData] = useState<{
    collectionKey: keyof ElectionOrderData;
    item: any;
  } | null>(null);

  const [isVendorDirectoryOpen, setIsVendorDirectoryOpen] = useState(false);
  const [vendorDirectoryTab, setVendorDirectoryTab] = useState<'PRESS' | 'LAMINATOR' | 'MAKER' | 'SIZES' | 'SHEETS'>('PRESS');

  const [selectedGatePassData, setSelectedGatePassData] = useState<{
    title: string;
    challanNo: string;
    date: string;
    vendor: string;
    type: 'PRINTING' | 'LAMINATION';
    items: { desc: string; qty: number; unit: string; rate?: number }[];
    notes?: string;
  } | null>(null);

  // Forms state
  const todayStr = new Date().toISOString().split('T')[0];

  // Paper Inward Form State
  const [inwardForm, setInwardForm] = useState({
    date: todayStr,
    supplierName: '',
    sheetDefId: '',
    paperSizeInput: '30x40' as '30x40' | '20x30' | 'CUSTOM',
    reams30x40: '',
    sheets30x40: '',
    resultingSheets20x30: '',
    resultingReams20x30: '',
    fullSheetsReceived: '',
    ratePerSheet: '',
    totalCost: '',
    amountPaid: '',
    paymentStatus: 'PENDING' as 'PAID' | 'PARTIAL' | 'PENDING',
    challanNo: '',
    vehicleNo: '',
    notes: ''
  });

  // Print Dispatch Form State
  const [printDispatchForm, setPrintDispatchForm] = useState({
    date: todayStr,
    pressName: '',
    sheetDefId: '',
    sheetsSent: '',
    ratePer1000Sheets: '850',
    challanNo: '',
    vehicleNo: '',
    notes: ''
  });

  // Print Receive Form State
  const [printReceiveForm, setPrintReceiveForm] = useState({
    date: todayStr,
    dispatchId: '',
    pressName: '',
    sheetDefId: '',
    printedSheetsReceived: '',
    wastageSheets: '0',
    challanNo: '',
    notes: ''
  });

  // Pre-Lam Cutting Form State
  const [preLamForm, setPreLamForm] = useState({
    date: todayStr,
    cutterName: '',
    sheetDefId: '',
    printedSheetsCut: '',
    notes: ''
  });

  // Lamination Dispatch Form State
  const [lamDispatchForm, setLamDispatchForm] = useState({
    date: todayStr,
    laminatorName: '',
    size: '10x4.5',
    cutPiecesSent: '',
    ratePer1000: '650',
    challanNo: '',
    notes: ''
  });

  // Lamination Receive Form State
  const [lamReceiveForm, setLamReceiveForm] = useState({
    date: todayStr,
    dispatchId: '',
    laminatorName: '',
    size: '10x4.5',
    laminatedPiecesReceived: '',
    wastagePieces: '0',
    notes: ''
  });

  // Final Shape Cutting Form State
  const [finalCutForm, setFinalCutForm] = useState({
    date: todayStr,
    cuttingManName: '',
    machineName: 'Cutting Machine 1',
    size: '10x4.5',
    laminatedPiecesCut: '',
    readyCuttingsProduced: '',
    wastagePieces: '0',
    cuttingRatePer1000: '80',
    notes: ''
  });

  // Maker Issue Form State
  const [makerIssueForm, setMakerIssueForm] = useState({
    date: todayStr,
    makerName: '',
    makerType: 'INSIDE' as 'INSIDE' | 'OUTSIDE',
    size: '10x4.5',
    cuttingsIssued: '',
    makingRatePer1000: '160',
    notes: ''
  });

  // Maker Receive Form State
  const [makerReceiveForm, setMakerReceiveForm] = useState({
    date: todayStr,
    issueId: '',
    makerName: '',
    makerType: 'INSIDE' as 'INSIDE' | 'OUTSIDE',
    size: '10x4.5',
    finishedEnvelopesReceived: '',
    damagedPieces: '0',
    customBoxesPacked: '',
    isPaid: false,
    notes: ''
  });

  // Payment Form State
  const [paymentForm, setPaymentForm] = useState({
    date: todayStr,
    category: 'PRINTING' as 'PRINTING' | 'LAMINATION' | 'PAPER_SUPPLIER' | 'MAKER' | 'CUTTER',
    vendorName: '',
    amount: '',
    paymentMode: 'BANK_TRANSFER' as 'CASH' | 'BANK_TRANSFER' | 'UPI' | 'CHEQUE',
    referenceNo: '',
    notes: ''
  });

  // Direct Ready Envelopes Purchase Form State
  const [readyProcurementForm, setReadyProcurementForm] = useState({
    date: todayStr,
    buyerOrSupplierName: '',
    size: '10x4.5',
    readyPiecesReceived: '',
    costPerPiece: '',
    totalCost: '',
    requiresBoxes: false, // Default false: ready envelopes from outside don't require factory boxes
    notes: ''
  });

  // Shift to ERP Making Station Form State
  const [shiftToErpForm, setShiftToErpForm] = useState({
    cuttingId: '',
    size: '10x4.5',
    quantity: '',
    cutterName: '',
    notes: ''
  });

  // Add Custom Sheet Form State
  const [sheetDefForm, setSheetDefForm] = useState({
    name: '',
    dimensions: 'Custom Layout',
    gsm: 120,
    paperColor: 'White',
    defaultCostPerSheet: '4.50',
    yield10x4_5: '4',
    yield14x10: '1',
    description: ''
  });

  // Add Custom Target Form State
  const [targetForm, setTargetForm] = useState({
    size: '',
    targetPieces: '1000000',
    boxCapacity: '1000',
    makingRatePer1000: '180',
    notes: ''
  });

  // Calculator State
  const [calcConfig, setCalcConfig] = useState({
    plannedSheetsA: '200000',
    plannedSheetsB: '1800000',
    plannedSheetsC: '0',
    wastageBufferPercent: '3',
    paperCostPerSheetA: '4.80',
    paperCostPerSheetB: '3.50',
    paperCostPerSheetC: '5.60',
    printingRatePer1000: '850',
    laminationRatePer1000: '650',
    cuttingRatePer1000: '90',
    makingRate10x4_5: '160',
    makingRate14x10: '250',
    boxRatePerBox: '14'
  });

  // Fetch data
  const loadData = async () => {
    try {
      setLoading(true);
      const [electionData, staffList] = await Promise.all([
        InventoryService.getElectionData(),
        InventoryService.getStaff()
      ]);
      setData(electionData);
      setStaff(staffList || []);
    } catch (err) {
      console.error('Failed to load election data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const handleStorageUpdate = () => loadData();
    window.addEventListener('storage-update', handleStorageUpdate);
    return () => window.removeEventListener('storage-update', handleStorageUpdate);
  }, []);

  // Set default sheet def when modal opens
  useEffect(() => {
    if (data?.sheetDefs && data.sheetDefs.length > 0) {
      if (!inwardForm.sheetDefId) {
        setInwardForm(prev => ({ ...prev, sheetDefId: data.sheetDefs[0].id }));
      }
      if (!printDispatchForm.sheetDefId) {
        setPrintDispatchForm(prev => ({ ...prev, sheetDefId: data.sheetDefs[0].id }));
      }
      if (!preLamForm.sheetDefId) {
        setPreLamForm(prev => ({ ...prev, sheetDefId: data.sheetDefs[0].id }));
      }
    }
  }, [data, activeModal]);

  // Lookup lists for quick dropdown selection (presses, laminators, cutters, makers, paper suppliers)
  const pressVendors = useMemo(() => (data?.vendors || []).filter(v => v.type === 'PRINTING'), [data?.vendors]);
  const lamVendors = useMemo(() => (data?.vendors || []).filter(v => v.type === 'LAMINATION'), [data?.vendors]);
  const paperVendors = useMemo(() => (data?.vendors || []).filter(v => v.type === 'PAPER' || v.type === 'SUPPLIER'), [data?.vendors]);
  const cutterNames = useMemo(() => {
    const fromVendors = (data?.vendors || []).filter(v => v.type === 'CUTTER').map(v => v.name);
    const fromStaff = staff.filter(s => s.role === 'CUTTER').map(s => s.name);
    return Array.from(new Set([...fromVendors, ...fromStaff, 'Master Shabbir', 'Raju Cutter', 'In-House Cutter 1']));
  }, [data?.vendors, staff]);
  const makerList = useMemo(() => {
    const fromVendors = (data?.vendors || []).filter(v => v.type === 'MAKER').map(v => ({
      name: v.name,
      type: (v.makerType || 'OUTSIDE') as 'INSIDE' | 'OUTSIDE',
      rate: v.defaultRate || 160
    }));
    const fromStaff = staff.filter(s => s.role === 'MAKER_INHOUSE' || s.role === 'MAKER_OUTSIDE').map(s => ({
      name: s.name,
      type: (s.role === 'MAKER_INHOUSE' ? 'INSIDE' : 'OUTSIDE') as 'INSIDE' | 'OUTSIDE',
      rate: 160
    }));
    const combined = [...fromVendors, ...fromStaff];
    const uniqueMap = new Map<string, { name: string; type: 'INSIDE' | 'OUTSIDE'; rate: number }>();
    combined.forEach(m => { if (!uniqueMap.has(m.name)) uniqueMap.set(m.name, m); });
    if (!uniqueMap.has('Farzana')) uniqueMap.set('Farzana', { name: 'Farzana', type: 'INSIDE', rate: 160 });
    if (!uniqueMap.has('Nasreen')) uniqueMap.set('Nasreen', { name: 'Nasreen', type: 'INSIDE', rate: 160 });
    if (!uniqueMap.has('Rukhsana (Outside)')) uniqueMap.set('Rukhsana (Outside)', { name: 'Rukhsana (Outside)', type: 'OUTSIDE', rate: 160 });
    return Array.from(uniqueMap.values());
  }, [data?.vendors, staff]);

  const paymentCategoryVendors = useMemo(() => {
    if (!data?.vendors) return [];
    switch (paymentForm.category) {
      case 'PRINTING': return data.vendors.filter(v => v.type === 'PRINTING');
      case 'LAMINATION': return data.vendors.filter(v => v.type === 'LAMINATION');
      case 'PAPER_SUPPLIER': return data.vendors.filter(v => v.type === 'PAPER' || v.type === 'SUPPLIER');
      case 'MAKER': return data.vendors.filter(v => v.type === 'MAKER');
      case 'CUTTER': return data.vendors.filter(v => v.type === 'CUTTER');
      default: return data.vendors;
    }
  }, [data?.vendors, paymentForm.category]);

  // Derived Pipeline & Stock Metrics
  const pipelineMetrics = useMemo(() => {
    if (!data) return null;

    // 1. Raw sheets inward & in stock
    const rawSheetsInwardByType: Record<string, number> = {};
    const printDispatchedSheetsByType: Record<string, number> = {};
    const printReceivedSheetsByType: Record<string, number> = {};
    const preLamCutSheetsByType: Record<string, number> = {};

    data.sheetDefs.forEach(def => {
      rawSheetsInwardByType[def.id] = 0;
      printDispatchedSheetsByType[def.id] = 0;
      printReceivedSheetsByType[def.id] = 0;
      preLamCutSheetsByType[def.id] = 0;
    });

    data.paperInwards.forEach(inw => {
      rawSheetsInwardByType[inw.sheetDefId] = (rawSheetsInwardByType[inw.sheetDefId] || 0) + inw.fullSheetsReceived;
    });

    data.printDispatches.forEach(disp => {
      printDispatchedSheetsByType[disp.sheetDefId] = (printDispatchedSheetsByType[disp.sheetDefId] || 0) + disp.sheetsSent;
    });

    data.printReceives.forEach(rec => {
      printReceivedSheetsByType[rec.sheetDefId] = (printReceivedSheetsByType[rec.sheetDefId] || 0) + rec.printedSheetsReceived;
    });

    data.preLamCuttings.forEach(plc => {
      preLamCutSheetsByType[plc.sheetDefId] = (preLamCutSheetsByType[plc.sheetDefId] || 0) + plc.printedSheetsCut;
    });

    // Totals across all sheet types
    const totalRawSheetsInward = Object.values(rawSheetsInwardByType).reduce((a, b) => a + b, 0);
    const totalSheetsDispatchedToPrinters = Object.values(printDispatchedSheetsByType).reduce((a, b) => a + b, 0);
    const totalPrintedSheetsReceived = Object.values(printReceivedSheetsByType).reduce((a, b) => a + b, 0);
    const totalSheetsCutForLam = Object.values(preLamCutSheetsByType).reduce((a, b) => a + b, 0);

    // Current Raw Stock in Factory (Sheets arrived but not yet sent to press)
    const rawSheetsInFactory = Math.max(0, totalRawSheetsInward - totalSheetsDispatchedToPrinters);

    // Current Sheets at Printing Presses (Sent - Received - Wastage)
    const totalPrintWastage = data.printReceives.reduce((sum, r) => sum + (r.wastageSheets || 0), 0);
    const sheetsAtPrintingPress = Math.max(0, totalSheetsDispatchedToPrinters - totalPrintedSheetsReceived - totalPrintWastage);

    // Current Printed Sheets in Factory (Received from press but not yet cut for lamination)
    const printedSheetsInFactory = Math.max(0, totalPrintedSheetsReceived - totalSheetsCutForLam);

    // 2. Cut Pieces Generated from Pre-Lam Cutting (per size)
    const preLamYieldedPiecesBySize: Record<string, number> = {};
    const lamDispatchedPiecesBySize: Record<string, number> = {};
    const lamReceivedPiecesBySize: Record<string, number> = {};
    const finalShapeCutPiecesBySize: Record<string, number> = {};
    const readyCuttingsProducedBySize: Record<string, number> = {};
    const makerIssuedCuttingsBySize: Record<string, number> = {};
    const finishedEnvelopesBySize: Record<string, number> = {};
    const boxesPackedBySize: Record<string, number> = {};

    data.targets.forEach(t => {
      preLamYieldedPiecesBySize[t.size] = 0;
      lamDispatchedPiecesBySize[t.size] = 0;
      lamReceivedPiecesBySize[t.size] = 0;
      finalShapeCutPiecesBySize[t.size] = 0;
      readyCuttingsProducedBySize[t.size] = 0;
      makerIssuedCuttingsBySize[t.size] = 0;
      finishedEnvelopesBySize[t.size] = 0;
      boxesPackedBySize[t.size] = 0;
    });

    data.preLamCuttings.forEach(plc => {
      (plc.yieldedPieces || []).forEach(y => {
        preLamYieldedPiecesBySize[y.size] = (preLamYieldedPiecesBySize[y.size] || 0) + (y.cutPiecesProduced || 0);
      });
    });

    data.laminationDispatches.forEach(ld => {
      lamDispatchedPiecesBySize[ld.size] = (lamDispatchedPiecesBySize[ld.size] || 0) + ld.cutPiecesSent;
    });

    data.laminationReceives.forEach(lr => {
      lamReceivedPiecesBySize[lr.size] = (lamReceivedPiecesBySize[lr.size] || 0) + lr.laminatedPiecesReceived;
    });

    data.finalShapeCuttings.forEach(fsc => {
      finalShapeCutPiecesBySize[fsc.size] = (finalShapeCutPiecesBySize[fsc.size] || 0) + fsc.laminatedPiecesCut;
      readyCuttingsProducedBySize[fsc.size] = (readyCuttingsProducedBySize[fsc.size] || 0) + fsc.readyCuttingsProduced;
    });

    data.makerIssues.forEach(mi => {
      makerIssuedCuttingsBySize[mi.size] = (makerIssuedCuttingsBySize[mi.size] || 0) + mi.cuttingsIssued;
    });

    data.makerReceives.forEach(mr => {
      finishedEnvelopesBySize[mr.size] = (finishedEnvelopesBySize[mr.size] || 0) + mr.finishedEnvelopesReceived;
      boxesPackedBySize[mr.size] = (boxesPackedBySize[mr.size] || 0) + mr.boxesPacked;
    });

    // Total Lamination Wastage
    const totalLamWastage = data.laminationReceives.reduce((sum, r) => sum + (r.wastagePieces || 0), 0);

    // Financial Balances
    const totalPaperCost = data.paperInwards.reduce((sum, i) => sum + (i.totalCost || 0), 0);
    const totalPaperPaid = data.paperInwards.reduce((sum, i) => sum + (i.amountPaid || 0), 0) + 
      data.vendorPayments.filter(p => p.category === 'PAPER_SUPPLIER').reduce((sum, p) => sum + p.amount, 0);

    const totalPrintBill = data.printDispatches.reduce((sum, d) => sum + (d.totalEstimatedBill || 0), 0);
    const totalPrintPaid = data.vendorPayments.filter(p => p.category === 'PRINTING').reduce((sum, p) => sum + p.amount, 0);

    const totalLamBill = data.laminationDispatches.reduce((sum, d) => sum + (d.totalEstimatedBill || 0), 0);
    const totalLamPaid = data.vendorPayments.filter(p => p.category === 'LAMINATION').reduce((sum, p) => sum + p.amount, 0);

    const totalMakerLaborEarned = data.makerReceives.reduce((sum, r) => sum + (r.laborAmountCalculated || 0), 0);
    const totalMakerLaborPaid = data.vendorPayments.filter(p => p.category === 'MAKER').reduce((sum, p) => sum + p.amount, 0);

    // 3. Direct Ready Procurement & Box Relief Calculations
    const directReadyProcuredBySize: Record<string, number> = {};
    const factoryTargetRemainingBySize: Record<string, number> = {};
    const revisedBoxesNeededBySize: Record<string, number> = {};
    const totalShiftedToErpBySize: Record<string, number> = {};

    data.targets.forEach(t => {
      directReadyProcuredBySize[t.size] = 0;
      totalShiftedToErpBySize[t.size] = 0;
    });

    (data.readyProcurements || []).forEach(rp => {
      directReadyProcuredBySize[rp.size] = (directReadyProcuredBySize[rp.size] || 0) + rp.readyPiecesReceived;
    });

    (data.erpShifts || []).forEach(s => {
      totalShiftedToErpBySize[s.size] = (totalShiftedToErpBySize[s.size] || 0) + s.quantity;
    });

    data.targets.forEach(t => {
      const ready = directReadyProcuredBySize[t.size] || 0;
      const remaining = Math.max(0, t.targetPieces - ready);
      factoryTargetRemainingBySize[t.size] = remaining;
      // Ready envelopes do NOT require boxes! Box requirement is strictly for remaining factory production:
      revisedBoxesNeededBySize[t.size] = Math.ceil(remaining / t.boxCapacity);
    });

    const totalDirectReadyPieces = (data.readyProcurements || []).reduce((sum, rp) => sum + rp.readyPiecesReceived, 0);
    const totalDirectReadyCost = (data.readyProcurements || []).reduce((sum, rp) => sum + (rp.totalCost || 0), 0);

    return {
      totalRawSheetsInward,
      rawSheetsInFactory,
      sheetsAtPrintingPress,
      totalPrintedSheetsReceived,
      printedSheetsInFactory,
      totalSheetsCutForLam,
      preLamYieldedPiecesBySize,
      lamDispatchedPiecesBySize,
      lamReceivedPiecesBySize,
      finalShapeCutPiecesBySize,
      readyCuttingsProducedBySize,
      makerIssuedCuttingsBySize,
      finishedEnvelopesBySize,
      boxesPackedBySize,
      totalLamWastage,
      totalPrintWastage,
      rawSheetsInwardByType,
      printDispatchedSheetsByType,
      directReadyProcuredBySize,
      factoryTargetRemainingBySize,
      revisedBoxesNeededBySize,
      totalShiftedToErpBySize,
      totalDirectReadyPieces,
      totalDirectReadyCost,
      financials: {
        totalPaperCost,
        totalPaperPaid,
        paperBalance: Math.max(0, totalPaperCost - totalPaperPaid),
        totalPrintBill,
        totalPrintPaid,
        printBalance: Math.max(0, totalPrintBill - totalPrintPaid),
        totalLamBill,
        totalLamPaid,
        lamBalance: Math.max(0, totalLamBill - totalLamPaid),
        totalMakerLaborEarned,
        totalMakerLaborPaid,
        makerLaborBalance: Math.max(0, totalMakerLaborEarned - totalMakerLaborPaid)
      }
    };
  }, [data]);

  // Handle Form Submissions
  const handlePaperInwardSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    const sheetDef = data.sheetDefs.find(s => s.id === inwardForm.sheetDefId);
    if (!sheetDef) return alert('Please select a paper sheet size');

    let sheets = parseInt(inwardForm.fullSheetsReceived) || 0;
    let reams30x40 = parseFloat(inwardForm.reams30x40) || 0;
    let sheets30x40 = parseInt(inwardForm.sheets30x40) || (reams30x40 * 500);

    let resultingSheets20x30 = sheets;
    let resultingReams20x30 = parseFloat((sheets / 500).toFixed(2));

    // If 30x40 mode is used
    if (inwardForm.paperSizeInput === '30x40' || sheetDef.isPreCutFrom30x40 || sheetDef.id === 'SHEET-LAYOUT-2') {
      if (reams30x40 > 0 && (!sheets || sheets === 0)) {
        sheets30x40 = reams30x40 * 500;
        resultingSheets20x30 = sheets30x40 * 2;
        resultingReams20x30 = reams30x40 * 2;
        sheets = resultingSheets20x30;
      } else if (sheets30x40 > 0 && (!sheets || sheets === 0)) {
        resultingSheets20x30 = sheets30x40 * 2;
        resultingReams20x30 = parseFloat((resultingSheets20x30 / 500).toFixed(2));
        reams30x40 = parseFloat((sheets30x40 / 500).toFixed(2));
        sheets = resultingSheets20x30;
      } else if (sheets > 0 && sheets30x40 === 0) {
        // If user directly entered the resulting 20x30 sheets
        sheets30x40 = Math.round(sheets / 2);
        reams30x40 = parseFloat((sheets30x40 / 500).toFixed(2));
        resultingSheets20x30 = sheets;
        resultingReams20x30 = parseFloat((sheets / 500).toFixed(2));
      }
    }

    if (sheets <= 0) return alert('Enter valid number of paper sheets or reams');

    const rate = parseFloat(inwardForm.ratePerSheet) || sheetDef.defaultCostPerSheet || 0;
    const cost = parseFloat(inwardForm.totalCost) || (sheets * rate);
    const paid = parseFloat(inwardForm.amountPaid) || 0;
    const pStatus: 'PAID' | 'PARTIAL' | 'PENDING' = paid >= cost ? 'PAID' : paid > 0 ? 'PARTIAL' : 'PENDING';

    const halfCutNote = (inwardForm.paperSizeInput === '30x40' || sheetDef.isPreCutFrom30x40)
      ? `[Pre-Print Half-Cut: ${reams30x40} reams of 30x40 cut across 40" edge -> ${resultingReams20x30} reams of 20x30 print sheets (${resultingSheets20x30.toLocaleString()} sheets) yielding 2 pcs 10x4.5 + 1 pc 14x10] `
      : '';

    await InventoryService.addElectionPaperInward({
      date: inwardForm.date,
      supplierName: inwardForm.supplierName || 'Standard Paper Supplier',
      sheetDefId: sheetDef.id,
      sheetDefName: sheetDef.name,
      gsm: sheetDef.gsm || 120,
      paperSizeInput: inwardForm.paperSizeInput,
      reams30x40: reams30x40 > 0 ? reams30x40 : undefined,
      sheets30x40: sheets30x40 > 0 ? sheets30x40 : undefined,
      resultingSheets20x30: resultingSheets20x30,
      resultingReams20x30: resultingReams20x30,
      fullSheetsReceived: sheets,
      reams: resultingReams20x30,
      ratePerSheet: rate,
      totalCost: cost,
      amountPaid: paid,
      paymentStatus: pStatus,
      challanNo: inwardForm.challanNo,
      vehicleNo: inwardForm.vehicleNo,
      notes: `${halfCutNote}${inwardForm.notes || ''}`.trim()
    });

    setActiveModal(null);
    setInwardForm({
      date: todayStr,
      supplierName: '',
      sheetDefId: data.sheetDefs[0]?.id || '',
      paperSizeInput: '30x40',
      reams30x40: '',
      sheets30x40: '',
      resultingSheets20x30: '',
      resultingReams20x30: '',
      fullSheetsReceived: '',
      ratePerSheet: '',
      totalCost: '',
      amountPaid: '',
      paymentStatus: 'PENDING',
      challanNo: '',
      vehicleNo: '',
      notes: ''
    });
    if (onUpdate) onUpdate();
  };

  const handleReadyProcurementSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    const qty = parseInt(readyProcurementForm.readyPiecesReceived) || 0;
    if (qty <= 0) return alert('Enter valid quantity of ready envelopes received');

    const rate = parseFloat(readyProcurementForm.costPerPiece) || 0;
    const total = parseFloat(readyProcurementForm.totalCost) || (qty * rate);

    await InventoryService.addElectionReadyProcurement({
      date: readyProcurementForm.date,
      buyerOrSupplierName: readyProcurementForm.buyerOrSupplierName || 'Outside Buyer Supply',
      size: readyProcurementForm.size,
      readyPiecesReceived: qty,
      costPerPiece: rate > 0 ? rate : undefined,
      totalCost: total > 0 ? total : undefined,
      requiresBoxes: readyProcurementForm.requiresBoxes,
      notes: readyProcurementForm.notes
    });

    setActiveModal(null);
    setReadyProcurementForm({
      date: todayStr,
      buyerOrSupplierName: '',
      size: '10x4.5',
      readyPiecesReceived: '',
      costPerPiece: '',
      totalCost: '',
      requiresBoxes: false,
      notes: ''
    });
    loadData();
    if (onUpdate) onUpdate();
  };

  const handleShiftToErpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    const qty = parseInt(shiftToErpForm.quantity) || 0;
    if (qty <= 0) return alert('Enter valid quantity of cuttings to shift');

    try {
      const res = await InventoryService.shiftElectionCuttingsToMakingStation({
        cuttingId: shiftToErpForm.cuttingId || undefined,
        size: shiftToErpForm.size,
        quantity: qty,
        cutterName: shiftToErpForm.cutterName,
        notes: shiftToErpForm.notes
      });

      alert(`✅ Successfully shifted ${qty.toLocaleString()} cuttings of ${shiftToErpForm.size} to Factory Making Station! Cut stock is now ${res.newStock.toLocaleString()} pcs in ERP.`);
      setActiveModal(null);
      setShiftToErpForm({
        cuttingId: '',
        size: '10x4.5',
        quantity: '',
        cutterName: '',
        notes: ''
      });
      loadData();
      if (onUpdate) onUpdate();
    } catch (err: any) {
      alert(`Failed to shift cuttings: ${err.message}`);
    }
  };

  const handlePrintDispatchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    const sheetDef = data.sheetDefs.find(s => s.id === printDispatchForm.sheetDefId);
    if (!sheetDef) return alert('Please select sheet layout');

    const sheets = parseInt(printDispatchForm.sheetsSent) || 0;
    if (sheets <= 0) return alert('Enter valid number of sheets to dispatch');

    const rate = parseFloat(printDispatchForm.ratePer1000Sheets) || 850;
    const bill = (sheets * rate) / 1000;

    await InventoryService.addElectionPrintDispatch({
      date: printDispatchForm.date,
      pressName: printDispatchForm.pressName || 'City Offset Press',
      sheetDefId: sheetDef.id,
      sheetDefName: sheetDef.name,
      sheetsSent: sheets,
      ratePer1000Sheets: rate,
      totalEstimatedBill: bill,
      challanNo: printDispatchForm.challanNo || `CH-PRT-${Date.now().toString().slice(-4)}`,
      vehicleNo: printDispatchForm.vehicleNo,
      notes: printDispatchForm.notes
    });

    setActiveModal(null);
    setPrintDispatchForm({
      date: todayStr,
      pressName: '',
      sheetDefId: data.sheetDefs[0]?.id || '',
      sheetsSent: '',
      ratePer1000Sheets: '850',
      challanNo: '',
      vehicleNo: '',
      notes: ''
    });
    if (onUpdate) onUpdate();
  };

  const handlePrintReceiveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    const sheetsRec = parseInt(printReceiveForm.printedSheetsReceived) || 0;
    if (sheetsRec <= 0) return alert('Enter valid printed sheets received');

    const waste = parseInt(printReceiveForm.wastageSheets) || 0;

    let pressName = printReceiveForm.pressName;
    let sheetDefId = printReceiveForm.sheetDefId;
    let sheetDefName = '';

    if (printReceiveForm.dispatchId) {
      const disp = data.printDispatches.find(d => d.id === printReceiveForm.dispatchId);
      if (disp) {
        pressName = disp.pressName;
        sheetDefId = disp.sheetDefId;
        sheetDefName = disp.sheetDefName;
      }
    }

    if (!sheetDefName && sheetDefId) {
      const sDef = data.sheetDefs.find(s => s.id === sheetDefId);
      sheetDefName = sDef?.name || 'Standard Sheet';
    }

    await InventoryService.addElectionPrintReceive({
      date: printReceiveForm.date,
      dispatchId: printReceiveForm.dispatchId,
      pressName: pressName || 'Offset Press',
      sheetDefId: sheetDefId,
      sheetDefName: sheetDefName,
      printedSheetsReceived: sheetsRec,
      wastageSheets: waste,
      challanNo: printReceiveForm.challanNo,
      notes: printReceiveForm.notes
    });

    setActiveModal(null);
    setPrintReceiveForm({
      date: todayStr,
      dispatchId: '',
      pressName: '',
      sheetDefId: '',
      printedSheetsReceived: '',
      wastageSheets: '0',
      challanNo: '',
      notes: ''
    });
    if (onUpdate) onUpdate();
  };

  const handlePreLamCuttingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    const sheetDef = data.sheetDefs.find(s => s.id === preLamForm.sheetDefId);
    if (!sheetDef) return alert('Select paper sheet layout');

    const sheets = parseInt(preLamForm.printedSheetsCut) || 0;
    if (sheets <= 0) return alert('Enter number of printed sheets cut');

    // Auto-calculate yield pieces based on the sheet definition
    // e.g. Sheet A gives 4 pcs 10x4.5 and 1 pc 14x10 per sheet
    const yielded = sheetDef.yields.map(y => ({
      size: y.size,
      cutPiecesProduced: sheets * y.piecesPerSheet
    }));

    await InventoryService.addElectionPreLamCutting({
      date: preLamForm.date,
      cutterName: preLamForm.cutterName || 'Factory Cutter',
      sheetDefId: sheetDef.id,
      sheetDefName: sheetDef.name,
      printedSheetsCut: sheets,
      yieldedPieces: yielded,
      notes: preLamForm.notes
    });

    setActiveModal(null);
    setPreLamForm({
      date: todayStr,
      cutterName: '',
      sheetDefId: data.sheetDefs[0]?.id || '',
      printedSheetsCut: '',
      notes: ''
    });
    if (onUpdate) onUpdate();
  };

  const handleLamDispatchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    const qty = parseInt(lamDispatchForm.cutPiecesSent) || 0;
    if (qty <= 0) return alert('Enter valid quantity of cut pieces to dispatch');

    const rate = parseFloat(lamDispatchForm.ratePer1000) || 650;
    const bill = (qty * rate) / 1000;

    await InventoryService.addElectionLaminationDispatch({
      date: lamDispatchForm.date,
      laminatorName: lamDispatchForm.laminatorName || 'Supreme Lamination Unit',
      size: lamDispatchForm.size,
      cutPiecesSent: qty,
      ratePer1000: rate,
      totalEstimatedBill: bill,
      challanNo: lamDispatchForm.challanNo || `CH-LAM-${Date.now().toString().slice(-4)}`,
      notes: lamDispatchForm.notes
    });

    setActiveModal(null);
    setLamDispatchForm({
      date: todayStr,
      laminatorName: '',
      size: '10x4.5',
      cutPiecesSent: '',
      ratePer1000: '650',
      challanNo: '',
      notes: ''
    });
    if (onUpdate) onUpdate();
  };

  const handleLamReceiveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    const qty = parseInt(lamReceiveForm.laminatedPiecesReceived) || 0;
    if (qty <= 0) return alert('Enter valid laminated pieces received');

    const waste = parseInt(lamReceiveForm.wastagePieces) || 0;

    let laminatorName = lamReceiveForm.laminatorName;
    let size = lamReceiveForm.size;

    if (lamReceiveForm.dispatchId) {
      const disp = data.laminationDispatches.find(d => d.id === lamReceiveForm.dispatchId);
      if (disp) {
        laminatorName = disp.laminatorName;
        size = disp.size;
      }
    }

    await InventoryService.addElectionLaminationReceive({
      date: lamReceiveForm.date,
      dispatchId: lamReceiveForm.dispatchId,
      laminatorName: laminatorName || 'Lamination Unit',
      size: size,
      laminatedPiecesReceived: qty,
      wastagePieces: waste,
      notes: lamReceiveForm.notes
    });

    setActiveModal(null);
    setLamReceiveForm({
      date: todayStr,
      dispatchId: '',
      laminatorName: '',
      size: '10x4.5',
      laminatedPiecesReceived: '',
      wastagePieces: '0',
      notes: ''
    });
    if (onUpdate) onUpdate();
  };

  const handleFinalCutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    const cut = parseInt(finalCutForm.laminatedPiecesCut) || 0;
    if (cut <= 0) return alert('Enter laminated pieces cut');

    const produced = parseInt(finalCutForm.readyCuttingsProduced) || cut;
    const waste = parseInt(finalCutForm.wastagePieces) || 0;
    const rate = parseFloat(finalCutForm.cuttingRatePer1000) || 80;

    await InventoryService.addElectionFinalShapeCutting({
      date: finalCutForm.date,
      cuttingManName: finalCutForm.cuttingManName || 'Cutting Master',
      machineName: finalCutForm.machineName,
      size: finalCutForm.size,
      laminatedPiecesCut: cut,
      readyCuttingsProduced: produced,
      wastagePieces: waste,
      cuttingRatePer1000: rate,
      notes: finalCutForm.notes
    });

    setActiveModal(null);
    setFinalCutForm({
      date: todayStr,
      cuttingManName: '',
      machineName: 'Cutting Machine 1',
      size: '10x4.5',
      laminatedPiecesCut: '',
      readyCuttingsProduced: '',
      wastagePieces: '0',
      cuttingRatePer1000: '80',
      notes: ''
    });
    if (onUpdate) onUpdate();
  };

  const handleMakerIssueSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    const qty = parseInt(makerIssueForm.cuttingsIssued) || 0;
    if (qty <= 0) return alert('Enter valid quantity of cuttings issued');

    const rate = parseFloat(makerIssueForm.makingRatePer1000) || (makerIssueForm.size === '10x4.5' ? 160 : 250);

    await InventoryService.addElectionMakerIssue({
      date: makerIssueForm.date,
      makerName: makerIssueForm.makerName || 'Envelope Maker',
      makerType: makerIssueForm.makerType,
      size: makerIssueForm.size,
      cuttingsIssued: qty,
      makingRatePer1000: rate,
      notes: makerIssueForm.notes
    });

    setActiveModal(null);
    setMakerIssueForm({
      date: todayStr,
      makerName: '',
      makerType: 'INSIDE',
      size: '10x4.5',
      cuttingsIssued: '',
      makingRatePer1000: '160',
      notes: ''
    });
    if (onUpdate) onUpdate();
  };

  const handleMakerReceiveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    const qty = parseInt(makerReceiveForm.finishedEnvelopesReceived) || 0;
    if (qty <= 0) return alert('Enter valid finished envelopes received');

    const damage = parseInt(makerReceiveForm.damagedPieces) || 0;

    let makerName = makerReceiveForm.makerName;
    let makerType: 'INSIDE' | 'OUTSIDE' = makerReceiveForm.makerType;
    let size = makerReceiveForm.size;
    let ratePer1000 = size === '10x4.5' ? 160 : 250;

    if (makerReceiveForm.issueId) {
      const issue = data.makerIssues.find(i => i.id === makerReceiveForm.issueId);
      if (issue) {
        makerName = issue.makerName;
        makerType = issue.makerType;
        size = issue.size;
        ratePer1000 = issue.makingRatePer1000 || ratePer1000;
      }
    }

    // Packing rules as requested by user:
    // 10x4.5 in boxes of 2000 pcs each
    // 14x10 in boxes of 500 pcs each
    const standardBoxCapacity = size === '10x4.5' ? 2000 : 500;
    const boxes = makerReceiveForm.customBoxesPacked 
      ? parseInt(makerReceiveForm.customBoxesPacked) 
      : Math.floor(qty / standardBoxCapacity);
    const loose = qty - (boxes * standardBoxCapacity);
    const labor = (qty * ratePer1000) / 1000;

    await InventoryService.addElectionMakerReceive({
      date: makerReceiveForm.date,
      issueId: makerReceiveForm.issueId,
      makerName: makerName || 'Maker',
      makerType: makerType,
      size: size,
      finishedEnvelopesReceived: qty,
      damagedPieces: damage,
      boxesPacked: boxes,
      boxCapacityUsed: standardBoxCapacity,
      loosePieces: Math.max(0, loose),
      laborAmountCalculated: labor,
      isPaid: makerReceiveForm.isPaid,
      notes: makerReceiveForm.notes
    });

    setActiveModal(null);
    setMakerReceiveForm({
      date: todayStr,
      issueId: '',
      makerName: '',
      makerType: 'INSIDE',
      size: '10x4.5',
      finishedEnvelopesReceived: '',
      damagedPieces: '0',
      customBoxesPacked: '',
      isPaid: false,
      notes: ''
    });
    if (onUpdate) onUpdate();
  };

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(paymentForm.amount) || 0;
    if (amt <= 0) return alert('Enter valid payment amount');

    await InventoryService.addElectionVendorPayment({
      date: paymentForm.date,
      category: paymentForm.category,
      vendorName: paymentForm.vendorName || 'Vendor',
      amount: amt,
      paymentMode: paymentForm.paymentMode,
      referenceNo: paymentForm.referenceNo,
      notes: paymentForm.notes
    });

    setActiveModal(null);
    setPaymentForm({
      date: todayStr,
      category: 'PRINTING',
      vendorName: '',
      amount: '',
      paymentMode: 'BANK_TRANSFER',
      referenceNo: '',
      notes: ''
    });
    if (onUpdate) onUpdate();
  };

  const handleAddSheetDefSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    if (!sheetDefForm.name.trim()) return alert('Enter sheet name');

    const yield1 = parseInt(sheetDefForm.yield10x4_5) || 0;
    const yield2 = parseInt(sheetDefForm.yield14x10) || 0;

    const newDef: ElectionPaperSheetDefinition = {
      id: `SHEET-${Date.now()}`,
      name: sheetDefForm.name,
      dimensions: sheetDefForm.dimensions,
      gsm: parseInt(sheetDefForm.gsm.toString()) || 120,
      paperColor: sheetDefForm.paperColor || 'White',
      yields: [
        { size: '10x4.5', piecesPerSheet: yield1 },
        { size: '14x10', piecesPerSheet: yield2 }
      ],
      defaultCostPerSheet: parseFloat(sheetDefForm.defaultCostPerSheet) || 4.5,
      description: sheetDefForm.description
    };

    const updated = {
      ...data,
      sheetDefs: [...data.sheetDefs, newDef]
    };
    await InventoryService.saveElectionData(updated);
    setData(updated);
    setActiveModal(null);
  };

  const handleAddTargetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    if (!targetForm.size.trim()) return alert('Enter size (e.g. 11x5)');

    const targetPieces = parseInt(targetForm.targetPieces) || 100000;
    const boxCapacity = parseInt(targetForm.boxCapacity) || 1000;

    const newTarget: ElectionEnvelopeTarget = {
      id: `TARGET-${Date.now()}`,
      size: targetForm.size.trim(),
      targetPieces: targetPieces,
      boxCapacity: boxCapacity,
      makingRatePer1000: parseFloat(targetForm.makingRatePer1000) || 180,
      notes: targetForm.notes
    };

    const updated = {
      ...data,
      targets: [...data.targets, newTarget]
    };
    await InventoryService.saveElectionData(updated);
    setData(updated);
    setActiveModal(null);
  };

  const handleDeleteItem = async (collectionKey: keyof ElectionOrderData, id: string) => {
    if (!confirm('Are you sure you want to delete this record?')) return;
    await InventoryService.deleteElectionLogItem(collectionKey, id);
    loadData();
    if (onUpdate) onUpdate();
  };

  const handleUpdateItem = async (collectionKey: keyof ElectionOrderData, id: string, updates: any) => {
    await InventoryService.updateElectionLogItem(collectionKey, id, updates);
    loadData();
    if (onUpdate) onUpdate();
  };

  const handleSaveVendors = async (updatedVendors: ElectionVendorContact[]) => {
    if (!data) return;
    const updated = { ...data, vendors: updatedVendors };
    await InventoryService.saveElectionData(updated);
    setData(updated);
    if (onUpdate) onUpdate();
  };

  const handleSaveTargets = async (updatedTargets: ElectionEnvelopeTarget[]) => {
    if (!data) return;
    const updated = { ...data, targets: updatedTargets };
    await InventoryService.saveElectionData(updated);
    setData(updated);
    if (onUpdate) onUpdate();
  };

  const handleSaveSheetDefs = async (updatedSheetDefs: ElectionPaperSheetDefinition[]) => {
    if (!data) return;
    const updated = { ...data, sheetDefs: updatedSheetDefs };
    await InventoryService.saveElectionData(updated);
    setData(updated);
    if (onUpdate) onUpdate();
  };

  // Calculator Simulation Logic
  const calcResults = useMemo(() => {
    const sA = parseFloat(calcConfig.plannedSheetsA) || 0;
    const sB = parseFloat(calcConfig.plannedSheetsB) || 0;
    const sC = parseFloat(calcConfig.plannedSheetsC) || 0;
    const bufferPct = parseFloat(calcConfig.wastageBufferPercent) || 0;

    // Yield rates:
    // Sheet A: 4 of 10x4.5 + 1 of 14x10
    // Sheet B: 2 of 10x4.5 + 1 of 14x10
    // Sheet C: 8 of 10x4.5 + 0 of 14x10
    const raw10x4_5 = (sA * 4) + (sB * 2) + (sC * 8);
    const raw14x10 = (sA * 1) + (sB * 1) + (sC * 0);

    const net10x4_5 = Math.floor(raw10x4_5 * (1 - bufferPct / 100));
    const net14x10 = Math.floor(raw14x10 * (1 - bufferPct / 100));

    const totalSheets = sA + sB + sC;
    const totalReams = totalSheets / 500;

    // Costs
    const paperCost = (sA * (parseFloat(calcConfig.paperCostPerSheetA) || 0)) +
                      (sB * (parseFloat(calcConfig.paperCostPerSheetB) || 0)) +
                      (sC * (parseFloat(calcConfig.paperCostPerSheetC) || 0));

    const printCost = (totalSheets * (parseFloat(calcConfig.printingRatePer1000) || 0)) / 1000;
    
    const totalCutPiecesForLam = raw10x4_5 + raw14x10;
    const lamCost = (totalCutPiecesForLam * (parseFloat(calcConfig.laminationRatePer1000) || 0)) / 1000;

    const cuttingCost = (totalCutPiecesForLam * (parseFloat(calcConfig.cuttingRatePer1000) || 0)) / 1000;

    const makingCost = (net10x4_5 * (parseFloat(calcConfig.makingRate10x4_5) || 0)) / 1000 +
                       (net14x10 * (parseFloat(calcConfig.makingRate14x10) || 0)) / 1000;

    // Direct Ready Envelopes from Outside Buyer Deduction (Ready ones DO NOT require boxes!)
    const directReady10x4_5 = pipelineMetrics?.directReadyProcuredBySize['10x4.5'] || 0;
    const directReady14x10 = pipelineMetrics?.directReadyProcuredBySize['14x10'] || 0;

    // Gross boxes if entire order was packed in factory:
    const grossBoxes10x4_5 = Math.ceil(net10x4_5 / 2000);
    const grossBoxes14x10 = Math.ceil(net14x10 / 500);

    // Revised Factory Production & Boxes (Outside ready envelopes arrive already ready & need 0 factory boxes)
    const factoryNet10x4_5 = Math.max(0, net10x4_5 - directReady10x4_5);
    const factoryNet14x10 = Math.max(0, net14x10 - directReady14x10);

    const boxes10x4_5 = Math.ceil(factoryNet10x4_5 / 2000);
    const boxes14x10 = Math.ceil(factoryNet14x10 / 500);
    const totalBoxes = boxes10x4_5 + boxes14x10;
    const boxesSaved = Math.max(0, (grossBoxes10x4_5 + grossBoxes14x10) - totalBoxes);
    const boxCost = totalBoxes * (parseFloat(calcConfig.boxRatePerBox) || 0);

    const totalEstimatedBudget = paperCost + printCost + lamCost + cuttingCost + makingCost + boxCost;

    return {
      totalSheets,
      totalReams,
      raw10x4_5,
      raw14x10,
      net10x4_5,
      net14x10,
      grossBoxes10x4_5,
      grossBoxes14x10,
      directReady10x4_5,
      directReady14x10,
      factoryNet10x4_5,
      factoryNet14x10,
      boxes10x4_5,
      boxes14x10,
      totalBoxes,
      boxesSaved,
      costs: {
        paperCost,
        printCost,
        lamCost,
        cuttingCost,
        makingCost,
        boxCost,
        totalEstimatedBudget,
        costPerEnvelope: (net10x4_5 + net14x10) > 0 ? (totalEstimatedBudget / (net10x4_5 + net14x10)) : 0
      }
    };
  }, [calcConfig, pipelineMetrics]);

  if (loading || !data) {
    return (
      <div className="flex flex-col items-center justify-center p-16 text-center">
        <RefreshCw className="w-8 h-8 text-blue-600 animate-spin mb-3" />
        <p className="text-gray-600 font-semibold text-sm">Loading Election Order Operations Module...</p>
      </div>
    );
  }

  const target10x4_5 = data.targets.find(t => t.size.includes('10x4.5')) || data.targets[0] || { size: '10x4.5', targetPieces: 1000000, boxCapacity: 2000 };
  const target14x10 = data.targets.find(t => t.size.includes('14x10')) || data.targets[1] || { size: '14x10', targetPieces: 1000000, boxCapacity: 500 };

  const finished10x4_5 = pipelineMetrics?.finishedEnvelopesBySize[target10x4_5.size] || 0;
  const finished14x10 = pipelineMetrics?.finishedEnvelopesBySize[target14x10.size] || 0;

  const boxes10x4_5 = pipelineMetrics?.boxesPackedBySize[target10x4_5.size] || 0;
  const boxes14x10 = pipelineMetrics?.boxesPackedBySize[target14x10.size] || 0;

  const directReady10x4_5 = pipelineMetrics?.directReadyProcuredBySize[target10x4_5.size] || 0;
  const directReady14x10 = pipelineMetrics?.directReadyProcuredBySize[target14x10.size] || 0;

  const factoryTarget10x4_5 = pipelineMetrics?.factoryTargetRemainingBySize[target10x4_5.size] ?? target10x4_5.targetPieces;
  const factoryTarget14x10 = pipelineMetrics?.factoryTargetRemainingBySize[target14x10.size] ?? target14x10.targetPieces;

  const revisedBoxesNeeded10x4_5 = pipelineMetrics?.revisedBoxesNeededBySize[target10x4_5.size] ?? Math.ceil(target10x4_5.targetPieces / target10x4_5.boxCapacity);
  const revisedBoxesNeeded14x10 = pipelineMetrics?.revisedBoxesNeededBySize[target14x10.size] ?? Math.ceil(target14x10.targetPieces / target14x10.boxCapacity);

  const totalFulfilled10x4_5 = finished10x4_5 + directReady10x4_5;
  const totalFulfilled14x10 = finished14x10 + directReady14x10;

  const pct10x4_5 = Math.min(100, (totalFulfilled10x4_5 / target10x4_5.targetPieces) * 100);
  const pct14x10 = Math.min(100, (totalFulfilled14x10 / target14x10.targetPieces) * 100);

  return (
    <div className="space-y-6 pb-12">
      {/* 1. Header Banner & Mission Tracker */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-900 text-white rounded-3xl p-6 sm:p-8 shadow-xl border border-indigo-800/40 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />
        
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <span className="bg-amber-400 text-slate-950 text-xs font-black px-2.5 py-1 rounded-md tracking-wider uppercase flex items-center gap-1.5 shadow-sm">
                <Vote size={14} className="stroke-[3]" />
                Election Mega Order
              </span>
              <span className="text-blue-200 text-xs font-medium">
                120 GSM White Paper · 30x40" Half-Cut (20x30") · Multi-Press & Lamination Pipeline
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white flex items-center gap-3">
              Election Order Command Center
            </h1>
            <p className="text-blue-200/80 text-xs sm:text-sm mt-1 max-w-2xl">
              End-to-end tracking: 30x40" Pre-Print Cut → Presses → Pre-Lam Cut → Lamination → Precision Die Cut → ERP Making Station → Inside/Outside Makers → Box Packing.
            </p>
          </div>

          {/* Quick Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setIsPrintReportOpen(true)}
              className="px-3.5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs rounded-xl shadow-md transition-all flex items-center gap-1.5 active:scale-95"
              title="Generate clean A4-ready status report summarizing all election orders, pending vs completed units, and active vendor assignments"
            >
              <FileText size={16} />
              Print Report (A4 PDF)
            </button>
            <button
              onClick={() => setActiveModal('READY_PROCUREMENT')}
              className="px-3.5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs rounded-xl shadow-md transition-all flex items-center gap-1.5 active:scale-95"
              title="Record directly purchased ready envelopes from outside buyer (No boxes required)"
            >
              <PackageCheck size={16} />
              + Direct Ready Envelopes
            </button>
            <button
              onClick={() => setActiveModal('PAPER_INWARD')}
              className="px-3.5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center gap-1.5 active:scale-95"
            >
              <Plus size={16} />
              + Paper Inward (30x40)
            </button>
            <button
              onClick={() => setActiveModal('PRINT_DISPATCH')}
              className="px-3.5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center gap-1.5 active:scale-95"
            >
              <Printer size={16} />
              Dispatch Press
            </button>
            <button
              onClick={() => setActiveModal('LAM_DISPATCH')}
              className="px-3.5 py-2.5 bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center gap-1.5 active:scale-95"
            >
              <Layers size={16} />
              Lamination
            </button>
            <button
              onClick={() => {
                setShiftToErpForm({
                  cuttingId: '',
                  size: '10x4.5',
                  quantity: '',
                  cutterName: '',
                  notes: ''
                });
                setActiveModal('SHIFT_TO_ERP');
              }}
              className="px-3.5 py-2.5 bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center gap-1.5 active:scale-95"
              title="Shift cuttings to main ERP making station"
            >
              <Scissors size={16} />
              Shift to Making Station
            </button>
          </div>
        </div>

        {/* 20 Lakh Target Progress Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6 pt-6 border-t border-white/10">
          {/* Card 1: 10x4.5" Envelope Target */}
          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4 sm:p-5 border border-white/15">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-blue-400 animate-pulse" />
                <h3 className="text-base font-black text-white">Size: 10 x 4.5 Inches</h3>
              </div>
              <div className="flex items-center gap-1.5">
                {directReady10x4_5 > 0 && (
                  <span className="text-[10px] font-bold bg-amber-400/20 text-amber-300 border border-amber-300/30 px-2 py-0.5 rounded-md">
                    🏷️ {directReady10x4_5.toLocaleString()} Direct Ready (0 Boxes)
                  </span>
                )}
                <span className="text-xs font-mono font-bold bg-blue-500/30 text-blue-200 px-2 py-0.5 rounded-md">
                  Box: 2,000 Pcs/Box
                </span>
              </div>
            </div>

            <div className="flex items-baseline justify-between mb-2">
              <div>
                <span className="text-2xl font-black text-white font-mono">
                  {totalFulfilled10x4_5.toLocaleString()}
                </span>
                <span className="text-xs text-blue-200 font-medium ml-1">
                  / {target10x4_5.targetPieces.toLocaleString()} pcs total
                </span>
              </div>
              <div className="text-right">
                <span className="text-xs font-bold text-amber-300 block">
                  {boxes10x4_5.toLocaleString()} / {revisedBoxesNeeded10x4_5.toLocaleString()} Factory Boxes Required
                </span>
                {directReady10x4_5 > 0 && (
                  <span className="text-[10px] text-emerald-300 font-medium">
                    (Saved {Math.max(0, Math.ceil(target10x4_5.targetPieces / 2000) - revisedBoxesNeeded10x4_5).toLocaleString()} boxes via direct supply)
                  </span>
                )}
              </div>
            </div>

            {/* Progress Bar */}
            <div className="w-full bg-black/40 h-3 rounded-full overflow-hidden p-0.5 border border-white/10">
              <div 
                className="bg-gradient-to-r from-blue-400 to-emerald-400 h-full rounded-full transition-all duration-500"
                style={{ width: `${pct10x4_5}%` }}
              />
            </div>
            <div className="flex justify-between items-center text-[11px] text-blue-200/80 mt-2 font-mono">
              <span>{pct10x4_5.toFixed(1)}% Fulfilled ({finished10x4_5.toLocaleString()} factory + {directReady10x4_5.toLocaleString()} direct)</span>
              <span>Factory Still Needs: {factoryTarget10x4_5.toLocaleString()} pcs</span>
            </div>
          </div>

          {/* Card 2: 14x10" Envelope Target */}
          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4 sm:p-5 border border-white/15">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-purple-400 animate-pulse" />
                <h3 className="text-base font-black text-white">Size: 14 x 10 Inches</h3>
              </div>
              <div className="flex items-center gap-1.5">
                {directReady14x10 > 0 && (
                  <span className="text-[10px] font-bold bg-amber-400/20 text-amber-300 border border-amber-300/30 px-2 py-0.5 rounded-md">
                    🏷️ {directReady14x10.toLocaleString()} Direct Ready (0 Boxes)
                  </span>
                )}
                <span className="text-xs font-mono font-bold bg-purple-500/30 text-purple-200 px-2 py-0.5 rounded-md">
                  Box: 500 Pcs/Box
                </span>
              </div>
            </div>

            <div className="flex items-baseline justify-between mb-2">
              <div>
                <span className="text-2xl font-black text-white font-mono">
                  {totalFulfilled14x10.toLocaleString()}
                </span>
                <span className="text-xs text-purple-200 font-medium ml-1">
                  / {target14x10.targetPieces.toLocaleString()} pcs total
                </span>
              </div>
              <div className="text-right">
                <span className="text-xs font-bold text-amber-300 block">
                  {boxes14x10.toLocaleString()} / {revisedBoxesNeeded14x10.toLocaleString()} Factory Boxes Required
                </span>
                {directReady14x10 > 0 && (
                  <span className="text-[10px] text-emerald-300 font-medium">
                    (Saved {Math.max(0, Math.ceil(target14x10.targetPieces / 500) - revisedBoxesNeeded14x10).toLocaleString()} boxes via direct supply)
                  </span>
                )}
              </div>
            </div>

            {/* Progress Bar */}
            <div className="w-full bg-black/40 h-3 rounded-full overflow-hidden p-0.5 border border-white/10">
              <div 
                className="bg-gradient-to-r from-purple-400 to-pink-400 h-full rounded-full transition-all duration-500"
                style={{ width: `${pct14x10}%` }}
              />
            </div>
            <div className="flex justify-between items-center text-[11px] text-purple-200/80 mt-2 font-mono">
              <span>{pct14x10.toFixed(1)}% Fulfilled ({finished14x10.toLocaleString()} factory + {directReady14x10.toLocaleString()} direct)</span>
              <span>Factory Still Needs: {factoryTarget14x10.toLocaleString()} pcs</span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Navigation Tabs Bar */}
      <div className="bg-white rounded-2xl p-2 shadow-sm border border-gray-200 flex flex-wrap items-center gap-1.5 overflow-x-auto">
        {[
          { id: 'OVERVIEW', label: '📊 Pipeline Overview', count: null },
          { id: 'DIRECT_READY', label: '🏷️ Direct Ready (Outside)', count: (data.readyProcurements || []).length },
          { id: 'PAPER_INWARD', label: '📦 Paper Inward (30x40)', count: data.paperInwards.length },
          { id: 'PRINTING', label: '🖨️ Printing Press', count: data.printDispatches.length },
          { id: 'PRE_LAM_CUTTING', label: '✂️ Pre-Lam Cut', count: data.preLamCuttings.length },
          { id: 'LAMINATION', label: '📜 Lamination Tracker', count: data.laminationDispatches.length },
          { id: 'FINAL_CUTTING', label: '⚙️ Cutting & ERP Making', count: data.finalShapeCuttings.length },
          { id: 'MAKERS', label: '👥 Makers & Boxes', count: data.makerReceives.length },
          { id: 'PAYMENTS', label: '💰 Payments & Ledgers', count: data.vendorPayments.length },
          { id: 'CALCULATOR', label: '🧮 Requirement Calculator', count: null },
          { id: 'CONFIG', label: '⚙️ Settings & Sizes', count: null }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as ElectionActiveTab)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === tab.id
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900'
            }`}
          >
            <span>{tab.label}</span>
            {tab.count !== null && tab.count > 0 && (
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                activeTab === tab.id ? 'bg-white/20 text-white' : 'bg-gray-200 text-gray-700'
              }`}>
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* 3. TAB CONTENT */}

      {/* =========================================================================
          TAB: OVERVIEW & PIPELINE
          ========================================================================= */}
      {activeTab === 'OVERVIEW' && (
        <div className="space-y-6">
          {/* Visual Step-by-Step Flow Pipeline */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200">
            <h2 className="text-base font-black text-gray-900 mb-4 flex items-center justify-between">
              <span>Interactive Material Pipeline Flow</span>
              <span className="text-xs text-gray-700 font-normal">Live units across factory & external vendors</span>
            </h2>

            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3">
              {/* Step 1: Raw Paper Inward */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-center flex flex-col justify-between">
                <div>
                  <span className="text-[10px] font-bold text-slate-700 uppercase tracking-wider block mb-1">Step 1</span>
                  <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center mx-auto mb-2">
                    <Package size={16} />
                  </div>
                  <h4 className="text-xs font-bold text-gray-800 leading-tight">Raw Sheets Inward</h4>
                </div>
                <div className="mt-2 pt-2 border-t border-slate-200">
                  <span className="text-base font-black text-blue-700 font-mono block">
                    {pipelineMetrics?.totalRawSheetsInward.toLocaleString()}
                  </span>
                  <span className="text-[10px] text-gray-700">Full Sheets In</span>
                </div>
              </div>

              {/* Step 2: At Printing Press */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-center flex flex-col justify-between">
                <div>
                  <span className="text-[10px] font-bold text-slate-700 uppercase tracking-wider block mb-1">Step 2</span>
                  <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center mx-auto mb-2">
                    <Printer size={16} />
                  </div>
                  <h4 className="text-xs font-bold text-gray-800 leading-tight">At Printing Press</h4>
                </div>
                <div className="mt-2 pt-2 border-t border-slate-200">
                  <span className="text-base font-black text-indigo-700 font-mono block">
                    {pipelineMetrics?.sheetsAtPrintingPress.toLocaleString()}
                  </span>
                  <span className="text-[10px] text-gray-700">Sheets In Press</span>
                </div>
              </div>

              {/* Step 3: Printed in Factory */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-center flex flex-col justify-between">
                <div>
                  <span className="text-[10px] font-bold text-slate-700 uppercase tracking-wider block mb-1">Step 3</span>
                  <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center mx-auto mb-2">
                    <FileText size={16} />
                  </div>
                  <h4 className="text-xs font-bold text-gray-800 leading-tight">Printed in Factory</h4>
                </div>
                <div className="mt-2 pt-2 border-t border-slate-200">
                  <span className="text-base font-black text-amber-700 font-mono block">
                    {pipelineMetrics?.printedSheetsInFactory.toLocaleString()}
                  </span>
                  <span className="text-[10px] text-gray-700">Awaiting Pre-Cut</span>
                </div>
              </div>

              {/* Step 4: Pre-Lam Cut Pieces */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-center flex flex-col justify-between">
                <div>
                  <span className="text-[10px] font-bold text-slate-700 uppercase tracking-wider block mb-1">Step 4</span>
                  <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto mb-2">
                    <Scissors size={16} />
                  </div>
                  <h4 className="text-xs font-bold text-gray-800 leading-tight">Pre-Lam Cut</h4>
                </div>
                <div className="mt-2 pt-2 border-t border-slate-200">
                  <span className="text-base font-black text-emerald-700 font-mono block">
                    {pipelineMetrics?.totalSheetsCutForLam.toLocaleString()}
                  </span>
                  <span className="text-[10px] text-gray-700">Sheets Split</span>
                </div>
              </div>

              {/* Step 5: At Laminators */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-center flex flex-col justify-between">
                <div>
                  <span className="text-[10px] font-bold text-slate-700 uppercase tracking-wider block mb-1">Step 5</span>
                  <div className="w-8 h-8 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center mx-auto mb-2">
                    <Layers size={16} />
                  </div>
                  <h4 className="text-xs font-bold text-gray-800 leading-tight">At Laminators</h4>
                </div>
                <div className="mt-2 pt-2 border-t border-slate-200">
                  {(() => {
                    const sent = Object.values(pipelineMetrics?.lamDispatchedPiecesBySize || {}).reduce<number>((a, b) => a + (Number(b) || 0), 0);
                    const rec = Object.values(pipelineMetrics?.lamReceivedPiecesBySize || {}).reduce<number>((a, b) => a + (Number(b) || 0), 0);
                    const waste = pipelineMetrics?.totalLamWastage || 0;
                    const atLam = Math.max(0, sent - rec - waste);
                    return (
                      <>
                        <span className="text-base font-black text-purple-700 font-mono block">
                          {atLam.toLocaleString()}
                        </span>
                        <span className="text-[10px] text-gray-700">Cut Pieces Out</span>
                      </>
                    );
                  })()}
                </div>
              </div>

              {/* Step 6: Shape Cutting Man */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-center flex flex-col justify-between">
                <div>
                  <span className="text-[10px] font-bold text-slate-700 uppercase tracking-wider block mb-1">Step 6</span>
                  <div className="w-8 h-8 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center mx-auto mb-2">
                    <Scissors size={16} />
                  </div>
                  <h4 className="text-xs font-bold text-gray-800 leading-tight">Die/Shape Cut</h4>
                </div>
                <div className="mt-2 pt-2 border-t border-slate-200">
                  {(() => {
                    const ready = Object.values(pipelineMetrics?.readyCuttingsProducedBySize || {}).reduce<number>((a, b) => a + (Number(b) || 0), 0);
                    return (
                      <>
                        <span className="text-base font-black text-rose-700 font-mono block">
                          {ready.toLocaleString()}
                        </span>
                        <span className="text-[10px] text-gray-700">Cuttings Ready</span>
                      </>
                    );
                  })()}
                </div>
              </div>

              {/* Step 7: With Makers */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-center flex flex-col justify-between">
                <div>
                  <span className="text-[10px] font-bold text-slate-700 uppercase tracking-wider block mb-1">Step 7</span>
                  <div className="w-8 h-8 rounded-lg bg-cyan-100 text-cyan-700 flex items-center justify-center mx-auto mb-2">
                    <Users size={16} />
                  </div>
                  <h4 className="text-xs font-bold text-gray-800 leading-tight">With Makers</h4>
                </div>
                <div className="mt-2 pt-2 border-t border-slate-200">
                  {(() => {
                    const issued = Object.values(pipelineMetrics?.makerIssuedCuttingsBySize || {}).reduce<number>((a, b) => a + (Number(b) || 0), 0);
                    const returned = Object.values(pipelineMetrics?.finishedEnvelopesBySize || {}).reduce<number>((a, b) => a + (Number(b) || 0), 0);
                    const withMakers = Math.max(0, issued - returned);
                    return (
                      <>
                        <span className="text-base font-black text-cyan-700 font-mono block">
                          {withMakers.toLocaleString()}
                        </span>
                        <span className="text-[10px] text-gray-700">Making WIP</span>
                      </>
                    );
                  })()}
                </div>
              </div>

              {/* Step 8: Box Packed Envelopes */}
              <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-3 text-center flex flex-col justify-between shadow-xs">
                <div>
                  <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider block mb-1">Step 8</span>
                  <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center mx-auto mb-2">
                    <Boxes size={16} />
                  </div>
                  <h4 className="text-xs font-bold text-emerald-900 leading-tight">Packed in Boxes</h4>
                </div>
                <div className="mt-2 pt-2 border-t border-emerald-200">
                  <span className="text-base font-black text-emerald-700 font-mono block">
                    {(boxes10x4_5 + boxes14x10).toLocaleString()}
                  </span>
                  <span className="text-[10px] text-emerald-800 font-bold">Boxes Ready</span>
                </div>
              </div>
            </div>
          </div>

          {/* Paper Availability & Market Sheet Sizes Spec */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {data.sheetDefs.map((def, idx) => {
              const inward = pipelineMetrics?.rawSheetsInwardByType[def.id] || 0;
              const dispatched = pipelineMetrics?.printDispatchedSheetsByType[def.id] || 0;
              const inStock = Math.max(0, inward - dispatched);

              return (
                <div key={def.id} className="bg-white rounded-2xl p-5 border border-gray-200 shadow-sm relative">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md">
                        Market Size {String.fromCharCode(65 + idx)}
                      </span>
                      <h3 className="text-sm font-bold text-gray-900 mt-1">{def.name}</h3>
                      <p className="text-xs text-gray-700 mt-0.5">{def.description}</p>
                    </div>
                  </div>

                  <div className="bg-gray-50 rounded-xl p-3 mb-4 space-y-1 text-xs">
                    <div className="font-bold text-gray-700 mb-1">Print Layout Yields per Sheet:</div>
                    {def.yields.map(y => (
                      <div key={y.size} className="flex justify-between items-center text-gray-700">
                        <span>Size {y.size}</span>
                        <span className="font-mono font-bold text-gray-900">{y.piecesPerSheet} pcs</span>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center pt-2 border-t border-gray-100 text-xs">
                    <div>
                      <span className="text-[10px] text-gray-700 block">Inward</span>
                      <span className="font-bold font-mono text-gray-800">{inward.toLocaleString()}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-gray-700 block">Sent Press</span>
                      <span className="font-bold font-mono text-indigo-600">{dispatched.toLocaleString()}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-gray-700 block">Factory Stock</span>
                      <span className="font-bold font-mono text-emerald-600">{inStock.toLocaleString()}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Financials & Balances Overview */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-black text-gray-900 flex items-center gap-2">
                <IndianRupee size={18} className="text-emerald-600" />
                Pipeline Financial & Vendor Balances
              </h3>
              <button
                onClick={() => setActiveModal('PAYMENT')}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5"
              >
                <Plus size={14} /> Record Payment
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                <span className="text-xs text-gray-700 font-medium block mb-1">Paper Procurement</span>
                <span className="text-lg font-black text-gray-900 font-mono block">
                  ₹{pipelineMetrics?.financials.totalPaperCost.toLocaleString()}
                </span>
                <div className="text-xs mt-2 flex justify-between text-gray-700 border-t border-slate-200 pt-1.5">
                  <span>Paid: ₹{pipelineMetrics?.financials.totalPaperPaid.toLocaleString()}</span>
                  <span className="font-bold text-red-600">Due: ₹{pipelineMetrics?.financials.paperBalance.toLocaleString()}</span>
                </div>
              </div>

              <div className="bg-indigo-50/50 border border-indigo-200 rounded-xl p-4">
                <span className="text-xs text-indigo-700 font-medium block mb-1">Printing Press Bills</span>
                <span className="text-lg font-black text-indigo-950 font-mono block">
                  ₹{pipelineMetrics?.financials.totalPrintBill.toLocaleString()}
                </span>
                <div className="text-xs mt-2 flex justify-between text-gray-700 border-t border-indigo-200/60 pt-1.5">
                  <span>Paid: ₹{pipelineMetrics?.financials.totalPrintPaid.toLocaleString()}</span>
                  <span className="font-bold text-red-600">Due: ₹{pipelineMetrics?.financials.printBalance.toLocaleString()}</span>
                </div>
              </div>

              <div className="bg-purple-50/50 border border-purple-200 rounded-xl p-4">
                <span className="text-xs text-purple-700 font-medium block mb-1">Lamination Costs</span>
                <span className="text-lg font-black text-purple-950 font-mono block">
                  ₹{pipelineMetrics?.financials.totalLamBill.toLocaleString()}
                </span>
                <div className="text-xs mt-2 flex justify-between text-gray-700 border-t border-purple-200/60 pt-1.5">
                  <span>Paid: ₹{pipelineMetrics?.financials.totalLamPaid.toLocaleString()}</span>
                  <span className="font-bold text-red-600">Due: ₹{pipelineMetrics?.financials.lamBalance.toLocaleString()}</span>
                </div>
              </div>

              <div className="bg-emerald-50/50 border border-emerald-200 rounded-xl p-4">
                <span className="text-xs text-emerald-800 font-medium block mb-1">Makers Labor Earned</span>
                <span className="text-lg font-black text-emerald-950 font-mono block">
                  ₹{pipelineMetrics?.financials.totalMakerLaborEarned.toLocaleString()}
                </span>
                <div className="text-xs mt-2 flex justify-between text-gray-700 border-t border-emerald-200/60 pt-1.5">
                  <span>Paid: ₹{pipelineMetrics?.financials.totalMakerLaborPaid.toLocaleString()}</span>
                  <span className="font-bold text-red-600">Due: ₹{pipelineMetrics?.financials.makerLaborBalance.toLocaleString()}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB: DIRECT READY ENVELOPES (OUTSIDE BUYER / SUPPLIER)
          ========================================================================= */}
      {activeTab === 'DIRECT_READY' && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="bg-amber-100 text-amber-900 text-xs font-black px-2.5 py-0.5 rounded-md uppercase">
                  Outside Outsourced Supply
                </span>
                <span className="text-xs text-gray-700 font-bold">No Factory Boxes Required</span>
              </div>
              <h2 className="text-base font-black text-gray-900">Directly Ordered Ready Envelopes (Printed & Laminated)</h2>
              <p className="text-xs text-gray-700 max-w-3xl">
                Ready envelopes ordered directly from an outside buyer/source. These count towards the 10 Lakh target but do <strong>NOT require factory boxes</strong>, automatically reducing factory manufacturing and box procurement requirements.
              </p>
            </div>
            <button
              onClick={() => setActiveModal('READY_PROCUREMENT')}
              className="px-4 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs rounded-xl shadow-xs flex items-center gap-1.5 self-start"
            >
              <Plus size={16} /> + Inward Ready Envelopes
            </button>
          </div>

          {/* Impact Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-amber-50/60 border border-amber-200 rounded-xl p-4">
              <span className="text-xs font-bold text-amber-900 block mb-1">10 x 4.5" Outside Ready</span>
              <span className="text-2xl font-black text-amber-950 font-mono block">
                {directReady10x4_5.toLocaleString()} pcs
              </span>
              <div className="mt-2 text-[11px] text-amber-800 flex justify-between border-t border-amber-200/60 pt-1.5">
                <span>Factory Target: {factoryTarget10x4_5.toLocaleString()} pcs</span>
                <span className="font-bold text-emerald-700">Saved: {Math.floor(directReady10x4_5 / 2000).toLocaleString()} Boxes</span>
              </div>
            </div>

            <div className="bg-purple-50/60 border border-purple-200 rounded-xl p-4">
              <span className="text-xs font-bold text-purple-900 block mb-1">14 x 10" Outside Ready</span>
              <span className="text-2xl font-black text-purple-950 font-mono block">
                {directReady14x10.toLocaleString()} pcs
              </span>
              <div className="mt-2 text-[11px] text-purple-800 flex justify-between border-t border-purple-200/60 pt-1.5">
                <span>Factory Target: {factoryTarget14x10.toLocaleString()} pcs</span>
                <span className="font-bold text-emerald-700">Saved: {Math.floor(directReady14x10 / 500).toLocaleString()} Boxes</span>
              </div>
            </div>

            <div className="bg-emerald-50/60 border border-emerald-200 rounded-xl p-4">
              <span className="text-xs font-bold text-emerald-900 block mb-1">Total Factory Box Relief</span>
              <span className="text-2xl font-black text-emerald-950 font-mono block">
                {(Math.floor(directReady10x4_5 / 2000) + Math.floor(directReady14x10 / 500)).toLocaleString()} Boxes Saved
              </span>
              <div className="mt-2 text-[11px] text-emerald-800 flex justify-between border-t border-emerald-200/60 pt-1.5">
                <span>Total Ready Procured: {((data.readyProcurements || []).reduce((sum, r) => sum + r.readyPiecesReceived, 0)).toLocaleString()} pcs</span>
                <span className="font-bold">Cost: ₹{((data.readyProcurements || []).reduce((sum, r) => sum + (r.totalCost || 0), 0)).toLocaleString()}</span>
              </div>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-gray-50 text-gray-700 uppercase font-bold border-b border-gray-200">
                <tr>
                  <th className="py-3 px-3">Date</th>
                  <th className="py-3 px-3">Buyer / Supplier</th>
                  <th className="py-3 px-3">Envelope Size</th>
                  <th className="py-3 px-3 text-right">Ready Pcs Received</th>
                  <th className="py-3 px-3 text-right">Rate / Pc</th>
                  <th className="py-3 px-3 text-right">Total Cost</th>
                  <th className="py-3 px-3 text-center">Box Requirement</th>
                  <th className="py-3 px-3">Notes</th>
                  <th className="py-3 px-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {(data.readyProcurements || []).length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-gray-700">
                      No outside ready envelopes logged yet. Click "+ Inward Ready Envelopes" to record outsourced ready envelopes.
                    </td>
                  </tr>
                ) : (
                  (data.readyProcurements || []).map(rp => (
                    <tr key={rp.id} className="hover:bg-gray-50/80 transition-colors">
                      <td className="py-3 px-3 font-medium text-gray-900">{rp.date}</td>
                      <td className="py-3 px-3 font-bold text-gray-800">{rp.buyerOrSupplierName}</td>
                      <td className="py-3 px-3">
                        <span className="font-bold text-blue-700 px-2 py-0.5 bg-blue-50 border border-blue-200 rounded">
                          {rp.size}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-emerald-700">
                        {rp.readyPiecesReceived.toLocaleString()}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-gray-700">
                        {rp.costPerPiece ? `₹${rp.costPerPiece}` : '-'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-gray-900">
                        {rp.totalCost ? `₹${rp.totalCost.toLocaleString()}` : '-'}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                          {rp.requiresBoxes ? 'Factory Boxes Used' : '✅ 0 Boxes (Pre-Packed)'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-gray-700">{rp.notes || '-'}</td>
                      <td className="py-3 px-3 text-center flex items-center justify-center gap-1">
                        <button
                          onClick={() => setEditingData({ collectionKey: 'readyProcurements', item: rp })}
                          className="text-gray-600 hover:text-blue-600 p-1 transition-colors"
                          title="Edit"
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          onClick={() => handleDeleteItem('readyProcurements', rp.id)}
                          className="text-gray-600 hover:text-red-600 p-1 transition-colors"
                          title="Delete"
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

      {/* =========================================================================
          TAB: PAPER INWARD (RAW STOCK)
          ========================================================================= */}
      {activeTab === 'PAPER_INWARD' && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-black text-gray-900">Paper Procurement & Raw Stock Inward</h2>
              <p className="text-xs text-gray-700">Receive 120 GSM white parent sheets from paper suppliers/dealers</p>
            </div>
            <button
              onClick={() => setActiveModal('PAPER_INWARD')}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5 self-start"
            >
              <Plus size={16} /> + New Paper Inward
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-gray-50 text-gray-700 uppercase font-bold border-b border-gray-200">
                <tr>
                  <th className="py-3 px-3">Date</th>
                  <th className="py-3 px-3">Supplier</th>
                  <th className="py-3 px-3">Sheet Size / Layout</th>
                  <th className="py-3 px-3 text-right">Full Sheets</th>
                  <th className="py-3 px-3 text-right">Reams</th>
                  <th className="py-3 px-3 text-right">Rate / Sheet</th>
                  <th className="py-3 px-3 text-right">Total Bill</th>
                  <th className="py-3 px-3 text-right">Paid</th>
                  <th className="py-3 px-3 text-center">Payment Status</th>
                  <th className="py-3 px-3">Challan / Vehicle</th>
                  <th className="py-3 px-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {data.paperInwards.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="py-8 text-center text-gray-700">
                      No paper inward entries recorded yet. Click "+ New Paper Inward" to log raw stock.
                    </td>
                  </tr>
                ) : (
                  data.paperInwards.map(inw => (
                    <tr key={inw.id} className="hover:bg-gray-50/80 transition-colors">
                      <td className="py-3 px-3 font-medium text-gray-900">{inw.date}</td>
                      <td className="py-3 px-3 font-bold text-gray-800">{inw.supplierName}</td>
                      <td className="py-3 px-3">
                        <span className="font-semibold text-blue-700">{inw.sheetDefName}</span>
                        <span className="text-[10px] text-gray-700 block">{inw.gsm} GSM White</span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-gray-900">
                        {inw.fullSheetsReceived.toLocaleString()}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-gray-700">
                        {inw.reams}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-gray-700">
                        ₹{inw.ratePerSheet || '-'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-gray-900">
                        ₹{inw.totalCost.toLocaleString()}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-emerald-600 font-bold">
                        ₹{inw.amountPaid.toLocaleString()}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          inw.paymentStatus === 'PAID'
                            ? 'bg-emerald-100 text-emerald-800'
                            : inw.paymentStatus === 'PARTIAL'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-red-100 text-red-800'
                        }`}>
                          {inw.paymentStatus}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-gray-700">
                        {inw.challanNo || inw.vehicleNo ? (
                          <span>{inw.challanNo} {inw.vehicleNo ? `(${inw.vehicleNo})` : ''}</span>
                        ) : '-'}
                      </td>
                      <td className="py-3 px-3 text-center flex items-center justify-center gap-1">
                        <button
                          onClick={() => setEditingData({ collectionKey: 'paperInwards', item: inw })}
                          className="text-gray-600 hover:text-blue-600 p-1 transition-colors"
                          title="Edit Entry"
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          onClick={() => handleDeleteItem('paperInwards', inw.id)}
                          className="text-gray-600 hover:text-red-600 p-1 transition-colors"
                          title="Delete Entry"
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

      {/* =========================================================================
          TAB: PRINTING PRESS TRACKING
          ========================================================================= */}
      {activeTab === 'PRINTING' && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-black text-gray-900">Printing Presses Allocation & Tracking</h2>
              <p className="text-xs text-gray-700">Manage dispatches to offset presses and track printed return sheets</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => { setVendorDirectoryTab('PRESS'); setIsVendorDirectoryOpen(true); }}
                className="px-3 py-2 bg-indigo-50 border border-indigo-200 text-indigo-800 hover:bg-indigo-100 font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5"
              >
                <Settings size={14} /> Manage Presses & Rates
              </button>
              <button
                onClick={() => setActiveModal('PRINT_DISPATCH')}
                className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5"
              >
                <Plus size={15} /> Dispatch to Press
              </button>
              <button
                onClick={() => setActiveModal('PRINT_RECEIVE')}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5"
              >
                <ArrowDownToLine size={15} /> Receive Printed
              </button>
            </div>
          </div>

          {/* Sub-tabs */}
          <div className="flex items-center gap-2 border-b border-gray-100 pb-2">
            {[
              { id: 'DISPATCH', label: '📤 Paper Dispatches to Press' },
              { id: 'RECEIVE', label: '📥 Printed Sheets Received' },
              { id: 'SUMMARY', label: '🏭 Press Balances & Wastage' }
            ].map(st => (
              <button
                key={st.id}
                onClick={() => setPrintingSubTab(st.id as any)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  printingSubTab === st.id
                    ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>

          {/* SubTab 1: Dispatches */}
          {printingSubTab === 'DISPATCH' && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-gray-50 text-gray-700 uppercase font-bold border-b border-gray-200">
                  <tr>
                    <th className="py-3 px-3">Date</th>
                    <th className="py-3 px-3">Printing Press</th>
                    <th className="py-3 px-3">Sheet Size</th>
                    <th className="py-3 px-3 text-right">Sheets Sent</th>
                    <th className="py-3 px-3 text-right">Print Rate / 1000</th>
                    <th className="py-3 px-3 text-right">Est. Bill</th>
                    <th className="py-3 px-3 text-right">Recv Back</th>
                    <th className="py-3 px-3 text-center">Status</th>
                    <th className="py-3 px-3">Challan No</th>
                    <th className="py-3 px-3 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {data.printDispatches.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-8 text-center text-gray-700">
                        No printing dispatches yet. Click "Dispatch to Press" to allocate paper.
                      </td>
                    </tr>
                  ) : (
                    data.printDispatches.map(disp => (
                      <tr key={disp.id} className="hover:bg-gray-50/80 transition-colors">
                        <td className="py-3 px-3 font-medium text-gray-900">{disp.date}</td>
                        <td className="py-3 px-3 font-bold text-indigo-950">{disp.pressName}</td>
                        <td className="py-3 px-3 text-gray-800">{disp.sheetDefName}</td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-gray-900">
                          {disp.sheetsSent.toLocaleString()}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-gray-700">
                          ₹{disp.ratePer1000Sheets || '-'}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-gray-900">
                          ₹{disp.totalEstimatedBill?.toLocaleString() || '-'}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-emerald-700">
                          {disp.sheetsReceivedBack?.toLocaleString() || 0}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            disp.status === 'COMPLETED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : disp.status === 'PARTIAL_RECEIVED'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-indigo-100 text-indigo-800'
                          }`}>
                            {disp.status}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-gray-700">{disp.challanNo || '-'}</td>
                        <td className="py-3 px-3 text-center flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => {
                              setSelectedGatePassData({
                                title: 'PRINTING PRESS DISPATCH GATE PASS',
                                challanNo: disp.challanNo || `GP-${disp.id}`,
                                date: disp.date,
                                vendor: disp.pressName,
                                type: 'PRINTING',
                                items: [
                                  { desc: `${disp.sheetDefName} (120 GSM White)`, qty: disp.sheetsSent, unit: 'Full Sheets', rate: disp.ratePer1000Sheets }
                                ],
                                notes: disp.notes || 'Send for printing as per approved plate proof.'
                              });
                              setActiveModal('GATE_PASS');
                            }}
                            className="text-indigo-600 hover:text-indigo-800 p-1"
                            title="Print Gate Pass Challan"
                          >
                            <Download size={14} />
                          </button>
                          <button
                            onClick={() => setEditingData({ collectionKey: 'printDispatches', item: disp })}
                            className="text-gray-600 hover:text-blue-600 p-1"
                            title="Edit"
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            onClick={() => handleDeleteItem('printDispatches', disp.id)}
                            className="text-gray-600 hover:text-red-600 p-1"
                            title="Delete"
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
          )}

          {/* SubTab 2: Receives */}
          {printingSubTab === 'RECEIVE' && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-gray-50 text-gray-700 uppercase font-bold border-b border-gray-200">
                  <tr>
                    <th className="py-3 px-3">Date</th>
                    <th className="py-3 px-3">Printing Press</th>
                    <th className="py-3 px-3">Sheet Size</th>
                    <th className="py-3 px-3 text-right">Printed Sheets Received</th>
                    <th className="py-3 px-3 text-right">Wastage / Misprint</th>
                    <th className="py-3 px-3">Challan / Ref</th>
                    <th className="py-3 px-3">Notes</th>
                    <th className="py-3 px-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {data.printReceives.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-gray-700">
                        No printed return entries logged yet. Click "Receive Printed" above.
                      </td>
                    </tr>
                  ) : (
                    data.printReceives.map(rec => (
                      <tr key={rec.id} className="hover:bg-gray-50/80 transition-colors">
                        <td className="py-3 px-3 font-medium text-gray-900">{rec.date}</td>
                        <td className="py-3 px-3 font-bold text-gray-800">{rec.pressName}</td>
                        <td className="py-3 px-3 text-gray-800">{rec.sheetDefName}</td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-emerald-700">
                          {rec.printedSheetsReceived.toLocaleString()}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-red-600">
                          {rec.wastageSheets || 0}
                        </td>
                        <td className="py-3 px-3 text-gray-700">{rec.challanNo || '-'}</td>
                        <td className="py-3 px-3 text-gray-700">{rec.notes || '-'}</td>
                        <td className="py-3 px-3 text-center flex items-center justify-center gap-1">
                          <button
                            onClick={() => setEditingData({ collectionKey: 'printReceives', item: rec })}
                            className="text-gray-600 hover:text-blue-600 p-1"
                            title="Edit"
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            onClick={() => handleDeleteItem('printReceives', rec.id)}
                            className="text-gray-600 hover:text-red-600 p-1"
                            title="Delete"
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
          )}

          {/* SubTab 3: Press Balances */}
          {printingSubTab === 'SUMMARY' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {(() => {
                const pressMap: Record<string, { sent: number; received: number; waste: number }> = {};
                data.printDispatches.forEach(d => {
                  if (!pressMap[d.pressName]) pressMap[d.pressName] = { sent: 0, received: 0, waste: 0 };
                  pressMap[d.pressName].sent += d.sheetsSent;
                });
                data.printReceives.forEach(r => {
                  if (!pressMap[r.pressName]) pressMap[r.pressName] = { sent: 0, received: 0, waste: 0 };
                  pressMap[r.pressName].received += r.printedSheetsReceived;
                  pressMap[r.pressName].waste += (r.wastageSheets || 0);
                });

                const presses = Object.keys(pressMap);
                if (presses.length === 0) {
                  return (
                    <div className="col-span-3 text-center py-8 text-gray-700 text-xs">
                      No printing presses logged yet.
                    </div>
                  );
                }

                return presses.map(press => {
                  const stat = pressMap[press];
                  const pending = Math.max(0, stat.sent - stat.received - stat.waste);
                  return (
                    <div key={press} className="bg-gray-50 border border-gray-200 rounded-xl p-4">
                      <h4 className="font-bold text-sm text-gray-900 mb-2">{press}</h4>
                      <div className="space-y-1.5 text-xs">
                        <div className="flex justify-between">
                          <span className="text-gray-700">Total Sent:</span>
                          <span className="font-mono font-bold">{stat.sent.toLocaleString()} sheets</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-700">Received Back:</span>
                          <span className="font-mono font-bold text-emerald-700">{stat.received.toLocaleString()} sheets</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-700">Wastage / Misprint:</span>
                          <span className="font-mono font-bold text-red-600">{stat.waste.toLocaleString()} sheets</span>
                        </div>
                        <div className="flex justify-between pt-2 border-t border-gray-200">
                          <span className="font-bold text-gray-800">Pending at Press:</span>
                          <span className="font-mono font-bold text-indigo-700">{pending.toLocaleString()} sheets</span>
                        </div>
                      </div>
                    </div>
                  );
                });
              })()}
            </div>
          )}
        </div>
      )}

      {/* =========================================================================
          TAB: PRE-LAMINATION CUTTING
          ========================================================================= */}
      {activeTab === 'PRE_LAM_CUTTING' && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-black text-gray-900">Pre-Lamination Cutting in Factory</h2>
              <p className="text-xs text-gray-700">
                Printed full sheets are cut in half & sizes before sending for lamination
                (e.g., Sheet C 8-Up splits into 8 pcs of 10x4.5, Sheet A 4+1 splits into 4 pcs of 10x4.5 & 1 pc of 14x10).
              </p>
            </div>
            <button
              onClick={() => setActiveModal('PRE_LAM_CUT')}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5 self-start"
            >
              <Scissors size={16} /> Log Pre-Lam Cut
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-gray-50 text-gray-700 uppercase font-bold border-b border-gray-200">
                <tr>
                  <th className="py-3 px-3">Date</th>
                  <th className="py-3 px-3">Cutter Person</th>
                  <th className="py-3 px-3">Parent Sheet Layout</th>
                  <th className="py-3 px-3 text-right">Printed Sheets Cut</th>
                  <th className="py-3 px-3">Resulting Pieces for Lamination</th>
                  <th className="py-3 px-3">Notes</th>
                  <th className="py-3 px-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {data.preLamCuttings.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-gray-700">
                      No pre-lamination cuttings logged yet.
                    </td>
                  </tr>
                ) : (
                  data.preLamCuttings.map(plc => (
                    <tr key={plc.id} className="hover:bg-gray-50/80 transition-colors">
                      <td className="py-3 px-3 font-medium text-gray-900">{plc.date}</td>
                      <td className="py-3 px-3 font-bold text-gray-800">{plc.cutterName}</td>
                      <td className="py-3 px-3 font-semibold text-blue-700">{plc.sheetDefName}</td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-gray-900">
                        {plc.printedSheetsCut.toLocaleString()}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex flex-wrap gap-2">
                          {plc.yieldedPieces?.map((y, idx) => (
                            <span 
                              key={idx} 
                              className="text-[11px] font-mono font-bold bg-emerald-50 border border-emerald-200 text-emerald-800 px-2 py-0.5 rounded-md"
                            >
                              {y.size}: {y.cutPiecesProduced.toLocaleString()} pcs
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-gray-700">{plc.notes || '-'}</td>
                      <td className="py-3 px-3 text-center flex items-center justify-center gap-1">
                        <button
                          onClick={() => setEditingData({ collectionKey: 'preLamCuttings', item: plc })}
                          className="text-gray-600 hover:text-blue-600 p-1"
                          title="Edit"
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          onClick={() => handleDeleteItem('preLamCuttings', plc.id)}
                          className="text-gray-600 hover:text-red-600 p-1"
                          title="Delete"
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

      {/* =========================================================================
          TAB: LAMINATION TRACKER
          ========================================================================= */}
      {activeTab === 'LAMINATION' && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-black text-gray-900">Lamination Units Dispatch & Tracking</h2>
              <p className="text-xs text-gray-700">Send cut pieces to multiple lamination vendors and receive laminated blanks</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => { setVendorDirectoryTab('LAMINATOR'); setIsVendorDirectoryOpen(true); }}
                className="px-3 py-2 bg-purple-50 border border-purple-200 text-purple-800 hover:bg-purple-100 font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5"
              >
                <Settings size={14} /> Manage Laminators & Rates
              </button>
              <button
                onClick={() => setActiveModal('LAM_DISPATCH')}
                className="px-3.5 py-2 bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5"
              >
                <Plus size={15} /> Send to Lamination
              </button>
              <button
                onClick={() => setActiveModal('LAM_RECEIVE')}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5"
              >
                <ArrowDownToLine size={15} /> Receive Laminated
              </button>
            </div>
          </div>

          {/* Sub-tabs */}
          <div className="flex items-center gap-2 border-b border-gray-100 pb-2">
            {[
              { id: 'DISPATCH', label: '📤 Dispatches to Laminators' },
              { id: 'RECEIVE', label: '📥 Received from Laminators' },
              { id: 'SUMMARY', label: '🏭 Laminator Balances' }
            ].map(st => (
              <button
                key={st.id}
                onClick={() => setLaminationSubTab(st.id as any)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  laminationSubTab === st.id
                    ? 'bg-purple-50 text-purple-700 border border-purple-200'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>

          {/* SubTab 1: Dispatches */}
          {laminationSubTab === 'DISPATCH' && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-gray-50 text-gray-700 uppercase font-bold border-b border-gray-200">
                  <tr>
                    <th className="py-3 px-3">Date</th>
                    <th className="py-3 px-3">Laminator Vendor</th>
                    <th className="py-3 px-3">Size</th>
                    <th className="py-3 px-3 text-right">Cut Pieces Sent</th>
                    <th className="py-3 px-3 text-right">Rate / 1000</th>
                    <th className="py-3 px-3 text-right">Est. Bill</th>
                    <th className="py-3 px-3 text-right">Recv Back</th>
                    <th className="py-3 px-3 text-center">Status</th>
                    <th className="py-3 px-3">Challan No</th>
                    <th className="py-3 px-3 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {data.laminationDispatches.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-8 text-center text-gray-700">
                        No lamination dispatches logged yet.
                      </td>
                    </tr>
                  ) : (
                    data.laminationDispatches.map(disp => (
                      <tr key={disp.id} className="hover:bg-gray-50/80 transition-colors">
                        <td className="py-3 px-3 font-medium text-gray-900">{disp.date}</td>
                        <td className="py-3 px-3 font-bold text-purple-950">{disp.laminatorName}</td>
                        <td className="py-3 px-3 font-semibold text-blue-700">{disp.size}</td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-gray-900">
                          {disp.cutPiecesSent.toLocaleString()}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-gray-700">
                          ₹{disp.ratePer1000 || '-'}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-gray-900">
                          ₹{disp.totalEstimatedBill?.toLocaleString() || '-'}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-emerald-700">
                          {disp.piecesReceivedBack?.toLocaleString() || 0}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            disp.status === 'COMPLETED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : disp.status === 'PARTIAL_RECEIVED'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-purple-100 text-purple-800'
                          }`}>
                            {disp.status}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-gray-700">{disp.challanNo || '-'}</td>
                        <td className="py-3 px-3 text-center flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => {
                              setSelectedGatePassData({
                                title: 'LAMINATION DISPATCH GATE PASS',
                                challanNo: disp.challanNo || `GP-LAM-${disp.id}`,
                                date: disp.date,
                                vendor: disp.laminatorName,
                                type: 'LAMINATION',
                                items: [
                                  { desc: `Election Cut Pieces Size ${disp.size}`, qty: disp.cutPiecesSent, unit: 'Pieces', rate: disp.ratePer1000 }
                                ],
                                notes: disp.notes || 'Send for film lamination. Handle with care to prevent creasing.'
                              });
                              setActiveModal('GATE_PASS');
                            }}
                            className="text-purple-600 hover:text-purple-800 p-1"
                            title="Print Challan"
                          >
                            <Download size={14} />
                          </button>
                          <button
                            onClick={() => setEditingData({ collectionKey: 'laminationDispatches', item: disp })}
                            className="text-gray-600 hover:text-blue-600 p-1"
                            title="Edit"
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            onClick={() => handleDeleteItem('laminationDispatches', disp.id)}
                            className="text-gray-600 hover:text-red-600 p-1"
                            title="Delete"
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
          )}

          {/* SubTab 2: Receives */}
          {laminationSubTab === 'RECEIVE' && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-gray-50 text-gray-700 uppercase font-bold border-b border-gray-200">
                  <tr>
                    <th className="py-3 px-3">Date</th>
                    <th className="py-3 px-3">Laminator Vendor</th>
                    <th className="py-3 px-3">Size</th>
                    <th className="py-3 px-3 text-right">Laminated Pieces Received</th>
                    <th className="py-3 px-3 text-right">Wastage / Wrinkled</th>
                    <th className="py-3 px-3">Notes</th>
                    <th className="py-3 px-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {data.laminationReceives.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-gray-700">
                        No lamination return entries logged yet. Click "Receive Laminated" above.
                      </td>
                    </tr>
                  ) : (
                    data.laminationReceives.map(rec => (
                      <tr key={rec.id} className="hover:bg-gray-50/80 transition-colors">
                        <td className="py-3 px-3 font-medium text-gray-900">{rec.date}</td>
                        <td className="py-3 px-3 font-bold text-gray-800">{rec.laminatorName}</td>
                        <td className="py-3 px-3 font-semibold text-blue-700">{rec.size}</td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-emerald-700">
                          {rec.laminatedPiecesReceived.toLocaleString()}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-red-600">
                          {rec.wastagePieces || 0}
                        </td>
                        <td className="py-3 px-3 text-gray-700">{rec.notes || '-'}</td>
                        <td className="py-3 px-3 text-center flex items-center justify-center gap-1">
                          <button
                            onClick={() => setEditingData({ collectionKey: 'laminationReceives', item: rec })}
                            className="text-gray-600 hover:text-blue-600 p-1"
                            title="Edit"
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            onClick={() => handleDeleteItem('laminationReceives', rec.id)}
                            className="text-gray-600 hover:text-red-600 p-1"
                            title="Delete"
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
          )}

          {/* SubTab 3: Laminator Balances */}
          {laminationSubTab === 'SUMMARY' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {(() => {
                const lamMap: Record<string, { sent: number; received: number; waste: number }> = {};
                data.laminationDispatches.forEach(d => {
                  if (!lamMap[d.laminatorName]) lamMap[d.laminatorName] = { sent: 0, received: 0, waste: 0 };
                  lamMap[d.laminatorName].sent += d.cutPiecesSent;
                });
                data.laminationReceives.forEach(r => {
                  if (!lamMap[r.laminatorName]) lamMap[r.laminatorName] = { sent: 0, received: 0, waste: 0 };
                  lamMap[r.laminatorName].received += r.laminatedPiecesReceived;
                  lamMap[r.laminatorName].waste += (r.wastagePieces || 0);
                });

                const laminators = Object.keys(lamMap);
                if (laminators.length === 0) {
                  return (
                    <div className="col-span-3 text-center py-8 text-gray-700 text-xs">
                      No lamination vendors logged yet.
                    </div>
                  );
                }

                return laminators.map(lam => {
                  const stat = lamMap[lam];
                  const pending = Math.max(0, stat.sent - stat.received - stat.waste);
                  return (
                    <div key={lam} className="bg-gray-50 border border-gray-200 rounded-xl p-4">
                      <h4 className="font-bold text-sm text-gray-900 mb-2">{lam}</h4>
                      <div className="space-y-1.5 text-xs">
                        <div className="flex justify-between">
                          <span className="text-gray-700">Total Sent:</span>
                          <span className="font-mono font-bold">{stat.sent.toLocaleString()} pcs</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-700">Received Back:</span>
                          <span className="font-mono font-bold text-emerald-700">{stat.received.toLocaleString()} pcs</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-700">Wastage:</span>
                          <span className="font-mono font-bold text-red-600">{stat.waste.toLocaleString()} pcs</span>
                        </div>
                        <div className="flex justify-between pt-2 border-t border-gray-200">
                          <span className="font-bold text-gray-800">Pending at Lamination:</span>
                          <span className="font-mono font-bold text-purple-700">{pending.toLocaleString()} pcs</span>
                        </div>
                      </div>
                    </div>
                  );
                });
              })()}
            </div>
          )}
        </div>
      )}

      {/* =========================================================================
          TAB: FINAL SHAPE CUTTING (CUTTING MAN)
          ========================================================================= */}
      {activeTab === 'FINAL_CUTTING' && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-black text-gray-900">Final Shape & Die Cutting by Cutting Man</h2>
              <p className="text-xs text-gray-700">
                Laminated blanks are cut into final envelope cuttings on factory cutting machines, ready for making station
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => {
                  setShiftToErpForm({
                    cuttingId: '',
                    size: '10x4.5',
                    quantity: '',
                    cutterName: '',
                    notes: ''
                  });
                  setActiveModal('SHIFT_TO_ERP');
                }}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5 self-start"
                title="Shift die cut material to factory making station"
              >
                <TrendingUp size={15} /> Shift to Making Station (ERP)
              </button>
              <button
                onClick={() => setActiveModal('FINAL_CUT')}
                className="px-3.5 py-2 bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5 self-start"
              >
                <Scissors size={15} /> Log Machine Cutting
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-gray-50 text-gray-700 uppercase font-bold border-b border-gray-200">
                <tr>
                  <th className="py-3 px-3">Date</th>
                  <th className="py-3 px-3">Cutting Man</th>
                  <th className="py-3 px-3">Machine</th>
                  <th className="py-3 px-3">Size</th>
                  <th className="py-3 px-3 text-right">Laminated Blanks Cut</th>
                  <th className="py-3 px-3 text-right">Ready Cuttings Produced</th>
                  <th className="py-3 px-3 text-right">Trim Waste</th>
                  <th className="py-3 px-3 text-right">Rate / 1000</th>
                  <th className="py-3 px-3 text-center">ERP Making Station</th>
                  <th className="py-3 px-3">Notes</th>
                  <th className="py-3 px-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {data.finalShapeCuttings.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="py-8 text-center text-gray-700">
                      No final shape cuttings recorded yet.
                    </td>
                  </tr>
                ) : (
                  data.finalShapeCuttings.map(fsc => (
                    <tr key={fsc.id} className="hover:bg-gray-50/80 transition-colors">
                      <td className="py-3 px-3 font-medium text-gray-900">{fsc.date}</td>
                      <td className="py-3 px-3 font-bold text-gray-800">{fsc.cuttingManName}</td>
                      <td className="py-3 px-3 text-gray-700">{fsc.machineName || '-'}</td>
                      <td className="py-3 px-3 font-semibold text-blue-700">{fsc.size}</td>
                      <td className="py-3 px-3 text-right font-mono text-gray-700">
                        {fsc.laminatedPiecesCut.toLocaleString()}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-emerald-700">
                        {fsc.readyCuttingsProduced.toLocaleString()}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-red-600">
                        {fsc.wastagePieces || 0}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-gray-700">
                        ₹{fsc.cuttingRatePer1000 || '-'}
                      </td>
                      <td className="py-3 px-3 text-center">
                        {fsc.shiftedToMakingStation ? (
                          <div className="flex flex-col items-center">
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                              ✅ Shifted {fsc.shiftedQty || fsc.readyCuttingsProduced} pcs
                            </span>
                            {fsc.shiftDate && <span className="text-[9px] text-gray-700 font-mono mt-0.5">{fsc.shiftDate}</span>}
                          </div>
                        ) : (
                          <button
                            onClick={() => {
                              setShiftToErpForm({
                                cuttingId: fsc.id,
                                size: fsc.size,
                                quantity: String(fsc.readyCuttingsProduced),
                                cutterName: fsc.cuttingManName,
                                notes: `Shifted from cutting log (${fsc.size})`
                              });
                              setActiveModal('SHIFT_TO_ERP');
                            }}
                            className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg text-[11px] font-bold transition-all shadow-2xs hover:shadow-xs active:scale-95"
                            title="Shift to Factory Making Station in main ERP"
                          >
                            Shift to Making
                          </button>
                        )}
                      </td>
                      <td className="py-3 px-3 text-gray-700">{fsc.notes || '-'}</td>
                      <td className="py-3 px-3 text-center flex items-center justify-center gap-1">
                        <button
                          onClick={() => setEditingData({ collectionKey: 'finalShapeCuttings', item: fsc })}
                          className="text-gray-600 hover:text-blue-600 p-1"
                          title="Edit"
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          onClick={() => handleDeleteItem('finalShapeCuttings', fsc.id)}
                          className="text-gray-600 hover:text-red-600 p-1"
                          title="Delete"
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

      {/* =========================================================================
          TAB: MAKERS & BOX PACKING
          ========================================================================= */}
      {activeTab === 'MAKERS' && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-black text-gray-900">Envelope Makers Assignment & Box Packing</h2>
              <p className="text-xs text-gray-700">
                Issue cuttings to inside factory or outside job-work makers; receive finished envelopes packed in boxes (10x4.5 in 2,000 pcs/box & 14x10 in 500 pcs/box).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => { setVendorDirectoryTab('MAKER'); setIsVendorDirectoryOpen(true); }}
                className="px-3 py-2 bg-emerald-50 border border-emerald-200 text-emerald-800 hover:bg-emerald-100 font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5"
              >
                <Settings size={14} /> Manage Makers & Rates
              </button>
              <button
                onClick={() => setActiveModal('MAKER_ISSUE')}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5"
              >
                <Plus size={15} /> Issue Cuttings
              </button>
              <button
                onClick={() => setActiveModal('MAKER_RECEIVE')}
                className="px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5"
              >
                <PackageCheck size={15} /> Receive & Pack Boxes
              </button>
            </div>
          </div>

          {/* Sub-tabs */}
          <div className="flex items-center gap-2 border-b border-gray-100 pb-2">
            {[
              { id: 'ISSUE', label: '📤 Cuttings Issued to Makers' },
              { id: 'RECEIVE', label: '📥 Finished Envelopes & Boxes' },
              { id: 'SUMMARY', label: '👥 Maker Balances & WIP' }
            ].map(st => (
              <button
                key={st.id}
                onClick={() => setMakerSubTab(st.id as any)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  makerSubTab === st.id
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>

          {/* SubTab 1: Issues */}
          {makerSubTab === 'ISSUE' && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-gray-50 text-gray-700 uppercase font-bold border-b border-gray-200">
                  <tr>
                    <th className="py-3 px-3">Date</th>
                    <th className="py-3 px-3">Maker Name</th>
                    <th className="py-3 px-3">Type</th>
                    <th className="py-3 px-3">Size</th>
                    <th className="py-3 px-3 text-right">Cuttings Issued</th>
                    <th className="py-3 px-3 text-right">Making Rate / 1000</th>
                    <th className="py-3 px-3 text-right">Returned</th>
                    <th className="py-3 px-3 text-center">Status</th>
                    <th className="py-3 px-3">Notes</th>
                    <th className="py-3 px-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {data.makerIssues.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-8 text-center text-gray-700">
                        No cuttings issued to makers yet.
                      </td>
                    </tr>
                  ) : (
                    data.makerIssues.map(issue => (
                      <tr key={issue.id} className="hover:bg-gray-50/80 transition-colors">
                        <td className="py-3 px-3 font-medium text-gray-900">{issue.date}</td>
                        <td className="py-3 px-3 font-bold text-gray-900">{issue.makerName}</td>
                        <td className="py-3 px-3">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                            issue.makerType === 'INSIDE' ? 'bg-blue-100 text-blue-800' : 'bg-amber-100 text-amber-800'
                          }`}>
                            {issue.makerType === 'INSIDE' ? 'Factory Inside' : 'Outside Maker'}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-semibold text-blue-700">{issue.size}</td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-gray-900">
                          {issue.cuttingsIssued.toLocaleString()}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-gray-700">
                          ₹{issue.makingRatePer1000}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-emerald-700">
                          {issue.piecesReturned?.toLocaleString() || 0}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            issue.status === 'COMPLETED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : issue.status === 'PARTIAL_RETURNED'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-indigo-100 text-indigo-800'
                          }`}>
                            {issue.status}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-gray-700">{issue.notes || '-'}</td>
                        <td className="py-3 px-3 text-center flex items-center justify-center gap-1">
                          <button
                            onClick={() => setEditingData({ collectionKey: 'makerIssues', item: issue })}
                            className="text-gray-600 hover:text-blue-600 p-1"
                            title="Edit"
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            onClick={() => handleDeleteItem('makerIssues', issue.id)}
                            className="text-gray-600 hover:text-red-600 p-1"
                            title="Delete"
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
          )}

          {/* SubTab 2: Receives */}
          {makerSubTab === 'RECEIVE' && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-gray-50 text-gray-700 uppercase font-bold border-b border-gray-200">
                  <tr>
                    <th className="py-3 px-3">Date</th>
                    <th className="py-3 px-3">Maker Name</th>
                    <th className="py-3 px-3">Size</th>
                    <th className="py-3 px-3 text-right">Finished Envelopes</th>
                    <th className="py-3 px-3 text-right">Boxes Packed</th>
                    <th className="py-3 px-3 text-right">Box Capacity</th>
                    <th className="py-3 px-3 text-right">Labor Payable</th>
                    <th className="py-3 px-3 text-center">Paid Status</th>
                    <th className="py-3 px-3">Notes</th>
                    <th className="py-3 px-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {data.makerReceives.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-8 text-center text-gray-700">
                        No finished envelopes received yet. Click "Receive & Pack Boxes" above.
                      </td>
                    </tr>
                  ) : (
                    data.makerReceives.map(rec => (
                      <tr key={rec.id} className="hover:bg-gray-50/80 transition-colors">
                        <td className="py-3 px-3 font-medium text-gray-900">{rec.date}</td>
                        <td className="py-3 px-3 font-bold text-gray-900">{rec.makerName}</td>
                        <td className="py-3 px-3 font-semibold text-blue-700">{rec.size}</td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-emerald-700">
                          {rec.finishedEnvelopesReceived.toLocaleString()}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-blue-900 bg-blue-50/50">
                          📦 {rec.boxesPacked.toLocaleString()} Boxes
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-gray-700">
                          {rec.boxCapacityUsed} pcs/box
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-gray-900">
                          ₹{rec.laborAmountCalculated.toLocaleString()}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            rec.isPaid ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                          }`}>
                            {rec.isPaid ? 'PAID' : 'PENDING'}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-gray-700">{rec.notes || '-'}</td>
                        <td className="py-3 px-3 text-center flex items-center justify-center gap-1">
                          <button
                            onClick={() => setEditingData({ collectionKey: 'makerReceives', item: rec })}
                            className="text-gray-600 hover:text-blue-600 p-1"
                            title="Edit"
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            onClick={() => handleDeleteItem('makerReceives', rec.id)}
                            className="text-gray-600 hover:text-red-600 p-1"
                            title="Delete"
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
          )}

          {/* SubTab 3: Maker Summary */}
          {makerSubTab === 'SUMMARY' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {(() => {
                const makerMap: Record<string, { issued: number; finished: number; damaged: number; labor: number; type: string }> = {};
                data.makerIssues.forEach(i => {
                  if (!makerMap[i.makerName]) makerMap[i.makerName] = { issued: 0, finished: 0, damaged: 0, labor: 0, type: i.makerType };
                  makerMap[i.makerName].issued += i.cuttingsIssued;
                });
                data.makerReceives.forEach(r => {
                  if (!makerMap[r.makerName]) makerMap[r.makerName] = { issued: 0, finished: 0, damaged: 0, labor: 0, type: r.makerType };
                  makerMap[r.makerName].finished += r.finishedEnvelopesReceived;
                  makerMap[r.makerName].damaged += (r.damagedPieces || 0);
                  makerMap[r.makerName].labor += (r.laborAmountCalculated || 0);
                });

                const makers = Object.keys(makerMap);
                if (makers.length === 0) {
                  return (
                    <div className="col-span-3 text-center py-8 text-gray-700 text-xs">
                      No makers active yet.
                    </div>
                  );
                }

                return makers.map(m => {
                  const stat = makerMap[m];
                  const wip = Math.max(0, stat.issued - stat.finished - stat.damaged);
                  return (
                    <div key={m} className="bg-gray-50 border border-gray-200 rounded-xl p-4">
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="font-bold text-sm text-gray-900">{m}</h4>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-gray-200 text-gray-700">
                          {stat.type}
                        </span>
                      </div>
                      <div className="space-y-1.5 text-xs">
                        <div className="flex justify-between">
                          <span className="text-gray-700">Issued Cuttings:</span>
                          <span className="font-mono font-bold">{stat.issued.toLocaleString()} pcs</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-700">Finished Returned:</span>
                          <span className="font-mono font-bold text-emerald-700">{stat.finished.toLocaleString()} pcs</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-700">Damaged / Rejection:</span>
                          <span className="font-mono font-bold text-red-600">{stat.damaged.toLocaleString()} pcs</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-700">Total Labor Earned:</span>
                          <span className="font-mono font-bold text-gray-900">₹{stat.labor.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between pt-2 border-t border-gray-200">
                          <span className="font-bold text-gray-800">Cuttings with Maker (WIP):</span>
                          <span className="font-mono font-bold text-blue-700">{wip.toLocaleString()} pcs</span>
                        </div>
                      </div>
                    </div>
                  );
                });
              })()}
            </div>
          )}
        </div>
      )}

      {/* =========================================================================
          TAB: PAYMENTS & VENDOR LEDGERS
          ========================================================================= */}
      {activeTab === 'PAYMENTS' && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-black text-gray-900">Payments & Vendor Ledgers</h2>
              <p className="text-xs text-gray-700">Track payments made to printing presses, lamination units, paper suppliers, and makers</p>
            </div>
            <button
              onClick={() => setActiveModal('PAYMENT')}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5 self-start"
            >
              <Plus size={16} /> Record Payment
            </button>
          </div>

          {/* Filter Bar */}
          <div className="flex items-center gap-2 border-b border-gray-100 pb-2">
            {['ALL', 'PRINTING', 'LAMINATION', 'PAPER_SUPPLIER', 'MAKER', 'CUTTER'].map(cat => (
              <button
                key={cat}
                onClick={() => setPaymentsCategoryFilter(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  paymentsCategoryFilter === cat
                    ? 'bg-blue-50 text-blue-700 border border-blue-200'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                {cat.replace('_', ' ')}
              </button>
            ))}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-gray-50 text-gray-700 uppercase font-bold border-b border-gray-200">
                <tr>
                  <th className="py-3 px-3">Date</th>
                  <th className="py-3 px-3">Category</th>
                  <th className="py-3 px-3">Vendor / Person Name</th>
                  <th className="py-3 px-3 text-right">Amount Paid</th>
                  <th className="py-3 px-3 text-center">Mode</th>
                  <th className="py-3 px-3">Reference / UTR / Cheque</th>
                  <th className="py-3 px-3">Notes</th>
                  <th className="py-3 px-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {(() => {
                  const filtered = data.vendorPayments.filter(p => 
                    paymentsCategoryFilter === 'ALL' || p.category === paymentsCategoryFilter
                  );

                  if (filtered.length === 0) {
                    return (
                      <tr>
                        <td colSpan={8} className="py-8 text-center text-gray-700">
                          No payments recorded in this category yet.
                        </td>
                      </tr>
                    );
                  }

                  return filtered.map(pay => (
                    <tr key={pay.id} className="hover:bg-gray-50/80 transition-colors">
                      <td className="py-3 px-3 font-medium text-gray-900">{pay.date}</td>
                      <td className="py-3 px-3">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-gray-100 text-gray-800">
                          {pay.category}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-bold text-gray-900">{pay.vendorName}</td>
                      <td className="py-3 px-3 text-right font-mono font-black text-emerald-700 text-sm">
                        ₹{pay.amount.toLocaleString()}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span className="text-[10px] font-semibold text-gray-700 bg-gray-100 px-2 py-0.5 rounded">
                          {pay.paymentMode}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-gray-700">{pay.referenceNo || '-'}</td>
                      <td className="py-3 px-3 text-gray-700">{pay.notes || '-'}</td>
                      <td className="py-3 px-3 text-center flex items-center justify-center gap-1">
                        <button
                          onClick={() => setEditingData({ collectionKey: 'vendorPayments', item: pay })}
                          className="text-gray-600 hover:text-blue-600 p-1"
                          title="Edit"
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          onClick={() => handleDeleteItem('vendorPayments', pay.id)}
                          className="text-gray-600 hover:text-red-600 p-1"
                          title="Delete"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ));
                })()}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB: SMART REQUIREMENT & COST CALCULATOR
          ========================================================================= */}
      {activeTab === 'CALCULATOR' && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200 space-y-6">
          <div>
            <h2 className="text-base font-black text-gray-900 flex items-center gap-2">
              <Calculator size={18} className="text-blue-600" />
              Dynamic Election Order Requirement & Cost Estimator
            </h2>
            <p className="text-xs text-gray-700">
              Calculate total sheets, reams, box requirements, and costs for the 10 Lakh (10x4.5") + 10 Lakh (14x10") order
              using market available paper sizes.
            </p>
          </div>

          {/* Interactive Inputs */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 bg-slate-50 p-5 rounded-2xl border border-slate-200">
            {/* Column 1: Planned Sheet Quantities */}
            <div className="space-y-3">
              <h4 className="text-xs font-black text-gray-900 uppercase tracking-wider flex items-center gap-1.5">
                <FileText size={14} /> Planned Full Sheets Procurement
              </h4>
              <div>
                <label className="text-[11px] font-bold text-gray-700 block mb-1">
                  Sheet Size A (Yield: 4 pcs 10x4.5 + 1 pc 14x10)
                </label>
                <input
                  type="number"
                  value={calcConfig.plannedSheetsA}
                  onChange={e => setCalcConfig({ ...calcConfig, plannedSheetsA: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl font-mono text-xs font-bold"
                  placeholder="e.g. 200000"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-gray-700 block mb-1">
                  Sheet Size B (Yield: 2 pcs 10x4.5 + 1 pc 14x10)
                </label>
                <input
                  type="number"
                  value={calcConfig.plannedSheetsB}
                  onChange={e => setCalcConfig({ ...calcConfig, plannedSheetsB: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl font-mono text-xs font-bold"
                  placeholder="e.g. 1800000"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-gray-700 block mb-1">
                  Sheet Size C (Yield: 8 pcs 10x4.5 all one size)
                </label>
                <input
                  type="number"
                  value={calcConfig.plannedSheetsC}
                  onChange={e => setCalcConfig({ ...calcConfig, plannedSheetsC: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl font-mono text-xs font-bold"
                  placeholder="e.g. 0"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-gray-700 block mb-1">
                  Wastage / Scrap Safety Buffer (%)
                </label>
                <input
                  type="number"
                  value={calcConfig.wastageBufferPercent}
                  onChange={e => setCalcConfig({ ...calcConfig, wastageBufferPercent: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl font-mono text-xs font-bold"
                  placeholder="3"
                />
              </div>
            </div>

            {/* Column 2: Rate Configurations */}
            <div className="space-y-3">
              <h4 className="text-xs font-black text-gray-900 uppercase tracking-wider flex items-center gap-1.5">
                <IndianRupee size={14} /> Production Unit Rates
              </h4>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-gray-700 block mb-1">Sheet A Cost (₹/sheet)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={calcConfig.paperCostPerSheetA}
                    onChange={e => setCalcConfig({ ...calcConfig, paperCostPerSheetA: e.target.value })}
                    className="w-full px-2.5 py-1.5 border rounded-lg font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-700 block mb-1">Sheet B Cost (₹/sheet)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={calcConfig.paperCostPerSheetB}
                    onChange={e => setCalcConfig({ ...calcConfig, paperCostPerSheetB: e.target.value })}
                    className="w-full px-2.5 py-1.5 border rounded-lg font-mono text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-gray-700 block mb-1">Sheet C Cost (₹/sheet)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={calcConfig.paperCostPerSheetC}
                    onChange={e => setCalcConfig({ ...calcConfig, paperCostPerSheetC: e.target.value })}
                    className="w-full px-2.5 py-1.5 border rounded-lg font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-700 block mb-1">Print Rate / 1000</label>
                  <input
                    type="number"
                    value={calcConfig.printingRatePer1000}
                    onChange={e => setCalcConfig({ ...calcConfig, printingRatePer1000: e.target.value })}
                    className="w-full px-2.5 py-1.5 border rounded-lg font-mono text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-gray-700 block mb-1">Lam Rate / 1000</label>
                  <input
                    type="number"
                    value={calcConfig.laminationRatePer1000}
                    onChange={e => setCalcConfig({ ...calcConfig, laminationRatePer1000: e.target.value })}
                    className="w-full px-2.5 py-1.5 border rounded-lg font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-700 block mb-1">Cut Rate / 1000</label>
                  <input
                    type="number"
                    value={calcConfig.cuttingRatePer1000}
                    onChange={e => setCalcConfig({ ...calcConfig, cuttingRatePer1000: e.target.value })}
                    className="w-full px-2.5 py-1.5 border rounded-lg font-mono text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-gray-700 block mb-1">Make 10x4.5 / 1000</label>
                  <input
                    type="number"
                    value={calcConfig.makingRate10x4_5}
                    onChange={e => setCalcConfig({ ...calcConfig, makingRate10x4_5: e.target.value })}
                    className="w-full px-2 py-1.5 border rounded-lg font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-700 block mb-1">Make 14x10 / 1000</label>
                  <input
                    type="number"
                    value={calcConfig.makingRate14x10}
                    onChange={e => setCalcConfig({ ...calcConfig, makingRate14x10: e.target.value })}
                    className="w-full px-2 py-1.5 border rounded-lg font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-700 block mb-1">Box Cost (₹/box)</label>
                  <input
                    type="number"
                    value={calcConfig.boxRatePerBox}
                    onChange={e => setCalcConfig({ ...calcConfig, boxRatePerBox: e.target.value })}
                    className="w-full px-2 py-1.5 border rounded-lg font-mono text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Column 3: Quick Preset Mix Buttons */}
            <div className="space-y-3">
              <h4 className="text-xs font-black text-gray-900 uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles size={14} /> Quick Optimization Presets
              </h4>
              <p className="text-xs text-gray-700">Click to instantly load pre-calculated sheet allocations:</p>

              <button
                onClick={() => setCalcConfig(prev => ({
                  ...prev,
                  plannedSheetsA: '0',
                  plannedSheetsB: '1000000',
                  plannedSheetsC: '0'
                }))}
                className="w-full text-left p-2.5 bg-white border border-gray-200 rounded-xl hover:border-blue-500 transition-colors text-xs"
              >
                <div className="font-bold text-gray-900">Preset 1: Pure Sheet B (10 Lakh Sheets)</div>
                <div className="text-[11px] text-gray-700">Yields: 10L of 14x10" + 20L of 10x4.5" (Surplus of 10L 10x4.5)</div>
              </button>

              <button
                onClick={() => setCalcConfig(prev => ({
                  ...prev,
                  plannedSheetsA: '250000',
                  plannedSheetsB: '750000',
                  plannedSheetsC: '0'
                }))}
                className="w-full text-left p-2.5 bg-white border border-gray-200 rounded-xl hover:border-blue-500 transition-colors text-xs"
              >
                <div className="font-bold text-gray-900">Preset 2: Balanced Mix A + B</div>
                <div className="text-[11px] text-gray-700">2.5L Sheet A + 7.5L Sheet B = 10L of 14x10" & 25L of 10x4.5"</div>
              </button>

              <button
                onClick={() => setCalcConfig(prev => ({
                  ...prev,
                  plannedSheetsA: '100000',
                  plannedSheetsB: '900000',
                  plannedSheetsC: '0'
                }))}
                className="w-full text-left p-2.5 bg-white border border-gray-200 rounded-xl hover:border-blue-500 transition-colors text-xs"
              >
                <div className="font-bold text-gray-900">Preset 3: 1L Sheet A + 9L Sheet B</div>
                <div className="text-[11px] text-gray-700">Exact 10L of 14x10" with buffer margin</div>
              </button>
            </div>
          </div>

          {/* Calculator Output Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-blue-50/50 border border-blue-200 rounded-2xl p-4">
              <span className="text-xs font-bold text-blue-800 uppercase block mb-1">Envelope Output Yield</span>
              <div className="space-y-1 mt-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-medium text-gray-700">10x4.5" Net:</span>
                  <span className={`font-mono font-black ${calcResults.net10x4_5 >= 1000000 ? 'text-emerald-700' : 'text-amber-700'}`}>
                    {calcResults.net10x4_5.toLocaleString()} pcs
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="font-medium text-gray-700">14x10" Net:</span>
                  <span className={`font-mono font-black ${calcResults.net14x10 >= 1000000 ? 'text-emerald-700' : 'text-red-600'}`}>
                    {calcResults.net14x10.toLocaleString()} pcs
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-purple-50/50 border border-purple-200 rounded-2xl p-4">
              <span className="text-xs font-bold text-purple-800 uppercase block mb-1">Paper Material Required</span>
              <div className="space-y-1 mt-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-gray-700">Total Parent Sheets:</span>
                  <span className="font-mono font-black text-purple-900">{calcResults.totalSheets.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-700">Total Paper Reams:</span>
                  <span className="font-mono font-black text-purple-900">{calcResults.totalReams.toLocaleString()} reams</span>
                </div>
              </div>
            </div>

            <div className="bg-amber-50/50 border border-amber-200 rounded-2xl p-4">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold text-amber-800 uppercase block">Boxes to Prepare</span>
                {calcResults.boxesSaved > 0 && (
                  <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full border border-emerald-300">
                    Saved {calcResults.boxesSaved.toLocaleString()} Boxes
                  </span>
                )}
              </div>
              <div className="space-y-1 mt-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-gray-700">10x4.5 (2000/box):</span>
                  <span className="font-mono font-bold text-gray-900">{calcResults.boxes10x4_5.toLocaleString()} Boxes</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-700">14x10 (500/box):</span>
                  <span className="font-mono font-bold text-gray-900">{calcResults.boxes14x10.toLocaleString()} Boxes</span>
                </div>
                <div className="flex justify-between pt-1 border-t border-amber-200">
                  <span className="font-bold text-amber-900">Revised Factory Boxes:</span>
                  <span className="font-mono font-black text-amber-900">{calcResults.totalBoxes.toLocaleString()} Boxes</span>
                </div>
                {(calcResults.directReady10x4_5 + calcResults.directReady14x10) > 0 ? (
                  <p className="text-[10px] text-emerald-700 font-medium pt-1">
                    🏷️ Reduced by {(calcResults.directReady10x4_5 + calcResults.directReady14x10).toLocaleString()} direct ready envelopes (do not require boxes).
                  </p>
                ) : (
                  <button
                    onClick={() => setActiveModal('READY_PROCUREMENT')}
                    className="text-[10px] text-amber-800 hover:text-amber-900 font-bold underline mt-1 block"
                  >
                    + Direct ready envelopes ordered? Record here
                  </button>
                )}
              </div>
            </div>

            <div className="bg-emerald-50/50 border border-emerald-200 rounded-2xl p-4">
              <span className="text-xs font-bold text-emerald-800 uppercase block mb-1">Total Estimated Budget</span>
              <span className="text-xl font-black text-emerald-900 font-mono block mt-1">
                ₹{Math.round(calcResults.costs.totalEstimatedBudget).toLocaleString()}
              </span>
              <span className="text-[11px] text-emerald-700 font-medium block mt-1">
                Avg Cost: ₹{calcResults.costs.costPerEnvelope.toFixed(2)} per finished envelope
              </span>
            </div>
          </div>

          {/* Full Cost Breakdown Table */}
          <div className="bg-white border border-gray-200 rounded-2xl p-4">
            <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-3">Itemized Projected Cost Breakdown</h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
              <div className="p-3 bg-gray-50 rounded-xl">
                <span className="text-gray-700 block text-[10px]">1. Paper Cost</span>
                <span className="font-mono font-bold text-gray-900">₹{Math.round(calcResults.costs.paperCost).toLocaleString()}</span>
              </div>
              <div className="p-3 bg-gray-50 rounded-xl">
                <span className="text-gray-700 block text-[10px]">2. Printing Press</span>
                <span className="font-mono font-bold text-gray-900">₹{Math.round(calcResults.costs.printCost).toLocaleString()}</span>
              </div>
              <div className="p-3 bg-gray-50 rounded-xl">
                <span className="text-gray-700 block text-[10px]">3. Lamination</span>
                <span className="font-mono font-bold text-gray-900">₹{Math.round(calcResults.costs.lamCost).toLocaleString()}</span>
              </div>
              <div className="p-3 bg-gray-50 rounded-xl">
                <span className="text-gray-700 block text-[10px]">4. Cutting Man</span>
                <span className="font-mono font-bold text-gray-900">₹{Math.round(calcResults.costs.cuttingCost).toLocaleString()}</span>
              </div>
              <div className="p-3 bg-gray-50 rounded-xl">
                <span className="text-gray-700 block text-[10px]">5. Makers Labor</span>
                <span className="font-mono font-bold text-gray-900">₹{Math.round(calcResults.costs.makingCost).toLocaleString()}</span>
              </div>
              <div className="p-3 bg-gray-50 rounded-xl">
                <span className="text-gray-700 block text-[10px]">6. Box Packaging</span>
                <span className="font-mono font-bold text-gray-900">₹{Math.round(calcResults.costs.boxCost).toLocaleString()}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB: CONFIGURATION (DYNAMIC SIZES & SHEET LAYOUTS)
          ========================================================================= */}
      {activeTab === 'CONFIG' && (
        <div className="space-y-6">
          {/* Target Sizes */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-black text-gray-900">Target Envelope Sizes & Box Rules</h3>
                <p className="text-xs text-gray-700">Configured envelope targets, box packing capacities, and piece-rate labor</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => { setVendorDirectoryTab('SIZES'); setIsVendorDirectoryOpen(true); }}
                  className="px-3.5 py-2 bg-blue-50 border border-blue-200 text-blue-700 hover:bg-blue-100 font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5"
                >
                  <Settings size={14} /> Edit Sizes & Rates
                </button>
                <button
                  onClick={() => setActiveModal('ADD_TARGET')}
                  className="px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5"
                >
                  <Plus size={15} /> Add Custom Size
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {data.targets.map(t => (
                <div key={t.id} className="bg-gray-50 border border-gray-200 rounded-xl p-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <h4 className="font-black text-sm text-gray-900">Size: {t.size}</h4>
                      <span className="text-xs font-mono font-bold bg-blue-100 text-blue-800 px-2 py-0.5 rounded">
                        {t.boxCapacity} Pcs / Box
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => setEditingData({ collectionKey: 'targets', item: t })}
                        className="p-1.5 text-gray-500 hover:text-blue-600 rounded-lg hover:bg-white transition-colors"
                        title="Edit Size & Box Packing"
                      >
                        <Edit3 size={15} />
                      </button>
                      {data.targets.length > 1 && (
                        <button
                          onClick={() => handleDeleteItem('targets', t.id)}
                          className="p-1.5 text-gray-500 hover:text-red-600 rounded-lg hover:bg-white transition-colors"
                          title="Delete Size"
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="space-y-1 text-xs text-gray-700">
                    <div className="flex justify-between">
                      <span>Target Quantity:</span>
                      <span className="font-mono font-bold text-gray-900">{t.targetPieces.toLocaleString()} pcs</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Boxes Needed:</span>
                      <span className="font-mono font-bold text-gray-900">{(t.targetPieces / t.boxCapacity).toLocaleString()} Boxes</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Making Rate:</span>
                      <span className="font-mono font-bold text-gray-900">₹{t.makingRatePer1000 || 160} / 1000 pcs</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Vendors & Rates Master Card */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-base font-black text-gray-900">Contractors, Presses & Vendor Rates Directory</h3>
                <p className="text-xs text-gray-700">Manage names, phone numbers, and unit rates for Printing Presses, Laminators, and Makers</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <button
                onClick={() => { setVendorDirectoryTab('PRESS'); setIsVendorDirectoryOpen(true); }}
                className="p-4 bg-indigo-50 border border-indigo-200 rounded-xl text-left hover:border-indigo-400 transition-colors"
              >
                <div className="flex items-center gap-2 mb-1">
                  <Printer size={16} className="text-indigo-700" />
                  <span className="font-black text-sm text-indigo-950">Printing Presses</span>
                </div>
                <p className="text-xs text-indigo-800/80 mb-3">Add press names & customize print rates per 1,000 sheets</p>
                <span className="text-[11px] font-bold text-indigo-600 flex items-center gap-1">
                  Manage Presses <ChevronRight size={14} />
                </span>
              </button>

              <button
                onClick={() => { setVendorDirectoryTab('LAMINATOR'); setIsVendorDirectoryOpen(true); }}
                className="p-4 bg-purple-50 border border-purple-200 rounded-xl text-left hover:border-purple-400 transition-colors"
              >
                <div className="flex items-center gap-2 mb-1">
                  <Layers size={16} className="text-purple-700" />
                  <span className="font-black text-sm text-purple-950">Lamination Vendors</span>
                </div>
                <p className="text-xs text-purple-800/80 mb-3">Add laminators & set lamination rates per 1,000 cut pieces</p>
                <span className="text-[11px] font-bold text-purple-600 flex items-center gap-1">
                  Manage Laminators <ChevronRight size={14} />
                </span>
              </button>

              <button
                onClick={() => { setVendorDirectoryTab('MAKER'); setIsVendorDirectoryOpen(true); }}
                className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-left hover:border-emerald-400 transition-colors"
              >
                <div className="flex items-center gap-2 mb-1">
                  <Users size={16} className="text-emerald-700" />
                  <span className="font-black text-sm text-emerald-950">Envelope Makers</span>
                </div>
                <p className="text-xs text-emerald-800/80 mb-3">Configure inside/outside makers & labor rates per 1,000 pcs</p>
                <span className="text-[11px] font-bold text-emerald-600 flex items-center gap-1">
                  Manage Makers <ChevronRight size={14} />
                </span>
              </button>
            </div>
          </div>

          {/* Parent Paper Sheet Sizes & Yields */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-black text-gray-900">Market Paper Sheet Sizes & Print Settings</h3>
                <p className="text-xs text-gray-700">Dynamic parent sheet layouts and yield piece configurations</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => { setVendorDirectoryTab('SHEETS'); setIsVendorDirectoryOpen(true); }}
                  className="px-3.5 py-2 bg-indigo-50 border border-indigo-200 text-indigo-700 hover:bg-indigo-100 font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5"
                >
                  <Settings size={14} /> Edit Layouts & Rates
                </button>
                <button
                  onClick={() => setActiveModal('ADD_SHEET_DEF')}
                  className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5"
                >
                  <Plus size={15} /> Add Custom Sheet Layout
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {data.sheetDefs.map(def => (
                <div key={def.id} className="bg-gray-50 border border-gray-200 rounded-xl p-4">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="font-bold text-sm text-gray-900">{def.name}</h4>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => setEditingData({ collectionKey: 'sheetDefs', item: def })}
                        className="p-1.5 text-gray-500 hover:text-blue-600 rounded-lg hover:bg-white transition-colors"
                        title="Edit Sheet Layout"
                      >
                        <Edit3 size={15} />
                      </button>
                      {data.sheetDefs.length > 1 && (
                        <button
                          onClick={() => handleDeleteItem('sheetDefs', def.id)}
                          className="p-1.5 text-gray-500 hover:text-red-600 rounded-lg hover:bg-white transition-colors"
                          title="Delete Sheet Layout"
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-gray-700 mb-3">{def.description}</p>

                  <div className="bg-white rounded-lg p-2.5 border border-gray-200 mb-3 space-y-1 text-xs">
                    <span className="font-bold text-gray-700 block mb-1">Yields per Sheet:</span>
                    {def.yields.map(y => (
                      <div key={y.size} className="flex justify-between text-gray-700">
                        <span>{y.size}</span>
                        <span className="font-mono font-bold text-gray-900">{y.piecesPerSheet} pcs</span>
                      </div>
                    ))}
                  </div>

                  <div className="flex justify-between items-center text-xs text-gray-700">
                    <span>Default Cost:</span>
                    <span className="font-mono font-bold text-gray-900">₹{def.defaultCostPerSheet}/sheet</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODALS & FORMS
          ========================================================================= */}

      {/* 1. Paper Inward Modal */}
      {activeModal === 'PAPER_INWARD' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-gray-100 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <h3 className="text-base font-black text-gray-900">Log Paper Stock Inward (120 GSM)</h3>
              <button onClick={() => setActiveModal(null)} className="text-gray-600 hover:text-gray-700">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handlePaperInwardSubmit} className="space-y-3.5 mt-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={inwardForm.date}
                    onChange={e => setInwardForm({ ...inwardForm, date: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Supplier Name</label>
                  <div className="flex gap-1.5">
                    <select
                      value={paperVendors.some(v => v.name === inwardForm.supplierName) ? inwardForm.supplierName : (inwardForm.supplierName ? '__CUSTOM__' : '')}
                      onChange={e => {
                        const val = e.target.value;
                        if (val !== '__CUSTOM__') {
                          setInwardForm({ ...inwardForm, supplierName: val });
                        }
                      }}
                      className="px-2 py-2 border rounded-xl bg-gray-50 text-xs max-w-[130px]"
                    >
                      <option value="">Select Supplier</option>
                      {paperVendors.map(v => (
                        <option key={v.id} value={v.name}>{v.name}</option>
                      ))}
                      <option value="__CUSTOM__">Other / New</option>
                    </select>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Star Paper Mills"
                      value={inwardForm.supplierName}
                      onChange={e => setInwardForm({ ...inwardForm, supplierName: e.target.value })}
                      className="w-full px-3 py-2 border rounded-xl"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="font-bold text-gray-700 block mb-1">Paper Sheet Size / Print Setting</label>
                <select
                  value={inwardForm.sheetDefId}
                  onChange={e => {
                    const sid = e.target.value;
                    const s = data.sheetDefs.find(def => def.id === sid);
                    const is30x40 = s?.isPreCutFrom30x40 || s?.id === 'SHEET-LAYOUT-2';
                    setInwardForm({
                      ...inwardForm,
                      sheetDefId: sid,
                      paperSizeInput: is30x40 ? '30x40' : '20x30'
                    });
                  }}
                  className="w-full px-3 py-2 border rounded-xl font-medium"
                >
                  {data.sheetDefs.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.gsm} GSM White)
                    </option>
                  ))}
                </select>
              </div>

              {/* 30x40 Half-Cut Calculator Block */}
              {(() => {
                const sDef = data.sheetDefs.find(s => s.id === inwardForm.sheetDefId);
                const is30x40 = inwardForm.paperSizeInput === '30x40' || sDef?.isPreCutFrom30x40 || sDef?.id === 'SHEET-LAYOUT-2';

                if (is30x40) {
                  return (
                    <div className="bg-blue-50/70 border border-blue-200 rounded-2xl p-3.5 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-blue-900 flex items-center gap-1.5 text-xs">
                          <Scissors size={14} className="text-blue-600" />
                          30×40″ Paper Input (Half-Cut across 40″ side → 20×30″)
                        </span>
                        <span className="text-[10px] bg-blue-100 text-blue-800 font-bold px-2 py-0.5 rounded-full border border-blue-200">
                          1 Sheet 30×40 = 2 Sheets 20×30
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-[11px] font-bold text-blue-900 block mb-1">
                            Reams of 30×40″ (500 sheets/ream)
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            placeholder="e.g. 10"
                            value={inwardForm.reams30x40}
                            onChange={e => {
                              const r = e.target.value;
                              const rNum = parseFloat(r) || 0;
                              const sh30x40 = Math.round(rNum * 500);
                              const resSheets20x30 = sh30x40 * 2;
                              const resReams20x30 = rNum * 2;
                              const rate = parseFloat(inwardForm.ratePerSheet) || 3.50;
                              const cost = resSheets20x30 * rate;
                              setInwardForm({
                                ...inwardForm,
                                reams30x40: r,
                                sheets30x40: sh30x40 > 0 ? String(sh30x40) : '',
                                resultingSheets20x30: resSheets20x30 > 0 ? String(resSheets20x30) : '',
                                resultingReams20x30: resReams20x30 > 0 ? String(resReams20x30) : '',
                                fullSheetsReceived: resSheets20x30 > 0 ? String(resSheets20x30) : '',
                                totalCost: cost > 0 ? String(cost) : inwardForm.totalCost
                              });
                            }}
                            className="w-full px-3 py-2 border rounded-xl font-mono font-black text-blue-900 text-sm bg-white"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-bold text-blue-900 block mb-1">
                            Or Sheets of 30×40″
                          </label>
                          <input
                            type="number"
                            placeholder="e.g. 5000"
                            value={inwardForm.sheets30x40}
                            onChange={e => {
                              const s = e.target.value;
                              const sNum = parseInt(s) || 0;
                              const r30x40 = parseFloat((sNum / 500).toFixed(2));
                              const resSheets20x30 = sNum * 2;
                              const resReams20x30 = parseFloat((resSheets20x30 / 500).toFixed(2));
                              const rate = parseFloat(inwardForm.ratePerSheet) || 3.50;
                              const cost = resSheets20x30 * rate;
                              setInwardForm({
                                ...inwardForm,
                                sheets30x40: s,
                                reams30x40: r30x40 > 0 ? String(r30x40) : '',
                                resultingSheets20x30: resSheets20x30 > 0 ? String(resSheets20x30) : '',
                                resultingReams20x30: resReams20x30 > 0 ? String(resReams20x30) : '',
                                fullSheetsReceived: resSheets20x30 > 0 ? String(resSheets20x30) : '',
                                totalCost: cost > 0 ? String(cost) : inwardForm.totalCost
                              });
                            }}
                            className="w-full px-3 py-2 border rounded-xl font-mono font-bold text-gray-800 bg-white"
                          />
                        </div>
                      </div>

                      {/* Live Calculated 20x30 Breakdown */}
                      <div className="bg-white p-2.5 rounded-xl border border-blue-200 text-xs space-y-1">
                        <div className="flex justify-between items-center text-blue-900 font-bold">
                          <span>Resulting 20×30″ Print Sheets:</span>
                          <span className="font-mono text-emerald-700 font-black text-sm">
                            {inwardForm.fullSheetsReceived ? parseInt(inwardForm.fullSheetsReceived).toLocaleString() : '0'} Sheets ({inwardForm.resultingReams20x30 || (parseFloat(inwardForm.reams30x40 || '0') * 2)} Reams)
                          </span>
                        </div>
                        <p className="text-[10px] text-gray-600 leading-tight">
                          ✨ 1 sheet of 20×30″ gives <strong>2 pcs of 10×4.5″</strong> and <strong>1 pc of 14×10″</strong> envelope prints.
                        </p>
                      </div>
                    </div>
                  );
                }

                return (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="font-bold text-gray-700 block mb-1">Full Sheets Received</label>
                      <input
                        type="number"
                        required
                        placeholder="e.g. 50000"
                        value={inwardForm.fullSheetsReceived}
                        onChange={e => {
                          const sheets = e.target.value;
                          const rate = inwardForm.ratePerSheet || '4.50';
                          const cost = (parseFloat(sheets) || 0) * (parseFloat(rate) || 0);
                          setInwardForm({
                            ...inwardForm,
                            fullSheetsReceived: sheets,
                            totalCost: cost > 0 ? cost.toString() : ''
                          });
                        }}
                        className="w-full px-3 py-2 border rounded-xl font-mono font-bold"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-gray-700 block mb-1">Rate per Sheet (₹)</label>
                      <input
                        type="number"
                        step="0.01"
                        placeholder="4.80"
                        value={inwardForm.ratePerSheet}
                        onChange={e => {
                          const rate = e.target.value;
                          const sheets = inwardForm.fullSheetsReceived || '0';
                          const cost = (parseFloat(sheets) || 0) * (parseFloat(rate) || 0);
                          setInwardForm({
                            ...inwardForm,
                            ratePerSheet: rate,
                            totalCost: cost > 0 ? cost.toString() : ''
                          });
                        }}
                        className="w-full px-3 py-2 border rounded-xl font-mono"
                      />
                    </div>
                  </div>
                );
              })()}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Total Bill Cost (₹)</label>
                  <input
                    type="number"
                    required
                    placeholder="Total Cost"
                    value={inwardForm.totalCost}
                    onChange={e => setInwardForm({ ...inwardForm, totalCost: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl font-mono font-bold text-gray-900"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Amount Paid (₹)</label>
                  <input
                    type="number"
                    placeholder="0"
                    value={inwardForm.amountPaid}
                    onChange={e => setInwardForm({ ...inwardForm, amountPaid: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl font-mono text-emerald-600 font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Challan / Invoice No</label>
                  <input
                    type="text"
                    placeholder="CH-1092"
                    value={inwardForm.challanNo}
                    onChange={e => setInwardForm({ ...inwardForm, challanNo: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Vehicle No</label>
                  <input
                    type="text"
                    placeholder="DL-01-AB-1234"
                    value={inwardForm.vehicleNo}
                    onChange={e => setInwardForm({ ...inwardForm, vehicleNo: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-gray-700 block mb-1">Notes</label>
                <input
                  type="text"
                  placeholder="e.g. Delivered to Godown 2"
                  value={inwardForm.notes}
                  onChange={e => setInwardForm({ ...inwardForm, notes: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2 border rounded-xl text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl shadow-xs"
                >
                  Save Inward
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. Print Dispatch Modal */}
      {activeModal === 'PRINT_DISPATCH' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-gray-100">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <h3 className="text-base font-black text-gray-900">Dispatch Paper to Printing Press</h3>
              <button onClick={() => setActiveModal(null)} className="text-gray-600 hover:text-gray-700">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handlePrintDispatchSubmit} className="space-y-3.5 mt-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Dispatch Date</label>
                  <input
                    type="date"
                    required
                    value={printDispatchForm.date}
                    onChange={e => setPrintDispatchForm({ ...printDispatchForm, date: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Printing Press Name</label>
                  <div className="flex gap-1.5">
                    <select
                      value={pressVendors.some(v => v.name === printDispatchForm.pressName) ? printDispatchForm.pressName : (printDispatchForm.pressName ? '__CUSTOM__' : '')}
                      onChange={e => {
                        const val = e.target.value;
                        if (val !== '__CUSTOM__') {
                          const v = pressVendors.find(pv => pv.name === val);
                          setPrintDispatchForm({
                            ...printDispatchForm,
                            pressName: val,
                            ratePer1000Sheets: v?.defaultRate ? String(v.defaultRate) : printDispatchForm.ratePer1000Sheets
                          });
                        }
                      }}
                      className="px-2 py-2 border rounded-xl bg-gray-50 text-xs max-w-[130px]"
                    >
                      <option value="">Select Press</option>
                      {pressVendors.map(v => (
                        <option key={v.id} value={v.name}>{v.name} (₹{v.defaultRate || 850})</option>
                      ))}
                      <option value="__CUSTOM__">Other / New</option>
                    </select>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Royal Offset Press"
                      value={printDispatchForm.pressName}
                      onChange={e => setPrintDispatchForm({ ...printDispatchForm, pressName: e.target.value })}
                      className="w-full px-3 py-2 border rounded-xl"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="font-bold text-gray-700 block mb-1">Sheet Size Layout</label>
                <select
                  value={printDispatchForm.sheetDefId}
                  onChange={e => setPrintDispatchForm({ ...printDispatchForm, sheetDefId: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl"
                >
                  {data.sheetDefs.map(s => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Number of Sheets Sent</label>
                  <input
                    type="number"
                    required
                    placeholder="e.g. 25000"
                    value={printDispatchForm.sheetsSent}
                    onChange={e => setPrintDispatchForm({ ...printDispatchForm, sheetsSent: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Printing Rate / 1,000 Sheets (₹)</label>
                  <input
                    type="number"
                    placeholder="850"
                    value={printDispatchForm.ratePer1000Sheets}
                    onChange={e => setPrintDispatchForm({ ...printDispatchForm, ratePer1000Sheets: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Challan / Gate Pass No</label>
                  <input
                    type="text"
                    placeholder="GP-PRT-01"
                    value={printDispatchForm.challanNo}
                    onChange={e => setPrintDispatchForm({ ...printDispatchForm, challanNo: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Vehicle / Driver</label>
                  <input
                    type="text"
                    placeholder="Driver Name / No"
                    value={printDispatchForm.vehicleNo}
                    onChange={e => setPrintDispatchForm({ ...printDispatchForm, vehicleNo: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-gray-700 block mb-1">Dispatch Notes</label>
                <input
                  type="text"
                  placeholder="Instructions for press operator"
                  value={printDispatchForm.notes}
                  onChange={e => setPrintDispatchForm({ ...printDispatchForm, notes: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2 border rounded-xl text-gray-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl shadow-xs"
                >
                  Confirm Dispatch
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 3. Print Receive Modal */}
      {activeModal === 'PRINT_RECEIVE' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-gray-100">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <h3 className="text-base font-black text-gray-900">Receive Printed Sheets Back from Press</h3>
              <button onClick={() => setActiveModal(null)} className="text-gray-600 hover:text-gray-700">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handlePrintReceiveSubmit} className="space-y-3.5 mt-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Receive Date</label>
                  <input
                    type="date"
                    required
                    value={printReceiveForm.date}
                    onChange={e => setPrintReceiveForm({ ...printReceiveForm, date: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Link to Dispatch (Optional)</label>
                  <select
                    value={printReceiveForm.dispatchId}
                    onChange={e => {
                      const dId = e.target.value;
                      const disp = data.printDispatches.find(d => d.id === dId);
                      setPrintReceiveForm({
                        ...printReceiveForm,
                        dispatchId: dId,
                        pressName: disp?.pressName || printReceiveForm.pressName,
                        sheetDefId: disp?.sheetDefId || printReceiveForm.sheetDefId
                      });
                    }}
                    className="w-full px-3 py-2 border rounded-xl"
                  >
                    <option value="">Direct Entry (No Link)</option>
                    {data.printDispatches.filter(d => d.status !== 'COMPLETED').map(d => (
                      <option key={d.id} value={d.id}>
                        {d.pressName} - {d.sheetsSent} sheets ({d.sheetDefName})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {!printReceiveForm.dispatchId && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-gray-700 block mb-1">Press Name</label>
                    <div className="flex gap-1.5">
                      <select
                        value={pressVendors.some(v => v.name === printReceiveForm.pressName) ? printReceiveForm.pressName : (printReceiveForm.pressName ? '__CUSTOM__' : '')}
                        onChange={e => {
                          const val = e.target.value;
                          if (val !== '__CUSTOM__') {
                            setPrintReceiveForm({ ...printReceiveForm, pressName: val });
                          }
                        }}
                        className="px-2 py-2 border rounded-xl bg-gray-50 text-xs max-w-[120px]"
                      >
                        <option value="">Select Press</option>
                        {pressVendors.map(v => (
                          <option key={v.id} value={v.name}>{v.name}</option>
                        ))}
                        <option value="__CUSTOM__">Other / New</option>
                      </select>
                      <input
                        type="text"
                        placeholder="e.g. Royal Offset"
                        value={printReceiveForm.pressName}
                        onChange={e => setPrintReceiveForm({ ...printReceiveForm, pressName: e.target.value })}
                        className="w-full px-3 py-2 border rounded-xl"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="font-bold text-gray-700 block mb-1">Sheet Size Layout</label>
                    <select
                      value={printReceiveForm.sheetDefId}
                      onChange={e => setPrintReceiveForm({ ...printReceiveForm, sheetDefId: e.target.value })}
                      className="w-full px-3 py-2 border rounded-xl"
                    >
                      {data.sheetDefs.map(s => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Printed Full Sheets Received</label>
                  <input
                    type="number"
                    required
                    placeholder="e.g. 24800"
                    value={printReceiveForm.printedSheetsReceived}
                    onChange={e => setPrintReceiveForm({ ...printReceiveForm, printedSheetsReceived: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl font-mono font-bold text-emerald-700"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Wastage / Misprinted Sheets</label>
                  <input
                    type="number"
                    placeholder="200"
                    value={printReceiveForm.wastageSheets}
                    onChange={e => setPrintReceiveForm({ ...printReceiveForm, wastageSheets: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl font-mono text-red-600"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-gray-700 block mb-1">Delivery Challan / Notes</label>
                <input
                  type="text"
                  placeholder="Challan number or quality notes"
                  value={printReceiveForm.notes}
                  onChange={e => setPrintReceiveForm({ ...printReceiveForm, notes: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2 border rounded-xl text-gray-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl shadow-xs"
                >
                  Save Received Printed Sheets
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4. Pre-Lam Cutting Modal */}
      {activeModal === 'PRE_LAM_CUT' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-gray-100">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <h3 className="text-base font-black text-gray-900">Cut Printed Sheets for Lamination</h3>
              <button onClick={() => setActiveModal(null)} className="text-gray-600 hover:text-gray-700">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handlePreLamCuttingSubmit} className="space-y-3.5 mt-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={preLamForm.date}
                    onChange={e => setPreLamForm({ ...preLamForm, date: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Cutter Operator</label>
                  <div className="flex gap-1.5">
                    <select
                      value={cutterNames.includes(preLamForm.cutterName) ? preLamForm.cutterName : (preLamForm.cutterName ? '__CUSTOM__' : '')}
                      onChange={e => {
                        const val = e.target.value;
                        if (val !== '__CUSTOM__') {
                          setPreLamForm({ ...preLamForm, cutterName: val });
                        }
                      }}
                      className="px-2 py-2 border rounded-xl bg-gray-50 text-xs max-w-[120px]"
                    >
                      <option value="">Select Cutter</option>
                      {cutterNames.map(cn => (
                        <option key={cn} value={cn}>{cn}</option>
                      ))}
                      <option value="__CUSTOM__">Other / New</option>
                    </select>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Raju Cutter"
                      value={preLamForm.cutterName}
                      onChange={e => setPreLamForm({ ...preLamForm, cutterName: e.target.value })}
                      className="w-full px-3 py-2 border rounded-xl"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="font-bold text-gray-700 block mb-1">Parent Sheet Layout to Cut</label>
                <select
                  value={preLamForm.sheetDefId}
                  onChange={e => setPreLamForm({ ...preLamForm, sheetDefId: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl"
                >
                  {data.sheetDefs.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-bold text-gray-700 block mb-1">Number of Printed Full Sheets Cut</label>
                <input
                  type="number"
                  required
                  placeholder="e.g. 5000"
                  value={preLamForm.printedSheetsCut}
                  onChange={e => setPreLamForm({ ...preLamForm, printedSheetsCut: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl font-mono font-bold text-gray-900"
                />
              </div>

              {/* Show live preview of pieces yielded */}
              {(() => {
                const sDef = data.sheetDefs.find(s => s.id === preLamForm.sheetDefId);
                const count = parseInt(preLamForm.printedSheetsCut) || 0;
                if (!sDef || count <= 0) return null;

                return (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                    <span className="text-[11px] font-bold text-emerald-900 block mb-1">
                      Pieces Automatically Yielded for Lamination:
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {sDef.yields.map(y => (
                        <span key={y.size} className="text-xs font-mono font-bold text-emerald-800 bg-white px-2.5 py-1 rounded-md border border-emerald-300">
                          {y.size}: {(count * y.piecesPerSheet).toLocaleString()} pcs
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })()}

              <div>
                <label className="font-bold text-gray-700 block mb-1">Notes</label>
                <input
                  type="text"
                  placeholder="Notes or cutting remarks"
                  value={preLamForm.notes}
                  onChange={e => setPreLamForm({ ...preLamForm, notes: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2 border rounded-xl text-gray-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl shadow-xs"
                >
                  Save Pre-Lam Cut
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. Lamination Dispatch Modal */}
      {activeModal === 'LAM_DISPATCH' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-gray-100">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <h3 className="text-base font-black text-gray-900">Send Cut Pieces to Lamination Place</h3>
              <button onClick={() => setActiveModal(null)} className="text-gray-600 hover:text-gray-700">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleLamDispatchSubmit} className="space-y-3.5 mt-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Dispatch Date</label>
                  <input
                    type="date"
                    required
                    value={lamDispatchForm.date}
                    onChange={e => setLamDispatchForm({ ...lamDispatchForm, date: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Lamination Place / Vendor</label>
                  <div className="flex gap-1.5">
                    <select
                      value={lamVendors.some(v => v.name === lamDispatchForm.laminatorName) ? lamDispatchForm.laminatorName : (lamDispatchForm.laminatorName ? '__CUSTOM__' : '')}
                      onChange={e => {
                        const val = e.target.value;
                        if (val !== '__CUSTOM__') {
                          const v = lamVendors.find(lv => lv.name === val);
                          setLamDispatchForm({
                            ...lamDispatchForm,
                            laminatorName: val,
                            ratePer1000: v?.defaultRate ? String(v.defaultRate) : lamDispatchForm.ratePer1000
                          });
                        }
                      }}
                      className="px-2 py-2 border rounded-xl bg-gray-50 text-xs max-w-[130px]"
                    >
                      <option value="">Select Laminator</option>
                      {lamVendors.map(v => (
                        <option key={v.id} value={v.name}>{v.name} (₹{v.defaultRate || 650})</option>
                      ))}
                      <option value="__CUSTOM__">Other / New</option>
                    </select>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Apex Lamination"
                      value={lamDispatchForm.laminatorName}
                      onChange={e => setLamDispatchForm({ ...lamDispatchForm, laminatorName: e.target.value })}
                      className="w-full px-3 py-2 border rounded-xl"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Cut Size</label>
                  <select
                    value={lamDispatchForm.size}
                    onChange={e => setLamDispatchForm({ ...lamDispatchForm, size: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  >
                    {data.targets.map(t => (
                      <option key={t.id} value={t.size}>{t.size}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Number of Cut Pieces Sent</label>
                  <input
                    type="number"
                    required
                    placeholder="e.g. 20000"
                    value={lamDispatchForm.cutPiecesSent}
                    onChange={e => setLamDispatchForm({ ...lamDispatchForm, cutPiecesSent: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl font-mono font-bold text-purple-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Rate / 1000 Pcs (₹)</label>
                  <input
                    type="number"
                    placeholder="650"
                    value={lamDispatchForm.ratePer1000}
                    onChange={e => setLamDispatchForm({ ...lamDispatchForm, ratePer1000: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Challan / Pass No</label>
                  <input
                    type="text"
                    placeholder="CH-LAM-101"
                    value={lamDispatchForm.challanNo}
                    onChange={e => setLamDispatchForm({ ...lamDispatchForm, challanNo: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-gray-700 block mb-1">Notes</label>
                <input
                  type="text"
                  placeholder="Lamination film micron / instructions"
                  value={lamDispatchForm.notes}
                  onChange={e => setLamDispatchForm({ ...lamDispatchForm, notes: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2 border rounded-xl text-gray-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-purple-600 hover:bg-purple-500 text-white font-bold rounded-xl shadow-xs"
                >
                  Send for Lamination
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. Lamination Receive Modal */}
      {activeModal === 'LAM_RECEIVE' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-gray-100">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <h3 className="text-base font-black text-gray-900">Receive Laminated Pieces from Laminator</h3>
              <button onClick={() => setActiveModal(null)} className="text-gray-600 hover:text-gray-700">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleLamReceiveSubmit} className="space-y-3.5 mt-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Receive Date</label>
                  <input
                    type="date"
                    required
                    value={lamReceiveForm.date}
                    onChange={e => setLamReceiveForm({ ...lamReceiveForm, date: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Link to Dispatch</label>
                  <select
                    value={lamReceiveForm.dispatchId}
                    onChange={e => {
                      const dId = e.target.value;
                      const disp = data.laminationDispatches.find(d => d.id === dId);
                      setLamReceiveForm({
                        ...lamReceiveForm,
                        dispatchId: dId,
                        laminatorName: disp?.laminatorName || lamReceiveForm.laminatorName,
                        size: disp?.size || lamReceiveForm.size
                      });
                    }}
                    className="w-full px-3 py-2 border rounded-xl"
                  >
                    <option value="">Direct Entry (No Link)</option>
                    {data.laminationDispatches.filter(d => d.status !== 'COMPLETED').map(d => (
                      <option key={d.id} value={d.id}>
                        {d.laminatorName} - {d.cutPiecesSent} pcs ({d.size})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {!lamReceiveForm.dispatchId && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-gray-700 block mb-1">Laminator Name</label>
                    <div className="flex gap-1.5">
                      <select
                        value={lamVendors.some(v => v.name === lamReceiveForm.laminatorName) ? lamReceiveForm.laminatorName : (lamReceiveForm.laminatorName ? '__CUSTOM__' : '')}
                        onChange={e => {
                          const val = e.target.value;
                          if (val !== '__CUSTOM__') {
                            setLamReceiveForm({ ...lamReceiveForm, laminatorName: val });
                          }
                        }}
                        className="px-2 py-2 border rounded-xl bg-gray-50 text-xs max-w-[120px]"
                      >
                        <option value="">Select Laminator</option>
                        {lamVendors.map(v => (
                          <option key={v.id} value={v.name}>{v.name}</option>
                        ))}
                        <option value="__CUSTOM__">Other / New</option>
                      </select>
                      <input
                        type="text"
                        placeholder="e.g. Apex Lamination"
                        value={lamReceiveForm.laminatorName}
                        onChange={e => setLamReceiveForm({ ...lamReceiveForm, laminatorName: e.target.value })}
                        className="w-full px-3 py-2 border rounded-xl"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="font-bold text-gray-700 block mb-1">Size</label>
                    <select
                      value={lamReceiveForm.size}
                      onChange={e => setLamReceiveForm({ ...lamReceiveForm, size: e.target.value })}
                      className="w-full px-3 py-2 border rounded-xl"
                    >
                      {data.targets.map(t => (
                        <option key={t.id} value={t.size}>{t.size}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Laminated Pieces Received</label>
                  <input
                    type="number"
                    required
                    placeholder="e.g. 19800"
                    value={lamReceiveForm.laminatedPiecesReceived}
                    onChange={e => setLamReceiveForm({ ...lamReceiveForm, laminatedPiecesReceived: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl font-mono font-bold text-emerald-700"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Wastage / Wrinkled</label>
                  <input
                    type="number"
                    placeholder="200"
                    value={lamReceiveForm.wastagePieces}
                    onChange={e => setLamReceiveForm({ ...lamReceiveForm, wastagePieces: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl font-mono text-red-600"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-gray-700 block mb-1">Notes</label>
                <input
                  type="text"
                  placeholder="Quality check comments"
                  value={lamReceiveForm.notes}
                  onChange={e => setLamReceiveForm({ ...lamReceiveForm, notes: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2 border rounded-xl text-gray-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl shadow-xs"
                >
                  Save Laminated Pieces
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 7. Final Shape Cutting Modal */}
      {activeModal === 'FINAL_CUT' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-gray-100">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <h3 className="text-base font-black text-gray-900">Cutting Machine - Shape Cutting by Cutting Man</h3>
              <button onClick={() => setActiveModal(null)} className="text-gray-600 hover:text-gray-700">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleFinalCutSubmit} className="space-y-3.5 mt-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Cutting Date</label>
                  <input
                    type="date"
                    required
                    value={finalCutForm.date}
                    onChange={e => setFinalCutForm({ ...finalCutForm, date: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Cutting Man Name</label>
                  <div className="flex gap-1.5">
                    <select
                      value={cutterNames.includes(finalCutForm.cuttingManName) ? finalCutForm.cuttingManName : (finalCutForm.cuttingManName ? '__CUSTOM__' : '')}
                      onChange={e => {
                        const val = e.target.value;
                        if (val !== '__CUSTOM__') {
                          setFinalCutForm({ ...finalCutForm, cuttingManName: val });
                        }
                      }}
                      className="px-2 py-2 border rounded-xl bg-gray-50 text-xs max-w-[120px]"
                    >
                      <option value="">Select Cutter</option>
                      {cutterNames.map(cn => (
                        <option key={cn} value={cn}>{cn}</option>
                      ))}
                      <option value="__CUSTOM__">Other / New</option>
                    </select>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Master Shabbir"
                      value={finalCutForm.cuttingManName}
                      onChange={e => setFinalCutForm({ ...finalCutForm, cuttingManName: e.target.value })}
                      className="w-full px-3 py-2 border rounded-xl"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Size</label>
                  <select
                    value={finalCutForm.size}
                    onChange={e => setFinalCutForm({ ...finalCutForm, size: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  >
                    {data.targets.map(t => (
                      <option key={t.id} value={t.size}>{t.size}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Machine Name</label>
                  <input
                    type="text"
                    placeholder="Cutting Machine 1"
                    value={finalCutForm.machineName}
                    onChange={e => setFinalCutForm({ ...finalCutForm, machineName: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Laminated Blanks Cut</label>
                  <input
                    type="number"
                    required
                    placeholder="e.g. 10000"
                    value={finalCutForm.laminatedPiecesCut}
                    onChange={e => {
                      const v = e.target.value;
                      setFinalCutForm({
                        ...finalCutForm,
                        laminatedPiecesCut: v,
                        readyCuttingsProduced: finalCutForm.readyCuttingsProduced || v
                      });
                    }}
                    className="w-full px-3 py-2 border rounded-xl font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Ready Cuttings Produced</label>
                  <input
                    type="number"
                    required
                    placeholder="e.g. 10000"
                    value={finalCutForm.readyCuttingsProduced}
                    onChange={e => setFinalCutForm({ ...finalCutForm, readyCuttingsProduced: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl font-mono font-bold text-emerald-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Cutting Waste (pcs)</label>
                  <input
                    type="number"
                    placeholder="0"
                    value={finalCutForm.wastagePieces}
                    onChange={e => setFinalCutForm({ ...finalCutForm, wastagePieces: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl font-mono text-red-600"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Cutting Labor Rate / 1000 (₹)</label>
                  <input
                    type="number"
                    placeholder="80"
                    value={finalCutForm.cuttingRatePer1000}
                    onChange={e => setFinalCutForm({ ...finalCutForm, cuttingRatePer1000: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl font-mono"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2 border rounded-xl text-gray-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-xl shadow-xs"
                >
                  Save Ready Cuttings
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 8. Maker Issue Modal */}
      {activeModal === 'MAKER_ISSUE' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-gray-100">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <h3 className="text-base font-black text-gray-900">Issue Ready Cuttings to Makers</h3>
              <button onClick={() => setActiveModal(null)} className="text-gray-600 hover:text-gray-700">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleMakerIssueSubmit} className="space-y-3.5 mt-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Issue Date</label>
                  <input
                    type="date"
                    required
                    value={makerIssueForm.date}
                    onChange={e => setMakerIssueForm({ ...makerIssueForm, date: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Maker Type</label>
                  <select
                    value={makerIssueForm.makerType}
                    onChange={e => setMakerIssueForm({ ...makerIssueForm, makerType: e.target.value as any })}
                    className="w-full px-3 py-2 border rounded-xl font-bold"
                  >
                    <option value="INSIDE">Inside Factory Staff</option>
                    <option value="OUTSIDE">Outside Job-Work Maker</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="font-bold text-gray-700 block mb-1">Maker Name</label>
                <div className="flex gap-1.5">
                  <select
                    value={makerList.some(m => m.name === makerIssueForm.makerName) ? makerIssueForm.makerName : (makerIssueForm.makerName ? '__CUSTOM__' : '')}
                    onChange={e => {
                      const val = e.target.value;
                      if (val !== '__CUSTOM__') {
                        const m = makerList.find(ml => ml.name === val);
                        setMakerIssueForm({
                          ...makerIssueForm,
                          makerName: val,
                          makerType: m?.type || makerIssueForm.makerType,
                          makingRatePer1000: m?.rate ? String(m.rate) : makerIssueForm.makingRatePer1000
                        });
                      }
                    }}
                    className="px-2 py-2 border rounded-xl bg-gray-50 text-xs max-w-[140px]"
                  >
                    <option value="">Select Maker</option>
                    {makerList.map(m => (
                      <option key={m.name} value={m.name}>{m.name} ({m.type})</option>
                    ))}
                    <option value="__CUSTOM__">Other / New</option>
                  </select>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Farzana / Nasreen"
                    value={makerIssueForm.makerName}
                    onChange={e => setMakerIssueForm({ ...makerIssueForm, makerName: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Size</label>
                  <select
                    value={makerIssueForm.size}
                    onChange={e => {
                      const sz = e.target.value;
                      setMakerIssueForm({
                        ...makerIssueForm,
                        size: sz,
                        makingRatePer1000: sz === '10x4.5' ? '160' : '250'
                      });
                    }}
                    className="w-full px-3 py-2 border rounded-xl"
                  >
                    {data.targets.map(t => (
                      <option key={t.id} value={t.size}>{t.size}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Cuttings Issued</label>
                  <input
                    type="number"
                    required
                    placeholder="e.g. 5000"
                    value={makerIssueForm.cuttingsIssued}
                    onChange={e => setMakerIssueForm({ ...makerIssueForm, cuttingsIssued: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl font-mono font-bold text-emerald-800"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-gray-700 block mb-1">Making Rate / 1,000 Pcs (₹)</label>
                <input
                  type="number"
                  placeholder="160"
                  value={makerIssueForm.makingRatePer1000}
                  onChange={e => setMakerIssueForm({ ...makerIssueForm, makingRatePer1000: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl font-mono"
                />
              </div>

              <div>
                <label className="font-bold text-gray-700 block mb-1">Notes</label>
                <input
                  type="text"
                  placeholder="Batch or target notes"
                  value={makerIssueForm.notes}
                  onChange={e => setMakerIssueForm({ ...makerIssueForm, notes: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2 border rounded-xl text-gray-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl shadow-xs"
                >
                  Issue Cuttings
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 9. Maker Receive & Box Packing Modal */}
      {activeModal === 'MAKER_RECEIVE' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-gray-100">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div>
                <h3 className="text-base font-black text-gray-900">Receive Finished Envelopes & Pack Boxes</h3>
                <span className="text-[11px] text-gray-700">Packing Rule: 10x4.5 in 2,000/box · 14x10 in 500/box</span>
              </div>
              <button onClick={() => setActiveModal(null)} className="text-gray-600 hover:text-gray-700">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleMakerReceiveSubmit} className="space-y-3.5 mt-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={makerReceiveForm.date}
                    onChange={e => setMakerReceiveForm({ ...makerReceiveForm, date: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Link to Maker Issue</label>
                  <select
                    value={makerReceiveForm.issueId}
                    onChange={e => {
                      const iId = e.target.value;
                      const issue = data.makerIssues.find(i => i.id === iId);
                      setMakerReceiveForm({
                        ...makerReceiveForm,
                        issueId: iId,
                        makerName: issue?.makerName || makerReceiveForm.makerName,
                        makerType: issue?.makerType || makerReceiveForm.makerType,
                        size: issue?.size || makerReceiveForm.size
                      });
                    }}
                    className="w-full px-3 py-2 border rounded-xl"
                  >
                    <option value="">Direct Entry (No Link)</option>
                    {data.makerIssues.filter(i => i.status !== 'COMPLETED').map(i => (
                      <option key={i.id} value={i.id}>
                        {i.makerName} - {i.cuttingsIssued} pcs ({i.size})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {!makerReceiveForm.issueId && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-gray-700 block mb-1">Maker Name</label>
                    <div className="flex gap-1.5">
                      <select
                        value={makerList.some(m => m.name === makerReceiveForm.makerName) ? makerReceiveForm.makerName : (makerReceiveForm.makerName ? '__CUSTOM__' : '')}
                        onChange={e => {
                          const val = e.target.value;
                          if (val !== '__CUSTOM__') {
                            const m = makerList.find(ml => ml.name === val);
                            setMakerReceiveForm({
                              ...makerReceiveForm,
                              makerName: val,
                              makerType: m?.type || makerReceiveForm.makerType
                            });
                          }
                        }}
                        className="px-2 py-2 border rounded-xl bg-gray-50 text-xs max-w-[120px]"
                      >
                        <option value="">Select Maker</option>
                        {makerList.map(m => (
                          <option key={m.name} value={m.name}>{m.name}</option>
                        ))}
                        <option value="__CUSTOM__">Other / New</option>
                      </select>
                      <input
                        type="text"
                        placeholder="e.g. Farzana"
                        value={makerReceiveForm.makerName}
                        onChange={e => setMakerReceiveForm({ ...makerReceiveForm, makerName: e.target.value })}
                        className="w-full px-3 py-2 border rounded-xl"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="font-bold text-gray-700 block mb-1">Size</label>
                    <select
                      value={makerReceiveForm.size}
                      onChange={e => setMakerReceiveForm({ ...makerReceiveForm, size: e.target.value })}
                      className="w-full px-3 py-2 border rounded-xl"
                    >
                      {data.targets.map(t => (
                        <option key={t.id} value={t.size}>{t.size}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Finished Envelopes Received</label>
                  <input
                    type="number"
                    required
                    placeholder="e.g. 4000"
                    value={makerReceiveForm.finishedEnvelopesReceived}
                    onChange={e => setMakerReceiveForm({ ...makerReceiveForm, finishedEnvelopesReceived: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl font-mono font-bold text-emerald-700"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Damaged / Torn Pcs</label>
                  <input
                    type="number"
                    placeholder="0"
                    value={makerReceiveForm.damagedPieces}
                    onChange={e => setMakerReceiveForm({ ...makerReceiveForm, damagedPieces: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl font-mono text-red-600"
                  />
                </div>
              </div>

              {/* Live Box Packaging Calculation Preview */}
              {(() => {
                const qty = parseInt(makerReceiveForm.finishedEnvelopesReceived) || 0;
                const sz = makerReceiveForm.size;
                const cap = sz === '10x4.5' ? 2000 : 500;
                const autoBoxes = Math.floor(qty / cap);
                const loose = qty % cap;

                return (
                  <div className="bg-blue-50 border border-blue-200 rounded-xl p-3">
                    <span className="text-[11px] font-bold text-blue-900 block mb-1">
                      Box Packing Calculation ({cap} Pcs per Box):
                    </span>
                    <div className="flex items-center gap-3 text-xs">
                      <span className="font-mono font-bold text-blue-800 bg-white px-2 py-0.5 rounded border border-blue-200">
                        📦 {autoBoxes} Full Boxes Packed
                      </span>
                      {loose > 0 && (
                        <span className="text-gray-700">
                          + {loose} loose pieces
                        </span>
                      )}
                    </div>
                  </div>
                );
              })()}

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="payNowCheck"
                  checked={makerReceiveForm.isPaid}
                  onChange={e => setMakerReceiveForm({ ...makerReceiveForm, isPaid: e.target.checked })}
                  className="rounded text-blue-600"
                />
                <label htmlFor="payNowCheck" className="text-xs font-bold text-gray-700">
                  Mark labor amount as paid immediately
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2 border rounded-xl text-gray-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl shadow-xs"
                >
                  Pack in Boxes & Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 10. Record Payment Modal */}
      {activeModal === 'PAYMENT' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-gray-100">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <h3 className="text-base font-black text-gray-900">Record Vendor / Contractor Payment</h3>
              <button onClick={() => setActiveModal(null)} className="text-gray-600 hover:text-gray-700">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handlePaymentSubmit} className="space-y-3.5 mt-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Payment Date</label>
                  <input
                    type="date"
                    required
                    value={paymentForm.date}
                    onChange={e => setPaymentForm({ ...paymentForm, date: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Category</label>
                  <select
                    value={paymentForm.category}
                    onChange={e => setPaymentForm({ ...paymentForm, category: e.target.value as any })}
                    className="w-full px-3 py-2 border rounded-xl font-bold"
                  >
                    <option value="PRINTING">Printing Press</option>
                    <option value="LAMINATION">Lamination Vendor</option>
                    <option value="PAPER_SUPPLIER">Paper Supplier</option>
                    <option value="MAKER">Envelope Maker</option>
                    <option value="CUTTER">Cutting Operator</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="font-bold text-gray-700 block mb-1">Vendor / Person Name</label>
                <div className="flex gap-1.5">
                  <select
                    value={paymentCategoryVendors.some(v => v.name === paymentForm.vendorName) ? paymentForm.vendorName : (paymentForm.vendorName ? '__CUSTOM__' : '')}
                    onChange={e => {
                      const val = e.target.value;
                      if (val !== '__CUSTOM__') {
                        setPaymentForm({ ...paymentForm, vendorName: val });
                      }
                    }}
                    className="px-2 py-2 border rounded-xl bg-gray-50 text-xs max-w-[150px]"
                  >
                    <option value="">Select Payee</option>
                    {paymentCategoryVendors.map(v => (
                      <option key={v.id} value={v.name}>{v.name}</option>
                    ))}
                    <option value="__CUSTOM__">Other / New</option>
                  </select>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Royal Offset Press / Star Paper"
                    value={paymentForm.vendorName}
                    onChange={e => setPaymentForm({ ...paymentForm, vendorName: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Amount (₹)</label>
                  <input
                    type="number"
                    required
                    placeholder="e.g. 50000"
                    value={paymentForm.amount}
                    onChange={e => setPaymentForm({ ...paymentForm, amount: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl font-mono font-black text-emerald-700"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Payment Mode</label>
                  <select
                    value={paymentForm.paymentMode}
                    onChange={e => setPaymentForm({ ...paymentForm, paymentMode: e.target.value as any })}
                    className="w-full px-3 py-2 border rounded-xl"
                  >
                    <option value="BANK_TRANSFER">Bank Transfer / NEFT / RTGS</option>
                    <option value="UPI">UPI / GPay / PhonePe</option>
                    <option value="CASH">Cash</option>
                    <option value="CHEQUE">Cheque</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="font-bold text-gray-700 block mb-1">Reference / UTR / Cheque No</label>
                <input
                  type="text"
                  placeholder="UTR-2024-XXXX"
                  value={paymentForm.referenceNo}
                  onChange={e => setPaymentForm({ ...paymentForm, referenceNo: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl"
                />
              </div>

              <div>
                <label className="font-bold text-gray-700 block mb-1">Notes</label>
                <input
                  type="text"
                  placeholder="Advance payment or bill clearing"
                  value={paymentForm.notes}
                  onChange={e => setPaymentForm({ ...paymentForm, notes: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2 border rounded-xl text-gray-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl shadow-xs"
                >
                  Save Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 11. Add Custom Sheet Layout Modal */}
      {activeModal === 'ADD_SHEET_DEF' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-gray-100">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <h3 className="text-base font-black text-gray-900">Add New Market Paper Sheet Size & Layout</h3>
              <button onClick={() => setActiveModal(null)} className="text-gray-600 hover:text-gray-700">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleAddSheetDefSubmit} className="space-y-3.5 mt-4 text-xs">
              <div>
                <label className="font-bold text-gray-700 block mb-1">Sheet Description Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Sheet Type D (Custom Yield)"
                  value={sheetDefForm.name}
                  onChange={e => setSheetDefForm({ ...sheetDefForm, name: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">GSM</label>
                  <input
                    type="number"
                    value={sheetDefForm.gsm}
                    onChange={e => setSheetDefForm({ ...sheetDefForm, gsm: parseInt(e.target.value) || 120 })}
                    className="w-full px-3 py-2 border rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Paper Color</label>
                  <input
                    type="text"
                    value={sheetDefForm.paperColor}
                    onChange={e => setSheetDefForm({ ...sheetDefForm, paperColor: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
              </div>

              <div className="bg-gray-50 p-3 rounded-xl border border-gray-200 space-y-2">
                <span className="font-bold text-gray-800 block">Yield per Single Parent Sheet:</span>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] text-gray-700 block mb-0.5">Pieces of 10x4.5"</label>
                    <input
                      type="number"
                      value={sheetDefForm.yield10x4_5}
                      onChange={e => setSheetDefForm({ ...sheetDefForm, yield10x4_5: e.target.value })}
                      className="w-full px-2.5 py-1.5 border rounded-lg font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-gray-700 block mb-0.5">Pieces of 14x10"</label>
                    <input
                      type="number"
                      value={sheetDefForm.yield14x10}
                      onChange={e => setSheetDefForm({ ...sheetDefForm, yield14x10: e.target.value })}
                      className="w-full px-2.5 py-1.5 border rounded-lg font-mono font-bold"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Default Cost per Sheet (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={sheetDefForm.defaultCostPerSheet}
                    onChange={e => setSheetDefForm({ ...sheetDefForm, defaultCostPerSheet: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Dimensions / Remark</label>
                  <input
                    type="text"
                    value={sheetDefForm.dimensions}
                    onChange={e => setSheetDefForm({ ...sheetDefForm, dimensions: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2 border rounded-xl text-gray-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl shadow-xs"
                >
                  Save Sheet Definition
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 12. Add Target Modal */}
      {activeModal === 'ADD_TARGET' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-gray-100">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <h3 className="text-base font-black text-gray-900">Add Custom Envelope Size Target</h3>
              <button onClick={() => setActiveModal(null)} className="text-gray-600 hover:text-gray-700">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleAddTargetSubmit} className="space-y-3.5 mt-4 text-xs">
              <div>
                <label className="font-bold text-gray-700 block mb-1">Size (e.g. 11x5, 12x6)</label>
                <input
                  type="text"
                  required
                  placeholder="11x5"
                  value={targetForm.size}
                  onChange={e => setTargetForm({ ...targetForm, size: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Target Quantity (Pcs)</label>
                  <input
                    type="number"
                    required
                    placeholder="1000000"
                    value={targetForm.targetPieces}
                    onChange={e => setTargetForm({ ...targetForm, targetPieces: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Box Packing Capacity (Pcs/Box)</label>
                  <input
                    type="number"
                    required
                    placeholder="1000"
                    value={targetForm.boxCapacity}
                    onChange={e => setTargetForm({ ...targetForm, boxCapacity: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl font-mono font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-gray-700 block mb-1">Default Making Rate / 1000 (₹)</label>
                <input
                  type="number"
                  placeholder="180"
                  value={targetForm.makingRatePer1000}
                  onChange={e => setTargetForm({ ...targetForm, makingRatePer1000: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl font-mono"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2 border rounded-xl text-gray-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl shadow-xs"
                >
                  Save Target Size
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Direct Ready Envelopes Purchase Modal (Outside Buyer Supply) */}
      {activeModal === 'READY_PROCUREMENT' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-gray-100 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div>
                <h3 className="text-base font-black text-gray-900 flex items-center gap-2">
                  <PackageCheck size={18} className="text-amber-600" />
                  Direct Ready Envelopes Procurement (Outside Buyer)
                </h3>
                <span className="text-[11px] text-gray-500">
                  Directly ordered pre-printed & laminated envelopes (No factory box requirement)
                </span>
              </div>
              <button onClick={() => setActiveModal(null)} className="text-gray-400 hover:text-gray-600">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleReadyProcurementSubmit} className="space-y-3.5 mt-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Receipt Date</label>
                  <input
                    type="date"
                    required
                    value={readyProcurementForm.date}
                    onChange={e => setReadyProcurementForm({ ...readyProcurementForm, date: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Envelope Size</label>
                  <select
                    value={readyProcurementForm.size}
                    onChange={e => setReadyProcurementForm({ ...readyProcurementForm, size: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl font-bold text-gray-900"
                  >
                    {data.targets.map(t => (
                      <option key={t.id} value={t.size}>
                        {t.size} (Target: {t.targetPieces.toLocaleString()} pcs)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="font-bold text-gray-700 block mb-1">Buyer / Supplier / Source Name</label>
                <div className="flex gap-1.5">
                  <select
                    value={data.vendors?.some(v => v.name === readyProcurementForm.buyerOrSupplierName) ? readyProcurementForm.buyerOrSupplierName : (readyProcurementForm.buyerOrSupplierName ? '__CUSTOM__' : '')}
                    onChange={e => {
                      const val = e.target.value;
                      if (val !== '__CUSTOM__') {
                        setReadyProcurementForm({ ...readyProcurementForm, buyerOrSupplierName: val });
                      }
                    }}
                    className="px-2 py-2 border rounded-xl bg-gray-50 text-xs max-w-[140px]"
                  >
                    <option value="">Choose Supplier</option>
                    {data.vendors?.map(v => (
                      <option key={v.id} value={v.name}>{v.name}</option>
                    ))}
                    <option value="__CUSTOM__">Other / New</option>
                  </select>
                  <input
                    type="text"
                    required
                    placeholder="e.g. National Printing & Envelope Traders"
                    value={readyProcurementForm.buyerOrSupplierName}
                    onChange={e => setReadyProcurementForm({ ...readyProcurementForm, buyerOrSupplierName: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-gray-700 block mb-1">Ready Envelopes Quantity Received (Pcs)</label>
                <input
                  type="number"
                  required
                  placeholder="e.g. 500000"
                  value={readyProcurementForm.readyPiecesReceived}
                  onChange={e => {
                    const q = e.target.value;
                    const r = readyProcurementForm.costPerPiece;
                    const tot = (parseFloat(q) || 0) * (parseFloat(r) || 0);
                    setReadyProcurementForm({
                      ...readyProcurementForm,
                      readyPiecesReceived: q,
                      totalCost: tot > 0 ? tot.toString() : readyProcurementForm.totalCost
                    });
                  }}
                  className="w-full px-3 py-2 border rounded-xl font-mono font-black text-amber-700 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Cost Per Piece (₹) Optional</label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="e.g. 1.25"
                    value={readyProcurementForm.costPerPiece}
                    onChange={e => {
                      const r = e.target.value;
                      const q = readyProcurementForm.readyPiecesReceived;
                      const tot = (parseFloat(q) || 0) * (parseFloat(r) || 0);
                      setReadyProcurementForm({
                        ...readyProcurementForm,
                        costPerPiece: r,
                        totalCost: tot > 0 ? tot.toString() : ''
                      });
                    }}
                    className="w-full px-3 py-2 border rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Total Bill Cost (₹)</label>
                  <input
                    type="number"
                    placeholder="e.g. 625000"
                    value={readyProcurementForm.totalCost}
                    onChange={e => setReadyProcurementForm({ ...readyProcurementForm, totalCost: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl font-mono font-bold"
                  />
                </div>
              </div>

              {/* Dynamic Box & Target Relief Indicator */}
              {(() => {
                const qty = parseInt(readyProcurementForm.readyPiecesReceived) || 0;
                const target = data.targets.find(t => t.size === readyProcurementForm.size) || data.targets[0];
                const boxCap = target?.boxCapacity || (readyProcurementForm.size === '10x4.5' ? 2000 : 500);
                const boxesSaved = Math.ceil(qty / boxCap);

                return (
                  <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 space-y-1.5">
                    <div className="flex items-center gap-2 text-amber-900 font-bold">
                      <Sparkles size={15} className="text-amber-600" />
                      <span>Automatic Requirements & Box Relief:</span>
                    </div>
                    <p className="text-[11px] text-amber-800 leading-relaxed">
                      These ready envelopes are already printed & finished. They do <strong>NOT</strong> require any factory boxes or raw paper!
                    </p>
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <div className="bg-white p-2 rounded-xl border border-amber-200 text-center">
                        <span className="text-[10px] text-gray-500 block">Factory Boxes Saved</span>
                        <span className="font-mono font-black text-amber-700 text-xs">
                          {boxesSaved.toLocaleString()} Boxes
                        </span>
                        <span className="text-[9px] text-gray-400 block">({boxCap} pcs/box)</span>
                      </div>
                      <div className="bg-white p-2 rounded-xl border border-amber-200 text-center">
                        <span className="text-[10px] text-gray-500 block">Net Factory Target Reduced</span>
                        <span className="font-mono font-black text-emerald-700 text-xs">
                          - {qty.toLocaleString()} pcs
                        </span>
                        <span className="text-[9px] text-gray-400 block">Remaining: {Math.max(0, (target?.targetPieces || 0) - qty).toLocaleString()} pcs</span>
                      </div>
                    </div>
                  </div>
                );
              })()}

              <div>
                <label className="font-bold text-gray-700 block mb-1">Challan / Vehicle / Quality Notes</label>
                <input
                  type="text"
                  placeholder="e.g. Supplied directly in outer master cartons"
                  value={readyProcurementForm.notes}
                  onChange={e => setReadyProcurementForm({ ...readyProcurementForm, notes: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2 border rounded-xl text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl shadow-xs"
                >
                  Save Ready Envelopes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Shift Cuttings to Making Station Modal */}
      {activeModal === 'SHIFT_TO_ERP' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-gray-100 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div>
                <h3 className="text-base font-black text-gray-900 flex items-center gap-2">
                  <ArrowRightLeft size={18} className="text-emerald-600" />
                  Shift Cuttings to Factory Making Station (ERP)
                </h3>
                <span className="text-[11px] text-gray-500">
                  Transfer precision shape cuttings directly into Main Factory Making Station stock
                </span>
              </div>
              <button onClick={() => setActiveModal(null)} className="text-gray-400 hover:text-gray-600">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleShiftToErpSubmit} className="space-y-3.5 mt-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Envelope Size</label>
                  <select
                    value={shiftToErpForm.size}
                    onChange={e => setShiftToErpForm({ ...shiftToErpForm, size: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl font-bold text-gray-900"
                  >
                    {data.targets.map(t => (
                      <option key={t.id} value={t.size}>{t.size}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Cuttings Quantity (Pcs)</label>
                  <input
                    type="number"
                    required
                    placeholder="e.g. 10000"
                    value={shiftToErpForm.quantity}
                    onChange={e => setShiftToErpForm({ ...shiftToErpForm, quantity: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl font-mono font-black text-emerald-700 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-gray-700 block mb-1">Cutting Operator / Source</label>
                <div className="flex gap-1.5">
                  <select
                    value={cutterNames.includes(shiftToErpForm.cutterName) ? shiftToErpForm.cutterName : (shiftToErpForm.cutterName ? '__CUSTOM__' : '')}
                    onChange={e => {
                      const val = e.target.value;
                      if (val !== '__CUSTOM__') {
                        setShiftToErpForm({ ...shiftToErpForm, cutterName: val });
                      }
                    }}
                    className="px-2 py-2 border rounded-xl bg-gray-50 text-xs max-w-[130px]"
                  >
                    <option value="">Select Cutter</option>
                    {cutterNames.map(cn => (
                      <option key={cn} value={cn}>{cn}</option>
                    ))}
                    <option value="__CUSTOM__">Other / New</option>
                  </select>
                  <input
                    type="text"
                    placeholder="e.g. Master Shabbir"
                    value={shiftToErpForm.cutterName}
                    onChange={e => setShiftToErpForm({ ...shiftToErpForm, cutterName: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
              </div>

              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5 space-y-1.5">
                <span className="font-bold text-emerald-900 block flex items-center gap-1.5">
                  <CheckCircle2 size={15} className="text-emerald-600" />
                  ERP Station Sync Details:
                </span>
                <p className="text-[11px] text-emerald-800 leading-relaxed">
                  Creates or updates the <strong>Printing</strong> product line named <strong>{shiftToErpForm.size === '10x4.5' ? '10x4.5 46kg (120 GSM) White Printed Laminated' : shiftToErpForm.size === '14x10' ? '14x10 46kg (120 GSM) White Printed Laminated' : `${shiftToErpForm.size} 46kg (120 GSM) White Printed Laminated`}</strong> in factory inventory.
                  Factory workers & inside/outside makers can immediately issue and make this batch in the Main Making Station!
                </p>
              </div>

              <div>
                <label className="font-bold text-gray-700 block mb-1">Notes / Instructions</label>
                <input
                  type="text"
                  placeholder="e.g. Priority election batch for inside makers"
                  value={shiftToErpForm.notes}
                  onChange={e => setShiftToErpForm({ ...shiftToErpForm, notes: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2 border rounded-xl text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl shadow-xs"
                >
                  Confirm Shift to Making Station
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 13. Printable Gate Pass / Delivery Challan Modal */}
      {activeModal === 'GATE_PASS' && selectedGatePassData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-gray-100 print:p-0 print:border-none print:shadow-none max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 print:hidden">
              <h3 className="text-base font-black text-gray-900">Printable Dispatch Challan</h3>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="px-3 py-1.5 bg-blue-600 text-white text-xs font-bold rounded-lg flex items-center gap-1"
                >
                  <Download size={14} /> Print Now
                </button>
                <button onClick={() => setActiveModal(null)} className="text-gray-600 hover:text-gray-700">
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* Printable Area */}
            <div className="mt-4 p-6 border-2 border-gray-800 rounded-xl space-y-4 text-xs font-sans">
              <div className="text-center border-b-2 border-gray-800 pb-3">
                <h2 className="text-xl font-black uppercase tracking-wider text-gray-900">
                  GATE PASS & MATERIAL OUTWARD CHALLAN
                </h2>
                <p className="text-xs text-gray-700">Factory Gate Pass & Material Outward Challan</p>
                <div className="inline-block bg-gray-900 text-white text-[11px] font-black px-3 py-0.5 rounded mt-1 uppercase">
                  {selectedGatePassData.title}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 text-xs border-b border-gray-300 pb-3">
                <div>
                  <span className="text-gray-700 block">Challan / Pass No:</span>
                  <span className="font-mono font-black text-sm text-gray-900">{selectedGatePassData.challanNo}</span>
                  <span className="text-gray-700 block mt-2">Date:</span>
                  <span className="font-bold text-gray-900">{selectedGatePassData.date}</span>
                </div>
                <div>
                  <span className="text-gray-700 block">Delivered To (Vendor):</span>
                  <span className="font-black text-sm text-gray-900">{selectedGatePassData.vendor}</span>
                  <span className="text-gray-700 block mt-2">Order Specification:</span>
                  <span className="font-bold text-gray-900">Election Mega Order (White 120 GSM)</span>
                </div>
              </div>

              <table className="w-full text-xs text-left border border-gray-300">
                <thead className="bg-gray-100 font-bold border-b border-gray-300">
                  <tr>
                    <th className="p-2">S.No</th>
                    <th className="p-2">Material Description</th>
                    <th className="p-2 text-right">Quantity</th>
                    <th className="p-2 text-right">Unit</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedGatePassData.items.map((it, idx) => (
                    <tr key={idx} className="border-b border-gray-200">
                      <td className="p-2 font-mono">{idx + 1}</td>
                      <td className="p-2 font-bold">{it.desc}</td>
                      <td className="p-2 text-right font-mono font-black">{it.qty.toLocaleString()}</td>
                      <td className="p-2 text-right font-medium">{it.unit}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {selectedGatePassData.notes && (
                <div className="text-xs bg-gray-50 p-2.5 rounded border border-gray-200">
                  <span className="font-bold text-gray-800">Special Instructions: </span>
                  <span className="text-gray-700">{selectedGatePassData.notes}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4 pt-10 text-center text-xs">
                <div>
                  <div className="border-t border-gray-800 pt-1 font-bold">Authorized Signatory / Dispatcher</div>
                </div>
                <div>
                  <div className="border-t border-gray-800 pt-1 font-bold">Receiver's Signature & Stamp</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Entry Modal for Every Single Step */}
      <ElectionEditModal
        editingData={editingData}
        sheetDefs={data.sheetDefs}
        targets={data.targets}
        vendors={data.vendors || []}
        onSave={handleUpdateItem}
        onClose={() => setEditingData(null)}
      />

      {/* Vendors & Rates Directory Modal */}
      {isVendorDirectoryOpen && (
        <ElectionVendorDirectoryModal
          vendors={data.vendors || []}
          targets={data.targets}
          sheetDefs={data.sheetDefs}
          onSaveVendors={handleSaveVendors}
          onSaveTargets={handleSaveTargets}
          onSaveSheetDefs={handleSaveSheetDefs}
          onClose={() => setIsVendorDirectoryOpen(false)}
          initialTab={vendorDirectoryTab}
        />
      )}

      {/* A4-Ready Election Status & Vendor Report Modal */}
      {isPrintReportOpen && (
        <ElectionPrintReportModal
          data={data}
          onClose={() => setIsPrintReportOpen(false)}
        />
      )}
    </div>
  );
};

export default ElectionOrderManager;
