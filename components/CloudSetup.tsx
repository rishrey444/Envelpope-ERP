import React, { useState, useEffect } from 'react';
import { InventoryService } from '../services/inventoryService';
import { Cloud, CheckCircle2, AlertTriangle, Link2, ExternalLink } from 'lucide-react';

const CloudSetup: React.FC = () => {
    const [configJson, setConfigJson] = useState('');
    const [isConnected, setIsConnected] = useState(InventoryService.isCloudEnabled());
    const [error, setError] = useState('');
    const [cloudError, setCloudError] = useState<any>(null);

    // Listen for global sync errors from the service layer
    useEffect(() => {
        const handleError = (e: any) => {
            setCloudError(e.detail);
        };
        const handleStatusChange = () => {
            setIsConnected(InventoryService.isCloudEnabled());
        };

        window.addEventListener('cloud-error', handleError);
        window.addEventListener('cloud-status-change', handleStatusChange);
        
        return () => {
            window.removeEventListener('cloud-error', handleError);
            window.removeEventListener('cloud-status-change', handleStatusChange);
        };
    }, []);

    const handleConnect = async () => {
        try {
            const config = JSON.parse(configJson);
            const success = await InventoryService.enableCloud(config);
            if (success) {
                setIsConnected(true);
                setError('');
            } else {
                setError('Connection failed. Check configuration keys.');
            }
        } catch (e) {
            setError('Invalid JSON format. Please copy exactly from Firebase.');
        }
    };

    return (
        <div className="w-full py-8 flex flex-col items-center justify-center p-4 animate-in fade-in zoom-in duration-300">
            <div className="bg-white max-w-4xl w-full rounded-2xl shadow-xl border border-gray-200 overflow-hidden flex flex-col md:flex-row">
                
                {/* Left: Status & Action */}
                <div className="w-full md:w-1/2 p-8 border-r border-gray-100 flex flex-col">
                    <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mb-6 ${isConnected ? 'bg-green-100 text-green-600' : 'bg-blue-100 text-blue-600'}`}>
                        {isConnected ? <CheckCircle2 size={32} /> : <Cloud size={32} />}
                    </div>
                    
                    <h2 className="text-3xl font-black text-gray-900 mb-2">
                        {isConnected ? 'System is Synced' : 'Sync Devices'}
                    </h2>
                    <p className="text-gray-500 mb-8 leading-relaxed">
                        {isConnected 
                            ? 'Your Office, Factory, and Admin panels are connected in real-time. Any changes made here are instantly reflected everywhere.' 
                            : 'Connect this device to your Google Cloud / Firebase project database.'}
                    </p>

                    {/* ERROR HANDLING BLOCK */}
                    {cloudError && (
                        <div className="mb-6 p-4 bg-red-50 border-l-4 border-red-500 rounded-r-lg animate-pulse">
                            <h3 className="font-bold text-red-700 flex items-center gap-2">
                                <AlertTriangle size={18}/> Connection Error
                            </h3>
                            <p className="text-red-600 text-xs mt-1">{cloudError.message || "Unknown Error"}</p>
                            
                            {/* Specific Fix for 'API Not Used' error */}
                            {(cloudError.message?.includes("Cloud Firestore API has not been used") || cloudError.code === 'permission-denied') && (
                                <div className="mt-4">
                                    <p className="text-xs font-bold text-red-800 mb-2">ACTION REQUIRED: Enable Database</p>
                                    <a 
                                        href="https://console.developers.google.com/apis/api/firestore.googleapis.com/overview?project=gen-lang-client-0277792967"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-2 px-4 py-2 bg-red-600 text-white font-bold rounded-lg text-xs hover:bg-red-700 transition-colors shadow-sm"
                                    >
                                        ENABLE API <ExternalLink size={12}/>
                                    </a>
                                    <p className="text-[10px] mt-2 text-red-500">Click button above, then click "ENABLE" on the Google page. Wait 2 mins and reload app.</p>
                                </div>
                            )}
                        </div>
                    )}

                    {isConnected ? (
                        <div className="mt-auto">
                            <div className="p-4 bg-green-50 rounded-xl border border-green-200 text-green-800 mb-4">
                                <p className="font-bold">✓ Connected via System Config</p>
                                <p className="text-xs mt-1 opacity-75">Your credentials are embedded in the system.</p>
                            </div>
                            <button 
                                onClick={() => window.location.reload()}
                                className="w-full px-6 py-3 bg-white border border-gray-300 rounded-xl font-bold text-gray-600 hover:bg-gray-50"
                            >
                                Reload System
                            </button>
                        </div>
                    ) : (
                        <div className="space-y-4 mt-auto">
                            <div>
                                <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Override Config (Advanced)</label>
                                <textarea 
                                    className="w-full h-32 p-4 border-2 border-gray-200 rounded-xl font-mono text-xs bg-gray-50 focus:border-blue-500 outline-none resize-none"
                                    placeholder='{ "apiKey": "..." }'
                                    value={configJson}
                                    onChange={e => setConfigJson(e.target.value)}
                                />
                            </div>

                            {error && (
                                <div className="p-3 bg-red-50 text-red-600 rounded-lg text-xs font-bold flex items-center gap-2">
                                    <AlertTriangle size={14}/> {error}
                                </div>
                            )}

                            <button 
                                onClick={handleConnect}
                                className="w-full py-4 bg-blue-600 hover:bg-blue-700 text-white font-black rounded-xl shadow-lg flex items-center justify-center gap-2 transition-all"
                            >
                                <Link2 size={20} /> CONNECT MANUALLY
                            </button>
                        </div>
                    )}
                </div>

                {/* Right: Instructions */}
                <div className="w-full md:w-1/2 p-8 bg-gray-50">
                    <h3 className="font-bold text-gray-900 uppercase text-sm mb-6 flex items-center gap-2">
                        <ExternalLink size={16}/> Setup Status
                    </h3>
                    
                    <div className="space-y-6">
                        <div className="flex gap-4 opacity-100">
                            <div className="w-8 h-8 rounded-full bg-green-500 text-white border-2 border-green-500 flex items-center justify-center font-bold shrink-0"><CheckCircle2 size={16}/></div>
                            <div>
                                <h4 className="font-bold text-gray-800">Database Linked</h4>
                                <p className="text-xs text-gray-500 mt-1">
                                    Project <code>gen-lang-client-0277792967</code> is configured.
                                </p>
                            </div>
                        </div>

                        <div className="flex gap-4">
                            <div className="w-8 h-8 rounded-full bg-green-500 text-white border-2 border-green-500 flex items-center justify-center font-bold shrink-0"><CheckCircle2 size={16}/></div>
                            <div>
                                <h4 className="font-bold text-gray-800">Auto-Connect</h4>
                                <p className="text-xs text-gray-500 mt-1">
                                    System will automatically connect on launch. No manual setup required.
                                </p>
                            </div>
                        </div>

                        <div className="flex gap-4">
                            <div className="w-8 h-8 rounded-full bg-white border-2 border-gray-200 flex items-center justify-center font-bold text-gray-500 shrink-0">3</div>
                            <div>
                                <h4 className="font-bold text-gray-800">Sync Active</h4>
                                <p className="text-xs text-gray-500 mt-1">
                                    Data changes in Factory will appear in Office instantly.
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="mt-8 p-4 bg-blue-50 border border-blue-200 rounded-xl">
                        <p className="text-xs text-blue-800 font-medium">
                            <b>Note:</b> If you see connection errors, ensure your Google Cloud project has the <b>Firestore API</b> enabled and security rules allow read/write.
                        </p>
                    </div>
                </div>

            </div>
        </div>
    );
};

export default CloudSetup;