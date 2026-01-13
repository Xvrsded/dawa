// Bluetooth utilities for thermal printer communication

import { RPP02N_CONFIG } from "./rpp02nConfig";
import { notifyWithVibration } from "./notificationUtils";
import {
  PRINTER_CONFIGS,
  createDynamicConfig,
} from "./printerConfigManager";

// Type definitions for Web Bluetooth API
declare global {
  interface Navigator {
    bluetooth: Bluetooth;
  }

  interface Bluetooth {
    requestDevice(options?: RequestDeviceOptions): Promise<BluetoothDevice>;
  }

  interface RequestDeviceOptions {
    acceptAllDevices?: boolean;
    optionalServices?: string[];
    filters?: Array<{
      name?: string;
      namePrefix?: string;
      services?: string[];
    }>;
  }

  interface BluetoothDevice {
    name?: string;
    gatt?: BluetoothRemoteGATTServer;
    addEventListener(
      type: "gattserverdisconnected",
      listener: () => void
    ): void;
    removeEventListener(
      type: "gattserverdisconnected",
      listener: () => void
    ): void;
  }

  interface BluetoothRemoteGATTServer {
    connect(): Promise<BluetoothRemoteGATTServer>;
    connected: boolean;
    disconnect(): void;
    getPrimaryService(service: string): Promise<BluetoothRemoteGATTService>;
    getPrimaryServices(): Promise<BluetoothRemoteGATTService[]>;
  }

  interface BluetoothRemoteGATTService {
    uuid: string;
    getCharacteristic(
      characteristic: string
    ): Promise<BluetoothRemoteGATTCharacteristic>;
    getCharacteristics(): Promise<BluetoothRemoteGATTCharacteristic[]>;
  }

  interface BluetoothRemoteGATTCharacteristic {
    uuid: string;
    properties?: {
      write?: boolean;
      writeWithoutResponse?: boolean;
      notify?: boolean;
      indicate?: boolean;
      read?: boolean;
    };
    writeValue(value: BufferSource): Promise<void>;
  }
}

export interface BluetoothDeviceInfo {
  device: BluetoothDevice;
  server: BluetoothRemoteGATTServer;
  service: BluetoothRemoteGATTService;
  characteristic: BluetoothRemoteGATTCharacteristic;
}

// New interfaces for enhanced connection management
export interface DeviceIdentity {
  id: string;
  name: string;
  services: string[];
  type: "Iware" | "Eppos" | "VSC";
  timestamp: string;
}

export interface ConnectionStatus {
  connected: boolean;
  device: DeviceIdentity | null;
  lastConnected: string;
  reconnectAttempts: number;
}

// Global connection state for persistence
let persistentConnection: BluetoothDeviceInfo | null = null;

// Connection status callback
let connectionStatusCallback: ((connected: boolean) => void) | null = null;

// Connection monitoring state
let connectionMonitorInterval: NodeJS.Timeout | null = null;
let connectionMonitorCallback:
  | ((status: "connected" | "disconnected" | "reconnecting") => void)
  | null = null;
let reconnectAttempts = 0;
const MAX_RECONNECT_ATTEMPTS = 1; // Changed to 1 as per requirements

// Helper: resolve active printer config (from localStorage + printerConfigManager),
// fallback ke RPP02N default jika belum ada setting
const getActivePrinterLowLevelConfig = () => {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      const raw = window.localStorage.getItem("printerSettings");
      if (raw) {
        const settings: any = JSON.parse(raw);
        const brand: string =
          settings?.printerName || settings?.printerConfigName || "Printer Iware 58MM";
        const dynamic = createDynamicConfig({
          brand,
          paperWidth: settings?.paperWidth,
          characterWidth:
            settings?.characterWidth || settings?.receiptColumns,
          encoding: settings?.encoding,
          chunkSize: settings?.chunkSize,
          delayBetweenChunks: settings?.delayBetweenChunks,
        });

        const effectiveChunkSize = Math.max(dynamic.chunkSize ?? 192, 192);
        const effectiveDelayBetweenChunks = Math.min(
          dynamic.delayBetweenChunks ?? 5,
          5
        );

        return {
          chunkSize: effectiveChunkSize,
          delayBetweenChunks: effectiveDelayBetweenChunks,
          serviceUUIDs: dynamic.serviceUUIDs,
        };
      }
    }
  } catch {
    // ignore and fallback
  }

  return {
    chunkSize: RPP02N_CONFIG.chunkSize,
    delayBetweenChunks: RPP02N_CONFIG.delayBetweenChunks,
    serviceUUIDs: RPP02N_CONFIG.serviceUUIDs,
  };
};

// Set connection status callback
export const setConnectionStatusCallback = (
  callback: (connected: boolean) => void
) => {
  connectionStatusCallback = callback;
};

// Check if Web Bluetooth API is supported
export const isBluetoothSupported = (): boolean => {
  if (typeof navigator === "undefined") {
    alert(
      "Browser tidak mendukung Web API. Gunakan browser modern seperti Chrome atau Edge."
    );
    return false;
  }

  if (!("bluetooth" in navigator)) {
    alert(
      "Browser tidak mendukung Web Bluetooth API. Gunakan Chrome atau Edge versi terbaru."
    );
    return false;
  }

  return true;
};

// Request Bluetooth device (thermal printer)
export const requestBluetoothDevice = async (): Promise<BluetoothDevice> => {
  // Check Bluetooth support - will throw if not supported
  isBluetoothSupported();

  try {
    // RPP02N specific configuration based on self-test data
    // Device name: RPPO2N, MAC: 86-67-7a-6a-8e-ca, PIN: 0000
    const device = await navigator.bluetooth.requestDevice({
      filters: [
        { name: RPP02N_CONFIG.deviceName }, // Exact name from self-test
        { namePrefix: "RPP" }, // Fallback for variations
      ],
      optionalServices: RPP02N_CONFIG.serviceUUIDs,
    });
    return device;
  } catch (error) {
    if (error instanceof DOMException) {
      if (error.name === "NotFoundError") {
        throw new Error("Tidak ada perangkat Bluetooth yang dipilih.");
      } else if (error.name === "NotAllowedError") {
        throw new Error(
          "Akses Bluetooth ditolak. Izinkan akses dan coba lagi."
        );
      } else if (error.name === "NotSupportedError") {
        throw new Error("Browser tidak mendukung Web Bluetooth API.");
      }
    }
    throw error;
  }
};

// Connect to GATT server with retry mechanism and improved error handling
export const connectToDevice = async (
  device: BluetoothDevice
): Promise<BluetoothRemoteGATTServer> => {
  const maxRetries = 3;
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      // Ensure device is not already connected
      if (device.gatt?.connected) {
        return device.gatt;
      }

      // Add timeout for connection attempt
      const connectionPromise = device.gatt!.connect();
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("Connection timeout")), 10000)
      );

      const server = await Promise.race([connectionPromise, timeoutPromise]);

      // Add disconnect listener to clear connection on disconnect
      device.addEventListener("gattserverdisconnected", () => {
        clearConnection();
        // Notify callback about disconnection
        if (connectionStatusCallback) {
          connectionStatusCallback(false);
        }
      });

      // Wait for printer to stabilize after connection (critical for RPP02N)
      await new Promise((resolve) => setTimeout(resolve, 2000));

      // Verify connection is still active after stabilization delay
      if (!server.connected) {
        // Do not throw a hard error that bubbles to overlay; continue retry loop
        lastError = new Error("Koneksi terputus selama periode stabilisasi");
        continue;
      }

      return server;
    } catch (error) {
      lastError = error as Error;
      // If it's a timeout or network error, wait longer before retry
      if (attempt < maxRetries) {
        const waitTime =
          error instanceof Error && error.message.includes("timeout")
            ? 3000
            : 2000;
        await new Promise((resolve) => setTimeout(resolve, waitTime));
      }
    }
  }

  // Return generic error for caller to handle (callers wrap in try/catch)
  throw new Error(lastError?.message || "Connection failed");
};

// Get primary service with improved RPP02N handling
export const getPrimaryService = async (
  server: BluetoothRemoteGATTServer,
  device: BluetoothDevice
): Promise<BluetoothRemoteGATTService> => {
  try {
    // Try multiple times with increasing delays for RPP02N
    let allServices: BluetoothRemoteGATTService[] = [];
    let attempts = 0;
    const maxAttempts = 5;

    while (attempts < maxAttempts && allServices.length === 0) {
      attempts++;
      allServices = await server.getPrimaryServices();
    }

    if (allServices.length === 0) {
      // If no services found, try requesting specific RPP02N services directly
      for (const serviceUuid of RPP02N_CONFIG.serviceUUIDs) {
        try {
          const service = await server.getPrimaryService(serviceUuid);
          return service;
        } catch (e) {
          continue;
        }
      }

      throw new Error(
        "Tidak ada services yang tersedia pada perangkat ini setelah semua percobaan"
      );
    }

    // RPP02N specific service discovery - prioritize known working services
    const priorityServices = [
      "00001101-0000-1000-8000-00805f9b34fb", // Serial Port Profile (SPP) - most common
      "0000fff0-0000-1000-8000-00805f9b34fb", // Common thermal printer
      "0000ffe0-0000-1000-8000-00805f9b34fb", // HM-10 Bluetooth module
      "6e400001-b5a3-f393-e0a9-e50e24dcca9e", // Nordic UART Service
    ];

    for (const priorityUuid of priorityServices) {
      const service = allServices.find((s) => s.uuid === priorityUuid);
      if (service) {
        return service;
      }
    }

    // If no priority services work, try all available services
    for (const service of allServices) {
      try {
        const characteristics = await service.getCharacteristics();
        if (characteristics.length > 0) {
          return service;
        }
      } catch (e) {
        continue;
      }
    }

    // Last resort: use the first available service
    return allServices[0];
  } catch (error) {
    throw new Error(
      "Gagal mendapatkan service dari perangkat. Pastikan printer RPP02N dalam mode pairing dan Bluetooth aktif."
    );
  }
};

// Get characteristic for writing data
export const getWriteCharacteristic = async (
  service: BluetoothRemoteGATTService
): Promise<BluetoothRemoteGATTCharacteristic> => {
  try {
    const allCharacteristics = await service.getCharacteristics();
    if (allCharacteristics.length === 0) {
      throw new Error(
        "Tidak ada characteristics yang tersedia pada service ini"
      );
    }

    // RPP02N specific characteristic discovery - prioritize writable characteristics
    const writableCharacteristics = allCharacteristics.filter((char) => {
      return char.properties?.write || char.properties?.writeWithoutResponse;
    });

    if (writableCharacteristics.length > 0) {
      const preferredChar =
        writableCharacteristics.find(
          (char) => char.properties?.writeWithoutResponse
        ) || writableCharacteristics[0];
      return preferredChar;
    }

    // If no explicitly writable characteristics found, try all characteristics
    for (const characteristic of allCharacteristics) {
      try {
        const testData = new Uint8Array([0x00]); // Minimal test data
        await characteristic.writeValue(testData);
        return characteristic;
      } catch (writeError) {
        continue;
      }
    }

    // If no characteristics work, throw an error
    throw new Error(
      `Tidak ada characteristics yang dapat ditulis pada service ${
        service.uuid
      }. Characteristics yang tersedia: ${allCharacteristics
        .map((c) => c.uuid)
        .join(", ")}`
    );
  } catch (error) {
    throw new Error("Gagal mendapatkan characteristic untuk komunikasi.");
  }
};

// Send data to printer via Bluetooth
export const sendDataToPrinter = async (
  characteristic: BluetoothRemoteGATTCharacteristic,
  data: Uint8Array
): Promise<void> => {
  try {
    const activeCfg = getActivePrinterLowLevelConfig();
    const chunkSize = activeCfg.chunkSize;
    const delayBetweenChunks = activeCfg.delayBetweenChunks;

    for (let i = 0; i < data.length; i += chunkSize) {
      const chunk = data.slice(i, i + chunkSize);
      await characteristic.writeValue(chunk);

      // Add delay between chunks for RPP02N stability
      if (i + chunkSize < data.length) {
        await new Promise((resolve) => setTimeout(resolve, delayBetweenChunks));
      }
    }
  } catch (error) {
    throw new Error("Gagal mengirim data ke printer.");
  }
};

// Full connection process
export const connectToBluetoothPrinter =
  async (): Promise<BluetoothDeviceInfo> => {
  try {
    const device = await requestBluetoothDevice();
    const server = await connectToDevice(device);
    const service = await getPrimaryService(server, device);
    const characteristic = await getWriteCharacteristic(service);

    // Notify callback about successful connection
    if (connectionStatusCallback) {
      connectionStatusCallback(true);
    }

    return {
      device,
      server,
      service,
      characteristic,
    };
  } catch (error) {
    // Notify callback about connection failure
    if (connectionStatusCallback) {
      connectionStatusCallback(false);
    }
    throw error;
  }
};

// Disconnect from device
export const disconnectFromDevice = async (
  device: BluetoothDevice
): Promise<void> => {
  try {
    if (device.gatt?.connected) {
      await device.gatt.disconnect();
    }
  } catch (error) {}
};

// Get or create persistent connection
export const getOrCreateConnection = async (): Promise<BluetoothDeviceInfo> => {
  // Check if existing connection is still valid
  if (persistentConnection && persistentConnection.server.connected) {
    return persistentConnection;
  }

  // Clear invalid connection
  if (persistentConnection) {
    persistentConnection = null;
  }

  // Create new connection if not connected
  try {
    persistentConnection = await connectToBluetoothPrinter();
    return persistentConnection;
  } catch (error) {
    persistentConnection = null;
    throw error;
  }
};

// Clear connection reference
export const clearConnection = () => {
  persistentConnection = null;
};

// ESC/POS commands for thermal printer
export const ESC_POS_COMMANDS = {
  INIT: new Uint8Array([0x1b, 0x40]), // Initialize printer
  CENTER: new Uint8Array([0x1b, 0x61, 0x01]), // Center alignment
  LEFT: new Uint8Array([0x1b, 0x61, 0x00]), // Left alignment
  BOLD_ON: new Uint8Array([0x1b, 0x21, 0x08]), // Bold text on
  BOLD_OFF: new Uint8Array([0x1b, 0x21, 0x00]), // Bold text off
  DOUBLE_HEIGHT_ON: new Uint8Array([0x1b, 0x21, 0x10]), // Double height on
  DOUBLE_HEIGHT_OFF: new Uint8Array([0x1b, 0x21, 0x00]), // Double height off
  CUT: new Uint8Array([0x1d, 0x56, 0x42, 0x00]), // Full cut
  FEED: new Uint8Array([0x1b, 0x64, 0x03]), // Feed 3 lines
  LF: new Uint8Array([0x0a]), // Line feed

  // Native image printing commands
  RASTER_IMAGE: new Uint8Array([0x1d, 0x76, 0x30, 0x00]), // GS v 0 - Raster bit image
  RASTER_IMAGE_24: new Uint8Array([0x1d, 0x76, 0x30, 0x01]), // GS v 0 1 - 24-dot density
  RASTER_IMAGE_8: new Uint8Array([0x1d, 0x76, 0x30, 0x02]), // GS v 0 2 - 8-dot density

  // QR Code commands
  QR_CODE_MODEL: new Uint8Array([
    0x1d, 0x28, 0x6b, 0x04, 0x00, 0x31, 0x41, 0x32, 0x00,
  ]), // GS ( k 04 00 31 41 32 00 - QR Model 2
  QR_CODE_SIZE: new Uint8Array([
    0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x43, 0x05,
  ]), // GS ( k 03 00 31 43 05 - Size 5 (lebih kecil)
  QR_CODE_ERROR_CORRECTION: new Uint8Array([
    0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x45, 0x33,
  ]), // GS ( k 03 00 31 45 33 - Error correction H
  QR_CODE_STORE: new Uint8Array([0x1d, 0x28, 0x6b]), // GS ( k - Start QR data storage
  QR_CODE_PRINT: new Uint8Array([
    0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x51, 0x30,
  ]), // GS ( k 03 00 31 51 30 - Print QR
};

// Convert string to Uint8Array for printing
export const stringToUint8Array = (str: string): Uint8Array => {
  const encoder = new TextEncoder();
  return encoder.encode(str);
};

// Combine multiple Uint8Arrays
export const combineUint8Arrays = (...arrays: Uint8Array[]): Uint8Array => {
  const totalLength = arrays.reduce((sum, arr) => sum + arr.length, 0);
  const result = new Uint8Array(totalLength);
  let offset = 0;
  for (const arr of arrays) {
    result.set(arr, offset);
    offset += arr.length;
  }
  return result;
};

// Enhanced connection management functions

// Get device identity from Bluetooth device
export const getDeviceIdentity = (device: BluetoothDevice): DeviceIdentity => {
  const deviceName = device.name || "Unknown Device";

  // Determine printer type based on name
  let type: "Iware" | "Eppos" | "VSC" = "Iware"; // Default
  if (deviceName.toLowerCase().includes("eppos")) {
    type = "Eppos";
  } else if (deviceName.toLowerCase().includes("vsc")) {
    type = "VSC";
  } else if (
    deviceName.toLowerCase().includes("iware") ||
    deviceName.toLowerCase().includes("rpp")
  ) {
    type = "Iware";
  }

  return {
    id: (device as any).id || deviceName,
    name: deviceName,
    services: [], // Will be populated when services are discovered
    type,
    timestamp: new Date().toISOString(),
  };
};

// Check if device is currently connected
export const isDeviceConnected = (device: BluetoothDevice): boolean => {
  return device.gatt?.connected || false;
};

// Auto-reconnect with retry logic and exponential backoff
export const autoReconnect = async (
  deviceInfo: BluetoothDeviceInfo,
  maxRetries: number = MAX_RECONNECT_ATTEMPTS
): Promise<{ success: boolean; message?: string }> => {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      // Notify callback about reconnecting
      if (connectionMonitorCallback) {
        connectionMonitorCallback("reconnecting");
      }

      // Check if device is already connected
      if (isDeviceConnected(deviceInfo.device)) {
        if (connectionMonitorCallback) {
          connectionMonitorCallback("connected");
        }
        return { success: true };
      }

      // Try to reconnect
      const server = await connectToDevice(deviceInfo.device);
      const service = await getPrimaryService(server, deviceInfo.device);
      const characteristic = await getWriteCharacteristic(service);

      // Update persistent connection
      persistentConnection = {
        device: deviceInfo.device,
        server,
        service,
        characteristic,
      };

      if (connectionMonitorCallback) {
        connectionMonitorCallback("connected");
      }

      // Reset reconnect attempts counter
      reconnectAttempts = 0;

      return { success: true };
    } catch (error) {
      // Silent error handling
      const errorMessage = error instanceof Error ? error.message : "Unknown error";

      // Exponential backoff: 1s, 2s, 4s, 8s, 16s
      if (attempt < maxRetries) {
        const delay = Math.min(1000 * Math.pow(2, attempt - 1), 16000);
        await new Promise((resolve) => setTimeout(resolve, delay));
      } else {
        // Last attempt failed
        if (connectionMonitorCallback) {
          connectionMonitorCallback("disconnected");
        }
        return { success: false, message: errorMessage };
      }
    }
  }

  // All attempts failed
  if (connectionMonitorCallback) {
    connectionMonitorCallback("disconnected");
  }

  return { success: false, message: "Auto-reconnect failed after all attempts" };
};

// Start connection monitoring with event-driven approach
export const startConnectionMonitor = (
  callback: (status: "connected" | "disconnected" | "reconnecting") => void
): void => {
  connectionMonitorCallback = callback;

  // Clear any existing monitor
  if (connectionMonitorInterval) {
    clearInterval(connectionMonitorInterval);
  }

  // Check connection status every 3 seconds
  connectionMonitorInterval = setInterval(async () => {
    if (persistentConnection) {
      const isConnected = isDeviceConnected(persistentConnection.device);

      if (!isConnected) {
        // Try auto-reconnect
        const reconnected = await autoReconnect(persistentConnection, 1);

        if (!reconnected) {
          if (connectionMonitorCallback) {
            connectionMonitorCallback("disconnected");
          }
        }
      }
    }
  }, 3000);
};

// Stop connection monitoring
export const stopConnectionMonitor = (): void => {
  if (connectionMonitorInterval) {
    clearInterval(connectionMonitorInterval);
    connectionMonitorInterval = null;
  }

  connectionMonitorCallback = null;
};

// Retry operation wrapper with exponential backoff
export const retryOperation = async <T>(
  operation: () => Promise<T>,
  maxRetries: number = 3,
  onRetry?: (attempt: number) => void
): Promise<T> => {
  let lastError: Error;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error as Error;
      if (onRetry) onRetry(attempt);

      if (attempt < maxRetries) {
        // Exponential backoff
        const delay = Math.min(1000 * Math.pow(2, attempt - 1), 5000);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }

  throw lastError!;
};

// Enhanced requestBluetoothDevice with multi-printer support
export const requestBluetoothDeviceWithFilters = async (
  filters?: Array<{
    name?: string;
    namePrefix?: string;
    services?: string[];
  }>
): Promise<{success: boolean, device?: BluetoothDevice, message?: string}> => {
  isBluetoothSupported();

  try {
    // Gabungkan semua service UUID dari konfigurasi printer yang dikenal
    const allServiceUUIDs = Array.from(
      new Set([
        ...RPP02N_CONFIG.serviceUUIDs,
        ...Object.values(PRINTER_CONFIGS).flatMap((cfg) => cfg.serviceUUIDs),
      ])
    );

    const device = await navigator.bluetooth.requestDevice({
      filters: filters || [
        { name: RPP02N_CONFIG.deviceName },
        { namePrefix: "RPP" },
        { namePrefix: "Iware" },
        { namePrefix: "Eppos" },
        { namePrefix: "VSC" },
      ],
      optionalServices: allServiceUUIDs,
    });

    return { success: true, device };
  } catch (error) {
    // Silent error handling
    if (error instanceof DOMException) {
      if (error.name === "NotFoundError") {
        // User cancelled chooser
        return { success: false, message: "User cancelled device selection" };
      } else if (error.name === "NotAllowedError") {
        return { success: false, message: "Akses Bluetooth ditolak. Izinkan akses dan coba lagi." };
      } else if (error.name === "NotSupportedError") {
        return { success: false, message: "Browser tidak mendukung Web Bluetooth API." };
      }
    }
    const errorMessage = error instanceof Error ? error.message : "Gagal mengkoneksikan Printer";
    return { success: false, message: errorMessage };
  }
};

// Enhanced sendDataToPrinter with retry logic
export const sendDataToPrinterWithRetry = async (
  characteristic: BluetoothRemoteGATTCharacteristic,
  data: Uint8Array,
  maxRetries: number = 3
): Promise<void> => {
  return retryOperation(
    async () => {
      await sendDataToPrinter(characteristic, data);
    },
    maxRetries,
    (attempt) => {
      // optional retry callback, no console output in production
    }
  );
};

// Create ESC/POS raster image command for logo printing
export const createRasterImageCommand = (
  width: number,
  height: number,
  bitmapData: Uint8Array,
  density: "8" | "24" = "8"
): Uint8Array => {
  const parts: Uint8Array[] = [];

  // Calculate bytes per line
  const bytesPerLine = Math.ceil(width / 8);

  // GS v 0 command for raster bit image
  // Format: GS v 0 m xL xH yL yH d1...dk
  // m = mode (0 = normal, 1 = double width, 2 = double height, 3 = double width+height)
  // xL, xH = horizontal bytes (low byte, high byte)
  // yL, yH = vertical dots (low byte, high byte)

  const mode = 0; // Normal mode
  const xL = bytesPerLine & 0xff;
  const xH = (bytesPerLine >> 8) & 0xff;
  const yL = height & 0xff;
  const yH = (height >> 8) & 0xff;

  // ESC/POS raster image command
  parts.push(new Uint8Array([0x1d, 0x76, 0x30, mode, xL, xH, yL, yH]));

  // Bitmap data
  parts.push(bitmapData);

  return combineUint8Arrays(...parts);
};

// Create ESC/POS QR code command
export const createQRCodeCommand = (data: string): Uint8Array => {
  const parts: Uint8Array[] = [];

  // Convert string to bytes
  const dataBytes = stringToUint8Array(data);
  const dataLength = dataBytes.length;

  // QR Code Model 2
  parts.push(ESC_POS_COMMANDS.QR_CODE_MODEL);

  // QR Code size (8 = 200x200px approximately)
  parts.push(ESC_POS_COMMANDS.QR_CODE_SIZE);

  // Error correction level H (33 = H)
  parts.push(ESC_POS_COMMANDS.QR_CODE_ERROR_CORRECTION);

  // Store QR data
  // Format: GS ( k pL pH cn fn n1 n2...nk
  // pL, pH = parameter length (low byte, high byte)
  // cn = 49 (0x31) for QR code
  // fn = 80 (0x50) for store data
  const pL = (dataLength + 3) & 0xff;
  const pH = ((dataLength + 3) >> 8) & 0xff;

  parts.push(new Uint8Array([0x1d, 0x28, 0x6b, pL, pH, 0x31, 0x50, 0x30]));
  parts.push(dataBytes);

  // Print QR code
  parts.push(ESC_POS_COMMANDS.QR_CODE_PRINT);

  return combineUint8Arrays(...parts);
};

// Convert image to 1-bit bitmap for thermal printer
export const convertImageToBitmap = (
  imageData: Uint8Array,
  width: number,
  height: number,
  threshold: number = 128
): Uint8Array => {
  const bytesPerLine = Math.ceil(width / 8);
  const bitmapData = new Uint8Array(bytesPerLine * height);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const pixelIndex = (y * width + x) * 4; // RGBA
      const r = imageData[pixelIndex] ?? 0;
      const g = imageData[pixelIndex + 1] ?? 0;
      const b = imageData[pixelIndex + 2] ?? 0;
      const a = imageData[pixelIndex + 3] ?? 255; // alpha 0–255

      // Jika pixel transparan (alpha rendah), perlakukan sebagai putih supaya
      // background transparan pada logo tidak berubah menjadi blok hitam.
      let gray: number;
      if (a < 128) {
        gray = 255;
      } else {
        // Convert to grayscale
        gray = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
      }
      const isBlack = gray < threshold;

      if (isBlack) {
        const byteIndex = y * bytesPerLine + Math.floor(x / 8);
        const bitIndex = 7 - (x % 8);
        bitmapData[byteIndex] |= 1 << bitIndex;
      }
    }
  }

  return bitmapData;
};
