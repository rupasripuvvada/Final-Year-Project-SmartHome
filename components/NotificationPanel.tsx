import React from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../services/db';
import { Bell } from 'lucide-react';

const NotificationPanel = () => {
  const alerts = useLiveQuery(() => db.notifications.orderBy('date').reverse().toArray()) || [];

  return (
    <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100">
      <h3 className="font-black text-slate-800 mb-4 uppercase text-[10px] tracking-widest">Local Alert History</h3>
      <div className="space-y-3">
        {alerts.map(alert => (
          <div key={alert.id} className={`p-4 rounded-2xl flex gap-3 ${alert.isRead ? 'bg-slate-50' : 'bg-indigo-50 border border-indigo-100'}`}>
            <Bell size={16} className={alert.isRead ? 'text-slate-400' : 'text-indigo-600'} />
            <div>
              <p className="text-sm font-bold text-slate-800">{alert.title}</p>
              <p className="text-xs text-slate-500">{alert.message}</p>
              <p className="text-[9px] text-slate-400 mt-1">{new Date(alert.date).toLocaleString()}</p>
            </div>
          </div>
        ))}
        {alerts.length === 0 && (
          <p className="text-center text-slate-400 text-xs py-10">No recent alerts.</p>
        )}
      </div>
    </div>
  );
};

export default NotificationPanel;