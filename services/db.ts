import Dexie, { Table } from 'dexie';
import { InventoryItem, IdentifiedFood, WarrantyAsset, WasteRecord, MealPlanDay, FamilyProfile } from '../types';

export interface LocalNotification {
  id?: number;
  title: string;
  message: string;
  date: string;
  isRead: boolean;
}

export class SmartHomeDB extends Dexie {
  inventory!: Table<InventoryItem>;
  foodMonitor!: Table<IdentifiedFood>;
  assetVault!: Table<WarrantyAsset>;
  wasteHistory!: Table<WasteRecord>;
  mealPlan!: Table<MealPlanDay>;
  profile!: Table<FamilyProfile & { email: string }>;
  notifications!: Table<LocalNotification>;

  constructor() {
    super('SmartHomeLocalDB');
    
    // Initial tables
    this.version(1).stores({
      inventory: 'id, name, category, expiryDate',
      foodMonitor: 'id, name, expiryDate',
      assetVault: 'id, productName, expiryDate',
      wasteHistory: 'id, date',
      mealPlan: 'date',
      profile: 'email'
    });

    // Version 2: Added Notifications Table
    this.version(2).stores({
      notifications: '++id, date'
    });
  }
}

export const db = new SmartHomeDB();