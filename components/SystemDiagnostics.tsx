import React, { useState, useEffect } from 'react';
import { InventoryService } from '../services/inventoryService';
import { getSyncDiagnostics, SyncEvent } from '../services/sanitizationService';
import { 
  Activity, CheckCircle2, AlertTriangle, RefreshCw, Database, 
  ShieldCheck, Server, ArrowDownUp, Clock, HardDrive, FileJson, Check, AlertCircle 
} from 'lucide-react';

export default function SystemDiagnostics() {
  const [diagnostics, setDiagnostics] = useState<{ successfulSyncs: SyncEvent[]; syncErrors: SyncEvent[] }>({
    successfulSyncs: [],
    syncErrors: []
  });
  const [cloudStatus, setCloudStatus] = useState<any>(null);
  const [isAuditing, setIsAuditing] = useState(false);
  const [auditResult, setAuditResult] = useState<{
    totalProductsChecked: number;
    productsSanitized: number;
    collectionsSanitized: number;
  } | null>(null);

  const loadData = () => {
    const diag = InventoryService.getSyncDiagnostics();
    setDiagnostics(diag);
    setCloudStatus(InventoryService.getCloudSyncStatus());
  };

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 3000);
    const onStorage = () => loadData();
    window.addEventListener('storage-update', onStorage);
    return () => {
      clearInterval(interval);
      window.removeEventListener('storage-update', onStorage);
    };
  }, []);

  const handleRunAudit = async () => {
    setIsAuditing(true);
    setAuditResult(null);
    try {
      const result = await InventoryService.auditAndSanitizeAllData();
      setAuditResult(result);
      loadData();
    } catch (err: any) {
      alert('Audit failed: ' + (err?.message || 'Unknown error'));
    } finally {
      setIsAuditing(false);
    }
  };

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    return `${(bytes / 1024).toFixed(2)} KB`;
  };

  const formatTimestamp = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleDateString('en-IN', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      }) + '.' + String(d.getMilliseconds()).padStart(3, '0');
    } catch {
      return iso;
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 animate-in fade-in duration-300">
      {/* Top Header */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-3xl p-6 text-white shadow-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-indigo-400 shadow-inner">
            <Activity size={32} />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-black tracking-tight">System & Data Diagnostics</h1>
              <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span> Live Monitor
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-1 font-medium">
              Tracks synchronization events, payload sizes, error alerts, and enforces 100 / 500 increment business integrity.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={loadData}
            className="px-4 py-2.5 bg-white/10 hover:bg-white/20 border border-white/20 text-white rounded-xl text-xs font-black transition flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw size={14} /> Refresh
          </button>
          <button
            onClick={handleRunAudit}
            disabled={isAuditing}
            className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white rounded-xl text-xs font-black shadow-lg shadow-indigo-600/30 transition flex items-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            <ShieldCheck size={16} />
            {isAuditing ? 'Auditing Database...' : 'Run 100/500 Increment Audit'}
          </button>
        </div>
      </div>

      {/* Audit Banner Notification */}
      {auditResult && (
        <div className="bg-emerald-50 border-2 border-emerald-300 rounded-2xl p-4 text-emerald-900 flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-3">
            <CheckCircle2 size={24} className="text-emerald-600 shrink-0" />
            <div>
              <p className="font-black text-sm">Database Integrity Audit Complete</p>
              <p className="text-xs text-emerald-700 mt-0.5">
                Verified <strong>{auditResult.totalProductsChecked}</strong> products. Aligned <strong>{auditResult.productsSanitized}</strong> irregular items to whole 100/500 multiples across <strong>{auditResult.collectionsSanitized}</strong> collections.
              </p>
            </div>
          </div>
          <button
            onClick={() => setAuditResult(null)}
            className="text-xs font-bold text-emerald-700 hover:text-emerald-950 px-2 py-1"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* KPI Overview Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider block">Sync Engine State</span>
            <span className="text-xl font-black text-slate-800 flex items-center gap-2 mt-1">
              <span className={`w-3 h-3 rounded-full ${cloudStatus?.connected ? 'bg-emerald-500' : 'bg-amber-500'}`}></span>
              {cloudStatus?.connected ? 'Online & Synced' : 'Offline / Cached'}
            </span>
            <span className="text-[11px] text-slate-500 font-bold mt-1 block">
              Pending Queue: {cloudStatus?.pendingWrites || 0} batches
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center text-slate-600">
            <Server size={24} />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider block">Successful Syncs Logged</span>
            <span className="text-2xl font-black font-mono text-emerald-600 mt-1 block">
              {diagnostics.successfulSyncs.length} <span className="text-xs font-medium text-slate-400">/ 10 events</span>
            </span>
            <span className="text-[11px] text-emerald-700 font-bold mt-1 block">
              Rolling window buffer
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
            <CheckCircle2 size={24} />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider block">Sync Errors & Alerts</span>
            <span className={`text-2xl font-black font-mono mt-1 block ${diagnostics.syncErrors.length > 0 ? 'text-rose-600' : 'text-slate-800'}`}>
              {diagnostics.syncErrors.length} <span className="text-xs font-medium text-slate-400">recorded</span>
            </span>
            <span className="text-[11px] text-slate-500 font-bold mt-1 block">
              {diagnostics.syncErrors.length === 0 ? 'Zero active errors' : 'Action recommended'}
            </span>
          </div>
          <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${diagnostics.syncErrors.length > 0 ? 'bg-rose-50 text-rose-600' : 'bg-slate-100 text-slate-500'}`}>
            <AlertTriangle size={24} />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider block">Data Rule Enforcement</span>
            <span className="text-lg font-black text-indigo-700 mt-1 block">
              100 / 500 Multiples
            </span>
            <span className="text-[11px] text-indigo-600 font-bold mt-1 block">
              Whole numbers strictly verified
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600">
            <ShieldCheck size={24} />
          </div>
        </div>
      </div>

      {/* Main Section: Last 10 Successful Synchronization Events */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-slate-50/50">
          <div>
            <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
              <Database size={18} className="text-indigo-600" />
              Last 10 Successful Synchronization Events
            </h2>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              Live audit of committed Firestore payloads, item counts, and byte sizes.
            </p>
          </div>
          <span className="text-xs font-mono font-bold text-slate-500 bg-white border border-slate-200 px-3 py-1 rounded-xl">
            Auto-sanitizer: Active
          </span>
        </div>

        {diagnostics.successfulSyncs.length === 0 ? (
          <div className="p-12 text-center text-slate-400">
            <Server size={40} className="mx-auto mb-3 opacity-30" />
            <p className="font-bold text-sm">No sync events logged in this session yet.</p>
            <p className="text-xs text-slate-400 mt-1">Make an update or run an audit to generate sync events.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100/70 text-slate-600 uppercase font-black tracking-wider text-[10px] border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3.5">#</th>
                  <th className="px-5 py-3.5">Exact Timestamp</th>
                  <th className="px-5 py-3.5">Target Collection</th>
                  <th className="px-5 py-3.5 text-center">Items</th>
                  <th className="px-5 py-3.5 text-right">Payload Size</th>
                  <th className="px-5 py-3.5 text-center">Status</th>
                  <th className="px-5 py-3.5 text-center">Business Logic Rule</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {diagnostics.successfulSyncs.map((evt, idx) => (
                  <tr key={evt.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-5 py-3.5 font-mono font-bold text-slate-400">{idx + 1}</td>
                    <td className="px-5 py-3.5 font-mono font-bold text-slate-800 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <Clock size={13} className="text-slate-400" />
                        <span>{formatTimestamp(evt.timestamp)}</span>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="font-mono font-bold text-indigo-700 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded-md">
                        {evt.collectionKey}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-center font-mono font-bold text-slate-900">
                      {evt.itemCount.toLocaleString()}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono font-black text-slate-800">
                      {formatBytes(evt.payloadSize)}
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-200">
                        <Check size={11} strokeWidth={3} /> SUCCESS
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-800 border border-blue-200">
                        <ShieldCheck size={11} /> 100/500 Multiples Enforced
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Sync Errors & Alerts Section */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div>
            <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
              <AlertTriangle size={18} className="text-amber-500" />
              Synchronization Errors & Warning Logs
            </h2>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              Tracks dropped writes, network disconnections, or schema rejections.
            </p>
          </div>
          <span className={`text-xs font-mono font-black px-3 py-1 rounded-xl ${diagnostics.syncErrors.length === 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
            {diagnostics.syncErrors.length} Errors Logged
          </span>
        </div>

        {diagnostics.syncErrors.length === 0 ? (
          <div className="p-10 text-center text-slate-500">
            <CheckCircle2 size={36} className="mx-auto mb-2 text-emerald-500" />
            <p className="font-black text-sm text-slate-800">No synchronization errors recorded.</p>
            <p className="text-xs text-slate-400 mt-0.5">All transmissions are operating stably with Firestore.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-rose-50/50 text-rose-900 uppercase font-black tracking-wider text-[10px] border-b border-rose-100">
                <tr>
                  <th className="px-5 py-3.5">Exact Timestamp</th>
                  <th className="px-5 py-3.5">Target Collection</th>
                  <th className="px-5 py-3.5">Error Message / Reason</th>
                  <th className="px-5 py-3.5 text-right">Attempted Size</th>
                  <th className="px-5 py-3.5 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rose-50 font-medium text-slate-700">
                {diagnostics.syncErrors.map(err => (
                  <tr key={err.id} className="hover:bg-rose-50/30">
                    <td className="px-5 py-3.5 font-mono font-bold text-slate-800 whitespace-nowrap">
                      {formatTimestamp(err.timestamp)}
                    </td>
                    <td className="px-5 py-3.5 font-mono font-bold text-rose-700">
                      {err.collectionKey}
                    </td>
                    <td className="px-5 py-3.5 text-rose-900 font-bold">
                      {err.errorMessage}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono">
                      {formatBytes(err.payloadSize)}
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-rose-100 text-rose-800 border border-rose-200">
                        FAILED
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
