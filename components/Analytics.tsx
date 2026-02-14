import React from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../services/db';
import { 
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell, AreaChart, Area 
} from 'recharts';
import { TrendingDown, PieChart as PieIcon } from 'lucide-react';

// Adding [key: string]: any solves the "Index signature missing" error
interface ChartDataPoint {
  name?: string;
  date?: string;
  value?: number;
  amount?: number;
  [key: string]: string | number | undefined; 
}

const Analytics: React.FC = () => {
  const wasteHistory = useLiveQuery(() => db.wasteHistory.toArray()) || [];
  const inventory = useLiveQuery(() => db.inventory.toArray()) || [];

  // Categorize inventory for Pie Chart
  const categoryData: ChartDataPoint[] = Object.values(
    inventory.reduce((acc: Record<string, ChartDataPoint>, item) => {
      if (!acc[item.category]) {
        acc[item.category] = { name: item.category, value: 0 };
      }
      (acc[item.category].value as number) += 1;
      return acc;
    }, {})
  );

  // Categorize waste for Area Chart
  const wasteByDay: ChartDataPoint[] = Object.values(
    wasteHistory.reduce((acc: Record<string, ChartDataPoint>, record) => {
      if (!acc[record.date]) {
        acc[record.date] = { date: record.date, amount: 0 };
      }
      (acc[record.date].amount as number) += record.quantity;
      return acc;
    }, {})
  ).sort((a, b) => new Date(a.date as string).getTime() - new Date(b.date as string).getTime());

  const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

  return (
    <div className="space-y-8 pb-20">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Waste Trend Chart */}
        <div className="bg-white p-8 rounded-[3rem] border border-slate-100 h-[400px]">
          <div className="flex items-center gap-3 mb-6">
            <TrendingDown className="text-rose-500" />
            <span className="font-black text-[10px] uppercase tracking-widest text-slate-400">Local Waste Trend</span>
          </div>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={wasteByDay}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey="date" hide />
              <Tooltip />
              <Area type="monotone" dataKey="amount" stroke="#ef4444" fill="#fee2e2" strokeWidth={3} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Inventory Pie Chart */}
        <div className="bg-white p-8 rounded-[3rem] border border-slate-100 h-[400px]">
          <div className="flex items-center gap-3 mb-6">
            <PieIcon className="text-indigo-500" />
            <span className="font-black text-[10px] uppercase tracking-widest text-slate-400">Stock Distribution</span>
          </div>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie 
                data={categoryData} 
                dataKey="value" 
                nameKey="name" 
                cx="50%" cy="50%" 
                innerRadius={60} 
                outerRadius={100}
              >
                {categoryData.map((_, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>

      </div>
    </div>
  );
};

export default Analytics;