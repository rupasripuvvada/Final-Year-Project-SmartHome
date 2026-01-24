import {
  InventoryItem,
  IdentifiedFood,
  WarrantyAsset,
  WasteRecord,
  MealPlanDay,
  FamilyProfile
} from "../types";

/**
 * DB Service: Bridging the SmartHome Frontend to the Real MySQL Backend
 */

const API_BASE_URL = "http://localhost:5000/api";

export const dbService = {
  // -------------------- CONNECTION CHECK --------------------
  async checkConnection(): Promise<boolean> {
    try {
      const controller = new AbortController();
      setTimeout(() => controller.abort(), 1000);

      const res = await fetch(`${API_BASE_URL}/health`, {
        signal: controller.signal
      });

      return res.ok;
    } catch {
      return false;
    }
  },

  // -------------------- EMAIL --------------------
  async sendRealEmail(
    to: string,
    subject: string,
    body: string
  ): Promise<{ success: boolean; status: string }> {
    try {
      const response = await fetch(`${API_BASE_URL}/send-email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to, subject, body })
      });

      const data = await response.json();

      if (!response.ok) {
        return { success: false, status: data?.status || "Failed" };
      }

      return data;
    } catch (err) {
      console.error("❌ Email Dispatch Error:", err);
      return { success: false, status: "Network Error" };
    }
  },

  // -------------------- GENERIC API HELPER --------------------
  async apiRequest(endpoint: string, method = "GET", body?: any) {
    try {
      const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        method,
        headers: { "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined
      });

      if (!response.ok) {
        const text = await response.text();
        throw new Error(text || `API Error ${response.status}`);
      }

      return await response.json();
    } catch (err) {
      console.log(err);
      console.warn(`⚠ Backend unavailable: ${endpoint}`, err);
      return null;
    }
  },

  // -------------------- INVENTORY --------------------
  async getInventory(email: string): Promise<InventoryItem[]> {
    const data = await this.apiRequest(`/inventory?email=${email}`);
    if (!data) {
      const local = localStorage.getItem(`db_inventory_${email}`);
      return local ? JSON.parse(local) : [];
    }

    return data.map((i: any) => ({
      ...i,
      purchaseDate: i.purchase_date,
      expiryDate: i.expiry_date,
      minStockLevel: i.min_stock_level
    }));
  },

  async saveInventory(email: string, items: InventoryItem[]): Promise<void> {
    await this.apiRequest("/inventory", "POST", { email, items });
    localStorage.setItem(`db_inventory_${email}`, JSON.stringify(items));
  },

  // -------------------- FOOD MONITOR --------------------
  async getFoodMonitor(email: string): Promise<IdentifiedFood[]> {
    const data = await this.apiRequest(`/food?email=${email}`);
    if (!data) {
      const local = localStorage.getItem(`db_food_${email}`);
      return local ? JSON.parse(local) : [];
    }

    return data.map((f: any) => ({
      ...f,
      ingredients:
        typeof f.ingredients === "string"
          ? JSON.parse(f.ingredients)
          : f.ingredients,
      freshnessNotes: f.freshness_notes,
      expiryDate: f.expiry_date,
      identifiedAt: f.identified_at
    }));
  },

  async saveFoodMonitor(
    email: string,
    foods: IdentifiedFood[]
  ): Promise<void> {
    await this.apiRequest("/food", "POST", { email, foods });
    localStorage.setItem(`db_food_${email}`, JSON.stringify(foods));
  },

  // -------------------- ASSET VAULT --------------------
  async getAssetVault(email: string): Promise<WarrantyAsset[]> {
    const data = await this.apiRequest(`/vault?email=${email}`);
    if (!data) {
      const local = localStorage.getItem(`db_vault_${email}`);
      return local ? JSON.parse(local) : [];
    }

    return data.map((a: any) => ({
      ...a,
      productName: a.product_name,
      purchaseDate: a.purchase_date,
      expiryDate: a.expiry_date,
      modelNumber: a.model_number
    }));
  },

  async saveAssetVault(
    email: string,
    assets: WarrantyAsset[]
  ): Promise<void> {
    await this.apiRequest("/vault", "POST", { email, assets });
    localStorage.setItem(`db_vault_${email}`, JSON.stringify(assets));
  },

  // -------------------- WASTE HISTORY --------------------
  async getWasteHistory(email: string): Promise<WasteRecord[]> {
    const data = await this.apiRequest(`/waste?email=${email}`);
    if (!data) {
      const local = localStorage.getItem(`db_waste_${email}`);
      return local ? JSON.parse(local) : [];
    }

    return data.map((w: any) => ({
      ...w,
      itemName: w.item_name,
      date: w.waste_date
    }));
  },

  async saveWasteHistory(
    email: string,
    waste: WasteRecord[]
  ): Promise<void> {
    await this.apiRequest("/waste", "POST", { email, waste });
    localStorage.setItem(`db_waste_${email}`, JSON.stringify(waste));
  },

  // -------------------- MEAL PLANS --------------------
  async getMealPlan(email: string): Promise<MealPlanDay[]> {
    const data = await this.apiRequest(`/mealplan?email=${email}`);
    if (!data) {
      const local = localStorage.getItem(`db_mealplan_${email}`);
      return local ? JSON.parse(local) : [];
    }

    return data.map((p: any) => ({
      date: p.plan_date,
      dayName: p.day_name,
      breakfast: p.breakfast,
      lunch: p.lunch,
      dinner: p.dinner
    }));
  },

  async saveMealPlan(
    email: string,
    plan: MealPlanDay[]
  ): Promise<void> {
    await this.apiRequest("/mealplan", "POST", { email, plan });
    localStorage.setItem(`db_mealplan_${email}`, JSON.stringify(plan));
  },

  // -------------------- PROFILE --------------------
  async getProfile(email: string): Promise<FamilyProfile | null> {
    const data = await this.apiRequest(`/profile?email=${email}`);
    if (!data) {
      const local = localStorage.getItem(`db_profile_${email}`);
      return local ? JSON.parse(local) : null;
    }

    return {
      size: data.household_size,
      preference: data.diet_preference,
      allergies:
        typeof data.allergies === "string"
          ? JSON.parse(data.allergies)
          : data.allergies,
      emailAlerts: data.email_alerts === 1
    };
  },

  async saveProfile(
    email: string,
    profile: FamilyProfile
  ): Promise<void> {
    await this.apiRequest("/profile", "POST", { email, profile });
    localStorage.setItem(`db_profile_${email}`, JSON.stringify(profile));
  }
};
