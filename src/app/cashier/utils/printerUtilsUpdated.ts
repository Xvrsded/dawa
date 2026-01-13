// Updated printer utilities with enhanced Bluetooth support and settings management

import {
  connectToBluetoothPrinter,
  sendDataToPrinter,
  disconnectFromDevice,
  clearConnection,
  getOrCreateConnection,
  ESC_POS_COMMANDS,
  stringToUint8Array,
  combineUint8Arrays,
} from "./bluetoothUtils";
import { connectionService } from "./bluetoothConnectionService";
import { createDynamicConfig } from "./printerConfigManager";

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

// Receipt data interface
export interface ReceiptData {
  header: string;
  date: string;
  items: Array<{
    name: string;
    qty: number;
    price: number;
  }>;
  total: number;
  footer: string;
  paymentMethod?: string;
  change?: number;
}

// Load printer settings from localStorage
export const loadPrinterSettings = (): PrinterSettings | null => {
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      return null;
    }

    const savedSettings = localStorage.getItem("printerSettings");
    if (savedSettings) {
      const settings = JSON.parse(savedSettings);
      return settings as PrinterSettings;
    }

    return null;
  } catch (error) {
    return null;
  }
};

// Verify printer settings persistence
export const verifyPrinterSettingsPersistence = (): boolean => {
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      return false;
    }

    const settings = localStorage.getItem("printerSettings");
    return settings !== null && settings !== "";
  } catch (error) {
    return false;
  }
};

// Restore printer settings from backup (sessionStorage)
export const restorePrinterSettingsFromBackup = (): PrinterSettings | null => {
  try {
    if (typeof window === "undefined" || !window.sessionStorage) {
      return null;
    }

    const backupSettings = sessionStorage.getItem("printerSettingsBackup");
    if (backupSettings) {
      const settings = JSON.parse(backupSettings);
      return settings as PrinterSettings;
    }

    return null;
  } catch (error) {
    return null;
  }
};

// Backup printer settings to sessionStorage
export const backupPrinterSettings = (settings: PrinterSettings): void => {
  try {
    if (typeof window === "undefined" || !window.sessionStorage) {
      return;
    }

    sessionStorage.setItem("printerSettingsBackup", JSON.stringify(settings));
  } catch (error) {}
};

// Print to Iware printer using connection service
export const printToIware = async (
  data: ReceiptData,
  settings: PrinterSettings
): Promise<void> => {
  try {
    // Get connection from service (auto-connects if needed)
    const deviceInfo = await connectionService.getConnectionForPrinting();

    // Format receipt for Iware (58mm thermal printer)
    const receiptData = formatReceiptData(data, settings);

    // Send data to printer
    await sendDataToPrinter(deviceInfo.characteristic, receiptData);
  } catch (error) {
    throw error;
  }
};

// Print to Iware printer with persistent connection (legacy function)
export const printToIwarePersistent = async (
  data: ReceiptData,
  settings: PrinterSettings
): Promise<void> => {
  // Use the new connection service
  return printToIware(data, settings);
};

// Print to Eppos printer using connection service
export const printToEppos = async (
  data: ReceiptData,
  settings: PrinterSettings
): Promise<void> => {
  try {
    // Get connection from service (auto-connects if needed)
    const deviceInfo = await connectionService.getConnectionForPrinting();

    // Format receipt for Eppos (similar to standard ESC/POS)
    const receiptData = formatReceiptData(data, settings);

    // Send data to printer
    await sendDataToPrinter(deviceInfo.characteristic, receiptData);
  } catch (error) {
    throw error;
  }
};

// Print to VSC printer using connection service
export const printToVSC = async (
  data: ReceiptData,
  settings: PrinterSettings
): Promise<void> => {
  try {
    // Get connection from service (auto-connects if needed)
    const deviceInfo = await connectionService.getConnectionForPrinting();

    // Format receipt for VSC (standard ESC/POS)
    const receiptData = formatReceiptData(data, settings);

    // Send data to printer
    await sendDataToPrinter(deviceInfo.characteristic, receiptData);
  } catch (error) {
    throw error;
  }
};

// Format receipt data for thermal printer
const formatReceiptData = (
  data: ReceiptData,
  settings: PrinterSettings
): Uint8Array => {
  const parts: Uint8Array[] = [];

  // Initialize printer
  const user = loadPrinterSettings() || ({} as any);
  const config = createDynamicConfig({
    brand: user?.printerName || 'Printer Iware 58MM',
    paperWidth: user?.paperWidth,
    characterWidth: user?.characterWidth || user?.receiptColumns,
    encoding: user?.encoding,
    chunkSize: user?.chunkSize,
    delayBetweenChunks: user?.delayBetweenChunks,
  });
  // Use standard commands; characterWidth from config
  parts.push(ESC_POS_COMMANDS.INIT);

  // Center alignment for header
  parts.push(ESC_POS_COMMANDS.CENTER);
  parts.push(ESC_POS_COMMANDS.BOLD_ON);
  parts.push(stringToUint8Array(data.header));
  parts.push(ESC_POS_COMMANDS.LF);
  parts.push(ESC_POS_COMMANDS.BOLD_OFF);

  // Date
  parts.push(ESC_POS_COMMANDS.LEFT);
  parts.push(stringToUint8Array(`Tanggal: ${data.date}`));
  parts.push(ESC_POS_COMMANDS.LF);

  // Separator
  parts.push(stringToUint8Array("=".repeat(config.characterWidth || settings.receiptColumns)));
  parts.push(ESC_POS_COMMANDS.LF);

  // Items
  data.items.forEach((item) => {
    // Item name
    parts.push(stringToUint8Array(item.name));
    parts.push(ESC_POS_COMMANDS.LF);

    // Quantity and price
    const qtyPrice = `${item.qty}x Rp ${item.price.toLocaleString(
      "id-ID"
    )} = Rp ${(item.qty * item.price).toLocaleString("id-ID")}`;
    parts.push(stringToUint8Array(qtyPrice));
    parts.push(ESC_POS_COMMANDS.LF);
  });

  // Separator
  parts.push(stringToUint8Array("-".repeat(config.characterWidth || settings.receiptColumns)));
  parts.push(ESC_POS_COMMANDS.LF);

  // Total - bold
  parts.push(ESC_POS_COMMANDS.BOLD_ON);
  parts.push(
    stringToUint8Array(`TOTAL: Rp ${data.total.toLocaleString("id-ID")}`)
  );
  parts.push(ESC_POS_COMMANDS.LF);
  parts.push(ESC_POS_COMMANDS.BOLD_OFF);

  // Payment method
  if (data.paymentMethod) {
    parts.push(stringToUint8Array(`Pembayaran: ${data.paymentMethod}`));
    parts.push(ESC_POS_COMMANDS.LF);
  }

  // Change
  if (data.change !== undefined && data.change > 0) {
    parts.push(
      stringToUint8Array(`Kembalian: Rp ${data.change.toLocaleString("id-ID")}`)
    );
    parts.push(ESC_POS_COMMANDS.LF);
  }

  // Separator
  parts.push(stringToUint8Array("=".repeat(config.characterWidth || settings.receiptColumns)));
  parts.push(ESC_POS_COMMANDS.LF);

  // Footer - centered
  parts.push(ESC_POS_COMMANDS.CENTER);
  parts.push(stringToUint8Array(data.footer));
  parts.push(ESC_POS_COMMANDS.LF);

  // Feed and cut
  parts.push(ESC_POS_COMMANDS.FEED);
  parts.push(ESC_POS_COMMANDS.CUT);

  return combineUint8Arrays(...parts);
};

// Print Uint8Array data directly (for enhanced receipts) using connection service
export const printUint8ArrayData = async (
  data: Uint8Array,
  settings: PrinterSettings
): Promise<void> => {
  try {
    // Get connection from service (auto-connects if needed)
    const deviceInfo = await connectionService.getConnectionForPrinting();

    // Send data to printer
    await sendDataToPrinter(deviceInfo.characteristic, data);
  } catch (error) {
    throw error;
  }
};

// Disconnect Bluetooth printer using connection service
export const disconnectBluetoothPrinter = async (): Promise<void> => {
  try {
    // Use connection service to disconnect
    await connectionService.disconnect();
  } catch (error) {
    throw error;
  }
};

// Clear connection (alias for clearConnection from bluetoothUtils)
export { clearConnection };
