// Bluetooth Connection Service - Singleton for persistent connection management
// Manages real-time Bluetooth connections with auto-reconnection

import {
  BluetoothDeviceInfo,
  connectToDevice,
  getPrimaryService,
  getWriteCharacteristic,
  isDeviceConnected,
  DeviceIdentity,
  getDeviceIdentity,
} from "./bluetoothUtils";
import { loadPrinterDevice, savePrinterDevice, updatePrinterStatus, savePersistentPrinterSession } from "./printerStorageApi";

export type ConnectionState =
  | "idle"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "disconnected"
  | "error";

export interface ConnectionStatus {
  state: ConnectionState;
  device: DeviceIdentity | null;
  lastConnected: string | null;
  reconnectAttempts: number;
  error: string | null;
}

type StatusCallback = (status: ConnectionStatus) => void;

class BluetoothConnectionService {
  private static instance: BluetoothConnectionService;

  private connection: BluetoothDeviceInfo | null = null;
  private status: ConnectionStatus = {
    state: "idle",
    device: null,
    lastConnected: null,
    reconnectAttempts: 0,
    error: null,
  };

  private subscribers: Set<StatusCallback> = new Set();
  private reconnectTimer: NodeJS.Timeout | null = null;
  private healthCheckTimer: NodeJS.Timeout | null = null;
  private isManualDisconnect: boolean = false;

  // Reconnection configuration
  private readonly MAX_CONSECUTIVE_ATTEMPTS = 10;
  private readonly BACKOFF_DELAYS = [1000, 2000, 4000, 8000, 16000, 30000]; // ms
  private readonly LONG_RETRY_DELAY = 60000; // 60s after max attempts
  private readonly HEALTH_CHECK_INTERVAL = 5000; // 5s

  private constructor() {
    // Private constructor for singleton
  }

  public static getInstance(): BluetoothConnectionService {
    if (!BluetoothConnectionService.instance) {
      BluetoothConnectionService.instance = new BluetoothConnectionService();
    }
    return BluetoothConnectionService.instance;
  }

  // Subscribe to connection status updates
  public subscribe(callback: StatusCallback): () => void {
    this.subscribers.add(callback);
    // Immediately call with current status
    callback(this.status);

    // Return unsubscribe function
    return () => {
      this.subscribers.delete(callback);
    };
  }

  // Notify all subscribers of status change
  private notifySubscribers(): void {
    this.subscribers.forEach((callback) => {
      try {
        callback(this.status);
      } catch (error) {
      }
    });
  }

  // Update status and notify subscribers
  private updateStatus(updates: Partial<ConnectionStatus>): void {
    this.status = { ...this.status, ...updates };
    this.notifySubscribers();
    // Persist status to storage for recovery
    try {
      if (this.status.device) {
        savePersistentPrinterSession({ lastKnownDevice: this.status.device });
      }
      updatePrinterStatus({
        state: this.status.state,
        device: this.status.device,
        lastConnected: this.status.lastConnected,
        reconnectAttempts: this.status.reconnectAttempts,
        error: this.status.error,
      } as any);
    } catch {}
  }

  // Connect to a Bluetooth device
  public async connect(device: BluetoothDevice): Promise<{success: boolean, message?: string}> {
    try {
      this.isManualDisconnect = false;

      this.updateStatus({
        state: "connecting",
        error: null,
      });

      // Connect to GATT server
      const server = await connectToDevice(device);

      // Get service and characteristic
      const service = await getPrimaryService(server, device);
      const characteristic = await getWriteCharacteristic(service);

      // Store connection
      this.connection = {
        device,
        server,
        service,
        characteristic,
      };

      // Get device identity
      const deviceIdentity = getDeviceIdentity(device);

      // Save device to storage
      await savePrinterDevice(deviceIdentity);
      await savePersistentPrinterSession({ hasEverConnected: true, lastKnownDevice: deviceIdentity });

      // Update status
      this.updateStatus({
        state: "connected",
        device: deviceIdentity,
        lastConnected: new Date().toISOString(),
        reconnectAttempts: 0,
        error: null,
      });

      // Set up disconnect listener
      device.addEventListener("gattserverdisconnected", this.handleDisconnect);

      // Start health check
      this.startHealthCheck();
      return { success: true };
    } catch (error) {
      // Silent error handling - no alerts
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      
      this.updateStatus({
        state: "error",
        error: errorMessage,
      });
      
      return { success: false, message: errorMessage };
    }
  }

  // Handle device disconnection
  private handleDisconnect = (): void => {
    // Silent error handling

    // Stop health check
    this.stopHealthCheck();

    // If manual disconnect, don't reconnect
    if (this.isManualDisconnect) {
      this.updateStatus({
        state: "disconnected",
        error: null,
      });
      return;
    }

    // Auto-reconnect
    this.updateStatus({
      state: "disconnected",
      error: "Connection lost",
    });

    // Removed alert - will be handled by UI
    this.startReconnection();
  };

  // Start reconnection attempts
  private startReconnection(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
    }

    this.attemptReconnect();
  }

  // Attempt to reconnect with exponential backoff
  private async attemptReconnect(): Promise<{success: boolean, message?: string}> {
    if (this.isManualDisconnect || !this.connection) {
      return { success: false, message: "No connection available" };
    }

    const attempt = this.status.reconnectAttempts + 1;

    this.updateStatus({
      state: "reconnecting",
      reconnectAttempts: attempt,
    });

    try {
      // Try to reconnect - only 1 attempt
      const result = await this.connect(this.connection.device);

      if (result.success) {
        this.updateStatus({
          reconnectAttempts: 0,
        });
        return { success: true };
      }
      
      // Single attempt failed
      return { success: false, message: "Reconnection failed after 1 attempt" };
    } catch (error) {
      // Silent error handling
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      return { success: false, message: errorMessage };
    }
  }

  // Public method to attempt reconnection
  public async attemptReconnectPublic(): Promise<{success: boolean, message?: string}> {
    return this.attemptReconnect();
  }

  // Start health check to monitor connection
  private startHealthCheck(): void {
    if (this.healthCheckTimer) {
      clearInterval(this.healthCheckTimer);
    }

    this.healthCheckTimer = setInterval(() => {
      if (this.connection && !isDeviceConnected(this.connection.device)) {
        this.handleDisconnect();
      }
    }, this.HEALTH_CHECK_INTERVAL);
  }

  // Stop health check
  private stopHealthCheck(): void {
    if (this.healthCheckTimer) {
      clearInterval(this.healthCheckTimer);
      this.healthCheckTimer = null;
    }
  }

  // Manually disconnect
  public async disconnect(): Promise<void> {
    this.isManualDisconnect = true;

    // Stop timers
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.stopHealthCheck();

    // Disconnect device
    if (this.connection?.device.gatt?.connected) {
      try {
        await this.connection.device.gatt.disconnect();
      } catch (error) {
      }
    }

    this.connection = null;

    this.updateStatus({
      state: "idle",
      device: null,
      reconnectAttempts: 0,
      error: null,
    });
  }

  // Reload connection (disconnect and reconnect) with attempt limit
  public async reload(maxAttempts: number = 3): Promise<{success: boolean, message?: string}> {
    // Store current device
    const currentDevice = this.connection?.device;

    if (!currentDevice) {
      return { success: false, message: "No device to reload" };
    }

    // Disconnect
    this.isManualDisconnect = true;
    if (this.connection?.device.gatt?.connected) {
      try {
        await this.connection.device.gatt.disconnect();
      } catch (error) {
        // Silent error handling
      }
    }

    // Wait a bit
    await new Promise((resolve) => setTimeout(resolve, 500));

    // Reconnect with attempt limit
    this.isManualDisconnect = false;
    let attempts = 0;
    let lastError: string | undefined;
    
    while (attempts < maxAttempts) {
      attempts++;
      
      try {
        const result = await this.connect(currentDevice);
        if (result.success) {
          return { success: true };
        }
        lastError = result.message;
      } catch (error) {
        lastError = error instanceof Error ? error.message : "Unknown error";
      }
      
      // Wait before next attempt (except on last attempt)
      if (attempts < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
    }
    
    return { success: false, message: lastError || "Reload failed after all attempts" };
  }

  // Try to reconnect using known device id within timeout
  public async reconnectWithTimeout(
    deviceId: string | undefined | null,
    timeoutMs: number
  ): Promise<{success: boolean, message?: string}> {
    try {
      const start = Date.now();
      // Use reload with 3 attempts
      const initial = await this.reload(3);
      if (initial.success) return { success: true };

      // If initial reload failed, try a few more times within timeout
      let attempts = 0;
      const maxAttempts = 3;
      
      while (Date.now() - start < timeoutMs && attempts < maxAttempts) {
        attempts++;
        await new Promise((r) => setTimeout(r, 2000)); // Wait 2 seconds between attempts
        const result = await this.reload(3);
        if (result.success) return { success: true };
      }
      return { success: false, message: "Reconnection timeout" };
    } catch (e) {
      const errorMessage = e instanceof Error ? e.message : "Unknown error";
      return { success: false, message: errorMessage };
    }
  }

  // Get current connection
  public getConnection(): BluetoothDeviceInfo | null {
    return this.connection;
  }

  // Get current status
  public getStatus(): ConnectionStatus {
    return { ...this.status };
  }

  // Check if connected
  public isConnected(): boolean {
    return (
      this.status.state === "connected" &&
      this.connection !== null &&
      isDeviceConnected(this.connection.device)
    );
  }

  // Toggle connection (enable/disable)
  public async toggleConnection(enable: boolean): Promise<{success: boolean, message?: string}> {
    if (enable) {
      // Enable: try to connect
      if (!this.connection?.device) {
        // Try to load saved device
        const savedDevice = await loadPrinterDevice();
        if (savedDevice) {
          // Need to request device again due to Web Bluetooth limitations
          return { success: false, message: "Please select device to connect" };
        }
        return { success: false, message: "No saved device found" };
      }
      
      // Try to connect to current device
      const result = await this.connect(this.connection.device);
      return result;
    } else {
      // Disable: disconnect
      try {
        await this.disconnect();
        return { success: true };
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Unknown error";
        return { success: false, message: errorMessage };
      }
    }
  }

  // Get connection for printing (with auto-reconnect if needed)
  public async getConnectionForPrinting(): Promise<BluetoothDeviceInfo> {
    // If already connected and healthy, return it
    if (this.isConnected() && this.connection) {
      return this.connection;
    }

    // If we have a device but not connected, try to reconnect
    if (this.connection?.device) {
      const result = await this.connect(this.connection.device);
      if (result.success && this.connection) {
        return this.connection;
      }
    }

    // Try to load saved device and connect
    const savedDevice = await loadPrinterDevice();
    if (savedDevice) {
      // We need to request the device again (Web Bluetooth limitation)
      throw new Error("No active connection. Please reconnect via Settings.");
    }

    throw new Error(
      "No printer configured. Please set up printer in Settings."
    );
  }

  // Auto-connect to saved device on app start
  public async autoConnectSavedDevice(): Promise<boolean> {
    try {
      const savedDevice = await loadPrinterDevice();
      if (!savedDevice) {
        return false;
      }
      // Note: We can't auto-connect without user interaction due to Web Bluetooth security
      // This would require the device to be already paired in the browser
      return false;
    } catch (error) {
      return false;
    }
  }
}

// Export singleton instance
export const connectionService = BluetoothConnectionService.getInstance();
