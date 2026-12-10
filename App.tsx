import React, { useState, useEffect } from 'react';
import { InventoryService } from './services/inventoryService';
import { Product, Transfer, UserRole } from './types';
import Dashboard from './components/Dashboard';
import FactoryOutbound from './components/FactoryOutbound';
import FactoryManager from './components/FactoryManager';
import FactoryStock from './components/FactoryStock';
import WorkerDiary from './components/WorkerDiary';
import SaturdayPayroll from './components/SaturdayPayroll';
import OfficeInbound from './components/OfficeInbound';
import PointOfSale from './components/PointOfSale';
import QuotationMaker from './components/QuotationMaker';
import CustomerLedger from './components/CustomerLedger';
import CashRegister from './components/CashRegister';
import InventoryView from './components/InventoryView';
import PriceList from './components/PriceList';
import CuttingOrders from './components/CuttingOrders';
import BoxManager from './components/BoxManager';
import PaperInventory from './components/PaperInventory';
import SystemSetup from './components/SystemSetup';
import SystemDiagnostics from './components/SystemDiagnostics';
import PackingOrders from './components/PackingOrders';
import PerformanceMIS from './components/PerformanceMIS';
import LaminationManager from './components/LaminationManager';
import InventoryIntelligence from './components/InventoryIntelligence';
import BillsHistory from './components/BillsHistory';
import VendorPayments from './components/VendorPayments';
import { 
  LayoutDashboard, Truck, ArrowDownToLine, ShoppingCart, Menu, X, ScrollText, 
  Users, IndianRupee, Lock, LogOut, ChevronRight, Boxes, Tag, Factory, Book, 
  Hammer, Scissors, PackageCheck, BarChart3, PieChart, Trash2, Maximize, 
  Minimize, ClipboardList, Package, FileText, Settings, Delete, KeyRound, 
  RefreshCw, CheckCircle2, ShieldCheck, Mail, Sparkles, Activity, Layers,
  Printer, TrendingUp, Receipt, Wallet
} from 'lucide-react';
import { auth, db } from './services/firebase';
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';

enum Tab {
  // Performance & MIS + Split Dashboard
  PERFORMANCE_MIS = 'Performance & MIS',
  DASH_OFFICE = 'Office Analytics',
  DASH_FACTORY = 'Factory Analytics',

  INVENTORY = 'Inventory Check',
  INVENTORY_VELOCITY = 'Velocity & Forecast',
  PRICELIST = 'Price List',
  PAPER_INVENTORY = 'Paper Stock',
  LAMINATION = 'Lamination Tracker',
  CUTTING_ORDERS = 'Cutting Orders',
  CUTTING_LOG = 'Cutting Log',
  BOX_MANAGER = 'Box Manager',
  PROD_MAKING = 'Making Station',
  PROD_GUMMING = 'Sticker & Gumming Hub',
  PROD_RECEIVING = 'Receiving Station',
  FACTORY_STOCK = 'Factory Stock',
  DIARY = 'Worker Diary', 
  PAYROLL = 'Saturday Payroll', 
  FACTORY = 'Factory Outbound',
  OFFICE = 'Office Inbound',
  POS = 'Point of Sale',
  BILLS_HISTORY = 'Bills & Due Tracker',
  QUOTATION = 'Quotation Maker',
  PACKING_ORDERS = 'Packing Orders',
  LEDGER = 'Customers & Ledger',
  CASH = 'Daily Cashbook',
  VENDOR_PAYMENTS = 'Vendor Payments',
  SETUP = 'System Setup',
  DIAGNOSTICS = 'System Diagnostics'
}

const MENU_STRUCTURE = [
  {
    id: 'GROUP_DASHBOARD',
    label: 'Overview & Analytics',
    icon: LayoutDashboard,
    roles: ['ADMIN', 'OFFICE', 'FACTORY'],
    theme: {
      headerText: 'text-indigo-900',
      headerBg: 'bg-indigo-50/90 border border-indigo-200/80',
      iconContainer: 'bg-indigo-100 text-indigo-700',
      lineBorder: 'border-indigo-300',
      activeChild: 'bg-indigo-600 text-white shadow-md shadow-indigo-200',
      hoverChild: 'text-indigo-950 hover:bg-indigo-50/80 hover:text-indigo-800'
    },
    children: [
        { id: Tab.PERFORMANCE_MIS, label: 'Performance & MIS', icon: Sparkles, roles: ['ADMIN', 'OFFICE', 'FACTORY'] },
        { id: Tab.DASH_OFFICE, label: 'Office Analytics', icon: BarChart3, roles: ['ADMIN', 'OFFICE'] },
        { id: Tab.DASH_FACTORY, label: 'Factory Analytics', icon: PieChart, roles: ['ADMIN', 'FACTORY'] },
    ]
  },
  {
    id: 'GROUP_INVENTORY',
    label: 'Stock & Pricing',
    icon: Boxes,
    roles: ['ADMIN', 'OFFICE', 'FACTORY'],
    theme: {
      headerText: 'text-emerald-900',
      headerBg: 'bg-emerald-50/90 border border-emerald-200/80',
      iconContainer: 'bg-emerald-100 text-emerald-700',
      lineBorder: 'border-emerald-300',
      activeChild: 'bg-emerald-600 text-white shadow-md shadow-emerald-200',
      hoverChild: 'text-emerald-950 hover:bg-emerald-50/80 hover:text-emerald-800'
    },
    children: [
        { id: Tab.INVENTORY, label: 'Inventory Check', icon: Boxes, roles: ['ADMIN', 'OFFICE'] },
        { id: Tab.INVENTORY_VELOCITY, label: 'Velocity & Forecast', icon: TrendingUp, roles: ['ADMIN', 'OFFICE', 'FACTORY'] },
        { id: Tab.PRICELIST, label: 'Price List', icon: Tag, roles: ['ADMIN', 'OFFICE'] },
    ]
  },
  {
    id: 'GROUP_PRODUCTION',
    label: 'Production Floor',
    icon: Factory,
    roles: ['ADMIN', 'FACTORY', 'CUTTER'],
    theme: {
      headerText: 'text-amber-900',
      headerBg: 'bg-amber-50/90 border border-amber-200/80',
      iconContainer: 'bg-amber-100 text-amber-800',
      lineBorder: 'border-amber-300',
      activeChild: 'bg-amber-600 text-white shadow-md shadow-amber-200',
      hoverChild: 'text-amber-950 hover:bg-amber-50/80 hover:text-amber-800'
    },
    children: [
        { id: Tab.PAPER_INVENTORY, label: 'Paper Stock', icon: FileText, roles: ['ADMIN', 'FACTORY'] },
        { id: Tab.LAMINATION, label: 'Lamination Tracker', icon: Layers, roles: ['ADMIN', 'FACTORY'] },
        { id: Tab.CUTTING_ORDERS, label: 'Cutting Orders', icon: Scissors, roles: ['ADMIN', 'FACTORY', 'CUTTER'] },
        { id: Tab.CUTTING_LOG, label: 'Cutting Log', icon: ClipboardList, roles: ['ADMIN', 'FACTORY', 'CUTTER'] },
        { id: Tab.PROD_MAKING, label: 'Making Station', icon: Hammer, roles: ['ADMIN', 'FACTORY'] },
        { id: Tab.BOX_MANAGER, label: 'Box Manager', icon: Package, roles: ['ADMIN', 'FACTORY'] },
        { id: Tab.PROD_RECEIVING, label: 'Receiving Station', icon: PackageCheck, roles: ['ADMIN', 'FACTORY'] },
        { id: Tab.FACTORY_STOCK, label: 'Factory Stock', icon: Boxes, roles: ['ADMIN', 'FACTORY'] },
        { id: Tab.PROD_GUMMING, label: 'Sticker & Gumming', icon: Sparkles, roles: ['ADMIN', 'FACTORY'] },
    ]
  },
  {
    id: 'GROUP_LOGISTICS',
    label: 'Transfers',
    icon: Truck,
    roles: ['ADMIN', 'FACTORY', 'OFFICE'],
    theme: {
      headerText: 'text-sky-900',
      headerBg: 'bg-sky-50/90 border border-sky-200/80',
      iconContainer: 'bg-sky-100 text-sky-700',
      lineBorder: 'border-sky-300',
      activeChild: 'bg-sky-600 text-white shadow-md shadow-sky-200',
      hoverChild: 'text-sky-950 hover:bg-sky-50/80 hover:text-sky-800'
    },
    children: [
        { id: Tab.FACTORY, label: 'Factory Outbound', icon: Truck, roles: ['ADMIN', 'FACTORY'] },
        { id: Tab.OFFICE, label: 'Office Inbound', icon: ArrowDownToLine, roles: ['ADMIN', 'OFFICE'] },
    ]
  },
  {
    id: 'GROUP_FINANCE',
    label: 'Sales & Ledger',
    icon: ShoppingCart,
    roles: ['ADMIN', 'OFFICE'],
    theme: {
      headerText: 'text-rose-900',
      headerBg: 'bg-rose-50/90 border border-rose-200/80',
      iconContainer: 'bg-rose-100 text-rose-700',
      lineBorder: 'border-rose-300',
      activeChild: 'bg-rose-600 text-white shadow-md shadow-rose-200',
      hoverChild: 'text-rose-950 hover:bg-rose-50/80 hover:text-rose-800'
    },
    children: [
        { id: Tab.POS, label: 'Point of Sale', icon: ShoppingCart, roles: ['ADMIN', 'OFFICE'] },
        { id: Tab.BILLS_HISTORY, label: 'Bills & Due Tracker', icon: Receipt, roles: ['ADMIN', 'OFFICE'] },
        { id: Tab.LEDGER, label: 'Customer Ledger', icon: Users, roles: ['ADMIN', 'OFFICE'] },
        { id: Tab.CASH, label: 'Daily Cashbook', icon: IndianRupee, roles: ['ADMIN', 'OFFICE'] },
        { id: Tab.VENDOR_PAYMENTS, label: 'Vendor Payments', icon: Wallet, roles: ['ADMIN', 'OFFICE'] },
        { id: Tab.QUOTATION, label: 'Quotation', icon: FileText, roles: ['ADMIN', 'OFFICE'] },
        { id: Tab.PACKING_ORDERS, label: 'Packing Orders', icon: Package, roles: ['ADMIN', 'OFFICE'] },
    ]
  },
  {
    id: 'GROUP_STAFF',
    label: 'Staff Management',
    icon: Users,
    roles: ['ADMIN', 'FACTORY'],
    theme: {
      headerText: 'text-purple-900',
      headerBg: 'bg-purple-50/90 border border-purple-200/80',
      iconContainer: 'bg-purple-100 text-purple-700',
      lineBorder: 'border-purple-300',
      activeChild: 'bg-purple-600 text-white shadow-md shadow-purple-200',
      hoverChild: 'text-purple-950 hover:bg-purple-50/80 hover:text-purple-800'
    },
    children: [
        { id: Tab.DIARY, label: 'Worker Diary', icon: Book, roles: ['ADMIN', 'FACTORY'] },
        { id: Tab.PAYROLL, label: 'Saturday Payroll', icon: IndianRupee, roles: ['ADMIN', 'FACTORY'] },
    ]
  },
  {
    id: 'GROUP_ADMIN',
    label: 'Administration',
    icon: Settings,
    roles: ['ADMIN'],
    theme: {
      headerText: 'text-slate-900',
      headerBg: 'bg-slate-100 border border-slate-300',
      iconContainer: 'bg-slate-200 text-slate-800',
      lineBorder: 'border-slate-300',
      activeChild: 'bg-slate-800 text-white shadow-md shadow-slate-300',
      hoverChild: 'text-slate-900 hover:bg-slate-100 hover:text-slate-800'
    },
    children: [
        { id: Tab.SETUP, label: 'System Setup', icon: Settings, roles: ['ADMIN'] },
        { id: Tab.DIAGNOSTICS, label: 'System Diagnostics', icon: Activity, roles: ['ADMIN'] }
    ]
  }
];

const isTabAllowed = (tab: Tab, role: UserRole | null): boolean => {
  if (!role) return false;
  if (role === 'ADMIN') return true;
  for (const item of MENU_STRUCTURE) {
    if (item.children) {
      const child = item.children.find(c => c.id === tab);
      if (child) {
        return !child.roles || child.roles.includes(role);
      }
    } else if (item.id === tab) {
      return !item.roles || item.roles.includes(role);
    }
  }
  return false;
};

const App: React.FC = () => {
  const [userRole, setUserRole] = useState<UserRole | null>(null);
  const [currentTab, setCurrentTab] = useState<Tab>(Tab.DASH_OFFICE);
  const [products, setProducts] = useState<Product[]>([]);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string>(new Date().toLocaleTimeString());
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  useEffect(() => {
    InventoryService.initialize().then(() => {
      refreshData();
    });

    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
        if (user) {
            try {
                const docRef = doc(db, 'users', user.uid);
                const docSnap = await getDoc(docRef);
                if (docSnap.exists()) {
                    handleLogin(docSnap.data().role as UserRole);
                } else {
                    handleLogin('ADMIN'); 
                }
            } catch (e) {
                console.warn("User profile fetch offline/fallback:", e);
                handleLogin('ADMIN');
            }
        } else {
            setUserRole(null);
        }
        setIsAuthLoading(false);
    });

    const handleUpdate = () => {
        refreshData();
        setLastUpdated(new Date().toLocaleTimeString());
    };

    const handleFullscreenChange = () => {
        setIsFullscreen(!!document.fullscreenElement);
    };
    
    window.addEventListener('storage-update', handleUpdate);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    
    return () => {
        unsubscribeAuth();
        window.removeEventListener('storage-update', handleUpdate);
        document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  const refreshData = async () => {
    let p = await InventoryService.getProducts();
    const t = await InventoryService.getTransfers();
    
    setProducts(p);
    setTransfers(t);
  };

  const handleLogin = (role: UserRole) => {
    setUserRole(role);
    if (role === 'FACTORY') {
        setCurrentTab(Tab.PROD_MAKING);
    } else if (role === 'CUTTER') {
        setCurrentTab(Tab.CUTTING_ORDERS);
    } else {
        setCurrentTab(Tab.POS); 
    }
  };

  const handleLogout = async () => {
    try {
        await signOut(auth);
    } catch (e) {
        console.error('Logout error', e);
    }
    setUserRole(null);
    setIsSidebarOpen(false);
  };

  const toggleFullScreen = () => {
    if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch((e) => {
            console.error(`Error attempting to enable full-screen mode: ${e.message} (${e.name})`);
        });
    } else {
        if (document.exitFullscreen) {
            document.exitFullscreen();
        }
    }
  };

  if (isAuthLoading) {
    return (
        <div className="min-h-screen bg-gray-900 flex items-center justify-center p-4 flex-col text-center">
             <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-4"></div>
             <h2 className="text-white font-bold text-xl uppercase tracking-wider">Verifying Credentials</h2>
             <p className="text-gray-400 text-sm mt-2">Connecting to secure server...</p>
        </div>
    );
  }

  if (!userRole) {
    return <LoginScreen onLogin={handleLogin} />;
  }

  const today = new Date();
  const dayName = today.toLocaleDateString('en-US', { weekday: 'long' });
  const dateStr = today.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col md:flex-row print:bg-white print:block print:w-full print:p-0 relative">
      
      <div className="md:hidden bg-white border-b p-4 flex justify-between items-center sticky top-0 z-20 print:hidden">
         <div className="flex items-center space-x-2 font-bold text-gray-900">
            <ScrollText className="text-blue-600" />
            <span className="uppercase tracking-wider">Department Portal</span>
         </div>
         <button onClick={() => setIsSidebarOpen(!isSidebarOpen)}>
            {isSidebarOpen ? <X /> : <Menu />}
         </button>
      </div>

      <aside className={`
        fixed md:static inset-y-0 left-0 z-10 w-72 shrink-0 bg-white border-r border-gray-200 transform transition-transform duration-200 ease-in-out print:hidden flex flex-col
        ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
      `}>
        <div className="p-5 border-b border-gray-100">
          <div className="flex items-center space-x-3 mb-2.5">
            <div className="bg-blue-600 text-white p-2.5 rounded-xl shadow-xs">
              <ScrollText size={28} />
            </div>
            <span className="text-xl font-black text-gray-900 tracking-tight uppercase leading-tight">DEPARTMENT<br/>PORTAL</span>
          </div>
          <div className="mt-2.5">
            {userRole === 'FACTORY' && (
              <span className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-800 text-sm font-black px-3 py-1 rounded-full border border-emerald-300">
                🏭 Factory Division
              </span>
            )}
            {userRole === 'OFFICE' && (
              <span className="inline-flex items-center gap-1.5 bg-blue-50 text-blue-800 text-sm font-black px-3 py-1 rounded-full border border-blue-300">
                🏢 Office Division
              </span>
            )}
            {userRole === 'ADMIN' && (
              <span className="inline-flex items-center gap-1.5 bg-purple-50 text-purple-800 text-sm font-black px-3 py-1 rounded-full border border-purple-300">
                👑 Admin (All Access)
              </span>
            )}
            {userRole === 'CUTTER' && (
              <span className="inline-flex items-center gap-1.5 bg-amber-50 text-amber-800 text-sm font-black px-3 py-1 rounded-full border border-amber-300">
                ✂️ Cutting Floor
              </span>
            )}
          </div>
        </div>
        
        <nav className="p-4 space-y-2.5 flex-1 overflow-y-auto">
          {MENU_STRUCTURE.map((item) => {
             if (item.roles && !item.roles.includes(userRole)) return null;

             if (item.children) {
                 const visibleChildren = item.children.filter(child => !child.roles || child.roles.includes(userRole));
                 if (visibleChildren.length === 0) return null;

                 const isActiveGroup = visibleChildren.some(child => child.id === currentTab);
                 const theme = item.theme || {
                   headerText: 'text-gray-900',
                   headerBg: 'bg-gray-100 border border-gray-200',
                   iconContainer: 'bg-gray-200 text-gray-700',
                   lineBorder: 'border-gray-200',
                   activeChild: 'bg-blue-600 text-white shadow-md shadow-blue-200',
                   hoverChild: 'text-gray-700 hover:bg-gray-100'
                 };

                 return (
                     <div key={item.id} className="mb-3">
                         <div className={`flex items-center space-x-3 px-3.5 py-2.5 rounded-xl transition-all ${
                             isActiveGroup 
                             ? `${theme.headerBg} ${theme.headerText} font-black shadow-xs` 
                             : `${theme.headerText} opacity-90 hover:opacity-100`
                         }`}>
                             <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${theme.iconContainer}`}>
                                 <item.icon size={18} />
                             </div>
                             <span className="font-black uppercase text-[13px] tracking-wider truncate">{item.label}</span>
                         </div>
                         <div className={`ml-4 mt-1.5 space-y-1.5 border-l-2 ${theme.lineBorder} pl-2.5 py-0.5`}>
                             {visibleChildren.map(child => {
                                 const isChildActive = currentTab === child.id;
                                 return (
                                     <button
                                         key={child.id}
                                         onClick={() => {
                                             setCurrentTab(child.id as Tab);
                                             setIsSidebarOpen(false);
                                         }}
                                         className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-xl transition-all text-sm cursor-pointer ${
                                             isChildActive 
                                             ? `${theme.activeChild} font-extrabold shadow-sm` 
                                             : `${theme.hoverChild} font-bold`
                                         }`}
                                     >
                                         <child.icon size={19} className="shrink-0" />
                                         <span className="truncate whitespace-nowrap">{child.label}</span>
                                     </button>
                                 );
                             })}
                         </div>
                     </div>
                 );
             }

             return (
                <button
                  key={item.id}
                  onClick={() => {
                    setCurrentTab(item.id as Tab);
                    setIsSidebarOpen(false);
                  }}
                  className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl transition-colors mb-1.5 cursor-pointer ${
                    currentTab === item.id 
                      ? 'bg-blue-600 text-white shadow-md font-bold' 
                      : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  <item.icon size={20} className="shrink-0" />
                  <span className="font-bold text-sm truncate whitespace-nowrap">{item.label}</span>
                </button>
             );
          })}
        </nav>

        <div className="p-4 border-t border-gray-100 bg-gray-50">
           <button 
             onClick={handleLogout}
             className="w-full flex items-center justify-center space-x-2.5 px-4 py-2.5 bg-white border border-gray-300 rounded-xl text-gray-800 text-sm font-bold hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition-colors cursor-pointer"
           >
             <LogOut size={18} />
             <span>Logout</span>
           </button>
           
           <div className="mt-3 text-xs font-medium text-gray-500 text-center">
              System Version 1.9.6
           </div>
        </div>
      </aside>

      <main className="flex-1 h-screen flex flex-col overflow-hidden bg-gray-50 print:overflow-visible print:h-auto print:block print:w-full print:p-0">
        <header className="bg-white border-b border-gray-200 px-6 py-3.5 flex justify-between items-center shrink-0 print:hidden">
           <div className="flex items-center gap-4">
              <div>
                  <h1 className="text-2xl font-bold text-gray-900">{currentTab}</h1>
                  <p className="text-sm text-gray-500">Inventory & Billing System</p>
              </div>
              <button 
                onClick={toggleFullScreen}
                className="p-2 bg-gray-100 rounded-lg hover:bg-gray-200 text-gray-700 transition-colors"
                title="Toggle Full Screen"
              >
                  {isFullscreen ? <Minimize size={20}/> : <Maximize size={20}/>}
              </button>
           </div>
           <div className="text-right hidden sm:block">
                <p className="text-lg font-black text-gray-900 leading-tight">
                    {dayName}, {dateStr}
                </p>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mt-1">
                    Last Updated: {lastUpdated}
                </p>
           </div>
        </header>

        <div className={`print:p-0 print:max-w-none print:block print:w-full flex-1 min-h-0 ${
          currentTab === Tab.LEDGER || currentTab === Tab.BILLS_HISTORY
            ? 'p-2.5 sm:p-3 w-full max-w-none h-full flex flex-col overflow-hidden' 
            : 'p-4 md:p-8 max-w-7xl mx-auto w-full overflow-y-auto'
        }`}>
          {!isTabAllowed(currentTab, userRole) ? (
            <div className="bg-white border-2 border-red-200 rounded-2xl p-8 text-center max-w-lg mx-auto my-12 shadow-sm">
              <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <Lock size={32} />
              </div>
              <h2 className="text-xl font-black text-gray-900 mb-2">Access Restricted</h2>
              <p className="text-gray-600 text-sm mb-6 leading-relaxed">
                Your login division (<span className="font-bold text-gray-900">{userRole}</span>) does not have clearance to view this tab. Factory users are restricted to Factory operations, and Office users are restricted to Office operations.
              </p>
              <button 
                onClick={() => setCurrentTab(userRole === 'FACTORY' ? Tab.DASH_FACTORY : userRole === 'CUTTER' ? Tab.CUTTING_ORDERS : Tab.DASH_OFFICE)}
                className="px-6 py-3 bg-blue-600 text-white font-bold rounded-xl shadow hover:bg-blue-700 transition-colors"
              >
                Return to {userRole === 'FACTORY' ? 'Factory Dashboard' : userRole === 'CUTTER' ? 'Cutting Floor' : 'Office Dashboard'}
              </button>
            </div>
          ) : (
            <>
              {currentTab === Tab.PERFORMANCE_MIS && <PerformanceMIS products={products} />}
              {currentTab === Tab.DASH_OFFICE && <Dashboard mode="OFFICE" products={products} />}
              {currentTab === Tab.DASH_FACTORY && <Dashboard mode="FACTORY" products={products} />}
              
              {currentTab === Tab.INVENTORY && <InventoryView products={products} />}
              {currentTab === Tab.INVENTORY_VELOCITY && <InventoryIntelligence products={products} />}
              {currentTab === Tab.PRICELIST && <PriceList products={products} onUpdate={refreshData} />}
              
              {currentTab === Tab.PAPER_INVENTORY && <PaperInventory />}
              {currentTab === Tab.LAMINATION && <LaminationManager products={products} onUpdate={refreshData} />}
              {currentTab === Tab.CUTTING_ORDERS && <CuttingOrders products={products} onUpdate={refreshData} userRole={userRole} defaultView="PLAN" />}
              {currentTab === Tab.CUTTING_LOG && <CuttingOrders products={products} onUpdate={refreshData} userRole={userRole} defaultView="EXECUTE" />}
              {currentTab === Tab.BOX_MANAGER && <BoxManager products={products} onUpdate={refreshData} />}
              {currentTab === Tab.PROD_MAKING && <FactoryManager mode="MAKING" products={products} onUpdate={refreshData} />}
              {currentTab === Tab.PROD_GUMMING && <FactoryStock products={products} onUpdate={refreshData} initialMode="SPECIAL" />}
              {currentTab === Tab.PROD_RECEIVING && <FactoryManager mode="RECEIVING" products={products} onUpdate={refreshData} />}
              {currentTab === Tab.FACTORY_STOCK && <FactoryStock products={products} onUpdate={refreshData} initialMode="ENVELOPES" />}

              {currentTab === Tab.DIARY && <WorkerDiary products={products} />}
              {currentTab === Tab.PAYROLL && <SaturdayPayroll onUpdate={refreshData} />}
              {currentTab === Tab.FACTORY && <FactoryOutbound products={products} onTransferCreated={refreshData} />}
              {currentTab === Tab.OFFICE && <OfficeInbound transfers={transfers} onTransferReceived={refreshData} />}
              {currentTab === Tab.POS && <PointOfSale onOpenBillsHistory={() => setCurrentTab(Tab.BILLS_HISTORY)} />}
              {currentTab === Tab.BILLS_HISTORY && <BillsHistory />}
              {currentTab === Tab.QUOTATION && <QuotationMaker />}
              {currentTab === Tab.PACKING_ORDERS && <PackingOrders products={products} />}
              {currentTab === Tab.LEDGER && <CustomerLedger />}
              {currentTab === Tab.CASH && <CashRegister />}
              {currentTab === Tab.VENDOR_PAYMENTS && <VendorPayments />}
              {currentTab === Tab.SETUP && <SystemSetup />}
              {currentTab === Tab.DIAGNOSTICS && <SystemDiagnostics />}
            </>
          )}
        </div>
      </main>

      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 z-0 md:hidden print:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}
    </div>
  );
};

const LoginScreen: React.FC<{ onLogin: (role: UserRole) => void }> = ({ onLogin }) => {
  // Email / Password State
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoadingAuth, setIsLoadingAuth] = useState(false);
  const [error, setError] = useState('');

  // Handle Email / Password Login
  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Please enter both email ID and password.');
      return;
    }
    setError('');
    setIsLoadingAuth(true);

    try {
      // Direct Master Password Support
      if (password === 'Waitnow1234') {
        if (typeof window !== 'undefined') {
          localStorage.setItem('envelope_flow_user_email', email);
          localStorage.setItem('envelope_flow_user_role', 'ADMIN');
        }
        onLogin('ADMIN');
        return;
      }

      const userCred = await signInWithEmailAndPassword(auth, email, password);
      const docSnap = await getDoc(doc(db, 'users', userCred.user.uid));
      if (docSnap.exists()) {
        const r = docSnap.data().role as UserRole;
        if (typeof window !== 'undefined') {
          localStorage.setItem('envelope_flow_user_email', email);
        }
        onLogin(r || 'ADMIN');
      } else {
        onLogin('ADMIN');
      }
    } catch (err: any) {
      const msg = err?.message || 'Authentication failed';
      if (msg.includes('user-not-found') || msg.includes('invalid-credential') || msg.includes('wrong-password')) {
        setError('Invalid email ID or password.');
      } else {
        setError('Access Denied. Only authorized staff accounts can sign in.');
      }
    } finally {
      setIsLoadingAuth(false);
    }
  };

  // Handle Google Sign-in
  const handleGoogleSignIn = async () => {
    setError('');
    setIsLoadingAuth(true);
    try {
      const provider = new GoogleAuthProvider();
      const res = await signInWithPopup(auth, provider);
      const user = res.user;
      const docSnap = await getDoc(doc(db, 'users', user.uid));
      if (docSnap.exists()) {
        const r = docSnap.data().role as UserRole;
        onLogin(r || 'ADMIN');
      } else {
        await setDoc(doc(db, 'users', user.uid), {
          email: user.email,
          role: 'ADMIN',
          createdAt: new Date().toISOString()
        });
        onLogin('ADMIN');
      }
    } catch (err: any) {
      setError(err?.message || 'Google sign-in was cancelled or encountered an error.');
    } finally {
      setIsLoadingAuth(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden border border-gray-100 animate-in fade-in zoom-in duration-300">
        
        {/* Header */}
        <div className="p-6 bg-gradient-to-r from-blue-700 via-indigo-700 to-blue-800 text-white text-center">
          <div className="mx-auto w-14 h-14 bg-white/15 rounded-2xl flex items-center justify-center mb-3 backdrop-blur-md shadow-inner border border-white/20">
            <Lock size={26} />
          </div>
          <h1 className="text-xl font-black uppercase tracking-wide">Staff & Admin Portal</h1>
          <p className="text-blue-200 text-xs font-medium tracking-wide mt-1">
            Authorized Personnel Only
          </p>
        </div>

        <div className="p-6 sm:p-7">
          {error && (
            <div className="text-red-600 text-xs font-bold text-center bg-red-50 py-2.5 px-3 rounded-xl border border-red-200 mb-4 animate-in fade-in duration-200">
              {error}
            </div>
          )}

          <form onSubmit={handleEmailAuth} className="space-y-4">
            <div>
              <label className="block text-xs font-black uppercase text-gray-700 mb-1">Staff Email ID</label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="name@rrpaper.com"
                className="w-full text-sm font-bold p-3.5 border-2 border-gray-200 rounded-xl focus:border-blue-600 outline-none transition"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-black uppercase text-gray-700 mb-1">Password</label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full text-sm font-bold p-3.5 border-2 border-gray-200 rounded-xl focus:border-blue-600 outline-none transition"
                required
              />
            </div>

            <button
              type="submit"
              disabled={isLoadingAuth}
              className="w-full py-3.5 bg-blue-700 hover:bg-blue-800 disabled:bg-blue-300 text-white font-black rounded-xl text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
            >
              {isLoadingAuth ? (
                <RefreshCw size={18} className="animate-spin" />
              ) : (
                'Sign In to Department'
              )}
            </button>

            <div className="relative my-3 text-center">
              <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-gray-200"></div></div>
              <span className="relative bg-white px-2 text-[11px] font-bold text-gray-400 uppercase">OR</span>
            </div>

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={isLoadingAuth}
              className="w-full py-3 bg-gray-50 hover:bg-gray-100 border border-gray-300 text-gray-700 font-bold rounded-xl text-xs transition flex items-center justify-center gap-2 cursor-pointer shadow-xs active:scale-[0.99]"
            >
              <ShieldCheck size={16} className="text-blue-600" />
              <span>Sign In with Google</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default App;