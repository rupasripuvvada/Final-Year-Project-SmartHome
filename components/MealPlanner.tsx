import React, { useState } from 'react';
import { Calendar as CalendarIcon, Loader2, Sparkles, RefreshCw, X, Clock, ChefHat, CheckCircle2, AlertCircle, UtensilsCrossed, Flame, ShoppingCart, Users, Info, ArrowRight } from 'lucide-react';
import { InventoryItem, FamilyProfile, MealPlanDay, Recipe } from '../types';
import { generateMealPlan, getRecipeForMeal } from '../services/geminiService';

interface Props {
  inventory: InventoryItem[];
  profile: FamilyProfile;
  currentPlan: MealPlanDay[];
  onUpdatePlan: (plan: MealPlanDay[]) => void;
  onCook: (recipe: Recipe, planContext?: { date: string, type: string }) => void;
}

const MealPlanner: React.FC<Props> = ({ inventory, profile, currentPlan, onUpdatePlan, onCook }) => {
  const [loading, setLoading] = useState(false);
  const [fetchingRecipe, setFetchingRecipe] = useState(false);
  const [selectedRecipe, setSelectedRecipe] = useState<Recipe | null>(null);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  // Added state to track which meal in the plan is being cooked
  const [activeMealContext, setActiveMealContext] = useState<{ date: string, type: string } | null>(null);

  const handleGeneratePlan = async () => {
    setLoading(true);
    const today = new Date().toISOString().split('T')[0];
    try {
      const results = await generateMealPlan(inventory, profile, today);
      onUpdatePlan(results);
    } catch (err) {
      console.error("Meal Plan Error:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleMealClick = async (mealTitle: string, date: string, type: string) => {
    if (!mealTitle || mealTitle.toLowerCase().includes('cooked') || mealTitle.toLowerCase().includes('none')) return;
    setFetchingRecipe(true);
    setCompletedSteps([]);
    setActiveMealContext({ date, type });
    try {
      const recipe = await getRecipeForMeal(mealTitle, inventory, profile);
      setSelectedRecipe(recipe);
    } catch (err) {
      console.error("Recipe Fetch Error:", err);
    } finally {
      setFetchingRecipe(false);
    }
  };

  const checkInStock = (ingredientName: string) => {
    return inventory.some(item => 
      item.name.toLowerCase().includes(ingredientName.toLowerCase()) || 
      ingredientName.toLowerCase().includes(item.name.toLowerCase())
    );
  };

  const toggleStep = (idx: number) => {
    setCompletedSteps(prev => 
      prev.includes(idx) ? prev.filter(s => s !== idx) : [...prev, idx]
    );
  };

  const formatDateLabel = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-20">
      {/* Header Card */}
      <div className="bg-white rounded-[2.5rem] p-8 md:p-12 border border-slate-100 shadow-sm flex flex-col md:flex-row items-center justify-between gap-8">
        <div className="space-y-2 text-center md:text-left">
          <div className="flex items-center gap-3 text-amber-500 mb-2 justify-center md:justify-start">
            <Sparkles size={24} strokeWidth={2.5} />
            <span className="text-[10px] font-black uppercase tracking-[0.2em]">Inventory-Locked Planner</span>
          </div>
          <h2 className="text-3xl font-black text-slate-900 tracking-tight">Zero-Waste Schedule</h2>
          <p className="text-slate-500 font-medium text-base">We prioritize ingredients about to expire. No shopping required.</p>
        </div>
        <button 
          onClick={handleGeneratePlan}
          disabled={loading || inventory.length === 0}
          className="bg-slate-900 hover:bg-indigo-600 disabled:bg-slate-200 text-white px-10 py-5 rounded-2xl font-black flex items-center gap-3 transition-all shadow-xl active:scale-95 group"
        >
          {loading ? <Loader2 className="animate-spin" size={20} /> : <RefreshCw className="group-hover:rotate-180 transition-transform duration-700" size={20} />}
          {loading ? 'Consulting Chef...' : 'Generate Weekly Plan'}
        </button>
      </div>

      {/* Plan View */}
      <div className="grid grid-cols-1 gap-8">
        {currentPlan && currentPlan.length > 0 ? currentPlan.map((day, idx) => (
          <div key={idx} className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm overflow-hidden flex flex-col lg:flex-row hover:border-indigo-200 group transition-all">
            <div className="w-full lg:w-64 bg-slate-50 p-10 flex flex-col items-center justify-center border-b lg:border-b-0 lg:border-r group-hover:bg-indigo-50/50 transition-colors">
              <span className="text-[10px] font-black uppercase tracking-widest text-indigo-500 mb-2">{day.dayName}</span>
              <span className="text-3xl font-black text-slate-900">{formatDateLabel(day.date)}</span>
              <div className="mt-6 w-16 h-1 bg-indigo-100 rounded-full group-hover:bg-indigo-300 transition-colors"></div>
            </div>
            <div className="flex-1 grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-100">
              <MealSlot label="Breakfast" value={day.breakfast} icon="🍳" onClick={() => handleMealClick(day.breakfast, day.date, 'breakfast')} />
              <MealSlot label="Lunch" value={day.lunch} icon="🥗" onClick={() => handleMealClick(day.lunch, day.date, 'lunch')} />
              <MealSlot label="Dinner" value={day.dinner} icon="🍲" onClick={() => handleMealClick(day.dinner, day.date, 'dinner')} />
            </div>
          </div>
        )) : (
          <div className="text-center py-32 bg-white rounded-[3rem] border-2 border-dashed border-slate-100 p-12">
            <div className="inline-block p-10 bg-slate-50 rounded-full mb-8 text-slate-200">
              <CalendarIcon size={80} strokeWidth={1} />
            </div>
            <h3 className="text-slate-900 font-black text-3xl">Pantry-to-Plate.</h3>
            <p className="text-slate-400 font-medium max-w-sm mx-auto mb-10 text-lg leading-relaxed">Let AI create a balanced meal schedule using ONLY items that are already in your kitchen.</p>
            <button 
              onClick={handleGeneratePlan}
              disabled={inventory.length === 0}
              className="px-12 py-5 bg-indigo-600 text-white rounded-2xl font-black uppercase tracking-widest hover:bg-indigo-700 shadow-2xl shadow-indigo-100 active:scale-95 transition-all"
            >
              Start Planning
            </button>
          </div>
        )}
      </div>

      {/* Recipe Detail Modal */}
      {(fetchingRecipe || selectedRecipe) && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 md:p-10 bg-slate-900/80 backdrop-blur-md animate-in fade-in duration-300">
          <div className="bg-white w-full max-w-6xl rounded-[3rem] shadow-2xl max-h-full overflow-hidden flex flex-col md:flex-row relative">
            
            {fetchingRecipe ? (
              <div className="w-full flex flex-col items-center justify-center py-40 gap-8 bg-white">
                <div className="relative">
                  <div className="w-24 h-24 border-8 border-indigo-50 border-t-indigo-600 rounded-full animate-spin"></div>
                  <ChefHat size={32} className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-indigo-600" />
                </div>
                <div className="text-center space-y-2">
                  <p className="text-2xl font-black text-slate-900">Chef AI is writing the steps...</p>
                  <p className="text-slate-400 font-medium italic">Scaling ingredients for your family size.</p>
                </div>
              </div>
            ) : selectedRecipe && (
              <>
                <button 
                  onClick={() => setSelectedRecipe(null)}
                  className="absolute top-6 right-6 md:top-8 md:right-8 z-[110] bg-white/20 hover:bg-rose-500 p-3 rounded-2xl text-white backdrop-blur-md transition-all shadow-xl group"
                >
                  <X size={24} className="group-hover:rotate-90 transition-transform" />
                </button>

                {/* Left Column: Media */}
                <div className="md:w-2/5 h-64 md:h-auto relative flex-shrink-0">
                  <img 
                    src={`https://images.unsplash.com/photo-1547592166-23ac45744acd?auto=format&fit=crop&q=80&w=1200&h=1600`} 
                    alt={selectedRecipe.title}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-transparent to-transparent"></div>
                  <div className="absolute bottom-10 left-10 right-10 text-white">
                    <span className="bg-amber-500 px-4 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest mb-4 inline-block">Plan Recommendation</span>
                    <h2 className="text-3xl md:text-4xl font-black mb-6 leading-tight">{selectedRecipe.title}</h2>
                    <div className="flex gap-8 border-t border-white/20 pt-6">
                      <div className="space-y-1">
                        <p className="text-[8px] font-black uppercase text-indigo-400 tracking-widest">Timing</p>
                        <p className="font-bold flex items-center gap-2"><Clock size={16} /> {selectedRecipe.prepTime}</p>
                      </div>
                      <div className="space-y-1">
                        <p className="text-[8px] font-black uppercase text-indigo-400 tracking-widest">Yields</p>
                        <p className="font-bold flex items-center gap-2"><Users size={16} /> {profile.size} Servings</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Column: Steps */}
                <div className="flex-1 bg-white overflow-y-auto no-scrollbar flex flex-col">
                  <div className="p-8 md:p-14 space-y-12">
                    <section>
                      <div className="flex items-center justify-between mb-8">
                        <h4 className="text-[12px] font-black uppercase text-indigo-600 tracking-[0.2em] flex items-center gap-2">
                          <ShoppingCart size={18} /> Requirements
                        </h4>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {selectedRecipe.ingredients.map((ing, i) => {
                          const inStock = checkInStock(ing.name);
                          return (
                            <div key={i} className={`p-4 rounded-2xl border transition-all flex items-center justify-between ${inStock ? 'bg-emerald-50/50 border-emerald-100' : 'bg-slate-50 border-slate-100'}`}>
                              <div className="flex items-center gap-3">
                                {inStock ? <CheckCircle2 size={18} className="text-emerald-500" /> : <AlertCircle size={18} className="text-amber-500" />}
                                <span className="font-bold text-slate-800 text-sm">{ing.name}</span>
                              </div>
                              <span className="text-[10px] font-black text-indigo-600 bg-white px-2 py-1 rounded-lg shadow-sm">{ing.amount}</span>
                            </div>
                          );
                        })}
                      </div>
                    </section>

                    <section>
                      <div className="flex items-center justify-between mb-8">
                        <h4 className="text-[12px] font-black uppercase text-indigo-600 tracking-[0.2em] flex items-center gap-2">
                          <Flame size={18} /> Execution
                        </h4>
                        <span className="text-[10px] font-black text-slate-400 uppercase">{completedSteps.length} / {selectedRecipe.instructions.length} Complete</span>
                      </div>
                      <div className="space-y-6">
                        {selectedRecipe.instructions.map((step, i) => (
                          <div 
                            key={i} 
                            onClick={() => toggleStep(i)}
                            className={`flex gap-6 p-6 rounded-3xl border-2 transition-all cursor-pointer group ${
                              completedSteps.includes(i) 
                                ? 'bg-slate-50 border-transparent opacity-50 grayscale' 
                                : 'bg-white border-slate-50 hover:border-indigo-100 shadow-sm'
                            }`}
                          >
                            <div className={`shrink-0 w-10 h-10 rounded-2xl flex items-center justify-center font-black text-lg transition-colors ${
                              completedSteps.includes(i) ? 'bg-emerald-500 text-white' : 'bg-slate-100 text-slate-400 group-hover:bg-indigo-600 group-hover:text-white'
                            }`}>
                              {completedSteps.includes(i) ? <CheckCircle2 size={20} /> : i + 1}
                            </div>
                            <p className={`font-medium leading-relaxed text-base transition-colors ${completedSteps.includes(i) ? 'text-slate-400 line-through' : 'text-slate-700'}`}>
                              {step}
                            </p>
                          </div>
                        ))}
                      </div>
                    </section>
                  </div>

                  <div className="sticky bottom-0 left-0 right-0 p-8 md:p-12 bg-white/80 backdrop-blur-xl border-t border-slate-100 flex items-center justify-between gap-6">
                    <div className="hidden sm:block">
                      <div className="flex items-center gap-2 text-slate-500 mb-1">
                        <Info size={14} />
                        <span className="text-[9px] font-black uppercase tracking-widest">Inventory Deduction</span>
                      </div>
                      <p className="text-xs font-bold text-slate-400 italic">Ingredients will be subtracted from pantry upon completion.</p>
                    </div>
                    <button 
                      onClick={() => { 
                        onCook(selectedRecipe, activeMealContext || undefined); 
                        setSelectedRecipe(null); 
                      }}
                      className="w-full sm:w-auto bg-indigo-600 text-white px-12 py-5 rounded-2xl font-black text-sm uppercase tracking-widest shadow-2xl shadow-indigo-200 hover:bg-indigo-700 active:scale-95 transition-all flex items-center justify-center gap-3"
                    >
                      <UtensilsCrossed size={18} /> Finish Cooking
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const MealSlot = ({ label, value, icon, onClick }: { label: string, value: string, icon: string, onClick: () => void }) => {
  const isCooked = value.toLowerCase().includes('cooked');
  return (
    <div 
      onClick={onClick}
      className={`p-10 space-y-5 hover:bg-indigo-50/50 transition-all cursor-pointer relative group/slot flex flex-col items-start ${isCooked ? 'opacity-60 grayscale bg-slate-50/30' : ''}`}
    >
      <div className="flex items-center gap-3">
        <div className={`w-10 h-10 rounded-xl bg-white border border-slate-100 flex items-center justify-center shadow-sm transition-all ${!isCooked && 'group-hover/slot:scale-110 group-hover/slot:shadow-md'}`}>
          <span className="text-xl">{isCooked ? '✅' : icon}</span>
        </div>
        <span className={`text-[11px] uppercase font-black tracking-widest ${isCooked ? 'text-emerald-500' : 'text-slate-400 group-hover/slot:text-indigo-500'} transition-colors`}>{label}</span>
      </div>
      <p className={`font-black leading-tight text-xl transition-colors line-clamp-3 ${isCooked ? 'text-emerald-600 italic' : 'text-slate-900 group-hover/slot:text-indigo-700'}`}>{value}</p>
      
      {!isCooked && (
        <div className="mt-auto pt-4 flex items-center gap-2 opacity-0 group-hover/slot:opacity-100 transition-all translate-y-2 group-hover/slot:translate-y-0">
          <span className="text-[10px] font-black text-indigo-600 uppercase tracking-widest">Recipe Details</span>
          <ArrowRight size={14} className="text-indigo-600" />
        </div>
      )}
    </div>
  );
};

export default MealPlanner;