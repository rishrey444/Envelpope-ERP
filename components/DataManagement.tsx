
import React, { useState } from 'react';
import { InventoryService } from '../services/inventoryService';
import { Download, Upload, AlertTriangle, CheckCircle2, RefreshCw, HardDrive } from 'lucide-react';

const DataManagement: React.FC = () => {
    const [importStatus, setImportStatus] = useState<string | null>(null);

    const handleBackup = () => {
        const dataStr = InventoryService.getBackupData();
        const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
        const exportFileDefaultName = `RR_EnvelopeFlow_Backup_${new Date().toISOString().split('T')[0]}.json`;

        const linkElement = document.createElement('a');
        linkElement.setAttribute('href', dataUri);
        linkElement.setAttribute('download', exportFileDefaultName);
        linkElement.click();
    };

    const handleRestore = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async (e) => {
            const content = e.target?.result as string;
            if (content) {
                const success = await InventoryService.restoreBackupData(content);
                if (success) {
                    setImportStatus('SUCCESS');
                    setTimeout(() => window.location.reload(), 2000);
                } else {
                    setImportStatus('ERROR');
                }
            }
        };
        reader.readAsText(file);
    };

    const handleReset = async () => {
        if (window.confirm("ARE YOU SURE? This will delete ALL data including products, staff, and sales history. This cannot be undone.")) {
            if (window.confirm("Really delete everything?")) {
                await InventoryService.reset();
                window.location.reload();
            }
        }
    };

    return (
        <div className="w-full py-8 flex flex-col items-center justify-center animate-in fade-in duration-500">
            <div className="max-w-2xl w-full bg-white rounded-2xl shadow-xl border border-gray-200 overflow-hidden">
                <div className="p-8 bg-gray-50 border-b border-gray-200 text-center">
                    <div className="w-16 h-16 bg-blue-100 text-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                        <HardDrive size={32} />
                    </div>
                    <h2 className="text-3xl font-black text-gray-900">System Data Management</h2>
                    <p className="text-gray-500 mt-2">Backup your business data regularly to prevent loss.</p>
                </div>

                <div className="p-8 space-y-6">
                    {/* Backup Section */}
                    <div className="p-6 border-2 border-blue-100 bg-blue-50 rounded-xl flex items-center justify-between">
                        <div>
                            <h3 className="text-xl font-bold text-blue-900">Backup Data</h3>
                            <p className="text-sm text-blue-700 mt-1">Download a copy of all inventory, sales, and ledger data.</p>
                        </div>
                        <button 
                            onClick={handleBackup}
                            className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-xl font-bold flex items-center gap-2 shadow-lg transition-transform hover:scale-105"
                        >
                            <Download size={20} /> Download JSON
                        </button>
                    </div>

                    {/* Restore Section */}
                    <div className="p-6 border-2 border-emerald-100 bg-emerald-50 rounded-xl flex items-center justify-between">
                        <div>
                            <h3 className="text-xl font-bold text-emerald-900">Restore Data</h3>
                            <p className="text-sm text-emerald-700 mt-1">Upload a previously saved backup file to restore system state.</p>
                        </div>
                        <label className="bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-3 rounded-xl font-bold flex items-center gap-2 shadow-lg cursor-pointer transition-transform hover:scale-105">
                            <Upload size={20} /> Upload Backup
                            <input type="file" accept=".json" onChange={handleRestore} className="hidden" />
                        </label>
                    </div>

                    {importStatus === 'SUCCESS' && (
                        <div className="p-4 bg-green-100 text-green-800 rounded-xl font-bold text-center flex items-center justify-center gap-2">
                            <CheckCircle2 /> Restore Successful! Reloading...
                        </div>
                    )}
                    {importStatus === 'ERROR' && (
                        <div className="p-4 bg-red-100 text-red-800 rounded-xl font-bold text-center flex items-center justify-center gap-2">
                            <AlertTriangle /> Invalid Backup File.
                        </div>
                    )}

                    {/* Danger Zone */}
                    <div className="pt-8 border-t border-gray-100">
                        <h4 className="text-xs font-bold text-gray-400 uppercase mb-4 text-center">Danger Zone</h4>
                        <button 
                            onClick={handleReset}
                            className="w-full py-4 border-2 border-red-100 text-red-500 font-bold rounded-xl hover:bg-red-50 hover:border-red-200 flex items-center justify-center gap-2 transition-colors"
                        >
                            <RefreshCw size={18} /> Factory Reset System
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default DataManagement;
