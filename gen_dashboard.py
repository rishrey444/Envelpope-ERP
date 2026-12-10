import re

with open('components/Dashboard.tsx', 'r') as f:
    original = f.read()

# We will just write a new Dashboard.tsx by assembling it because we have specific new requirements.
# Wait, let's see how much we can reuse.

new_dashboard = """import React, { useState, useMemo, useEffect } from 'react';
import { Product, Sale, Customer, ProductionEntry, PaperStock } from '../types';
import { 
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
    LabelList, PieChart, Pie, Cell, Legend, AreaChart, Area, LineChart, Line 
} from 'recharts';
import { Package, Building2, Store, Search, Filter, Plus, X, RotateCcw, TrendingUp, Scissors, Hammer, Truck, AlertTriangle } from 'lucide-react';
import { InventoryService } from '../services/inventoryService';

interface DashboardProps {
  products: Product[];
  mode: 'OFFICE' | 'FACTORY';
}

const CATEGORIES = [
  "White Envelope", 
  "Kraft Envelope", 
  "Colour Envelope", 
  "Lamination Envelope", 
  "Clothlined Envelope"
];
const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8', '#82ca9d'];

const Dashboard: React.FC<DashboardProps> = ({ products, mode }) => {
  const [salesData, setSalesData] = useState<Sale[]>([]);
  const [productionLog, setProductionLog] = useState<ProductionEntry[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [staffList, setStaffList] = useState<any[]>([]);
  const [paperStock, setPaperStock] = useState<PaperStock[]>([]);
  
  useEffect(() => {
      if (mode === 'OFFICE') {
          InventoryService.getSales().then(setSalesData);
          InventoryService.getCustomers().then(setCustomers);
      } else {
          InventoryService.getProductionLog().then(setProductionLog);
          InventoryService.getStaff().then(setStaffList);
          InventoryService.getPaperStock().then(setPaperStock);
      }
  }, [mode]);

  // --- OFFICE ANALYTICS ---
  const OfficeDashboard = () => {
      const salesTrend = useMemo(() => {
          const grouped: Record<string, number> = {};
          const sorted = [...salesData].sort((a,b) => new Date(a.date).getTime() - new Date(b.date).getTime());
          sorted.forEach(s => {
              if (s.paymentMode === 'WHOLESALE') return;
              const d = new Date(s.date).toLocaleDateString(undefined, {month:'short', day:'numeric'});
              grouped[d] = (grouped[d] || 0) + s.totalAmount;
          });
          return Object.entries(grouped).map(([date, total]) => ({ date, total }));
      }, [salesData]);

      // Sales by Category
      const salesByCategory = useMemo(() => {
          const grouped: Record<string, number> = {};
          salesData.forEach(s => {
              s.items.forEach(i => {
                  const p = products.find(prod => prod.id === i.productId);
                  if (p) {
                      grouped[p.category] = (grouped[p.category] || 0) + i.quantity;
                  }
              });
          });
          return Object.entries(grouped).map(([name, value]) => ({ name: name.replace(' Envelope', ''), value }));
      }, [salesData, products]);

      const totalRevenue = salesData.reduce((acc, s) => acc + (s.paymentMode !== 'WHOLESALE' ? s.totalAmount : 0), 0);
      const totalOutstanding = customers.reduce((acc, c) => acc + c.currentBalance, 0);

      // Low Stock Products (Office Stock < 5000)
      const lowStockProducts = useMemo(() => {
          return products.filter(p => p.current_stock_office < 5000).sort((a,b) => a.current_stock_office - b.current_stock_office);
      }, [products]);

      const [lowStockCategory, setLowStockCategory] = useState<string>("All");
      const filteredLowStock = lowStockCategory === "All" ? lowStockProducts : lowStockProducts.filter(p => p.category === lowStockCategory);

      const [showLedger, setShowLedger] = useState(false);

      return (
          <div className="flex-1 flex flex-col p-6 overflow-y-auto bg-gray-50/50 space-y-6">
              <div className="flex justify-between items-center">
                  <h2 className="text-3xl font-black text-gray-800 tracking-tight">Office Analytics</h2>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="bg-white p-6 rounded-2xl shadow-sm border border-l-4 border-l-blue-500 border-gray-100 flex items-center justify-between hover:shadow-md transition-shadow">
                      <div>
                          <p className="text-gray-500 font-bold uppercase text-xs tracking-wider mb-1">Total Retail Revenue</p>
                          <h3 className="text-3xl font-black text-gray-900">₹{totalRevenue.toLocaleString()}</h3>
                      </div>
                      <div className="w-12 h-12 rounded-full bg-blue-50 flex items-center justify-center text-blue-600"><TrendingUp size={24}/></div>
                  </div>
                  
                  <div className="bg-white p-6 rounded-2xl shadow-sm border border-l-4 border-l-orange-500 border-gray-100 flex flex-col justify-between hover:shadow-md transition-shadow">
                      <div className="flex items-center justify-between">
                          <div>
                              <p className="text-gray-500 font-bold uppercase text-xs tracking-wider mb-1">Customer Debt</p>
                              <h3 className="text-3xl font-black text-gray-900">₹{totalOutstanding.toLocaleString()}</h3>
                          </div>
                          <div className="w-12 h-12 rounded-full bg-orange-50 flex items-center justify-center text-orange-600"><Store size={24}/></div>
                      </div>
                      <button onClick={() => setShowLedger(!showLedger)} className="text-sm font-bold text-orange-600 mt-4 text-left hover:underline">
                          {showLedger ? 'Hide Ledger' : 'View Ledger →'}
                      </button>
                      {showLedger && (
                          <div className="mt-4 pt-4 border-t border-gray-100 max-h-48 overflow-y-auto">
                              {customers.filter(c => c.currentBalance > 0).map(c => (
                                  <div key={c.id} className="flex justify-between text-sm py-1">
                                      <span className="font-bold text-gray-700">{c.name}</span>
                                      <span className="font-mono font-bold text-orange-600">₹{c.currentBalance.toLocaleString()}</span>
                                  </div>
                              ))}
                              {customers.filter(c => c.currentBalance > 0).length === 0 && <div className="text-gray-400 text-sm">No pending dues.</div>}
                          </div>
                      )}
                  </div>
                  
                  <div className="bg-white p-6 rounded-2xl shadow-sm border border-l-4 border-l-green-500 border-gray-100 flex items-center justify-between hover:shadow-md transition-shadow">
                      <div>
                          <p className="text-gray-500 font-bold uppercase text-xs tracking-wider mb-1">Total Orders</p>
                          <h3 className="text-3xl font-black text-gray-900">{salesData.length}</h3>
                      </div>
                      <div className="w-12 h-12 rounded-full bg-green-50 flex items-center justify-center text-green-600"><Package size={24}/></div>
                  </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Revenue Trend */}
                  <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                      <h4 className="font-bold text-gray-800 mb-6">Revenue Trend (Retail)</h4>
                      <div className="h-72">
                          <ResponsiveContainer width="100%" height="100%">
                              <AreaChart data={salesTrend}>
                                  <defs>
                                      <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                                      </linearGradient>
                                  </defs>
                                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                  <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{fontSize: 12, fill: '#6b7280'}} />
                                  <YAxis axisLine={false} tickLine={false} tick={{fontSize: 12, fill: '#6b7280'}} tickFormatter={(value) => `₹${value/1000}k`} />
                                  <Tooltip contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'}} />
                                  <Area type="monotone" dataKey="total" stroke="#3b82f6" strokeWidth={3} fillOpacity={1} fill="url(#colorTotal)" />
                              </AreaChart>
                          </ResponsiveContainer>
                      </div>
                  </div>

                  {/* Sales by Category */}
                  <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                      <h4 className="font-bold text-gray-800 mb-6">Sales by Envelope Category</h4>
                      <div className="h-72">
                          <ResponsiveContainer width="100%" height="100%">
                              <BarChart data={salesByCategory} layout="vertical">
                                  <CartesianGrid strokeDasharray="3 3" horizontal={false}/>
                                  <XAxis type="number" hide />
                                  <YAxis dataKey="name" type="category" width={100} tick={{fontSize: 12, fontWeight: 'bold'}} />
                                  <Tooltip cursor={{fill: '#f3f4f6'}} />
                                  <Bar dataKey="value" fill="#8b5cf6" radius={[0, 4, 4, 0]}>
                                      <LabelList dataKey="value" position="right" formatter={(val: number) => val.toLocaleString()} />
                                  </Bar>
                              </BarChart>
                          </ResponsiveContainer>
                      </div>
                  </div>
              </div>

              {/* Low Stock Alerts (< 5000) */}
              <div className="bg-white p-6 rounded-2xl shadow-sm border border-red-100 flex flex-col">
                  <div className="flex justify-between items-center mb-6">
                      <h4 className="font-black text-red-600 text-xl flex items-center gap-2"><AlertTriangle size={24}/> Low Stock Alerts (< 5000 pcs)</h4>
                      <div className="flex gap-2 overflow-x-auto">
                          {["All", ...CATEGORIES].map(c => (
                              <button key={c} onClick={() => setLowStockCategory(c)} className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap ${lowStockCategory === c ? 'bg-red-600 text-white' : 'bg-red-50 text-red-600 hover:bg-red-100'}`}>
                                  {c.replace(' Envelope', '')}
                              </button>
                          ))}
                      </div>
                  </div>
                  
                  <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
                      {filteredLowStock.map(p => (
                          <div key={p.id} className="bg-red-50 border-2 border-red-200 rounded-xl p-4 flex flex-col justify-between hover:shadow-md transition-all group">
                              <div>
                                  <div className="font-black text-gray-900 leading-tight">{p.name}</div>
                                  <div className="text-xs font-bold text-red-500 mt-1">{p.category.replace(' Envelope', '')} • {p.size}</div>
                              </div>
                              <div className="mt-4 pt-2 border-t border-red-200/50">
                                  <div className="text-2xl font-black font-mono text-red-600 animate-pulse">{p.current_stock_office.toLocaleString()}</div>
                              </div>
                          </div>
                      ))}
                      {filteredLowStock.length === 0 && (
                          <div className="col-span-full py-10 text-center text-gray-400 font-bold text-xl">All stock is well maintained!</div>
                      )}
                  </div>
              </div>

          </div>
      );
  };

  // --- FACTORY ANALYTICS ---
  const FactoryDashboard = () => {
      const totalCut = products.reduce((acc, p) => acc + p.current_stock_cut, 0);
      const totalWip = products.reduce((acc, p) => acc + p.current_stock_wip, 0);
      const totalFactory = products.reduce((acc, p) => acc + p.current_stock_factory, 0);

      const pipelineData = [
          { name: 'Cut Stock', value: totalCut, fill: '#3b82f6' },
          { name: 'Makers (WIP)', value: totalWip, fill: '#a855f7' },
          { name: 'Ready (Factory)', value: totalFactory, fill: '#10b981' }
      ];

      // Paper Stock Aggregated by Size
      const paperBySize = useMemo(() => {
          const grouped: Record<string, number> = {};
          paperStock.forEach(p => {
              grouped[p.size] = (grouped[p.size] || 0) + p.reams;
          });
          return Object.entries(grouped).map(([size, reams]) => ({ size, reams })).sort((a,b) => b.reams - a.reams);
      }, [paperStock]);

      return (
          <div className="flex-1 flex flex-col p-6 overflow-y-auto bg-gray-50/50 space-y-6">
              <div className="flex justify-between items-center">
                  <h2 className="text-3xl font-black text-gray-800 tracking-tight">Factory Analytics</h2>
              </div>
              
              {/* Pipeline summary */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="bg-white p-6 rounded-xl shadow-sm border border-l-4 border-l-blue-500 border-gray-100">
                      <div className="flex justify-between items-start">
                          <div>
                              <p className="text-gray-500 text-xs font-bold uppercase mb-1">Stage 1: Cutting</p>
                              <h3 className="text-3xl font-black text-gray-900">{totalCut.toLocaleString()}</h3>
                          </div>
                          <Scissors className="text-blue-200" size={32}/>
                      </div>
                  </div>
                  <div className="bg-white p-6 rounded-xl shadow-sm border border-l-4 border-l-purple-500 border-gray-100">
                      <div className="flex justify-between items-start">
                          <div>
                              <p className="text-gray-500 text-xs font-bold uppercase mb-1">Stage 2: Makers (WIP)</p>
                              <h3 className="text-3xl font-black text-gray-900">{totalWip.toLocaleString()}</h3>
                          </div>
                          <Hammer className="text-purple-200" size={32}/>
                      </div>
                  </div>
                  <div className="bg-white p-6 rounded-xl shadow-sm border border-l-4 border-l-emerald-500 border-gray-100">
                      <div className="flex justify-between items-start">
                          <div>
                              <p className="text-gray-500 text-xs font-bold uppercase mb-1">Stage 3: Finished</p>
                              <h3 className="text-3xl font-black text-gray-900">{totalFactory.toLocaleString()}</h3>
                          </div>
                          <Package className="text-emerald-200" size={32}/>
                      </div>
                  </div>
              </div>

              {/* Advanced Analytics Row */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Pipeline Chart */}
                  <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                      <h4 className="font-bold text-gray-800 mb-6">Production Pipeline Visualization</h4>
                      <div className="h-64">
                          <ResponsiveContainer width="100%" height="100%">
                              <BarChart data={pipelineData} layout="vertical" barSize={40}>
                                  <XAxis type="number" hide />
                                  <YAxis type="category" dataKey="name" width={100} tick={{fontWeight: 'bold'}} />
                                  <Tooltip cursor={{fill: 'transparent'}} />
                                  <Bar dataKey="value" radius={[0, 8, 8, 0]}>
                                      {pipelineData.map((entry, index) => (
                                          <Cell key={`cell-${index}`} fill={entry.fill} />
                                      ))}
                                      <LabelList dataKey="value" position="right" style={{fontSize: 12, fontWeight: 'bold'}} formatter={(val: number) => val.toLocaleString()} />
                                  </Bar>
                              </BarChart>
                          </ResponsiveContainer>
                      </div>
                  </div>

                  {/* Paper Stock by Size */}
                  <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 max-h-96 flex flex-col">
                      <h4 className="font-bold text-gray-800 mb-4 flex items-center gap-2"><Boxes size={18}/> Available Paper Stock (By Size)</h4>
                      <div className="flex-1 overflow-y-auto pr-2 space-y-2">
                          {paperBySize.length === 0 ? <p className="text-gray-400 italic">No paper stock available.</p> : 
                            paperBySize.map((item, idx) => (
                              <div key={idx} className="flex justify-between items-center p-3 bg-gray-50 rounded-lg border border-gray-100">
                                  <span className="font-bold text-gray-700">{item.size}</span>
                                  <span className="font-mono text-emerald-600 font-bold text-xl">{item.reams.toLocaleString()} <span className="text-xs text-gray-400">Reams</span></span>
                              </div>
                          ))}
                      </div>
                  </div>
              </div>
          </div>
      );
  };

  return (
      <div className="h-full w-full flex flex-col overflow-hidden">
          {mode === 'OFFICE' ? <OfficeDashboard /> : <FactoryDashboard />}
      </div>
  );
};

export default Dashboard;
"""

with open('components/Dashboard.tsx', 'w') as f:
    f.write(new_dashboard)

