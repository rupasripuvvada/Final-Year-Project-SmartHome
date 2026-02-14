import { db } from './db';

export const NotificationService = {
  /**
   * Request permission for desktop alerts.
   */
  async requestPermission() {
    if (!("Notification" in window)) {
      console.warn("Browser does not support notifications.");
      return false;
    }
    
    if (Notification.permission !== "granted") {
      const permission = await Notification.requestPermission();
      return permission === "granted";
    }
    return true;
  },

  /**
   * Scans inventory, saves to local history, and triggers system alert.
   */
  async checkAndNotify() {
    const now = new Date();
    const threeDaysFromNow = new Date();
    threeDaysFromNow.setDate(now.getDate() + 3);

    // Fetch local data from Dexie
    const inventory = await db.inventory.toArray();
    
    // Filter for critical items (expiring within 3 days)
    const criticalItems = inventory.filter(item => {
      const expiry = new Date(item.expiryDate);
      return expiry <= threeDaysFromNow && expiry >= now;
    });

    if (criticalItems.length > 0) {
      const title = "SmartHome AI Assistant";
      const message = criticalItems.length === 1 
        ? `${criticalItems[0].name} is expiring soon!`
        : `${criticalItems.length} items are nearing expiry. Check your pantry!`;

      // 1. SAVE TO LOCAL HISTORY (IndexedDB)
      // This allows the NotificationPanel to show the history even if the popup is closed.
      await db.notifications.add({
        title,
        message,
        date: new Date().toISOString(),
        isRead: false
      });

      // 2. TRIGGER SYSTEM ALERT
      // This creates the actual desktop popup.
      if (Notification.permission === "granted") {
        new Notification(title, {
          body: message,
          icon: "/logo192.png", 
          tag: "expiry-alert" // Overwrites previous alerts to avoid spamming
        });
      }
    }
  }
};