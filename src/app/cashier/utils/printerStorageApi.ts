// Printer storage API with localStorage fallback (backend-ready structure)
// Supports CRUD operations for printer devices and transaction management

import { DeviceIdentity, ConnectionStatus } from "./bluetoothUtils";

// Persistent session types and IndexedDB fallback
interface PrinterSession {
  hasEverConnected: boolean;
  lastKnownDevice: DeviceIdentity | null;
  lastKnownStatus: ConnectionStatus | null;
  lastUpdated: string;
}

const IDB_DB_NAME = "printerStore";
const IDB_STORE = "kv";
const SESSION_KEY = "printerSession";

async function idbGet(key: string): Promise<any | null> {
  try {
    const openReq = indexedDB.open(IDB_DB_NAME, 1);
    return await new Promise((resolve, reject) => {
      openReq.onupgradeneeded = () => {
        const db = openReq.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      openReq.onerror = () => reject(openReq.error);
      openReq.onsuccess = () => {
        const db = openReq.result;
        const tx = db.transaction(IDB_STORE, "readonly");
        const store = tx.objectStore(IDB_STORE);
        const getReq = store.get(key);
        getReq.onsuccess = () => resolve(getReq.result ?? null);
        getReq.onerror = () => reject(getReq.error);
      };
    });
  } catch {
    return null;
  }
}

async function idbSet(key: string, value: any): Promise<void> {
  try {
    const openReq = indexedDB.open(IDB_DB_NAME, 1);
    await new Promise<void>((resolve, reject) => {
      openReq.onupgradeneeded = () => {
        const db = openReq.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      openReq.onerror = () => reject(openReq.error);
      openReq.onsuccess = () => {
        const db = openReq.result;
        const tx = db.transaction(IDB_STORE, "readwrite");
        const store = tx.objectStore(IDB_STORE);
        const putReq = store.put(value, key);
        putReq.onsuccess = () => resolve();
        putReq.onerror = () => reject(putReq.error);
      };
    });
  } catch {}
}

async function idbDelete(key: string): Promise<void> {
  try {
    const openReq = indexedDB.open(IDB_DB_NAME, 1);
    await new Promise<void>((resolve, reject) => {
      openReq.onupgradeneeded = () => {
        const db = openReq.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      openReq.onerror = () => reject(openReq.error);
      openReq.onsuccess = () => {
        const db = openReq.result;
        const tx = db.transaction(IDB_STORE, "readwrite");
        const store = tx.objectStore(IDB_STORE);
        const delReq = store.delete(key);
        delReq.onsuccess = () => resolve();
        delReq.onerror = () => reject(delReq.error);
      };
    });
  } catch {}
}

export const savePersistentPrinterSession = async (partial: Partial<PrinterSession>): Promise<void> => {
  const next: PrinterSession = {
    hasEverConnected: !!partial.hasEverConnected,
    lastKnownDevice: partial.lastKnownDevice ?? null,
    lastKnownStatus: partial.lastKnownStatus ?? null,
    lastUpdated: new Date().toISOString(),
  };
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const prevRaw = localStorage.getItem(SESSION_KEY);
      const prev: PrinterSession | null = prevRaw ? JSON.parse(prevRaw) : null;
      const merged: PrinterSession = {
        hasEverConnected: next.hasEverConnected || !!prev?.hasEverConnected,
        lastKnownDevice: next.lastKnownDevice ?? prev?.lastKnownDevice ?? null,
        lastKnownStatus: next.lastKnownStatus ?? prev?.lastKnownStatus ?? null,
        lastUpdated: next.lastUpdated,
      };
      localStorage.setItem(SESSION_KEY, JSON.stringify(merged));
      await idbSet(SESSION_KEY, merged);
      return;
    }
  } catch {}
  await idbSet(SESSION_KEY, next);
};

export const getPersistentPrinterSession = async (): Promise<PrinterSession | null> => {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = localStorage.getItem(SESSION_KEY);
      if (raw) return JSON.parse(raw) as PrinterSession;
    }
  } catch {}
  const idbVal = await idbGet(SESSION_KEY);
  return idbVal as PrinterSession | null;
};

export const clearPersistentPrinterSession = async (): Promise<void> => {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      localStorage.removeItem(SESSION_KEY);
    }
  } catch {}
  await idbDelete(SESSION_KEY);
};

// Transaction interface
export interface Transaction {
  id: string;
  transactionId: string;
  date: string;
  kasir: string;
  buyerName?: string;
  buyerWhatsapp?: string;
  items: Array<{
    name: string;
    qty: number;
    price: number;
    notes?: string;
  }>;
  subtotal: number;
  discount: number;
  discountType: 'rp' | 'percent';
  total: number;
  paymentMethod: string;
  cashReceived?: number;
  change?: number;
  notes?: string;
  createdAt: string;
}

// CRUD operations for printer device
export const savePrinterDevice = async (device: DeviceIdentity): Promise<void> => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      throw new Error('localStorage not available');
    }

    const deviceData = {
      ...device,
      savedAt: new Date().toISOString()
    };

    localStorage.setItem('printerDevice', JSON.stringify(deviceData));
    await idbSet('printerDevice', deviceData);
    await savePersistentPrinterSession({ hasEverConnected: true, lastKnownDevice: deviceData });
  } catch (error) {
    throw error;
  }
};

export const loadPrinterDevice = async (): Promise<DeviceIdentity | null> => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return null;
    }

    const saved = localStorage.getItem('printerDevice');
    if (saved) {
      const device = JSON.parse(saved) as DeviceIdentity;
      return device;
    }

    const idbDevice = await idbGet('printerDevice');
    if (idbDevice) return idbDevice as DeviceIdentity;

    return null;
  } catch (error) {
    return null;
  }
};

export const deletePrinterDevice = async (): Promise<void> => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }

    localStorage.removeItem('printerDevice');
    localStorage.removeItem('printerStatus');
    try { await idbDelete('printerDevice'); } catch {}
    try { await idbDelete('printerStatus'); } catch {}
    // Remove any persisted reload cooldowns for known MACs if present in status/device
    try {
      const status = localStorage.getItem('printerStatus');
      const device = localStorage.getItem('printerDevice');
      const mac = (() => {
        try { return device ? (JSON.parse(device)?.id || JSON.parse(device)?.mac) : undefined; } catch { return undefined; }
      })();
      if (mac) {
        localStorage.removeItem(`reloadCooldown:${mac}`);
      }
    } catch {}
  } catch (error) {
    throw error;
  }
};

// Reload cooldown helpers (per-printer by MAC)
export const getReloadCooldown = (mac: string): number | null => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = localStorage.getItem(`reloadCooldown:${mac}`);
    return raw ? Number(raw) : null;
  } catch {
    return null;
  }
};

export const setReloadCooldown = (mac: string, timestamp: number): void => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    localStorage.setItem(`reloadCooldown:${mac}`, String(timestamp));
  } catch {}
};

export const clearAllForCurrent = async (): Promise<void> => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const device = localStorage.getItem('printerDevice');
    let mac: string | undefined;
    try { mac = device ? (JSON.parse(device)?.id || JSON.parse(device)?.mac) : undefined; } catch {}

    localStorage.removeItem('printerDevice');
    localStorage.removeItem('printerStatus');
    localStorage.removeItem('printerSettings');
    try { await idbDelete('printerDevice'); } catch {}
    try { await idbDelete('printerStatus'); } catch {}
    try { await idbDelete('printerSettings'); } catch {}
    await clearPersistentPrinterSession();
    if (mac) {
      localStorage.removeItem(`reloadCooldown:${mac}`);
    }
  } catch (e) {}
};

// Connection status management
export const updatePrinterStatus = async (status: ConnectionStatus): Promise<void> => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }

    const statusData = {
      ...status,
      lastUpdated: new Date().toISOString()
    };

    localStorage.setItem('printerStatus', JSON.stringify(statusData));
    await idbSet('printerStatus', statusData);
    await savePersistentPrinterSession({ lastKnownStatus: statusData });
  } catch (error) {
    throw error;
  }
};

export const getPrinterStatus = async (): Promise<ConnectionStatus | null> => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return null;
    }

    const saved = localStorage.getItem('printerStatus');
    if (saved) {
      const status = JSON.parse(saved) as ConnectionStatus;
      return status;
    }

    const idbStatus = await idbGet('printerStatus');
    if (idbStatus) return idbStatus as ConnectionStatus;

    return null;
  } catch (error) {
    return null;
  }
};

// Transaction number management
export const getNextTransactionNumber = async (): Promise<string> => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      throw new Error('localStorage not available');
    }

const today = new Date();
const dateKey = today.toISOString().slice(0, 10).replace(/-/g, ''); // YYYYMMDD format
    
// Load counters from storage
const counters = JSON.parse(localStorage.getItem('transactionCounters') || '{}');
const lastDate = counters.lastDate as string | undefined;
const currentCount = typeof counters[dateKey] === 'number' ? counters[dateKey] : 0;
    
// If lastDate is different, reset counter for new day
if (lastDate !== dateKey) {
counters.lastDate = dateKey;
counters[dateKey] = 1;
} else {
counters[dateKey] = currentCount + 1;
}

localStorage.setItem('transactionCounters', JSON.stringify(counters));
    
const number = String(counters[dateKey]).padStart(3, '0');
const transactionId = `TRX-${dateKey}-${number}`;
    
return transactionId;
} catch (error) {
throw error;
}
};

// Transaction management
export const saveTransaction = async (transaction: Transaction): Promise<void> => {
try {
if (typeof window === 'undefined' || !window.localStorage) {
throw new Error('localStorage not available');
}

// Load existing transactions
const existing = JSON.parse(localStorage.getItem('transactions') || '[]');
    
// Add new transaction to the beginning
const updated = [transaction, ...existing];
    
// Keep only last 1000 transactions to prevent storage bloat
const limited = updated.slice(0, 1000);
    
localStorage.setItem('transactions', JSON.stringify(limited));
} catch (error) {
throw error;
}
};

export const loadTransactions = async (limit: number = 100): Promise<Transaction[]> => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return [];
    }

    const saved = localStorage.getItem('transactions');
    if (!saved) return [];
    
    const all = JSON.parse(saved) as Transaction[];
    const sorted = all.sort((a, b) => {
      const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return timeB - timeA;
    });

    if (limit > 0) {
      return sorted.slice(0, limit);
    }
    
    return sorted;
  } catch (error) {
    return [];
  }
};

export const getTransactionById = async (transactionId: string): Promise<Transaction | null> => {
try {
if (typeof window === 'undefined' || !window.localStorage) {
return null;
}

const saved = localStorage.getItem('transactions');
if (!saved) return null;
    
const all = JSON.parse(saved) as Transaction[];
const found = all.find((t) => t.transactionId === transactionId) || null;
return found;
} catch (error) {
return null;
}
};

// Clear all data (for testing or reset)
export const clearAllData = async (): Promise<void> => {
try {
if (typeof window === 'undefined' || !window.localStorage) {
return;
}
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }

    localStorage.removeItem('printerDevice');
    localStorage.removeItem('printerStatus');
    localStorage.removeItem('transactions');
    localStorage.removeItem('transactionCounters');
  } catch (error) {
    throw error;
  }
};

// Export data for backup
export const exportData = async (): Promise<{
  printerDevice: DeviceIdentity | null;
  printerStatus: ConnectionStatus | null;
  transactions: Transaction[];
  transactionCounters: any;
}> => {
  try {
    const printerDevice = await loadPrinterDevice();
    const printerStatus = await getPrinterStatus();
    const transactions = await loadTransactions(1000);
    const counters = JSON.parse(localStorage.getItem('transactionCounters') || '{}');

    return {
      printerDevice,
      printerStatus,
      transactions,
      transactionCounters: counters
    };
  } catch (error) {
    throw error;
  }
};

// Import data from backup
export const importData = async (data: {
  printerDevice?: DeviceIdentity;
  printerStatus?: ConnectionStatus;
  transactions?: Transaction[];
  transactionCounters?: any;
}): Promise<void> => {
  try {
    if (data.printerDevice) {
      await savePrinterDevice(data.printerDevice);
    }

    if (data.printerStatus) {
      await updatePrinterStatus(data.printerStatus);
    }

    if (data.transactions) {
      localStorage.setItem('transactions', JSON.stringify(data.transactions));
    }

    if (data.transactionCounters) {
      localStorage.setItem('transactionCounters', JSON.stringify(data.transactionCounters));
    }
  } catch (error) {
    throw error;
  }
};
