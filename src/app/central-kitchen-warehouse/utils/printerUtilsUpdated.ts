// Printer utilities for Warehouse app: only settings helpers, no Bluetooth dependencies

// Printer settings interface
export interface PrinterSettings {
  printerName: string;
  printerModel?: string;
  printerMac?: string;
  printerEnabled: boolean;
  printerConfigName?: string;
  printerAddress: string;
  printerSeries?: string;
  receiptColumns: number;
  receiptCopies: number;
  printLogo: boolean;
  autoPrintManual: boolean;
  isCashierPrinter: boolean;
  lastUpdated?: string;
}

// Load printer settings from localStorage
export const loadPrinterSettings = (): PrinterSettings | null => {
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      return null;
    }

    const savedSettings = window.localStorage.getItem("printerSettings");
    if (savedSettings) {
      const settings = JSON.parse(savedSettings);
      return settings as PrinterSettings;
    }

    return null;
  } catch {
    return null;
  }
};

// Verify printer settings persistence
export const verifyPrinterSettingsPersistence = (): boolean => {
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      return false;
    }

    const settings = window.localStorage.getItem("printerSettings");
    return settings !== null && settings !== "";
  } catch {
    return false;
  }
};

// Restore printer settings from backup (sessionStorage)
export const restorePrinterSettingsFromBackup = (): PrinterSettings | null => {
  try {
    if (typeof window === "undefined" || !window.sessionStorage) {
      return null;
    }

    const backupSettings = window.sessionStorage.getItem("printerSettingsBackup");
    if (backupSettings) {
      const settings = JSON.parse(backupSettings);
      return settings as PrinterSettings;
    }

    return null;
  } catch {
    return null;
  }
};

// Backup printer settings to sessionStorage
export const backupPrinterSettings = (settings: PrinterSettings): void => {
  try {
    if (typeof window === "undefined" || !window.sessionStorage) {
      return;
    }

    window.sessionStorage.setItem("printerSettingsBackup", JSON.stringify(settings));
  } catch {
    // ignore
  }
};
