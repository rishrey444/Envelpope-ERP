import React, { useState, useEffect } from 'react';
import { 
  ElectionOrderData, 
  ElectionEnvelopeTarget, 
  ElectionPaperSheetDefinition,
  ElectionVendorContact
} from '../types';
import { X, Check } from 'lucide-react';

interface ElectionEditModalProps {
  editingData: {
    collectionKey: keyof ElectionOrderData;
    item: any;
  } | null;
  sheetDefs: ElectionPaperSheetDefinition[];
  targets: ElectionEnvelopeTarget[];
  vendors: ElectionVendorContact[];
  onSave: (collectionKey: keyof ElectionOrderData, id: string, updates: any) => Promise<void>;
  onClose: () => void;
}

export const ElectionEditModal: React.FC<ElectionEditModalProps> = ({
  editingData,
  sheetDefs,
  targets,
  vendors,
  onSave,
  onClose
}) => {
  if (!editingData) return null;

  const { collectionKey, item } = editingData;
  const [formData, setFormData] = useState<any>({ ...item });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setFormData({ ...item });
  }, [editingData]);

  const handleChange = (field: string, value: any) => {
    setFormData((prev: any) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      // Auto-recalculate linked totals if editing sheets or rates
      const updated = { ...formData };
      if (collectionKey === 'paperInwards') {
        const sheets = parseInt(updated.fullSheetsReceived) || 0;
        const rate = parseFloat(updated.ratePerSheet) || 0;
        if (sheets > 0 && rate > 0) {
          updated.totalCost = sheets * rate;
          updated.reams = parseFloat((sheets / 500).toFixed(2));
        }
      } else if (collectionKey === 'printDispatches') {
        const sheets = parseInt(updated.sheetsSent) || 0;
        const rate = parseFloat(updated.ratePer1000Sheets) || 0;
        if (sheets > 0 && rate > 0) {
          updated.totalEstimatedBill = (sheets * rate) / 1000;
        }
      } else if (collectionKey === 'laminationDispatches') {
        const pcs = parseInt(updated.cutPiecesSent) || 0;
        const rate = parseFloat(updated.ratePer1000) || 0;
        if (pcs > 0 && rate > 0) {
          updated.totalEstimatedBill = (pcs * rate) / 1000;
        }
      } else if (collectionKey === 'makerReceives') {
        const qty = parseInt(updated.finishedEnvelopesReceived) || 0;
        const cap = updated.boxCapacityUsed || (updated.size === '10x4.5' ? 2000 : 500);
        updated.boxesPacked = Math.floor(qty / cap);
        updated.loosePieces = qty % cap;
      }

      await onSave(collectionKey, item.id, updated);
      onClose();
    } catch (err) {
      console.error('Failed to update entry:', err);
      alert('Error saving updates');
    } finally {
      setSaving(false);
    }
  };

  const getTitle = () => {
    switch (collectionKey) {
      case 'paperInwards': return 'Edit Paper Stock Inward Entry';
      case 'printDispatches': return 'Edit Printing Dispatch';
      case 'printReceives': return 'Edit Printed Return Log';
      case 'preLamCuttings': return 'Edit Pre-Lamination Cutting';
      case 'laminationDispatches': return 'Edit Lamination Dispatch';
      case 'laminationReceives': return 'Edit Lamination Return';
      case 'finalShapeCuttings': return 'Edit Final Shape Cutting';
      case 'makerIssues': return 'Edit Maker Cuttings Issue';
      case 'makerReceives': return 'Edit Finished Envelopes / Box Packing';
      case 'vendorPayments': return 'Edit Vendor Payment';
      case 'targets': return 'Edit Envelope Size Target';
      case 'sheetDefs': return 'Edit Parent Sheet Layout';
      case 'vendors': return 'Edit Vendor / Maker Contact & Rates';
      case 'readyProcurements': return 'Edit Directly Procured Ready Envelopes';
      default: return 'Edit Entry';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-gray-100 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-gray-100 mb-4">
          <div>
            <h3 className="text-base font-black text-gray-900">{getTitle()}</h3>
            <span className="text-[11px] text-gray-500 font-mono">ID: {item.id}</span>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-700 p-1">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          {/* Date field (present in most logs) */}
          {formData.date !== undefined && (
            <div>
              <label className="font-bold text-gray-700 block mb-1">Date</label>
              <input
                type="date"
                required
                value={formData.date || ''}
                onChange={e => handleChange('date', e.target.value)}
                className="w-full px-3 py-2 border rounded-xl"
              />
            </div>
          )}

          {/* 1. Paper Inwards Fields */}
          {collectionKey === 'paperInwards' && (
            <>
              <div>
                <label className="font-bold text-gray-700 block mb-1">Supplier Name</label>
                <input
                  type="text"
                  required
                  value={formData.supplierName || ''}
                  onChange={e => handleChange('supplierName', e.target.value)}
                  className="w-full px-3 py-2 border rounded-xl"
                />
              </div>

              <div>
                <label className="font-bold text-gray-700 block mb-1">Sheet Size Layout</label>
                <select
                  value={formData.sheetDefId || ''}
                  onChange={e => {
                    const s = sheetDefs.find(sd => sd.id === e.target.value);
                    handleChange('sheetDefId', e.target.value);
                    if (s) handleChange('sheetDefName', s.name);
                  }}
                  className="w-full px-3 py-2 border rounded-xl"
                >
                  {sheetDefs.map(s => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Full Sheets Received</label>
                  <input
                    type="number"
                    required
                    value={formData.fullSheetsReceived || ''}
                    onChange={e => handleChange('fullSheetsReceived', parseInt(e.target.value) || 0)}
                    className="w-full px-3 py-2 border rounded-xl font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Rate per Sheet (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={formData.ratePerSheet || ''}
                    onChange={e => handleChange('ratePerSheet', parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 border rounded-xl font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Total Bill Cost (₹)</label>
                  <input
                    type="number"
                    value={formData.totalCost || ''}
                    onChange={e => handleChange('totalCost', parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 border rounded-xl font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Amount Paid (₹)</label>
                  <input
                    type="number"
                    value={formData.amountPaid || ''}
                    onChange={e => handleChange('amountPaid', parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 border rounded-xl font-mono text-emerald-600 font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-gray-700 block mb-1">Payment Status</label>
                <select
                  value={formData.paymentStatus || 'PENDING'}
                  onChange={e => handleChange('paymentStatus', e.target.value)}
                  className="w-full px-3 py-2 border rounded-xl font-bold"
                >
                  <option value="PAID">PAID</option>
                  <option value="PARTIAL">PARTIAL</option>
                  <option value="PENDING">PENDING</option>
                </select>
              </div>
            </>
          )}

          {/* 2. Print Dispatch Fields */}
          {collectionKey === 'printDispatches' && (
            <>
              <div>
                <label className="font-bold text-gray-700 block mb-1">Printing Press Name</label>
                <input
                  type="text"
                  required
                  value={formData.pressName || ''}
                  onChange={e => handleChange('pressName', e.target.value)}
                  className="w-full px-3 py-2 border rounded-xl"
                />
              </div>

              <div>
                <label className="font-bold text-gray-700 block mb-1">Sheet Size Layout</label>
                <select
                  value={formData.sheetDefId || ''}
                  onChange={e => {
                    const s = sheetDefs.find(sd => sd.id === e.target.value);
                    handleChange('sheetDefId', e.target.value);
                    if (s) handleChange('sheetDefName', s.name);
                  }}
                  className="w-full px-3 py-2 border rounded-xl"
                >
                  {sheetDefs.map(s => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Sheets Sent</label>
                  <input
                    type="number"
                    required
                    value={formData.sheetsSent || ''}
                    onChange={e => handleChange('sheetsSent', parseInt(e.target.value) || 0)}
                    className="w-full px-3 py-2 border rounded-xl font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Print Rate / 1000 (₹)</label>
                  <input
                    type="number"
                    value={formData.ratePer1000Sheets || ''}
                    onChange={e => handleChange('ratePer1000Sheets', parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 border rounded-xl font-mono"
                  />
                </div>
              </div>
            </>
          )}

          {/* 3. Print Receive Fields */}
          {collectionKey === 'printReceives' && (
            <>
              <div>
                <label className="font-bold text-gray-700 block mb-1">Printing Press</label>
                <input
                  type="text"
                  required
                  value={formData.pressName || ''}
                  onChange={e => handleChange('pressName', e.target.value)}
                  className="w-full px-3 py-2 border rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Printed Sheets Received</label>
                  <input
                    type="number"
                    required
                    value={formData.printedSheetsReceived || ''}
                    onChange={e => handleChange('printedSheetsReceived', parseInt(e.target.value) || 0)}
                    className="w-full px-3 py-2 border rounded-xl font-mono font-bold text-emerald-700"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Wastage / Misprints</label>
                  <input
                    type="number"
                    value={formData.wastageSheets || ''}
                    onChange={e => handleChange('wastageSheets', parseInt(e.target.value) || 0)}
                    className="w-full px-3 py-2 border rounded-xl font-mono text-red-600"
                  />
                </div>
              </div>
            </>
          )}

          {/* 4. Pre-Lam Cutting Fields */}
          {collectionKey === 'preLamCuttings' && (
            <>
              <div>
                <label className="font-bold text-gray-700 block mb-1">Cutter Operator Name</label>
                <input
                  type="text"
                  required
                  value={formData.cutterName || ''}
                  onChange={e => handleChange('cutterName', e.target.value)}
                  className="w-full px-3 py-2 border rounded-xl"
                />
              </div>

              <div>
                <label className="font-bold text-gray-700 block mb-1">Printed Sheets Cut</label>
                <input
                  type="number"
                  required
                  value={formData.printedSheetsCut || ''}
                  onChange={e => handleChange('printedSheetsCut', parseInt(e.target.value) || 0)}
                  className="w-full px-3 py-2 border rounded-xl font-mono font-bold"
                />
              </div>
            </>
          )}

          {/* 5. Lamination Dispatch Fields */}
          {collectionKey === 'laminationDispatches' && (
            <>
              <div>
                <label className="font-bold text-gray-700 block mb-1">Lamination Place / Vendor</label>
                <input
                  type="text"
                  required
                  value={formData.laminatorName || ''}
                  onChange={e => handleChange('laminatorName', e.target.value)}
                  className="w-full px-3 py-2 border rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Size</label>
                  <select
                    value={formData.size || ''}
                    onChange={e => handleChange('size', e.target.value)}
                    className="w-full px-3 py-2 border rounded-xl"
                  >
                    {targets.map(t => (
                      <option key={t.id} value={t.size}>{t.size}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Cut Pieces Sent</label>
                  <input
                    type="number"
                    required
                    value={formData.cutPiecesSent || ''}
                    onChange={e => handleChange('cutPiecesSent', parseInt(e.target.value) || 0)}
                    className="w-full px-3 py-2 border rounded-xl font-mono font-bold text-purple-900"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-gray-700 block mb-1">Lamination Rate / 1000 (₹)</label>
                <input
                  type="number"
                  value={formData.ratePer1000 || ''}
                  onChange={e => handleChange('ratePer1000', parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 border rounded-xl font-mono"
                />
              </div>
            </>
          )}

          {/* 6. Lamination Receive Fields */}
          {collectionKey === 'laminationReceives' && (
            <>
              <div>
                <label className="font-bold text-gray-700 block mb-1">Laminator Vendor</label>
                <input
                  type="text"
                  required
                  value={formData.laminatorName || ''}
                  onChange={e => handleChange('laminatorName', e.target.value)}
                  className="w-full px-3 py-2 border rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Laminated Pieces Received</label>
                  <input
                    type="number"
                    required
                    value={formData.laminatedPiecesReceived || ''}
                    onChange={e => handleChange('laminatedPiecesReceived', parseInt(e.target.value) || 0)}
                    className="w-full px-3 py-2 border rounded-xl font-mono font-bold text-emerald-700"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Wastage / Wrinkled</label>
                  <input
                    type="number"
                    value={formData.wastagePieces || ''}
                    onChange={e => handleChange('wastagePieces', parseInt(e.target.value) || 0)}
                    className="w-full px-3 py-2 border rounded-xl font-mono text-red-600"
                  />
                </div>
              </div>
            </>
          )}

          {/* 7. Final Shape Cutting Fields */}
          {collectionKey === 'finalShapeCuttings' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Cutting Man</label>
                  <input
                    type="text"
                    required
                    value={formData.cuttingManName || ''}
                    onChange={e => handleChange('cuttingManName', e.target.value)}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Size</label>
                  <select
                    value={formData.size || ''}
                    onChange={e => handleChange('size', e.target.value)}
                    className="w-full px-3 py-2 border rounded-xl"
                  >
                    {targets.map(t => (
                      <option key={t.id} value={t.size}>{t.size}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Laminated Pieces Cut</label>
                  <input
                    type="number"
                    value={formData.laminatedPiecesCut || ''}
                    onChange={e => handleChange('laminatedPiecesCut', parseInt(e.target.value) || 0)}
                    className="w-full px-3 py-2 border rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Ready Cuttings Produced</label>
                  <input
                    type="number"
                    value={formData.readyCuttingsProduced || ''}
                    onChange={e => handleChange('readyCuttingsProduced', parseInt(e.target.value) || 0)}
                    className="w-full px-3 py-2 border rounded-xl font-mono font-bold text-emerald-700"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-gray-700 block mb-1">Cutting Rate / 1000 (₹)</label>
                <input
                  type="number"
                  value={formData.cuttingRatePer1000 || ''}
                  onChange={e => handleChange('cuttingRatePer1000', parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 border rounded-xl font-mono"
                />
              </div>
            </>
          )}

          {/* 8. Maker Issue Fields */}
          {collectionKey === 'makerIssues' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Maker Name</label>
                  <input
                    type="text"
                    required
                    value={formData.makerName || ''}
                    onChange={e => handleChange('makerName', e.target.value)}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Maker Type</label>
                  <select
                    value={formData.makerType || 'INSIDE'}
                    onChange={e => handleChange('makerType', e.target.value)}
                    className="w-full px-3 py-2 border rounded-xl"
                  >
                    <option value="INSIDE">Inside Factory Staff</option>
                    <option value="OUTSIDE">Outside Job-work Maker</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Size</label>
                  <select
                    value={formData.size || ''}
                    onChange={e => handleChange('size', e.target.value)}
                    className="w-full px-3 py-2 border rounded-xl"
                  >
                    {targets.map(t => (
                      <option key={t.id} value={t.size}>{t.size}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Cuttings Issued</label>
                  <input
                    type="number"
                    required
                    value={formData.cuttingsIssued || ''}
                    onChange={e => handleChange('cuttingsIssued', parseInt(e.target.value) || 0)}
                    className="w-full px-3 py-2 border rounded-xl font-mono font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-gray-700 block mb-1">Making Rate / 1000 (₹)</label>
                <input
                  type="number"
                  value={formData.makingRatePer1000 || ''}
                  onChange={e => handleChange('makingRatePer1000', parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 border rounded-xl font-mono"
                />
              </div>
            </>
          )}

          {/* 9. Maker Receive Fields */}
          {collectionKey === 'makerReceives' && (
            <>
              <div>
                <label className="font-bold text-gray-700 block mb-1">Maker Name</label>
                <input
                  type="text"
                  required
                  value={formData.makerName || ''}
                  onChange={e => handleChange('makerName', e.target.value)}
                  className="w-full px-3 py-2 border rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Finished Envelopes</label>
                  <input
                    type="number"
                    required
                    value={formData.finishedEnvelopesReceived || ''}
                    onChange={e => handleChange('finishedEnvelopesReceived', parseInt(e.target.value) || 0)}
                    className="w-full px-3 py-2 border rounded-xl font-mono font-bold text-emerald-700"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Damaged / Torn Pcs</label>
                  <input
                    type="number"
                    value={formData.damagedPieces || ''}
                    onChange={e => handleChange('damagedPieces', parseInt(e.target.value) || 0)}
                    className="w-full px-3 py-2 border rounded-xl font-mono text-red-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Boxes Packed</label>
                  <input
                    type="number"
                    value={formData.boxesPacked || ''}
                    onChange={e => handleChange('boxesPacked', parseInt(e.target.value) || 0)}
                    className="w-full px-3 py-2 border rounded-xl font-mono font-bold text-blue-900"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Labor Amount (₹)</label>
                  <input
                    type="number"
                    value={formData.laborAmountCalculated || ''}
                    onChange={e => handleChange('laborAmountCalculated', parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 border rounded-xl font-mono"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="editPaidCheck"
                  checked={!!formData.isPaid}
                  onChange={e => handleChange('isPaid', e.target.checked)}
                  className="rounded text-blue-600"
                />
                <label htmlFor="editPaidCheck" className="text-xs font-bold text-gray-700">
                  Labor marked as PAID
                </label>
              </div>
            </>
          )}

          {/* 10. Vendor Payment Fields */}
          {collectionKey === 'vendorPayments' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Category</label>
                  <select
                    value={formData.category || 'PRINTING'}
                    onChange={e => handleChange('category', e.target.value)}
                    className="w-full px-3 py-2 border rounded-xl font-bold"
                  >
                    <option value="PRINTING">Printing Press</option>
                    <option value="LAMINATION">Lamination Vendor</option>
                    <option value="PAPER_SUPPLIER">Paper Supplier</option>
                    <option value="MAKER">Maker Labor</option>
                    <option value="CUTTER">Cutter Labor</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Vendor Name</label>
                  <input
                    type="text"
                    required
                    value={formData.vendorName || ''}
                    onChange={e => handleChange('vendorName', e.target.value)}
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
                    value={formData.amount || ''}
                    onChange={e => handleChange('amount', parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 border rounded-xl font-mono font-bold text-emerald-700"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Payment Mode</label>
                  <select
                    value={formData.paymentMode || 'BANK_TRANSFER'}
                    onChange={e => handleChange('paymentMode', e.target.value)}
                    className="w-full px-3 py-2 border rounded-xl"
                  >
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                    <option value="UPI">UPI</option>
                    <option value="CASH">Cash</option>
                    <option value="CHEQUE">Cheque</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="font-bold text-gray-700 block mb-1">Reference No / UTR</label>
                <input
                  type="text"
                  value={formData.referenceNo || ''}
                  onChange={e => handleChange('referenceNo', e.target.value)}
                  className="w-full px-3 py-2 border rounded-xl"
                />
              </div>
            </>
          )}

          {/* 11. Target Envelope Size Fields */}
          {collectionKey === 'targets' && (
            <>
              <div>
                <label className="font-bold text-gray-700 block mb-1">Envelope Size (Dimensions)</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 10x4.5, 14x10, 9x4"
                  value={formData.size || ''}
                  onChange={e => handleChange('size', e.target.value)}
                  className="w-full px-3 py-2 border rounded-xl font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Target Quantity (Pcs)</label>
                  <input
                    type="number"
                    required
                    value={formData.targetPieces || ''}
                    onChange={e => handleChange('targetPieces', parseInt(e.target.value) || 0)}
                    className="w-full px-3 py-2 border rounded-xl font-mono font-bold text-blue-700"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Box Packing Capacity (Pcs/Box)</label>
                  <input
                    type="number"
                    required
                    value={formData.boxCapacity || ''}
                    onChange={e => handleChange('boxCapacity', parseInt(e.target.value) || 0)}
                    className="w-full px-3 py-2 border rounded-xl font-mono font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-gray-700 block mb-1">Making Rate / 1,000 Pcs (₹)</label>
                <input
                  type="number"
                  step="0.1"
                  value={formData.makingRatePer1000 || ''}
                  onChange={e => handleChange('makingRatePer1000', parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 border rounded-xl font-mono"
                />
              </div>
            </>
          )}

          {/* 12. Sheet Definition Fields */}
          {collectionKey === 'sheetDefs' && (
            <>
              <div>
                <label className="font-bold text-gray-700 block mb-1">Sheet Definition Name</label>
                <input
                  type="text"
                  required
                  value={formData.name || ''}
                  onChange={e => handleChange('name', e.target.value)}
                  className="w-full px-3 py-2 border rounded-xl font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Default Cost / Sheet (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={formData.defaultCostPerSheet || ''}
                    onChange={e => handleChange('defaultCostPerSheet', parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 border rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Paper GSM / Color</label>
                  <input
                    type="text"
                    value={`${formData.gsm || 120} GSM ${formData.paperColor || 'White'}`}
                    disabled
                    className="w-full px-3 py-2 border rounded-xl bg-gray-50 text-gray-500 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-gray-700 block mb-1">Description / Notes</label>
                <input
                  type="text"
                  value={formData.description || ''}
                  onChange={e => handleChange('description', e.target.value)}
                  className="w-full px-3 py-2 border rounded-xl"
                />
              </div>
            </>
          )}

          {/* 13. Vendor Directory Contact & Rate Fields */}
          {collectionKey === 'vendors' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Name</label>
                  <input
                    type="text"
                    required
                    value={formData.name || ''}
                    onChange={e => handleChange('name', e.target.value)}
                    className="w-full px-3 py-2 border rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Category / Role</label>
                  <select
                    value={formData.type || 'PRINTING'}
                    onChange={e => handleChange('type', e.target.value)}
                    className="w-full px-3 py-2 border rounded-xl font-bold"
                  >
                    <option value="PRINTING">Printing Press</option>
                    <option value="LAMINATION">Lamination Vendor</option>
                    <option value="MAKER">Envelope Maker</option>
                    <option value="CUTTER">Cutting Operator</option>
                    <option value="PAPER_SUPPLIER">Paper Supplier</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Phone / Mobile</label>
                  <input
                    type="tel"
                    value={formData.phone || ''}
                    onChange={e => handleChange('phone', e.target.value)}
                    className="w-full px-3 py-2 border rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Default Rate to Pay (₹)</label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="Rate per 1000 pcs/sheets"
                    value={formData.defaultRate || ''}
                    onChange={e => handleChange('defaultRate', parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 border rounded-xl font-mono font-bold text-emerald-700"
                  />
                </div>
              </div>

              {formData.type === 'MAKER' && (
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Maker Type</label>
                  <select
                    value={formData.makerType || 'INSIDE'}
                    onChange={e => handleChange('makerType', e.target.value)}
                    className="w-full px-3 py-2 border rounded-xl"
                  >
                    <option value="INSIDE">Inside Factory Staff</option>
                    <option value="OUTSIDE">Outside Job-work Maker</option>
                  </select>
                </div>
              )}
            </>
          )}

          {/* 14. Directly Procured Ready Envelopes */}
          {collectionKey === 'readyProcurements' && (
            <>
              <div>
                <label className="font-bold text-gray-700 block mb-1">Buyer / Outside Supplier Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Outside Buyer Supply / Partner Press"
                  value={formData.buyerOrSupplierName || ''}
                  onChange={e => handleChange('buyerOrSupplierName', e.target.value)}
                  className="w-full px-3 py-2 border rounded-xl font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Envelope Size</label>
                  <select
                    value={formData.size || ''}
                    onChange={e => handleChange('size', e.target.value)}
                    className="w-full px-3 py-2 border rounded-xl font-bold"
                  >
                    {targets.map(t => (
                      <option key={t.id} value={t.size}>{t.size}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Ready Pieces Received</label>
                  <input
                    type="number"
                    required
                    value={formData.readyPiecesReceived || ''}
                    onChange={e => {
                      const qty = parseInt(e.target.value) || 0;
                      const rate = parseFloat(formData.costPerPiece) || 0;
                      handleChange('readyPiecesReceived', qty);
                      if (rate > 0) handleChange('totalCost', qty * rate);
                    }}
                    className="w-full px-3 py-2 border rounded-xl font-mono font-bold text-emerald-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Rate per Piece (₹) (Optional)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={formData.costPerPiece || ''}
                    onChange={e => {
                      const rate = parseFloat(e.target.value) || 0;
                      const qty = parseInt(formData.readyPiecesReceived) || 0;
                      handleChange('costPerPiece', rate);
                      if (qty > 0) handleChange('totalCost', qty * rate);
                    }}
                    className="w-full px-3 py-2 border rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Total Cost (₹)</label>
                  <input
                    type="number"
                    value={formData.totalCost || ''}
                    onChange={e => handleChange('totalCost', parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 border rounded-xl font-mono font-bold"
                  />
                </div>
              </div>

              <div className="bg-amber-50 p-3 rounded-xl border border-amber-200">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!!formData.requiresBoxes}
                    onChange={e => handleChange('requiresBoxes', e.target.checked)}
                    className="rounded text-amber-600"
                  />
                  <span className="text-xs font-bold text-amber-900">
                    Requires Factory Boxes (Unchecked = Comes with own packing, 0 box deduction)
                  </span>
                </label>
                <p className="text-[11px] text-amber-700 mt-1 pl-6">
                  {formData.requiresBoxes ? 'Will count towards box packing calculation.' : '✅ These ready envelopes do NOT require any factory boxes. Factory box requirement is reduced accordingly.'}
                </p>
              </div>
            </>
          )}

          {/* Common Notes field */}
          {formData.notes !== undefined && (
            <div>
              <label className="font-bold text-gray-700 block mb-1">Notes / Remarks</label>
              <input
                type="text"
                value={formData.notes || ''}
                onChange={e => handleChange('notes', e.target.value)}
                className="w-full px-3 py-2 border rounded-xl"
              />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-4 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 border rounded-xl text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl shadow-xs flex items-center gap-1.5"
            >
              <Check size={16} />
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ElectionEditModal;
