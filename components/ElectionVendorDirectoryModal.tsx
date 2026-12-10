import React, { useState } from 'react';
import { 
  ElectionVendorContact, 
  ElectionEnvelopeTarget, 
  ElectionPaperSheetDefinition 
} from '../types';
import { 
  X, Plus, Trash2, Edit3, Check, Printer, Layers, Users, Boxes, FileText, Phone 
} from 'lucide-react';

interface ElectionVendorDirectoryModalProps {
  vendors: ElectionVendorContact[];
  targets: ElectionEnvelopeTarget[];
  sheetDefs: ElectionPaperSheetDefinition[];
  onSaveVendors: (vendors: ElectionVendorContact[]) => Promise<void>;
  onSaveTargets: (targets: ElectionEnvelopeTarget[]) => Promise<void>;
  onSaveSheetDefs: (sheetDefs: ElectionPaperSheetDefinition[]) => Promise<void>;
  onClose: () => void;
  initialTab?: 'PRESS' | 'LAMINATOR' | 'MAKER' | 'SIZES' | 'SHEETS';
}

export const ElectionVendorDirectoryModal: React.FC<ElectionVendorDirectoryModalProps> = ({
  vendors,
  targets,
  sheetDefs,
  onSaveVendors,
  onSaveTargets,
  onSaveSheetDefs,
  onClose,
  initialTab = 'PRESS'
}) => {
  const [activeTab, setActiveTab] = useState<'PRESS' | 'LAMINATOR' | 'MAKER' | 'SIZES' | 'SHEETS'>(initialTab);

  // Editing state
  const [editingVendorId, setEditingVendorId] = useState<string | null>(null);
  const [vendorForm, setVendorForm] = useState<{
    name: string;
    phone: string;
    defaultRate: string;
    makerType?: 'INSIDE' | 'OUTSIDE';
    notes?: string;
  }>({ name: '', phone: '', defaultRate: '', makerType: 'INSIDE', notes: '' });

  // Size editing state
  const [editingTargetId, setEditingTargetId] = useState<string | null>(null);
  const [targetForm, setTargetForm] = useState<{
    size: string;
    targetPieces: string;
    boxCapacity: string;
    makingRatePer1000: string;
    notes?: string;
  }>({ size: '', targetPieces: '2000000', boxCapacity: '2000', makingRatePer1000: '160', notes: '' });

  // Sheet editing state
  const [editingSheetId, setEditingSheetId] = useState<string | null>(null);
  const [sheetForm, setSheetForm] = useState<{
    name: string;
    yield10x4_5: string;
    yield14x10: string;
    defaultCostPerSheet: string;
    description: string;
  }>({ name: '', yield10x4_5: '4', yield14x10: '1', defaultCostPerSheet: '4.80', description: '' });

  // Vendor Handlers
  const handleStartAddVendor = () => {
    setEditingVendorId('NEW');
    const defaultRate = activeTab === 'PRESS' ? '850' : activeTab === 'LAMINATOR' ? '650' : '160';
    setVendorForm({ name: '', phone: '', defaultRate, makerType: 'INSIDE', notes: '' });
  };

  const handleStartEditVendor = (v: ElectionVendorContact) => {
    setEditingVendorId(v.id);
    setVendorForm({
      name: v.name,
      phone: v.phone || '',
      defaultRate: v.defaultRate ? v.defaultRate.toString() : '',
      makerType: v.makerType || 'INSIDE',
      notes: v.notes || ''
    });
  };

  const handleSaveVendor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendorForm.name.trim()) return alert('Enter name');

    const vType = activeTab === 'PRESS' ? 'PRINTING' : activeTab === 'LAMINATOR' ? 'LAMINATION' : 'MAKER';
    const rate = parseFloat(vendorForm.defaultRate) || 0;

    let updatedList = [...vendors];
    if (editingVendorId === 'NEW') {
      const newV: ElectionVendorContact = {
        id: `V-${Date.now()}`,
        name: vendorForm.name.trim(),
        type: vType,
        phone: vendorForm.phone,
        defaultRate: rate,
        makerType: activeTab === 'MAKER' ? vendorForm.makerType : undefined,
        notes: vendorForm.notes
      };
      updatedList = [newV, ...updatedList];
    } else {
      const idx = updatedList.findIndex(v => v.id === editingVendorId);
      if (idx !== -1) {
        updatedList[idx] = {
          ...updatedList[idx],
          name: vendorForm.name.trim(),
          phone: vendorForm.phone,
          defaultRate: rate,
          makerType: activeTab === 'MAKER' ? vendorForm.makerType : undefined,
          notes: vendorForm.notes
        };
      }
    }

    await onSaveVendors(updatedList);
    setEditingVendorId(null);
  };

  const handleDeleteVendor = async (id: string) => {
    if (!confirm('Are you sure you want to delete this vendor?')) return;
    const updated = vendors.filter(v => v.id !== id);
    await onSaveVendors(updated);
  };

  // Target Handlers
  const handleStartAddTarget = () => {
    setEditingTargetId('NEW');
    setTargetForm({ size: '', targetPieces: '1000000', boxCapacity: '1000', makingRatePer1000: '160', notes: '' });
  };

  const handleStartEditTarget = (t: ElectionEnvelopeTarget) => {
    setEditingTargetId(t.id);
    setTargetForm({
      size: t.size,
      targetPieces: t.targetPieces.toString(),
      boxCapacity: t.boxCapacity.toString(),
      makingRatePer1000: t.makingRatePer1000 ? t.makingRatePer1000.toString() : '160',
      notes: t.notes || ''
    });
  };

  const handleSaveTarget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetForm.size.trim()) return alert('Enter size');

    let updated = [...targets];
    if (editingTargetId === 'NEW') {
      const newT: ElectionEnvelopeTarget = {
        id: `TARGET-${Date.now()}`,
        size: targetForm.size.trim(),
        targetPieces: parseInt(targetForm.targetPieces) || 1000000,
        boxCapacity: parseInt(targetForm.boxCapacity) || 1000,
        makingRatePer1000: parseFloat(targetForm.makingRatePer1000) || 160,
        notes: targetForm.notes
      };
      updated = [...updated, newT];
    } else {
      const idx = updated.findIndex(t => t.id === editingTargetId);
      if (idx !== -1) {
        updated[idx] = {
          ...updated[idx],
          size: targetForm.size.trim(),
          targetPieces: parseInt(targetForm.targetPieces) || updated[idx].targetPieces,
          boxCapacity: parseInt(targetForm.boxCapacity) || updated[idx].boxCapacity,
          makingRatePer1000: parseFloat(targetForm.makingRatePer1000) || 160,
          notes: targetForm.notes
        };
      }
    }

    await onSaveTargets(updated);
    setEditingTargetId(null);
  };

  const handleDeleteTarget = async (id: string) => {
    if (!confirm('Delete this envelope size target?')) return;
    const updated = targets.filter(t => t.id !== id);
    await onSaveTargets(updated);
  };

  // Sheet Definition Handlers
  const handleStartAddSheet = () => {
    setEditingSheetId('NEW');
    setSheetForm({ name: '', yield10x4_5: '4', yield14x10: '1', defaultCostPerSheet: '4.80', description: '' });
  };

  const handleStartEditSheet = (s: ElectionPaperSheetDefinition) => {
    setEditingSheetId(s.id);
    const y1 = s.yields.find(y => y.size.includes('10x4.5'))?.piecesPerSheet || 0;
    const y2 = s.yields.find(y => y.size.includes('14x10'))?.piecesPerSheet || 0;
    setSheetForm({
      name: s.name,
      yield10x4_5: y1.toString(),
      yield14x10: y2.toString(),
      defaultCostPerSheet: s.defaultCostPerSheet?.toString() || '4.50',
      description: s.description || ''
    });
  };

  const handleSaveSheet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sheetForm.name.trim()) return alert('Enter sheet name');

    let updated = [...sheetDefs];
    const yields = [
      { size: '10x4.5', piecesPerSheet: parseInt(sheetForm.yield10x4_5) || 0 },
      { size: '14x10', piecesPerSheet: parseInt(sheetForm.yield14x10) || 0 }
    ];

    if (editingSheetId === 'NEW') {
      const newS: ElectionPaperSheetDefinition = {
        id: `SHEET-${Date.now()}`,
        name: sheetForm.name.trim(),
        gsm: 120,
        paperColor: 'White',
        yields,
        defaultCostPerSheet: parseFloat(sheetForm.defaultCostPerSheet) || 4.5,
        description: sheetForm.description
      };
      updated = [...updated, newS];
    } else {
      const idx = updated.findIndex(s => s.id === editingSheetId);
      if (idx !== -1) {
        updated[idx] = {
          ...updated[idx],
          name: sheetForm.name.trim(),
          yields,
          defaultCostPerSheet: parseFloat(sheetForm.defaultCostPerSheet) || updated[idx].defaultCostPerSheet,
          description: sheetForm.description
        };
      }
    }

    await onSaveSheetDefs(updated);
    setEditingSheetId(null);
  };

  const handleDeleteSheet = async (id: string) => {
    if (!confirm('Delete this parent sheet definition?')) return;
    const updated = sheetDefs.filter(s => s.id !== id);
    await onSaveSheetDefs(updated);
  };

  const currentVendors = vendors.filter(v => {
    if (activeTab === 'PRESS') return v.type === 'PRINTING';
    if (activeTab === 'LAMINATOR') return v.type === 'LAMINATION';
    if (activeTab === 'MAKER') return v.type === 'MAKER';
    return false;
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-gray-100 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-gray-100 mb-4">
          <div>
            <h3 className="text-base font-black text-gray-900">Manage Rates, Vendors & Product Sizes</h3>
            <p className="text-xs text-gray-500">Configure printing presses, laminators, makers, envelope sizes and rates</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-700 p-1">
            <X size={20} />
          </button>
        </div>

        {/* Tab selection */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-gray-100 pb-3 mb-4">
          {[
            { id: 'PRESS', label: '🖨️ Printing Presses', icon: Printer },
            { id: 'LAMINATOR', label: '📜 Laminators', icon: Layers },
            { id: 'MAKER', label: '👥 Makers', icon: Users },
            { id: 'SIZES', label: '📦 Envelope Sizes', icon: Boxes },
            { id: 'SHEETS', label: '📄 Paper Layouts', icon: FileText }
          ].map(t => (
            <button
              key={t.id}
              onClick={() => {
                setActiveTab(t.id as any);
                setEditingVendorId(null);
                setEditingTargetId(null);
                setEditingSheetId(null);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                activeTab === t.id
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Content for Vendor Tabs (Press, Laminator, Maker) */}
        {(activeTab === 'PRESS' || activeTab === 'LAMINATOR' || activeTab === 'MAKER') && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                {activeTab === 'PRESS' ? 'Printing Press Units' : activeTab === 'LAMINATOR' ? 'Lamination Places' : 'Envelope Makers'}
              </span>
              <button
                onClick={handleStartAddVendor}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5"
              >
                <Plus size={14} /> Add {activeTab === 'PRESS' ? 'Press' : activeTab === 'LAMINATOR' ? 'Laminator' : 'Maker'}
              </button>
            </div>

            {/* Vendor Add/Edit Inline Form */}
            {editingVendorId && (
              <form onSubmit={handleSaveVendor} className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs space-y-3">
                <div className="font-bold text-gray-900">
                  {editingVendorId === 'NEW' ? 'Add New' : 'Edit'} {activeTab === 'PRESS' ? 'Printing Press' : activeTab === 'LAMINATOR' ? 'Laminator' : 'Maker'}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-gray-700 block mb-1">Name</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Royal Offset"
                      value={vendorForm.name}
                      onChange={e => setVendorForm({ ...vendorForm, name: e.target.value })}
                      className="w-full px-3 py-2 border rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-gray-700 block mb-1">Contact Phone</label>
                    <input
                      type="text"
                      placeholder="e.g. 9876543210"
                      value={vendorForm.phone}
                      onChange={e => setVendorForm({ ...vendorForm, phone: e.target.value })}
                      className="w-full px-3 py-2 border rounded-xl"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-gray-700 block mb-1">
                      {activeTab === 'PRESS' ? 'Print Rate / 1000 Sheets (₹)' : activeTab === 'LAMINATOR' ? 'Lamination Rate / 1000 Pcs (₹)' : 'Making Rate / 1000 Pcs (₹)'}
                    </label>
                    <input
                      type="number"
                      required
                      placeholder="850"
                      value={vendorForm.defaultRate}
                      onChange={e => setVendorForm({ ...vendorForm, defaultRate: e.target.value })}
                      className="w-full px-3 py-2 border rounded-xl font-mono font-bold"
                    />
                  </div>
                  {activeTab === 'MAKER' && (
                    <div>
                      <label className="font-bold text-gray-700 block mb-1">Maker Division</label>
                      <select
                        value={vendorForm.makerType || 'INSIDE'}
                        onChange={e => setVendorForm({ ...vendorForm, makerType: e.target.value as any })}
                        className="w-full px-3 py-2 border rounded-xl font-bold"
                      >
                        <option value="INSIDE">Inside Factory Staff</option>
                        <option value="OUTSIDE">Outside Job-Work Maker</option>
                      </select>
                    </div>
                  )}
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setEditingVendorId(null)}
                    className="px-3 py-1.5 border rounded-xl text-gray-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl shadow-xs"
                  >
                    Save
                  </button>
                </div>
              </form>
            )}

            {/* List */}
            <div className="divide-y divide-gray-100 border border-gray-100 rounded-2xl overflow-hidden">
              {currentVendors.length === 0 ? (
                <div className="p-6 text-center text-xs text-gray-500">
                  No records yet. Click Add to create one.
                </div>
              ) : (
                currentVendors.map(v => (
                  <div key={v.id} className="p-3.5 flex items-center justify-between hover:bg-gray-50 text-xs">
                    <div>
                      <div className="font-bold text-gray-900 flex items-center gap-2">
                        <span>{v.name}</span>
                        {v.makerType && (
                          <span className={`text-[10px] px-2 py-0.2 rounded ${
                            v.makerType === 'INSIDE' ? 'bg-blue-100 text-blue-800' : 'bg-amber-100 text-amber-800'
                          }`}>
                            {v.makerType}
                          </span>
                        )}
                      </div>
                      <div className="text-gray-500 text-[11px] flex items-center gap-3 mt-0.5">
                        {v.phone && <span>📞 {v.phone}</span>}
                        <span className="font-mono font-bold text-blue-700">
                          Rate: ₹{v.defaultRate || '-'}/1000
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleStartEditVendor(v)}
                        className="p-1.5 text-gray-500 hover:text-blue-600 transition-colors"
                        title="Edit Details & Rate"
                      >
                        <Edit3 size={15} />
                      </button>
                      <button
                        onClick={() => handleDeleteVendor(v.id)}
                        className="p-1.5 text-gray-400 hover:text-red-600 transition-colors"
                        title="Delete"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Content for Sizes Tab */}
        {activeTab === 'SIZES' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                Target Envelope Sizes & Packing Rules
              </span>
              <button
                onClick={handleStartAddTarget}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5"
              >
                <Plus size={14} /> Add Envelope Size
              </button>
            </div>

            {editingTargetId && (
              <form onSubmit={handleSaveTarget} className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs space-y-3">
                <div className="font-bold text-gray-900">
                  {editingTargetId === 'NEW' ? 'Add' : 'Edit'} Envelope Size Target
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-gray-700 block mb-1">Size Name (e.g. 10x4.5, 14x10)</label>
                    <input
                      type="text"
                      required
                      value={targetForm.size}
                      onChange={e => setTargetForm({ ...targetForm, size: e.target.value })}
                      className="w-full px-3 py-2 border rounded-xl font-bold"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-gray-700 block mb-1">Target Pieces</label>
                    <input
                      type="number"
                      required
                      value={targetForm.targetPieces}
                      onChange={e => setTargetForm({ ...targetForm, targetPieces: e.target.value })}
                      className="w-full px-3 py-2 border rounded-xl font-mono font-bold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-gray-700 block mb-1">Box Packing Capacity (Pcs/Box)</label>
                    <input
                      type="number"
                      required
                      value={targetForm.boxCapacity}
                      onChange={e => setTargetForm({ ...targetForm, boxCapacity: e.target.value })}
                      className="w-full px-3 py-2 border rounded-xl font-mono"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-gray-700 block mb-1">Default Making Rate / 1000 (₹)</label>
                    <input
                      type="number"
                      value={targetForm.makingRatePer1000}
                      onChange={e => setTargetForm({ ...targetForm, makingRatePer1000: e.target.value })}
                      className="w-full px-3 py-2 border rounded-xl font-mono"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setEditingTargetId(null)}
                    className="px-3 py-1.5 border rounded-xl text-gray-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl shadow-xs"
                  >
                    Save Size
                  </button>
                </div>
              </form>
            )}

            <div className="divide-y divide-gray-100 border border-gray-100 rounded-2xl overflow-hidden">
              {targets.map(t => (
                <div key={t.id} className="p-3.5 flex items-center justify-between hover:bg-gray-50 text-xs">
                  <div>
                    <span className="font-black text-sm text-gray-900">{t.size}</span>
                    <div className="text-gray-500 text-[11px] flex items-center gap-3 mt-1 font-mono">
                      <span>Target: {t.targetPieces.toLocaleString()} pcs</span>
                      <span className="text-blue-700 font-bold">📦 {t.boxCapacity} pcs/box</span>
                      <span>Rate: ₹{t.makingRatePer1000 || 160}/1000</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleStartEditTarget(t)}
                      className="p-1.5 text-gray-500 hover:text-blue-600"
                      title="Edit Size & Box Capacity"
                    >
                      <Edit3 size={15} />
                    </button>
                    <button
                      onClick={() => handleDeleteTarget(t.id)}
                      className="p-1.5 text-gray-400 hover:text-red-600"
                      title="Delete"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Content for Sheets Tab */}
        {activeTab === 'SHEETS' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                Parent Sheet Layouts & Print Yields
              </span>
              <button
                onClick={handleStartAddSheet}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5"
              >
                <Plus size={14} /> Add Sheet Layout
              </button>
            </div>

            {editingSheetId && (
              <form onSubmit={handleSaveSheet} className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs space-y-3">
                <div className="font-bold text-gray-900">
                  {editingSheetId === 'NEW' ? 'Add' : 'Edit'} Parent Sheet Layout
                </div>
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Layout Name</label>
                  <input
                    type="text"
                    required
                    value={sheetForm.name}
                    onChange={e => setSheetForm({ ...sheetForm, name: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-gray-700 block mb-1">Yield 10x4.5" (pcs/sheet)</label>
                    <input
                      type="number"
                      required
                      value={sheetForm.yield10x4_5}
                      onChange={e => setSheetForm({ ...sheetForm, yield10x4_5: e.target.value })}
                      className="w-full px-3 py-2 border rounded-xl font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-gray-700 block mb-1">Yield 14x10" (pcs/sheet)</label>
                    <input
                      type="number"
                      required
                      value={sheetForm.yield14x10}
                      onChange={e => setSheetForm({ ...sheetForm, yield14x10: e.target.value })}
                      className="w-full px-3 py-2 border rounded-xl font-mono font-bold"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-bold text-gray-700 block mb-1">Default Paper Cost (₹/sheet)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={sheetForm.defaultCostPerSheet}
                    onChange={e => setSheetForm({ ...sheetForm, defaultCostPerSheet: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl font-mono"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setEditingSheetId(null)}
                    className="px-3 py-1.5 border rounded-xl text-gray-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl shadow-xs"
                  >
                    Save Layout
                  </button>
                </div>
              </form>
            )}

            <div className="divide-y divide-gray-100 border border-gray-100 rounded-2xl overflow-hidden">
              {sheetDefs.map(s => (
                <div key={s.id} className="p-3.5 flex items-center justify-between hover:bg-gray-50 text-xs">
                  <div>
                    <span className="font-bold text-gray-900">{s.name}</span>
                    <div className="text-gray-500 text-[11px] flex flex-wrap items-center gap-3 mt-1">
                      {s.yields.map(y => (
                        <span key={y.size} className="bg-gray-100 px-1.5 py-0.5 rounded font-mono font-bold text-gray-800">
                          {y.size}: {y.piecesPerSheet} pcs
                        </span>
                      ))}
                      <span className="font-mono text-emerald-700 font-bold">₹{s.defaultCostPerSheet}/sheet</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleStartEditSheet(s)}
                      className="p-1.5 text-gray-500 hover:text-blue-600"
                      title="Edit Sheet & Yields"
                    >
                      <Edit3 size={15} />
                    </button>
                    <button
                      onClick={() => handleDeleteSheet(s.id)}
                      className="p-1.5 text-gray-400 hover:text-red-600"
                      title="Delete"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ElectionVendorDirectoryModal;
