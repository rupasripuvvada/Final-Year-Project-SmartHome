
import React, { useState, useEffect } from 'react';
import { FamilyProfile, DietPreference } from '../types';
import { 
  User, 
  Users, 
  ShieldAlert, 
  Heart, 
  CheckCircle2, 
  Mail, 
  Plus, 
  Send,
  Inbox,
  Settings,
  Shield,
  Clock,
  X,
  Database,
  Cloud,
  FileCode,
  Copy,
  Terminal,
  Server,
  AlertCircle,
  Activity,
  ChevronRight
} from 'lucide-react';

interface Props {
  profile: FamilyProfile;
  onUpdate: (profile: FamilyProfile) => void;
  user: { name: string; email: string } | null;
  emailLogs?: {id: string, subject: string, body: string, date: string, status: string}[];
  onTestEmail?: () => void;
  dbStatus?: 'connected' | 'syncing' | 'offline';
}

const Profile: React.FC<Props> = ({ profile, onUpdate, user, emailLogs = [], onTestEmail, dbStatus }) => {
  const [activeSubTab, setActiveSubTab] = useState<'profile' | 'inbox' | 'security' | 'database'>('profile');
  const [editing, setEditing] = useState(false);
  const [formData, setFormData] = useState<FamilyProfile>(profile);
  const [newAllergy, setNewAllergy] = useState('');
  const [selectedMail, setSelectedMail] = useState<typeof emailLogs[0] | null>(null);

  const handleSave = () => {
    onUpdate(formData);
    setEditing(false);
  };

  const addAllergy = () => {
    if (newAllergy && !formData.allergies.includes(newAllergy)) {
      setFormData({ ...formData, allergies: [...formData.allergies, newAllergy] });
      setNewAllergy('');
    }
  };

  const sqlSchema = `-- SmartHome MySQL Primary Schema
-- 1. Create the Database
CREATE DATABASE IF NOT EXISTS smarthome_db;
USE smarthome_db;

-- 2. Create Tables
CREATE TABLE IF NOT EXISTS inventory (
  id VARCHAR(50) PRIMARY KEY,
  user_email VARCHAR(255),
  name VARCHAR(255) NOT NULL,
  category VARCHAR(100),
  quantity DECIMAL(10, 2),
  unit VARCHAR(50),
  purchase_date DATE,
  expiry_date DATE,
  min_stock_level INT DEFAULT 2
);

CREATE TABLE IF NOT EXISTS profiles (
  user_email VARCHAR(255) PRIMARY KEY,
  household_size INT DEFAULT 2,
  diet_preference ENUM('Vegetarian', 'Non-Vegetarian', 'Vegan'),
  allergies JSON,
  email_alerts BOOLEAN DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS food_monitor (
  id VARCHAR(50) PRIMARY KEY,
  user_email VARCHAR(255),
  name VARCHAR(255),
  ingredients JSON,
  freshness_notes TEXT,
  expiry_date DATE,
  identified_at DATETIME
);

CREATE TABLE IF NOT EXISTS asset_vault (
  id VARCHAR(50) PRIMARY KEY,
  user_email VARCHAR(255),
  product_name VARCHAR(255),
  brand VARCHAR(255),
  purchase_date DATE,
  expiry_date DATE,
  model_number VARCHAR(100)
);

CREATE TABLE IF NOT EXISTS waste_history (
  id VARCHAR(50) PRIMARY KEY,
  user_email VARCHAR(255),
  item_name VARCHAR(255),
  category VARCHAR(100),
  quantity DECIMAL(10, 2),
  waste_date DATE
);

CREATE TABLE IF NOT EXISTS meal_plans (
  user_email VARCHAR(255),
  plan_date DATE,
  day_name VARCHAR(50),
  breakfast VARCHAR(255),
  lunch VARCHAR(255),
  dinner VARCHAR(255),
  PRIMARY KEY (user_email, plan_date)
);`;

  return (
    <div className="max-w-6xl mx-auto space-y-6 animate-in fade-in duration-500">
      {/* Profile Header */}
      <div className="bg-white rounded-2xl md:rounded-[2rem] p-6 md:p-8 border border-slate-100 shadow-sm flex flex-col sm:flex-row items-center gap-6 relative overflow-hidden">
        <div className={`absolute top-0 left-0 w-1.5 md:w-2 h-full ${dbStatus === 'connected' ? 'bg-emerald-500' : 'bg-rose-500 animate-pulse'}`}></div>
        <div className="w-20 h-20 md:w-24 md:h-24 bg-slate-50 rounded-2xl md:rounded-[2rem] flex items-center justify-center text-slate-400 border border-slate-100 shrink-0">
          <User size={40} />
        </div>
        <div className="flex-1 text-center sm:text-left min-w-0">
          <h2 className="text-2xl font-black text-slate-900 tracking-tight truncate">{user?.name}</h2>
          <p className="text-slate-400 font-bold text-xs truncate">{user?.email}</p>
          <div className="mt-3 flex flex-wrap gap-2 justify-center sm:justify-start">
            <span className={`text-[8px] font-black px-3 py-1 rounded-full border uppercase tracking-widest flex items-center gap-2 ${dbStatus === 'connected' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 'bg-rose-50 text-rose-600 border-rose-100'}`}>
               <Activity size={10} /> {dbStatus === 'connected' ? 'API Link Active' : 'API Link Offline'}
            </span>
            <span className="bg-indigo-50 text-indigo-600 text-[8px] font-black px-3 py-1 rounded-full border border-indigo-100 uppercase tracking-widest flex items-center gap-2">
               <Database size={10} /> Local Storage Fallback
            </span>
          </div>
        </div>
        <div className="flex gap-2 w-full sm:w-auto overflow-x-auto no-scrollbar pb-1">
           <TabBtn active={activeSubTab === 'profile'} onClick={() => setActiveSubTab('profile')} icon={<Settings size={18} />} />
           <TabBtn active={activeSubTab === 'inbox'} onClick={() => setActiveSubTab('inbox')} icon={<Inbox size={18} />} />
           <TabBtn active={activeSubTab === 'database'} onClick={() => setActiveSubTab('database')} icon={<Database size={18} />} />
           <TabBtn active={activeSubTab === 'security'} onClick={() => setActiveSubTab('security')} icon={<Shield size={18} />} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {activeSubTab === 'profile' && (
            <div className="bg-white rounded-2xl md:rounded-[2rem] p-6 md:p-8 border border-slate-100 shadow-sm space-y-8">
              <div className="flex justify-between items-center border-b border-slate-50 pb-4">
                <h3 className="text-lg font-black text-slate-800 flex items-center gap-2"><Users size={20} className="text-indigo-600" /> Kitchen Config</h3>
                <button onClick={() => editing ? handleSave() : setEditing(true)} className="text-indigo-600 font-black text-[10px] uppercase tracking-widest hover:bg-indigo-50 px-3 py-1 rounded-lg transition-colors">
                  {editing ? 'Confirm' : 'Update'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                <div className="space-y-2">
                  <label className="text-[8px] font-black uppercase text-slate-400 tracking-widest">Household Size</label>
                  {editing ? (
                    <input type="number" className="w-full bg-slate-50 p-3 rounded-xl font-bold text-sm border-2 border-transparent focus:border-indigo-500 outline-none" value={formData.size} onChange={e => setFormData({...formData, size: Number(e.target.value)})} />
                  ) : (
                    <p className="text-xl font-black text-slate-800">{profile.size} Members</p>
                  )}
                </div>
                <div className="space-y-2">
                   <label className="text-[8px] font-black uppercase text-slate-400 tracking-widest">Dietary Preference</label>
                   {editing ? (
                     <select className="w-full bg-slate-50 p-3 rounded-xl font-bold text-xs border-2 border-transparent focus:border-indigo-500 outline-none" value={formData.preference} onChange={e => setFormData({...formData, preference: e.target.value as DietPreference})}>
                        {Object.values(DietPreference).map(p => <option key={p} value={p}>{p}</option>)}
                     </select>
                   ) : (
                     <p className="text-xl font-black text-slate-800 flex items-center gap-2"><Heart size={20} className="text-rose-500" fill="currentColor" /> {profile.preference}</p>
                   )}
                </div>
              </div>

              <div className="space-y-3">
                 <label className="text-[8px] font-black uppercase text-slate-400 tracking-widest">Safety & Allergies</label>
                 <div className="flex flex-wrap gap-2">
                    {profile.allergies.map(a => (
                      <span key={a} className="bg-rose-50 text-rose-600 px-3 py-1.5 rounded-lg text-[10px] font-black border border-rose-100 flex items-center gap-2">
                        <ShieldAlert size={12} /> {a}
                        {editing && <button onClick={() => setFormData({...formData, allergies: formData.allergies.filter(x => x !== a)})}><Plus size={12} className="rotate-45" /></button>}
                      </span>
                    ))}
                    {editing && (
                      <div className="flex gap-2">
                        <input type="text" className="bg-slate-50 px-3 rounded-lg text-[10px] font-bold outline-none border border-slate-100" placeholder="Add..." value={newAllergy} onChange={e => setNewAllergy(e.target.value)} onKeyDown={e => e.key === 'Enter' && addAllergy()} />
                        <button onClick={addAllergy} className="bg-indigo-600 text-white p-1.5 rounded-lg"><Plus size={14} /></button>
                      </div>
                    )}
                    {!editing && profile.allergies.length === 0 && <p className="text-slate-400 italic text-[11px]">No restrictions logged.</p>}
                 </div>
              </div>
            </div>
          )}

          {activeSubTab === 'database' && (
            <div className="space-y-6">
              {dbStatus === 'offline' && (
                <div className="bg-rose-50 border-2 border-rose-100 rounded-3xl p-6 flex items-start gap-4 animate-in slide-in-from-top-4">
                   <div className="p-3 bg-rose-600 text-white rounded-2xl"><AlertCircle size={24} /></div>
                   <div className="space-y-1">
                      <h4 className="text-base font-black text-rose-900">Backend Bridge Offline</h4>
                      <p className="text-xs font-medium text-rose-600 leading-relaxed">The application cannot communicate with your local MySQL database or Email server. Follow the guide below to start the bridge.</p>
                   </div>
                </div>
              )}

              <div className="bg-white rounded-2xl md:rounded-[2rem] p-6 md:p-8 border border-slate-100 shadow-sm space-y-6">
                <div className="flex justify-between items-center">
                    <h3 className="text-lg font-black text-slate-800 flex items-center gap-2"><Database size={20} className="text-indigo-600" /> Connection Wizard</h3>
                    <span className={`px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest ${dbStatus === 'connected' ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600 animate-pulse'}`}>
                      {dbStatus === 'connected' ? 'Bridge Connected' : 'Bridge Offline'}
                    </span>
                </div>

                <div className="space-y-4">
                  <div className="p-5 bg-slate-50 rounded-2xl border border-slate-100 space-y-4">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Step 1: Start MySQL</p>
                    <div className="flex items-center gap-3 text-slate-700">
                       <CheckCircle2 size={16} className={dbStatus === 'connected' ? 'text-emerald-500' : 'text-slate-300'} />
                       <span className="text-xs font-bold">Open XAMPP / MySQL Workbench and start the service.</span>
                    </div>
                  </div>
                  
                  <div className="p-5 bg-slate-50 rounded-2xl border border-slate-100 space-y-4">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Step 2: Run Backend Bridge</p>
                    <div className="bg-slate-900 text-indigo-300 p-4 rounded-xl font-mono text-[10px] space-y-1">
                       <p className="text-white/40"># Navigate to project folder and run:</p>
                       <p><span className="text-emerald-400">node</span> server.js</p>
                    </div>
                  </div>

                  <div className="p-5 bg-indigo-600 rounded-2xl text-white shadow-xl flex flex-col justify-center relative overflow-hidden">
                     <div className="absolute top-0 right-0 p-4 opacity-10"><Terminal size={60} /></div>
                     <p className="text-[8px] font-black uppercase tracking-widest opacity-60">Status Check</p>
                     <p className="text-xl font-black">Handshake Pending</p>
                     <p className="text-[10px] opacity-80 mt-1 font-medium italic">Bridge will auto-detect once server.js is active.</p>
                  </div>
                </div>
              </div>

              <div className="bg-slate-900 rounded-3xl p-6 md:p-8 border border-slate-800 shadow-2xl relative overflow-hidden group">
                 <div className="absolute top-4 right-4 text-white/5 group-hover:text-white/10 transition-colors">
                    <FileCode size={80} />
                 </div>
                 <div className="flex items-center justify-between mb-6">
                    <h4 className="text-sm font-black text-indigo-400 uppercase tracking-[0.2em] flex items-center gap-2">
                       <FileCode size={18} /> MySQL Schema Script
                    </h4>
                    <button onClick={() => navigator.clipboard.writeText(sqlSchema)} className="p-2 bg-white/10 hover:bg-white/20 rounded-xl text-white transition-all flex items-center gap-2 px-3">
                       <Copy size={14} />
                       <span className="text-[10px] font-black uppercase tracking-widest">Copy SQL</span>
                    </button>
                 </div>
                 <div className="bg-black/40 rounded-2xl p-4 font-mono text-[11px] text-indigo-100/90 leading-relaxed overflow-x-auto no-scrollbar border border-white/5 h-48">
                    <pre>{sqlSchema}</pre>
                 </div>
              </div>
            </div>
          )}

          {activeSubTab === 'inbox' && (
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden flex flex-col min-h-[400px]">
              <div className="p-5 bg-slate-50 border-b border-slate-100 flex justify-between items-center">
                <h3 className="font-black text-slate-800 text-sm flex items-center gap-2"><Mail size={18} className="text-indigo-600" /> Real-Mail Logs</h3>
                <button onClick={onTestEmail} className="bg-white border border-slate-200 text-indigo-600 px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest flex items-center gap-2 hover:bg-indigo-50"><Send size={12} /> Trigger AI Alert</button>
              </div>
              <div className="flex-1 overflow-y-auto divide-y divide-slate-50 no-scrollbar max-h-[500px]">
                {emailLogs?.length ? emailLogs.map(mail => (
                  <div key={mail.id} onClick={() => setSelectedMail(mail)} className="p-5 hover:bg-indigo-50/30 cursor-pointer transition-all flex justify-between items-start">
                    <div className="space-y-1 min-w-0 pr-4">
                      <div className="flex items-center gap-2">
                         <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${mail.status === 'Delivered' ? 'bg-emerald-500' : 'bg-rose-500 animate-pulse'}`}></div>
                         <h4 className="font-bold text-slate-800 text-xs truncate">{mail.subject}</h4>
                      </div>
                      <p className="text-[10px] text-slate-400 font-medium truncate italic">{mail.body}</p>
                    </div>
                    <div className="text-right flex flex-col items-end gap-1.5 shrink-0">
                       <span className="text-[9px] text-slate-300 font-bold whitespace-nowrap">{mail.date.split(',')[0]}</span>
                       <span className={`text-[7px] font-black uppercase px-2 py-0.5 rounded-full border ${mail.status === 'Delivered' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 'bg-rose-50 text-rose-600 border-rose-100'}`}>
                         {mail.status}
                       </span>
                    </div>
                  </div>
                )) : (
                  <div className="flex flex-col items-center justify-center py-24 text-center space-y-4">
                    <div className="p-6 bg-slate-50 rounded-full"><Inbox size={48} className="text-slate-200" /></div>
                    <p className="text-slate-400 font-bold text-xs uppercase tracking-widest">No Emails Sent Yet</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeSubTab === 'security' && (
            <div className="bg-white rounded-2xl md:rounded-[2rem] p-6 md:p-8 border border-slate-100 shadow-sm space-y-6">
               <h3 className="text-lg font-black text-slate-800 flex items-center gap-2"><Shield size={20} className="text-indigo-600" /> Security Hub</h3>
               <div className="space-y-4">
                  <SecurityToggle label="End-to-End API Encryption" active={true} />
                  <SecurityToggle label="AI Image Analysis Privacy" active={true} />
                  <SecurityToggle label="MySQL Cloud Syncing" active={dbStatus === 'connected'} />
                  
                  <div className="p-5 bg-rose-50 rounded-2xl border-2 border-rose-100 mt-10">
                    <div className="flex items-center gap-3 text-rose-600 mb-2">
                       <AlertCircle size={18} />
                       <p className="font-black text-[10px] uppercase tracking-widest">Danger Zone</p>
                    </div>
                    <p className="text-xs text-rose-500 font-medium mb-4">This will permanently delete your local cache and server records.</p>
                    <button className="w-full bg-white text-rose-600 font-black py-3 rounded-xl border border-rose-200 hover:bg-rose-600 hover:text-white transition-all text-[10px] uppercase tracking-widest">Factory Reset System</button>
                  </div>
               </div>
            </div>
          )}
        </div>

        <div className="space-y-6">
           <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm">
             <h4 className="font-black text-slate-900 text-sm mb-4 flex items-center gap-2"><Activity size={18} className="text-emerald-500" /> Diagnostic Pulse</h4>
             <div className="space-y-4">
                <StatusRow label="Local API Bridge" status={dbStatus === 'connected' ? "Healthy" : "Offline"} healthy={dbStatus === 'connected'} />
                <StatusRow label="DB Engine" status="MySQL 8.0" healthy={dbStatus === 'connected'} />
                <StatusRow label="Mail Server" status="SMTP Ready" healthy={true} />
                <StatusRow label="Gemini AI" status="Live" healthy={true} />
             </div>
           </div>

           <div className="bg-slate-900 rounded-2xl p-6 text-white shadow-xl relative overflow-hidden group">
              <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:scale-125 transition-transform"><Database size={80} /></div>
              <Shield size={32} className="text-indigo-400 mb-4" />
              <h4 className="text-base font-black mb-1">Persistent Node</h4>
              <p className="text-indigo-100/60 text-[10px] font-medium leading-relaxed">Your data remains safe on your local MySQL instance even when you log out or switch devices.</p>
              <div className="mt-6 pt-6 border-t border-white/10 flex items-center justify-between">
                 <span className="text-[8px] font-black uppercase text-slate-500 tracking-widest">Encryption</span>
                 <span className="text-[10px] font-black text-emerald-400">AES-256</span>
              </div>
           </div>
        </div>
      </div>

      {/* Modal for Mail */}
      {selectedMail && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in duration-200">
            <div className="p-6 border-b border-slate-50 flex justify-between items-center bg-slate-50">
               <h3 className="text-base font-black text-slate-900 truncate pr-4">{selectedMail.subject}</h3>
               <button onClick={() => setSelectedMail(null)} className="p-2 text-slate-400 hover:text-indigo-600 transition-colors"><X size={20} /></button>
            </div>
            <div className="p-8 space-y-6">
               <div className="text-slate-600 font-medium leading-relaxed whitespace-pre-wrap text-sm md:text-base max-h-[50vh] overflow-y-auto no-scrollbar bg-slate-50 p-6 rounded-2xl border border-slate-100">
                 {selectedMail.body}
               </div>
               <div className="flex justify-between items-center text-[10px] font-black text-slate-400 uppercase tracking-widest">
                  <span>Timestamp: {selectedMail.date}</span>
                  <span className="text-emerald-500">Successfully Dispatched</span>
               </div>
            </div>
            <div className="p-6 bg-slate-50 flex justify-end">
               <button onClick={() => setSelectedMail(null)} className="px-10 py-3.5 bg-indigo-600 text-white rounded-xl font-black text-xs uppercase tracking-widest shadow-lg hover:bg-indigo-700 transition-all">Close Viewer</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const TabBtn = ({ active, onClick, icon }: any) => (
  <button onClick={onClick} className={`flex-1 sm:flex-none p-3.5 rounded-2xl transition-all ${active ? 'bg-indigo-600 text-white shadow-lg' : 'bg-slate-50 text-slate-400 hover:bg-white hover:text-indigo-600 border border-transparent hover:border-slate-200'}`}>
    {icon}
  </button>
);

const StatusRow = ({ label, status, healthy }: any) => (
  <div className="flex justify-between items-center py-1.5">
    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">{label}</span>
    <span className={`text-[8px] font-black uppercase px-2.5 py-0.5 rounded-full border ${healthy ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 'bg-rose-50 text-rose-600 border-rose-100'}`}>
      {status}
    </span>
  </div>
);

const SecurityToggle = ({ label, active }: any) => (
  <div className="flex justify-between items-center py-2">
    <span className="text-xs font-bold text-slate-700">{label}</span>
    <div className={`w-10 h-5 rounded-full p-0.5 transition-all cursor-pointer ${active ? 'bg-emerald-500' : 'bg-slate-200'}`}>
      <div className={`w-4 h-4 bg-white rounded-full transition-transform shadow-sm ${active ? 'translate-x-5' : 'translate-x-0'}`}></div>
    </div>
  </div>
);

export default Profile;
