import React, { useState } from 'react';
import { ChefHat, Search, Loader2, Clock, Users, ArrowRight, Plus, CheckCircle2, AlertCircle, ShoppingCart, UtensilsCrossed, Flame, Info, X } from 'lucide-react';
import { InventoryItem, FamilyProfile, Recipe } from '../types';
import { generateRecipes, getRecipeForMeal } from '../services/geminiService';

interface Props {
  inventory: InventoryItem[];
  profile: FamilyProfile;
  savedRecipes: Recipe[];
  onUpdateRecipes: (recipes: Recipe[]) => void;
  onCook: (recipe: Recipe, planContext?: { date: string, type: string }) => void;
}

const Recipes: React.FC<Props> = ({ inventory, profile, savedRecipes, onUpdateRecipes, onCook }) => {
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRecipe, setSelectedRecipe] = useState<Recipe | null>(null);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);

  const handleGenerate = async () => {
    setLoading(true);
    try {
      const results = await generateRecipes(inventory, profile);
      onUpdateRecipes(results);
    } catch (err) {
      console.error("Recipe Generation Error:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setLoading(true);
    try {
      const result = await getRecipeForMeal(searchQuery, inventory, profile);
      onUpdateRecipes([result, ...savedRecipes].slice(0, 9));
      setSearchQuery('');
    } catch (err) {
      console.error("Search Error:", err);
    } finally {
      setLoading(false);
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

  return (
    <div className="space-y-6 md:space-y-10 animate-in fade-in duration-500 pb-20">
      {/* Header & Search Section */}
      <div className="bg-white rounded-[2.5rem] p-8 md:p-12 border border-slate-100 shadow-sm space-y-8">
        <div className="flex flex-col md:flex-row items-end justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-3 text-indigo-600 mb-2">
              <div className="p-3 bg-indigo-50 rounded-2xl">
                <ChefHat size={28} strokeWidth={2.5} />
              </div>
              <span className="text-[10px] font-black uppercase tracking-[0.2em]">Smart Culinary Assistant</span>
            </div>
            <h2 className="text-3xl md:text-5xl font-black text-slate-900 tracking-tight leading-none">
              What's for dinner?
            </h2>
            <p className="text-slate-400 font-medium text-base">We've found recipes tailored for your <span className="text-slate-900 font-bold">{profile.size}-person</span> household.</p>
          </div>
          
          <button 
            onClick={handleGenerate}
            disabled={loading || inventory.length === 0}
            className="w-full md:w-auto bg-slate-900 hover:bg-indigo-600 disabled:bg-slate-200 text-white px-10 py-5 rounded-2xl font-black flex items-center justify-center gap-3 transition-all shadow-xl active:scale-95 group"
          >
            {loading ? <Loader2 className="animate-spin" size={20} /> : <Sparkles size={20} className="group-hover:rotate-12 transition-transform" />}
            {loading ? 'Analyzing Pantry...' : 'AI Recommendation'}
          </button>
        </div>

        <form onSubmit={handleSearch} className="relative group">
          <div className="absolute inset-y-0 left-6 flex items-center pointer-events-none">
            <Search className="text-slate-300 group-focus-within:text-indigo-500 transition-colors" size={22} />
          </div>
          <input 
            type="text" 
            placeholder="Search e.g. 'Low carb chicken dinner' or 'Quick snacks'..."
            className="w-full pl-16 pr-40 py-5 md:py-6 bg-slate-50 border-2 border-transparent rounded-[2rem] focus:bg-white focus:border-indigo-100 focus:ring-4 focus:ring-indigo-50/50 outline-none transition-all font-bold text-slate-800 placeholder:text-slate-300 text-base md:text-lg"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <button 
            type="submit" 
            className="absolute right-3 top-1/2 -translate-y-1/2 bg-indigo-600 text-white px-8 py-3 md:py-4 rounded-3xl font-black text-sm hover:bg-indigo-700 shadow-lg transition-all active:scale-95"
          >
            Ask Chef
          </button>
        </form>
      </div>

      {/* Recipe Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8 md:gap-10">
        {savedRecipes.map((recipe, idx) => (
          <div 
            key={recipe.id || idx}
            onClick={() => { setSelectedRecipe(recipe); setCompletedSteps([]); }}
            className="bg-white rounded-[2.5rem] overflow-hidden border border-slate-100 shadow-sm hover:shadow-2xl hover:-translate-y-2 transition-all group cursor-pointer"
          >
            <div className="relative h-64 md:h-72 bg-slate-100 overflow-hidden">
              <img 
                src={`https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&q=80&w=800&h=600&sig=${idx}`} 
                alt={recipe.title}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-1000"
              />
              <div className="absolute top-6 left-6 flex gap-2">
                <span className="bg-white/90 backdrop-blur-md px-4 py-2 rounded-2xl text-[10px] font-black text-slate-800 flex items-center gap-2 shadow-sm uppercase tracking-widest">
                  <Clock size={14} className="text-indigo-600" /> {recipe.prepTime}
                </span>
              </div>
              <div className="absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-black/60 to-transparent">
                 <div className="flex gap-2">
                    {recipe.matchingItems.slice(0, 2).map(item => (
                      <span key={item} className="text-[8px] bg-emerald-500 text-white font-black px-2 py-1 rounded-lg uppercase tracking-widest shadow-sm">
                        {item}
                      </span>
                    ))}
                 </div>
              </div>
            </div>
            <div className="p-8">
              <h3 className="text-xl md:text-2xl font-black text-slate-900 mb-6 leading-tight group-hover:text-indigo-600 transition-colors line-clamp-2">{recipe.title}</h3>
              <div className="flex items-center justify-between pt-6 border-t border-slate-50">
                <div className="flex items-center gap-2 text-slate-400">
                  <UtensilsCrossed size={16} />
                  <span className="text-[10px] font-black uppercase tracking-widest">{recipe.ingredients.length} Ingredients</span>
                </div>
                <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white transition-all shadow-sm">
                   <ArrowRight size={20} strokeWidth={3} />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Empty State */}
      {!loading && savedRecipes.length === 0 && (
        <div className="text-center py-24 md:py-40 bg-white rounded-[3rem] border-2 border-dashed border-slate-100 p-12">
          <div className="inline-block p-10 bg-slate-50 rounded-full mb-8 text-slate-200">
            <UtensilsCrossed size={80} strokeWidth={1} />
          </div>
          <h3 className="text-slate-900 font-black text-3xl">Pantry is ready.</h3>
          <p className="text-slate-400 font-medium max-w-sm mx-auto mt-4 text-lg">Your fridge is stocked! Hit "AI Recommendation" to see what we can whip up.</p>
        </div>
      )}

      {/* Recipe Detail Modal */}
      {selectedRecipe && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 md:p-10 bg-slate-900/80 backdrop-blur-md animate-in fade-in duration-300">
          <div className="bg-white w-full max-w-6xl rounded-[3rem] shadow-2xl max-h-full overflow-hidden flex flex-col md:flex-row relative">
            <button 
              onClick={() => setSelectedRecipe(null)}
              className="absolute top-6 right-6 md:top-8 md:right-8 z-[110] bg-white/20 hover:bg-rose-500 p-3 rounded-2xl text-white backdrop-blur-md transition-all shadow-xl group"
            >
              <X size={24} className="group-hover:rotate-90 transition-transform" />
            </button>

            {/* Left Column */}
            <div className="md:w-2/5 h-64 md:h-auto relative flex-shrink-0">
              <img 
                src={`https://images.unsplash.com/photo-1493770348161-369560ae357d?auto=format&fit=crop&q=80&w=1200&h=1600`} 
                alt={selectedRecipe.title}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-transparent to-transparent"></div>
              <div className="absolute bottom-10 left-10 right-10 text-white">
                <span className="bg-indigo-600 px-4 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest mb-4 inline-block">Recipe Profile</span>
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
            
            {/* Right Column */}
            <div className="flex-1 bg-white overflow-y-auto no-scrollbar flex flex-col">
              <div className="p-8 md:p-14 space-y-12">
                <section>
                  <div className="flex items-center justify-between mb-8">
                    <h4 className="text-[12px] font-black uppercase text-indigo-600 tracking-[0.2em] flex items-center gap-2">
                      <ShoppingCart size={18} /> What you need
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
                      <Flame size={18} /> Step-by-Step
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
                    <span className="text-[9px] font-black uppercase tracking-widest">Inventory Management</span>
                  </div>
                  <p className="text-xs font-bold text-slate-400 italic">Quantities will be deducted upon completion.</p>
                </div>
                <button 
                  onClick={() => { onCook(selectedRecipe); setSelectedRecipe(null); }}
                  className="w-full sm:w-auto bg-indigo-600 text-white px-12 py-5 rounded-2xl font-black text-sm uppercase tracking-widest shadow-2xl shadow-indigo-200 hover:bg-indigo-700 active:scale-95 transition-all flex items-center justify-center gap-3"
                >
                  <UtensilsCrossed size={18} /> I've finished cooking
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const Sparkles = ({ size, className }: any) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/>
    <path d="M5 3v4"/><path d="M19 17v4"/><path d="M3 5h4"/><path d="M17 19h4"/>
  </svg>
);

export default Recipes;