import React, { useState, useEffect } from 'react';
import { 
  LayoutDashboard, Package, ChefHat, BarChart3, Scan, LogOut, Loader2 
} from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './services/db'; 
import { fixInventoryExpiry, getLocalAiRecipe } from './services/localAi'; 
import { NotificationService } from './services/NotificationService';
import { InventoryItem, DietPreference } from './types';

import Dashboard from './components/Dashboard';
import Inventory from './components/Inventory';
import Recipes from './components/Recipes';
import OCRScanner from './components/OCRScanner';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isDbReady, setIsDbReady] = useState(false);
  const [auth, setAuth] = useState({ isAuthenticated: false });

  // 1. REACTIVE DATA: Dexie monitoring
  const inventory = useLiveQuery(async () => {
    const data = await db.inventory.toArray();
    setIsDbReady(true);
    return data;
  }) || [];
  
  const wasteHistory = useLiveQuery(() => db.wasteHistory.toArray()) || [];
  const mealPlan = useLiveQuery(() => db.mealPlan.toArray()) || [];

  // 2. OPTIMIZED BOOT: UI first, then AI services
  useEffect(() => {
    if (!auth.isAuthenticated) return;
    const timer = setTimeout(() => {
      NotificationService.requestPermission();
      NotificationService.checkAndNotify();
    }, 3000); 
    return () => clearTimeout(timer);
  }, [auth.isAuthenticated]);

  // 3. INTERNAL HANDLERS: Scoped inside the component
  const handleAddItem = async (item: Omit<InventoryItem, 'id'>) => {
    await db.inventory.add({ ...item, id: Math.random().toString(36).substring(7) });
  };

  const handleRemoveItem = async (id: string, wasWasted: boolean) => {
    const item = await db.inventory.get(id);
    
    if (wasWasted && item) {
      await db.wasteHistory.add({
        id: Math.random().toString(36).substring(7),
        itemName: item.name,
        date: new Date().toISOString().split('T')[0],
        quantity: item.quantity,
        category: item.category
      });
    }
    
    await db.inventory.delete(id);
  };

  // 4. AUTH & LOADING SCREENS
  if (!auth.isAuthenticated) {
    return (
      <div className="h-full flex items-center justify-center bg-slate-50">
        <button onClick={() => setAuth({ isAuthenticated: true })} className="bg-indigo-600 text-white px-10 py-5 rounded-2xl font-black shadow-xl hover:scale-105 transition-all">
          ENTER OFFLINE SMARTHOME
        </button>
      </div>
    );
  }

  if (!isDbReady) {
    return (
      <div className="h-full flex flex-col items-center justify-center bg-white">
        <Loader2 className="animate-spin text-indigo-600 mb-4" size={40} />
        <p className="text-slate-400 font-bold text-[10px] uppercase tracking-widest">Waking up Local Memory...</p>
      </div>
    );
  }

  return (
    <div className="h-full flex bg-[#f8fafc] overflow-hidden text-slate-900">
      {/* SIDEBAR */}
      <nav className="w-16 md:w-64 bg-white border-r border-slate-200 flex flex-col shrink-0 z-50">
        <div className="p-8 flex items-center gap-3">
          <div className="bg-indigo-600 p-2 rounded-xl shadow-lg shadow-indigo-100"><Package className="text-white" size={20} /></div>
          <span className="hidden md:block font-black text-lg tracking-tighter">SmartHome</span>
        </div>
        <div className="flex-1 px-4 space-y-2">
          <NavItem icon={<LayoutDashboard size={20} />} label="Overview" active={activeTab === 'dashboard'} onClick={() => setActiveTab('dashboard')} />
          <NavItem icon={<Scan size={20} />} label="AI Scanner" active={activeTab === 'scanner'} onClick={() => setActiveTab('scanner')} />
          <NavItem icon={<Package size={20} />} label="Inventory" active={activeTab === 'inventory'} onClick={() => setActiveTab('inventory')} />
          <NavItem icon={<ChefHat size={20} />} label="Recipes" active={activeTab === 'recipes'} onClick={() => setActiveTab('recipes')} />
        </div>
      </nav>

      {/* CONTENT AREA */}
      <main className="flex-1 overflow-y-auto p-8">
        <div className="max-w-6xl mx-auto w-full">
          {activeTab === 'dashboard' && <Dashboard inventory={inventory} mealPlan={mealPlan} wasteHistory={wasteHistory} onNavigate={setActiveTab} />}
          
          {activeTab === 'inventory' && (
            <Inventory 
              inventory={inventory} 
              onRemove={handleRemoveItem} 
              onUpdateQty={async (id, d) => {
                const item = await db.inventory.get(id);
                if (item) await db.inventory.update(id, { quantity: Math.max(0, item.quantity + d) });
              }} 
              onAdd={handleAddItem}
              onFixExpiries={async () => {
                const updated = await fixInventoryExpiry(inventory);
                await db.inventory.bulkPut(updated);
              }} 
            />
          )}

          {activeTab === 'recipes' && (
            <Recipes 
              inventory={inventory} 
              profile={{ 
                size: 2, 
                preference: DietPreference.NON_VEG,
                allergies: [],      
                emailAlerts: true   
              }} 
              savedRecipes={[]} 
              onUpdateRecipes={() => {}} 
              onCook={(r) => handleRemoveItem(r.id, false)} 
            />
          )}
          
          {activeTab === 'scanner' && (
            <OCRScanner 
              onItemsFound={items => items.forEach(i => handleAddItem(i as any))} 
              onFoodFound={f => db.foodMonitor.add({...f, id: Math.random().toString(36).substring(7), identifiedAt: new Date().toISOString()})} 
              onAssetFound={a => db.assetVault.add({...a, id: Math.random().toString(36).substring(7)})} 
            />
          )}
        </div>
      </main>
    </div>
  );
};

const NavItem = ({ icon, label, active, onClick }: { icon: any, label: string, active: boolean, onClick: () => void }) => (
  <button onClick={onClick} className={`flex items-center justify-center md:justify-start gap-4 w-full p-4 rounded-2xl transition-all ${active ? 'bg-indigo-600 text-white shadow-xl' : 'text-slate-400 hover:bg-indigo-50 hover:text-indigo-600'}`}>
    {icon}
    <span className="hidden md:block font-black text-[10px] uppercase tracking-widest">{label}</span>
  </button>
);

export default App;