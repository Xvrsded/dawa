// Notification utilities for sound and vibration
// Supports all devices (mobile, tablet, laptop, desktop)

export type NotificationType = 'success' | 'error' | 'warning' | 'info';

export interface NotificationSettings {
  vibration: boolean;
}

// Default notification settings
const defaultSettings: NotificationSettings = {
  vibration: true
};

// Load notification settings from localStorage
export const loadNotificationSettings = (): NotificationSettings => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return defaultSettings;
    }
    
    const saved = localStorage.getItem('notificationSettings');
    if (saved) {
      const parsed = JSON.parse(saved);
      return { ...defaultSettings, ...parsed };
    }
    
    return defaultSettings;
  } catch (error) {
    console.error('Error loading notification settings:', error);
    return defaultSettings;
  }
};

// Save notification settings to localStorage
export const saveNotificationSettings = (settings: NotificationSettings): void => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }
    
    localStorage.setItem('notificationSettings', JSON.stringify(settings));
  } catch (error) {
    console.error('Error saving notification settings:', error);
  }
};

// Check if vibration API is supported
export const isVibrationSupported = (): boolean => {
  if (typeof window === 'undefined') return false;
  return 'vibrate' in navigator;
};


// Trigger device vibration
export const vibrateDevice = (pattern?: number[]): void => {
  const settings = loadNotificationSettings();
  
  if (!settings.vibration || !isVibrationSupported()) {
    return;
  }
  
  try {
    // Default vibration patterns for different notification types
    const defaultPatterns = {
      success: [100, 50, 100], // Short-short-short
      error: [200, 100, 200], // Long-short-long
      warning: [150, 100, 150], // Medium-short-medium
      info: [100] // Single short
    };
    
    const vibrationPattern = pattern || defaultPatterns.info;
    navigator.vibrate(vibrationPattern);
  } catch (error) {
    console.warn('Could not vibrate device:', error);
  }
};

// Combined notification with vibration and alert
export const notifyWithVibration = async (
  type: NotificationType,
  message: string,
  customPattern?: number[]
): Promise<boolean> => {
  try {
    // Trigger vibration
    vibrateDevice(customPattern);
    
    // Show visual notification (browser notification if supported)
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification('POS System', {
        body: message,
        icon: '/favicon.ico'
      });
    }
    
    return true;
  } catch (error) {
    console.error('Error in notification:', error);
    return false;
  }
};

// Request notification permission
export const requestNotificationPermission = async (): Promise<boolean> => {
  if (!('Notification' in window)) {
    return false;
  }
  
  if (Notification.permission === 'granted') {
    return true;
  }
  
  if (Notification.permission === 'denied') {
    return false;
  }
  
  try {
    const permission = await Notification.requestPermission();
    return permission === 'granted';
  } catch (error) {
    console.error('Error requesting notification permission:', error);
    return false;
  }
};

// Test notification (for settings page)
export const testNotification = async (type: NotificationType): Promise<void> => {
  const message = `Test ${type} notification`;
  await notifyWithVibration(type, message);
};

// Enhanced alert replacement
export const showAlert = async (
  type: NotificationType,
  message: string,
  title?: string
): Promise<boolean> => {
  // Show browser alert as fallback
  const fullMessage = title ? `${title}\n\n${message}` : message;
  
  // Play notification
  await notifyWithVibration(type, message);
  
  // Show alert
  alert(fullMessage);
  
  return true;
};

// Success notification
export const showSuccess = async (message: string, title = 'Berhasil'): Promise<boolean> => {
  return showAlert('success', message, title);
};

// Error notification
export const showError = async (message: string, title = 'Error'): Promise<boolean> => {
  return showAlert('error', message, title);
};

// Warning notification
export const showWarning = async (message: string, title = 'Peringatan'): Promise<boolean> => {
  return showAlert('warning', message, title);
};

// Info notification
export const showInfo = async (message: string, title = 'Informasi'): Promise<boolean> => {
  return showAlert('info', message, title);
};
