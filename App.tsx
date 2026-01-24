import React, { useState, useEffect, useCallback, useRef } from 'react';
import { 
  LayoutDashboard, 
  Package, 
  ChefHat, 
  Calendar, 
  ShoppingCart, 
  BarChart3, 
  User, 
  Scan, 
  LogOut,
  Bell,
  Plus,
  Mail,
  CheckCircle2,
  AlertTriangle,
  Flame,
  ShieldCheck as VaultIcon,
  ArrowRight,
  X,
  Sparkles,
  Clock,
  Database
} from 'lucide-react';
import { InventoryItem, Category, FamilyProfile, DietPreference, WasteRecord, MealPlanDay, AuthState, Recipe, IdentifiedFood, WarrantyAsset } from './types';
import Dashboard from './components/Dashboard';
import Inventory from './components/Inventory';
import Recipes from './components/Recipes';
import MealPlanner from './components/MealPlanner';
import GroceryList from './components/GroceryList';
import Analytics from './components/Analytics';
import Profile from './components/Profile';
import OCRScanner from './components/OCRScanner';
import FoodMonitor from './components/FoodMonitor';
import AssetVault from './components/AssetVault';
import { fixInventoryExpiry } from './services/geminiService';
import { dbService } from './services/dbService';
import { GoogleGenAI, Type } from "@google/genai";

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [foodMonitor, setFoodMonitor] = useState<IdentifiedFood[]>([]);
  const [assetVault, setAssetVault] = useState<WarrantyAsset[]>([]);
  const [wasteHistory, setWasteHistory] = useState<WasteRecord[]>([]);
  const [mealPlan, setMealPlan] = useState<MealPlanDay[]>([]);
  const [generatedRecipes, setGeneratedRecipes] = useState<Recipe[]>([]);
  const [groceryList, setGroceryList] = useState<{name: string, qty: number, unit: string, reason: string, id: string}[]>([]);
  const [dbStatus, setDbStatus] = useState<'connected' | 'syncing' | 'offline'>('connected');
  
  const [familyProfile, setFamilyProfile] = useState<FamilyProfile>({
    size: 2,
    preference: DietPreference.NON_VEG,
    allergies: [],
    emailAlerts: true
  });
  
  const [auth, setAuth] = useState<AuthState>({
    isAuthenticated: false,
    user: null
  });
  
  const [isRegistering, setIsRegistering] = useState(false);
  const [authForm, setAuthForm] = useState({ email: '', password: '', name: '' });
  const [authErrors, setAuthErrors] = useState<{email?: boolean, password?: boolean, name?: boolean}>({});
  const [authErrorMessage, setAuthErrorMessage] = useState<string | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [emailLogs, setEmailLogs] = useState<{id: string, subject: string, body: string, date: string, status: string}[]>([]);
  const [toast, setToast] = useState<{message: string, type: 'success' | 'alert' | 'mail'} | null>(null);

  const isDataInitialized = useRef(false);
  const alertedIds = useRef<Set<string>>(new Set());

  const showToast = (message: string, type: 'success' | 'alert' | 'mail' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 5000);
  };

  const loadUserData = useCallback(async (email: string) => {
    isDataInitialized.current = false;
    setDbStatus('syncing');
    
    try {
      const [inv, food, vault, waste, plan, profile] = await Promise.all([
        dbService.getInventory(email),
        dbService.getFoodMonitor(email),
        dbService.getAssetVault(email),
        dbService.getWasteHistory(email),
        dbService.getMealPlan(email),
        dbService.getProfile(email)
      ]);

      setInventory(inv);
      setFoodMonitor(food);
      setAssetVault(vault);
      setWasteHistory(waste);
      setMealPlan(plan);
      if (profile) setFamilyProfile(profile);
      
      const keyPrefix = `smarthome_${email.replace(/[^a-zA-Z0-9]/g, '_')}_`;
      const savedRecipes = localStorage.getItem(`${keyPrefix}recipes`);
      const savedGroceries = localStorage.getItem(`${keyPrefix}groceries`);
      const savedEmails = localStorage.getItem(`${keyPrefix}emails`);

      setGeneratedRecipes(savedRecipes ? JSON.parse(savedRecipes) : []);
      setGroceryList(savedGroceries ? JSON.parse(savedGroceries) : []);
      setEmailLogs(savedEmails ? JSON.parse(savedEmails) : []);
      
      const isOnline = await dbService.checkConnection();
      setDbStatus(isOnline ? 'connected' : 'offline');
    } catch (error) {
      console.error("DB Load Error", error);
      setDbStatus('offline');
      showToast("Database connection failed", "alert");
    } finally {
      isDataInitialized.current = true;
    }
  }, []);

  useEffect(() => {
    const savedAuth = localStorage.getItem('smarthome_auth');
    if (savedAuth) {
      const parsedAuth = JSON.parse(savedAuth);
      setAuth(parsedAuth);
      loadUserData(parsedAuth.user.email);
    }
  }, [loadUserData]);

  useEffect(() => {
    if (!auth.isAuthenticated || !auth.user || !isDataInitialized.current) return;
    const email = auth.user.email;
    
    const syncData = async () => {
      setDbStatus('syncing');
      await Promise.all([
        dbService.saveInventory(email, inventory),
        dbService.saveFoodMonitor(email, foodMonitor),
        dbService.saveAssetVault(email, assetVault),
        dbService.saveWasteHistory(email, wasteHistory),
        dbService.saveMealPlan(email, mealPlan),
        dbService.saveProfile(email, familyProfile)
      ]);
      
      const keyPrefix = `smarthome_${email.replace(/[^a-zA-Z0-9]/g, '_')}_`;
      localStorage.setItem(`${keyPrefix}recipes`, JSON.stringify(generatedRecipes));
      localStorage.setItem(`${keyPrefix}groceries`, JSON.stringify(groceryList));
      localStorage.setItem(`${keyPrefix}emails`, JSON.stringify(emailLogs));
      
      const isOnline = await dbService.checkConnection();
      setDbStatus(isOnline ? 'connected' : 'offline');
    };

    const timer = setTimeout(syncData, 1000);
    return () => clearTimeout(timer);
  }, [inventory, foodMonitor, assetVault, wasteHistory, mealPlan, familyProfile, auth, generatedRecipes, groceryList, emailLogs]);

  const sendAIEmail = useCallback(async (items: any[]) => {
    if (!auth.user || items.length === 0) return;
    
    showToast("Composing Real AI Update...", "mail");
    
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const itemNames = items.map(i => {
        const expiry = new Date(i.expiryDate);
        const now = new Date();
        const diff = Math.ceil((expiry.getTime() - now.getTime()) / (1000 * 3600 * 24));
        const status = diff <= 0 ? "EXPIRED" : `expires in ${diff} days`;
        return `${i.name} (${status})`;
      }).join(', ');
      
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: `You are SmartHome AI assistant. Create a brief, helpful notification email for ${auth.user.name} about these kitchen items that have EXPIRED or are NEAR EXPIRY (within 3 days): ${itemNames}. Suggest recipes for these specific items to avoid waste. Output ONLY the email body.`,
      });

      const body = response.text || "Your kitchen stock needs immediate attention.";
      const subject = "Urgent: SmartHome Freshness Alert";
      
      // CALL REAL BACKEND EMAIL SERVICE
      const mailResult = await dbService.sendRealEmail(auth.user.email, subject, body.trim());
      
      const newEmail = {
        id: Math.random().toString(36).substring(7),
        subject: subject,
        body: body.trim(),
        date: new Date().toLocaleString(),
        status: mailResult.status
      };
      
      setEmailLogs(prev => [newEmail, ...prev]);
      if (mailResult.success) {
        showToast("Real AI Email Sent!", "success");
      } else {
        showToast("AI Email Queued (Offline)", "alert");
      }
    } catch (err) {
      console.error("AI Alert Error:", err);
      showToast("Failed to send alert", "alert");
    }
  }, [auth.user]);

  useEffect(() => {
    if (!isDataInitialized.current || !auth.isAuthenticated) return;
    
    const now = new Date();
    const threshold = new Date();
    threshold.setDate(now.getDate() + 3);

    const criticalItems = inventory.filter(item => {
      if (item.category === Category.WARRANTY) return false;
      const expiry = new Date(item.expiryDate);
      const isCritical = expiry < threshold;
      return isCritical && !alertedIds.current.has(item.id);
    });

    if (criticalItems.length > 0) {
      criticalItems.forEach(i => alertedIds.current.add(i.id));
      if (familyProfile.emailAlerts) {
        sendAIEmail(criticalItems);
      }
    }
  }, [inventory, familyProfile.emailAlerts, auth.isAuthenticated, sendAIEmail]);

  // 🔔 FOOD EXPIRY ALERTS
useEffect(() => {
  if (!auth.isAuthenticated || !familyProfile.emailAlerts) return;

  const now = new Date();
  const threshold = new Date();
  threshold.setDate(now.getDate() + 3);

  const criticalFoods = foodMonitor.filter(f => {
    const expiry = new Date(f.expiryDate);
    return expiry <= threshold && !alertedIds.current.has(f.id);
  });

  if (criticalFoods.length > 0) {
    criticalFoods.forEach(f => alertedIds.current.add(f.id));
    sendAIEmail(
      criticalFoods.map(f => ({
        name: f.name,
        expiryDate: f.expiryDate
      }))
    );
  }
}, [foodMonitor, auth.isAuthenticated, familyProfile.emailAlerts, sendAIEmail]);

// 🔔 WARRANTY EXPIRY ALERTS
useEffect(() => {
  if (!auth.isAuthenticated || !familyProfile.emailAlerts) return;

  const now = new Date();
  const threshold = new Date();
  threshold.setDate(now.getDate() + 7); // warranty warning earlier

  const criticalAssets = assetVault.filter(a => {
    const expiry = new Date(a.expiryDate);
    return expiry <= threshold && !alertedIds.current.has(a.id);
  });

  if (criticalAssets.length > 0) {
    criticalAssets.forEach(a => alertedIds.current.add(a.id));
    sendAIEmail(
      criticalAssets.map(a => ({
        name: a.productName,
        expiryDate: a.expiryDate
      }))
    );
  }
}, [assetVault, auth.isAuthenticated, familyProfile.emailAlerts, sendAIEmail]);

  const handleFixExpiries = async () => {
    if (inventory.length === 0) return;
    showToast("AI analyzing food shelf life...", "mail");
    try {
      const updated = await fixInventoryExpiry(inventory);
      setInventory(updated);
      showToast("Expiry dates corrected!", "success");
    } catch (err) {
      showToast("Failed to correct dates", "alert");
    }
  };

  const handleAuthSubmit = () => {
    const errors: any = {};
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    setAuthErrorMessage(null);
    
    if (!emailRegex.test(authForm.email)) errors.email = true;
    if (authForm.password.length < 6) errors.password = true;
    if (isRegistering && !authForm.name.trim()) errors.name = true;

    if (Object.keys(errors).length > 0) {
      setAuthErrors(errors);
      setAuthErrorMessage(isRegistering && errors.password ? "Password must be 6+ chars" : "Please check red fields");
      return;
    }

    const userRegistry = JSON.parse(localStorage.getItem('smarthome_users') || '[]');
    
    if (isRegistering) {
      if (userRegistry.some((u: any) => u.email === authForm.email)) {
        setAuthErrorMessage("Email already registered");
        setAuthErrors({email: true});
        return;
      }
      const newUser = { email: authForm.email, password: authForm.password, name: authForm.name };
      localStorage.setItem('smarthome_users', JSON.stringify([...userRegistry, newUser]));
      setIsRegistering(false);
      setAuthForm({ email: authForm.email, password: '', name: '' });
      setAuthErrors({});
      showToast("Registered successfully!");
    } else {
      const activeUser = userRegistry.find((u: any) => u.email === authForm.email && u.password === authForm.password);
      if (activeUser) {
        const stateData = { isAuthenticated: true, user: { name: activeUser.name, email: activeUser.email } };
        setAuth(stateData);
        localStorage.setItem('smarthome_auth', JSON.stringify(stateData));
        loadUserData(activeUser.email);
        setAuthForm({ email: '', password: '', name: '' });
        setAuthErrors({});
        showToast(`Welcome back, ${activeUser.name}!`);
      } else {
        setAuthErrorMessage("Invalid email or password");
        setAuthErrors({email: true, password: true});
      }
    }
  };

  const handleLogout = () => {
    isDataInitialized.current = false;
    setAuth({ isAuthenticated: false, user: null });
    localStorage.removeItem('smarthome_auth');
    setInventory([]);
    setFoodMonitor([]);
    setAssetVault([]);
    setWasteHistory([]);
    setMealPlan([]);
    setGeneratedRecipes([]);
    setGroceryList([]);
    setActiveTab('dashboard');
    alertedIds.current.clear();
  };

  const handleRemoveItem = (id: string, wasWasted: boolean) => {
    const item = inventory.find(i => i.id === id);
    if (wasWasted && item) {
      const newWaste: WasteRecord = {
        id: Math.random().toString(36).substring(7),
        itemName: item.name,
        date: new Date().toISOString().split('T')[0],
        quantity: item.quantity,
        category: item.category
      };
      setWasteHistory(prev => [newWaste, ...prev]);
    }
    setInventory(prev => prev.filter(i => i.id !== id));
    showToast(wasWasted ? "Item logged as waste" : "Item removed");
  };

  const handleAddItem = (item: Omit<InventoryItem, 'id'>) => {
    setInventory(prev => [...prev, { ...item, id: Math.random().toString(36).substring(7) }]);
    showToast(`Added ${item.name}`);
  };

  const handleCookRecipe = (recipe: Recipe, planContext?: { date: string, type: string }) => {
    // 1. Remove ingredients from inventory
    setInventory(prev => prev.map(item => {
      const isUsed = recipe.ingredients.some(ing => 
        item.name.toLowerCase().includes(ing.name.toLowerCase()) || 
        ing.name.toLowerCase().includes(item.name.toLowerCase())
      );
      if (isUsed) {
        return { ...item, quantity: Math.max(0, item.quantity - 1) };
      }
      return item;
    }));

    // 2. Automatically update the meal plan if a context was provided
    if (planContext) {
      setMealPlan(prev => prev.map(day => {
        if (day.date === planContext.date) {
          return { ...day, [planContext.type]: `✅ Cooked: ${recipe.title}` };
        }
        return day;
      }));
      showToast(`Cooked ${recipe.title}! Inventory & Plan updated.`, "success");
    } else {
      showToast(`Cooked ${recipe.title}! Inventory updated.`, "success");
    }
  };

  const handleAddFood = (food: Omit<IdentifiedFood, 'id' | 'identifiedAt'>) => {
    setFoodMonitor(prev => [...prev, { ...food, id: Math.random().toString(36).substring(7), identifiedAt: new Date().toISOString() }]);
    showToast(`Monitoring ${food.name}`);
  };

  const handleAddAsset = (asset: Omit<WarrantyAsset, 'id'>) => {
    setAssetVault(prev => [...prev, { ...asset, id: Math.random().toString(36).substring(7) }]);
    showToast(`Secured ${asset.productName}`);
  };

  const notifications = [
    ...inventory.filter(i => {
      if (i.category === Category.WARRANTY) return false;
      return new Date(i.expiryDate) < new Date();
    }).map(i => ({ type: 'expired', msg: `${i.name} has expired!`, tab: 'inventory', id: i.id })),
    ...inventory.filter(i => {
      if (i.category === Category.WARRANTY) return false;
      const diff = Math.ceil((new Date(i.expiryDate).getTime() - new Date().getTime()) / (1000 * 3600 * 24));
      return diff > 0 && diff <= 3;
    }).map(i => ({ type: 'near', msg: `${i.name} expires in ${Math.ceil((new Date(i.expiryDate).getTime() - new Date().getTime()) / (1000 * 3600 * 24))} days!`, tab: 'inventory', id: i.id })),
    ...inventory.filter(i => i.quantity <= i.minStockLevel).map(i => ({ type: 'low', msg: `${i.name} is running low.`, tab: 'groceries', id: i.id }))
  ].slice(0, 10);

  if (!auth.isAuthenticated) {
    return (
      <div className="h-full flex items-center justify-center p-4 bg-slate-50 relative overflow-y-auto">
        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-indigo-200/40 blur-[120px] rounded-full animate-pulse"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-emerald-200/30 blur-[120px] rounded-full animate-pulse" style={{ animationDelay: '2s' }}></div>
        
        <div className="relative glass rounded-[2rem] shadow-2xl p-6 md:p-8 w-full max-w-sm border border-white/50 animate-in fade-in zoom-in duration-500 my-8">
          <div className="flex flex-col items-center mb-6">
            <div className="bg-indigo-600 p-3 rounded-2xl shadow-xl mb-3 group hover:scale-110 transition-transform">
              <Package className="text-white w-8 h-8" />
            </div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">SmartHome AI</h1>
            <p className="text-slate-400 font-bold text-[8px] tracking-[0.2em] uppercase mt-1">MySQL & Real Mail Notifications</p>
          </div>

          <div className="space-y-4">
            {authErrorMessage && (
              <div className="bg-rose-50 border border-rose-100 p-2.5 rounded-xl flex items-center gap-2 text-rose-600 animate-in slide-in-from-top-1">
                <AlertTriangle size={14} />
                <p className="text-[10px] font-black uppercase tracking-tight">{authErrorMessage}</p>
              </div>
            )}

            {isRegistering && (
              <div className="space-y-1">
                <label className="text-[9px] font-black uppercase text-slate-400 ml-2">Full Name</label>
                <input 
                  type="text" 
                  placeholder="John Doe" 
                  className={`w-full px-4 py-3 rounded-xl bg-white border ${authErrors.name ? 'border-rose-500 ring-1 ring-rose-500' : 'border-slate-100'} font-bold outline-none focus:ring-2 focus:ring-indigo-500 transition-all text-sm`}
                  value={authForm.name} 
                  onChange={e => {
                    setAuthForm({...authForm, name: e.target.value});
                    if (authErrors.name) setAuthErrors({...authErrors, name: false});
                  }} 
                />
              </div>
            )}
            <div className="space-y-1">
              <label className="text-[9px] font-black uppercase text-slate-400 ml-2">Email</label>
              <input 
                type="email" 
                placeholder="you@email.com" 
                className={`w-full px-4 py-3 rounded-xl bg-white border ${authErrors.email ? 'border-rose-500 ring-1 ring-rose-500' : 'border-slate-100'} font-bold outline-none focus:ring-2 focus:ring-indigo-500 transition-all text-sm`}
                value={authForm.email} 
                onChange={e => {
                  setAuthForm({...authForm, email: e.target.value});
                  if (authErrors.email) setAuthErrors({...authErrors, email: false});
                }} 
              />
            </div>
            <div className="space-y-1">
              <label className="text-[9px] font-black uppercase text-slate-400 ml-2">Password</label>
              <input 
                type="password" 
                placeholder="••••••••" 
                className={`w-full px-4 py-3 rounded-xl bg-white border ${authErrors.password ? 'border-rose-500 ring-1 ring-rose-500' : 'border-slate-100'} font-bold outline-none focus:ring-2 focus:ring-indigo-500 transition-all text-sm`}
                value={authForm.password} 
                onChange={e => {
                  setAuthForm({...authForm, password: e.target.value});
                  if (authErrors.password) setAuthErrors({...authErrors, password: false});
                }} 
                onKeyDown={e => e.key === 'Enter' && handleAuthSubmit()} 
              />
            </div>

            <button 
              onClick={handleAuthSubmit} 
              className="w-full bg-indigo-600 text-white font-black py-4 rounded-xl shadow-xl shadow-indigo-100 hover:bg-indigo-700 active:scale-[0.98] transition-all text-xs flex items-center justify-center gap-2 group mt-2"
            >
              {isRegistering ? 'Register' : 'Login'}
              <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" />
            </button>

            <div className="text-center pt-4">
              <button 
                onClick={() => {
                  setIsRegistering(!isRegistering);
                  setAuthForm({ email: '', password: '', name: '' });
                  setAuthErrors({});
                  setAuthErrorMessage(null);
                }} 
                className="text-[9px] font-black uppercase tracking-widest text-slate-400 hover:text-indigo-600 transition-colors"
              >
                {isRegistering ? 'Already have an account? Login' : "Don't have an account? Register"}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex bg-[#f8fafc] overflow-hidden">
      {toast && (
        <div className="fixed top-4 right-4 z-[2000] animate-in slide-in-from-right-10 fade-in duration-300">
          <div className={`px-5 py-3 rounded-2xl shadow-xl flex items-center gap-3 border ${
            toast.type === 'alert' ? 'bg-rose-600 text-white border-rose-500' : 
            toast.type === 'mail' ? 'bg-indigo-600 text-white border-indigo-400' : 
            'bg-white text-slate-900 border-slate-100'
          }`}>
            {toast.type === 'alert' ? <AlertTriangle size={16} /> : 
             toast.type === 'mail' ? <Mail size={16} /> : 
             <CheckCircle2 className="text-emerald-500" size={16} />}
            <p className="font-bold text-[11px] uppercase tracking-wide">{toast.message}</p>
          </div>
        </div>
      )}

      <nav className="w-16 md:w-64 bg-white border-r border-slate-200 flex flex-col flex-shrink-0 z-50">
        <div className="p-4 md:p-8 flex items-center gap-3 shrink-0">
          <div className="bg-indigo-600 p-2 rounded-xl"><Package className="text-white w-5 h-5 md:w-6 md:h-6" /></div>
          <span className="hidden md:block font-black text-lg text-slate-900 tracking-tighter">SmartHome</span>
        </div>
        <div className="flex-1 px-2 md:px-4 space-y-1 py-4 overflow-y-auto sidebar-scroll">
          <NavItem icon={<LayoutDashboard size={20} />} label="Overview" active={activeTab === 'dashboard'} onClick={() => setActiveTab('dashboard')} />
          <NavItem icon={<Package size={20} />} label="Inventory" active={activeTab === 'inventory'} onClick={() => setActiveTab('inventory')} />
          <NavItem icon={<Scan size={20} />} label="AI Scanner" active={activeTab === 'scanner'} onClick={() => setActiveTab('scanner')} />
          <NavItem icon={<Flame size={20} />} label="Food Lab" active={activeTab === 'foodmonitor'} onClick={() => setActiveTab('foodmonitor')} />
          <NavItem icon={<VaultIcon size={20} />} label="Asset Vault" active={activeTab === 'vault'} onClick={() => setActiveTab('vault')} />
          <NavItem icon={<ChefHat size={20} />} label="Recipes" active={activeTab === 'recipes'} onClick={() => setActiveTab('recipes')} />
          <NavItem icon={<Calendar size={20} />} label="Planner" active={activeTab === 'meals'} onClick={() => setActiveTab('meals')} />
          <NavItem icon={<ShoppingCart size={20} />} label="Shopping" active={activeTab === 'groceries'} onClick={() => setActiveTab('groceries')} />
          <NavItem icon={<BarChart3 size={20} />} label="Stats" active={activeTab === 'analytics'} onClick={() => setActiveTab('analytics')} />
          <NavItem icon={<User size={20} />} label="Account" active={activeTab === 'profile'} onClick={() => setActiveTab('profile')} />
        </div>
        <div className="p-2 md:p-4 border-t border-slate-100 shrink-0 mb-2">
          <div className="px-3 mb-4 hidden md:flex items-center gap-2">
             <div className={`w-2 h-2 rounded-full ${dbStatus === 'connected' ? 'bg-emerald-500' : dbStatus === 'syncing' ? 'bg-amber-400 animate-pulse' : 'bg-rose-500'}`}></div>
             <span className="text-[9px] font-black uppercase text-slate-400 tracking-widest">{dbStatus === 'connected' ? 'MySQL Connected' : dbStatus === 'syncing' ? 'Syncing DB...' : 'DB Offline'}</span>
          </div>
          <button onClick={handleLogout} className="flex items-center justify-center md:justify-start gap-3 w-full p-3 rounded-xl hover:bg-rose-50 text-slate-400 hover:text-rose-600 font-bold transition-all text-[10px] uppercase tracking-widest">
            <LogOut size={18} />
            <span className="hidden md:block">Logout</span>
          </button>
        </div>
      </nav>

      <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        <header className="flex-shrink-0 flex items-center justify-between px-4 md:px-10 py-4 md:py-6 bg-white/90 backdrop-blur-xl border-b border-slate-100 z-40">
          <div className="truncate pr-4 flex items-center gap-3">
            <h2 className="text-lg md:text-xl font-black text-slate-900 capitalize tracking-tight">{activeTab === 'foodmonitor' ? 'Food Lab' : activeTab === 'vault' ? 'Asset Vault' : activeTab}</h2>
            {dbStatus === 'syncing' && <Database size={14} className="text-indigo-400 animate-bounce" />}
          </div>
          <div className="flex items-center gap-2 md:gap-4 shrink-0 relative">
            <button 
              onClick={() => setNotificationsOpen(!notificationsOpen)}
              className={`p-2 md:p-2.5 bg-slate-50 border border-slate-100 rounded-xl transition-all relative ${notifications.length > 0 ? 'text-rose-500 animate-pulse' : 'text-slate-400 hover:text-indigo-600'}`}
            >
              <Bell size={18} />
              {notifications.length > 0 && <span className="absolute top-2 right-2 w-2 h-2 bg-rose-600 rounded-full border-2 border-white"></span>}
            </button>
            
            {notificationsOpen && (
              <div className="absolute top-full right-0 mt-3 w-64 md:w-80 bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden z-[100] animate-in slide-in-from-top-2">
                <div className="p-4 bg-slate-50 border-b border-slate-100 flex justify-between items-center">
                  <h4 className="text-[10px] font-black uppercase text-slate-800 tracking-widest">Critical Alerts</h4>
                  <button onClick={() => setNotificationsOpen(false)}><X size={14} className="text-slate-400" /></button>
                </div>
                <div className="divide-y divide-slate-50 max-h-80 overflow-y-auto no-scrollbar">
                  {notifications.length > 0 ? notifications.map((n, i) => (
                    <div 
                      key={i} 
                      onClick={() => { setActiveTab(n.tab); setNotificationsOpen(false); }}
                      className="p-4 hover:bg-slate-50 cursor-pointer flex gap-3 transition-colors group"
                    >
                      {n.type === 'expired' ? <AlertTriangle size={16} className="text-rose-600 mt-1 shrink-0" /> : 
                       n.type === 'near' ? <Clock size={16} className="text-amber-500 mt-1 shrink-0" /> :
                       <ShoppingCart size={16} className="text-indigo-400 mt-1 shrink-0" />}
                      <div className="flex-1">
                        <p className="text-xs font-bold text-slate-700 leading-tight">{n.msg}</p>
                        <p className="text-[8px] font-black text-indigo-500 uppercase mt-1 opacity-0 group-hover:opacity-100 transition-opacity">Take Action &rarr;</p>
                      </div>
                    </div>
                  )) : (
                    <div className="p-10 text-center">
                       <p className="text-slate-400 font-bold text-xs italic">System Clear!</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            <button onClick={() => setActiveTab('scanner')} className="bg-indigo-600 text-white px-3 md:px-5 py-2 md:py-2.5 rounded-xl font-black flex items-center gap-2 shadow-lg hover:bg-indigo-700 transition-all text-[9px] md:text-[10px] uppercase tracking-widest">
              <Scan size={16} />
              <span className="hidden sm:inline">AI Scan</span>
            </button>
          </div>
        </header>
        
        <div className="flex-1 overflow-y-auto p-4 md:p-8 bg-slate-50/50 relative">
          <div className="pb-20 max-w-6xl mx-auto w-full">
            {activeTab === 'dashboard' && <Dashboard inventory={inventory} mealPlan={mealPlan} wasteHistory={wasteHistory} onNavigate={setActiveTab} />}
            {activeTab === 'inventory' && <Inventory inventory={inventory} onRemove={handleRemoveItem} onUpdateQty={(id, d) => setInventory(prev => prev.map(i => i.id === id ? {...i, quantity: Math.max(0, i.quantity + d)} : i))} onAdd={handleAddItem} onFixExpiries={handleFixExpiries} />}
            {activeTab === 'scanner' && <OCRScanner onItemsFound={items => items.forEach(i => handleAddItem(i as any))} onFoodFound={handleAddFood} onAssetFound={handleAddAsset} />}
            {activeTab === 'foodmonitor' && <FoodMonitor foods={foodMonitor} onRemove={id => setFoodMonitor(prev => prev.filter(f => f.id !== id))} />}
            {activeTab === 'vault' && <AssetVault assets={assetVault} onRemove={id => setAssetVault(prev => prev.filter(a => a.id !== id))} />}
            {activeTab === 'recipes' && <Recipes inventory={inventory} profile={familyProfile} savedRecipes={generatedRecipes} onUpdateRecipes={setGeneratedRecipes} onCook={(r) => handleCookRecipe(r)} />}
            {activeTab === 'meals' && <MealPlanner inventory={inventory} profile={familyProfile} currentPlan={mealPlan} onUpdatePlan={setMealPlan} onCook={handleCookRecipe} />}
            {activeTab === 'groceries' && <GroceryList inventory={inventory} savedList={groceryList} onUpdateList={setGroceryList} />}
            {activeTab === 'analytics' && <Analytics wasteHistory={wasteHistory} inventory={inventory} />}
            {activeTab === 'profile' && <Profile profile={familyProfile} onUpdate={setFamilyProfile} user={auth.user} emailLogs={emailLogs} onTestEmail={() => sendAIEmail([...inventory.slice(0, 2)])} dbStatus={dbStatus} />}
          </div>
        </div>
      </main>
    </div>
  );
};

const NavItem = ({ icon, label, active, onClick }: { icon: any, label: string, active: boolean, onClick: any }) => (
  <button onClick={onClick} className={`flex items-center justify-center md:justify-start gap-4 w-full p-3 md:p-3.5 rounded-xl transition-all group ${active ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:bg-indigo-50 hover:text-indigo-600'}`}>
    <span className={`${active ? 'scale-110' : 'group-hover:scale-110'} transition-transform`}>{icon}</span>
    <span className="hidden md:block font-black text-[10px] uppercase tracking-widest">{label}</span>
  </button>
);

export default App;