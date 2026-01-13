"use client";

import { useState, useEffect, Suspense } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { useCashierState } from "../StateContext";
import {
  notifyWithVibration,
  loadNotificationSettings,
  saveNotificationSettings,
  NotificationSettings,
} from "../utils/notificationUtils";
import {
  formatEnhancedReceipt,
  type EnhancedReceiptData,
} from "../utils/receiptFormatter";
import {
  getDeviceIdentity,
  autoReconnect,
  startConnectionMonitor,
  stopConnectionMonitor,
  requestBluetoothDeviceWithFilters,
} from "../utils/bluetoothUtils";
import { getPrinterConfig } from "../utils/printerConfigManager";
import {
  savePrinterDevice,
  loadPrinterDevice,
  getReloadCooldown,
  setReloadCooldown,
  clearAllForCurrent,
  getPersistentPrinterSession,
  savePersistentPrinterSession,
} from "../utils/printerStorageApi";
import {
  connectionService,
  ConnectionState,
} from "../utils/bluetoothConnectionService";
import PrintProgressModal, {
  PrintStage,
} from "../components/PrintProgressModal";
import PrinterLoadingModal from "../components/PrinterLoadingModal";
import ConfirmationModal from "../components/ConfirmationModal";

function PengaturanPageContent() {
  const { user } = useAuth();
  const {
    sidebarOpen,
    printerProcessResult,
    setPrinterProcessResult,
    hasEverConnected,
    setHasEverConnected,
  } = useCashierState();

  // Settings states
  const [printerName, setPrinterName] = useState<string>("");
  const [printerModel, setPrinterModel] = useState<string>("");
  const [printerMac, setPrinterMac] = useState<string>("");
  const [printerEnabled, setPrinterEnabled] = useState<boolean>(false);
  const [cfdIp, setCfdIp] = useState<string>("");
  const [cfdEnabled, setCfdEnabled] = useState<boolean>(false);
  const [screenAlwaysOn, setScreenAlwaysOn] = useState<boolean>(true);
  const [openCashDrawer, setOpenCashDrawer] = useState<boolean>(false);
  const [onlineOrderSound, setOnlineOrderSound] = useState<boolean>(true);
  // Printer modal
  const [showPrinterModal, setShowPrinterModal] = useState<boolean>(false);
  const [selectedPrinterBrand, setSelectedPrinterBrand] = useState<string>("");
  const [showPrinterConfig, setShowPrinterConfig] = useState<boolean>(false);
  const [showDeleteConfirmation, setShowDeleteConfirmation] =
    useState<boolean>(false);
  const [printerConfigName, setPrinterConfigName] = useState<string>("");
  const [printerAddress, setPrinterAddress] = useState<string>("");
  const [printerSeries, setPrinterSeries] = useState<string>("");
  const [receiptColumns, setReceiptColumns] = useState<number>(32);
  const [receiptCopies, setReceiptCopies] = useState<number>(1);
  const [printLogo, setPrintLogo] = useState<boolean>(true);
  const [printQrCode, setPrintQrCode] = useState<boolean>(true);
  const [autoPrintManual, setAutoPrintManual] = useState<boolean>(true); // true = Manual, false = Otomatis
  const [isCashierPrinter, setIsCashierPrinter] = useState<boolean>(true);
  // Dynamic printer config inputs
  const [paperWidth, setPaperWidth] = useState<number>(58);
  const [characterWidth, setCharacterWidth] = useState<number>(32);
  const [encoding, setEncoding] = useState<string>("UTF-8");
  const [chunkSize, setChunkSize] = useState<number>(20);
  const [delayBetweenChunks, setDelayBetweenChunks] = useState<number>(50);
  const [showAdvancedConfig, setShowAdvancedConfig] = useState<boolean>(false);

  // Enhanced printer management states
  const [connectionStatus, setConnectionStatus] =
    useState<ConnectionState>("idle");
  const [notificationSettings, setNotificationSettings] =
    useState<NotificationSettings>({
      vibration: true,
    });

  // Print progress modal states
  const [showPrintProgress, setShowPrintProgress] = useState(false);
  const [printProgress, setPrintProgress] = useState(0);
  const [printStage, setPrintStage] = useState<PrintStage>("preparing");
  const [printError, setPrintError] = useState<string | null>(null);
  const [isReloading, setIsReloading] = useState(false);
  const [disconnectedAt, setDisconnectedAt] = useState<number | null>(null);
  const [reloadProgress, setReloadProgress] = useState<string>("");
  const [showReconnectOverlay, setShowReconnectOverlay] = useState(false);
  const [reconnectFailed, setReconnectFailed] = useState(false);
  const [isTestPrinting, setIsTestPrinting] = useState(false);

  // Enhanced printer loading states
  const [printerLoading, setPrinterLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState("");

  // New loading modal states
  const [loadingModal, setLoadingModal] = useState({
    show: false,
    type: 1 as 1 | 2 | 3 | 4,
    status: "loading" as "loading" | "success" | "failed",
    toggleMode: undefined as "activate" | "deactivate" | undefined,
  });

  // Manual action guards and confirmation queue
  const [manualAction, setManualAction] = useState({
    reloading: false,
    toggling: false,
  });
  const [pendingConfirm, setPendingConfirm] = useState<string | null>(null);

  // Track connection attempt to drive Add/Change label for first-time flows
  const [hasAttemptedConnect, setHasAttemptedConnect] =
    useState<boolean>(false);

  // Anti-spam debounce flags
  const [debToggle, setDebToggle] = useState(false);
  const [debReload, setDebReload] = useState(false);
  const [debConnect, setDebConnect] = useState(false);

  const debounce2s = (setter: (v: boolean) => void) => {
    setter(true);
    setTimeout(() => setter(false), 2000);
  };

  const applyPrinterBrandDefaults = (brand: string) => {
    try {
      const cfg = getPrinterConfig(brand);
      setPaperWidth(cfg.paperWidth);
      setCharacterWidth(cfg.characterWidth);
      setEncoding(cfg.encoding);
      setChunkSize(cfg.chunkSize);
      setDelayBetweenChunks(cfg.delayBetweenChunks);
      setReceiptColumns(cfg.characterWidth);
    } catch {}
  };

  // Confirmation modal states
  const [confirmModal, setConfirmModal] = useState({
    show: false,
    message: "",
    onConfirm: (() => {}) as () => void,
  });

  // Disconnected box display state
  const [showDisconnectedBox, setShowDisconnectedBox] = useState(false);

  // State for scanned device
  const [scannedDevice, setScannedDevice] = useState<BluetoothDevice | null>(
    null
  );

  // Helpers
  const resetPrinterConfigInputs = () => {
    setPrinterConfigName("");
    setPrinterSeries("");
    setReceiptColumns(32);
    setReceiptCopies(1);
    setPrintLogo(true);
    setPrintQrCode(true);
    setAutoPrintManual(true);
    setIsCashierPrinter(true);
    setPaperWidth(58);
    setCharacterWidth(32);
    setEncoding("UTF-8");
    setChunkSize(20);
    setDelayBetweenChunks(50);
    setScannedDevice(null);
  };

  const handleCloseConfig = () => {
    if (scannedDevice) {
      setConfirmModal({
        show: true,
        message:
          "Apakah anda ingin Keluar di saat anda sedang Setting Printer\nJika anda Keluar maka Setting ini Akan Hilang!",
        onConfirm: () => {
          resetPrinterConfigInputs();
          setShowPrinterConfig(false);
        },
      });
      return;
    }
    resetPrinterConfigInputs();
    setShowPrinterConfig(false);
  };

  const printerBrands = [
    "Printer Iware 58MM",
    "Printer Eppos EP5881",
    "Printer VSC",
  ];

  // Load notification settings on component mount
  useEffect(() => {
    const settings = loadNotificationSettings();
    setNotificationSettings(settings);
  }, []);

  // Load hasAttemptedConnect from sessionStorage
  useEffect(() => {
    try {
      const raw =
        typeof window !== "undefined"
          ? sessionStorage.getItem("hasAttemptedConnect")
          : null;
      if (raw) setHasAttemptedConnect(raw === "true");
    } catch {}
  }, []);

  // Load printer settings + session on component mount
  useEffect(() => {
    const loadPrinterSettings = () => {
      try {
        // Check if localStorage is available
        if (typeof window === "undefined" || !window.localStorage) {
          console.warn("localStorage is not available");
          return;
        }

        const savedSettings = localStorage.getItem("printerSettings");
        if (savedSettings) {
          const settings = JSON.parse(savedSettings);

          // Validate settings object
          if (settings && typeof settings === "object") {
            console.log(
              "Loading printer settings from localStorage:",
              settings
            );

            // Check if printer is actually connected before loading settings
            const statusSnapshot = connectionService.getStatus();
            const isConnected = statusSnapshot.state === "connected";

            if (!isConnected && settings.printerName) {
              console.log(
                "Printer not connected, resetting to Tambah Printer state"
              );
              // Reset to "Tambah Printer" state
              setPrinterName("");
              setPrinterModel("");
              setPrinterMac("");
              setPrinterEnabled(false);
              setScannedDevice(null);
              return;
            }

            setPrinterName(settings.printerName || "");
            setPrinterModel(settings.printerModel || "");
            setPrinterMac(settings.printerMac || "");
            setPrinterEnabled(settings.printerEnabled || false);
            setPrinterConfigName(settings.printerConfigName || "");
            setPrinterAddress(settings.printerAddress || "");
            setPrinterSeries(settings.printerSeries || "");
            setReceiptColumns(settings.receiptColumns || 32);
            setReceiptCopies(settings.receiptCopies || 1);
            setPrintLogo(settings.printLogo !== false);
            setPrintQrCode(settings.printQrCode !== false);
            setAutoPrintManual(
              settings.autoPrintManual !== undefined
                ? settings.autoPrintManual
                : true
            );
            setIsCashierPrinter(
              settings.isCashierPrinter !== undefined
                ? settings.isCashierPrinter
                : true
            );
            // dynamic config fields
            setPaperWidth(settings.paperWidth || 58);
            setCharacterWidth(
              settings.characterWidth || settings.receiptColumns || 32
            );
            setEncoding(settings.encoding || "UTF-8");
            setChunkSize(settings.chunkSize || 20);
            setDelayBetweenChunks(settings.delayBetweenChunks || 50);

            console.log("Printer settings loaded successfully");
            // also load session for hasEverConnected
            getPersistentPrinterSession()
              .then((s) => {
                if (s?.hasEverConnected) setHasEverConnected(true);
              })
              .catch(() => {});

            // Verify persistence after loading
            try {
              import("../utils/printerUtilsUpdated")
                .then(({ verifyPrinterSettingsPersistence }) => {
                  const isPersistent = verifyPrinterSettingsPersistence();
                  console.log(
                    "Printer settings persistence verified:",
                    isPersistent
                  );
                })
                .catch((verifyError) => {
                  console.warn("Could not verify persistence:", verifyError);
                });
            } catch (verifyError) {
              console.warn("Could not verify persistence:", verifyError);
            }
          } else {
            console.warn("Invalid settings format in localStorage");

            // Try to restore from backup
            try {
              import("../utils/printerUtilsUpdated")
                .then(({ restorePrinterSettingsFromBackup }) => {
                  const backupSettings = restorePrinterSettingsFromBackup();
                  if (backupSettings) {
                    console.log("Restoring from backup settings");
                    setPrinterName(backupSettings.printerName || "");
                    setPrinterAddress(backupSettings.printerAddress || "");
                    setPrinterEnabled(
                      (backupSettings as any).printerEnabled || false
                    );
                    // Save restored settings to localStorage
                    localStorage.setItem(
                      "printerSettings",
                      JSON.stringify(backupSettings)
                    );
                  }
                })
                .catch((restoreError) => {
                  console.warn("Could not restore from backup:", restoreError);
                });
            } catch (restoreError) {
              console.warn("Could not restore from backup:", restoreError);
            }
          }
        } else {
          console.log("No printer settings found in localStorage");
          // Still check session to drive Add/Change label
          getPersistentPrinterSession()
            .then((s) => {
              if (s?.hasEverConnected) setHasEverConnected(true);
            })
            .catch(() => {});
        }
      } catch (error) {
        console.error("Error loading printer settings:", error);
        // Clear corrupted data
        try {
          localStorage.removeItem("printerSettings");
          console.log("Cleared corrupted printer settings");
        } catch (clearError) {
          console.error("Error clearing corrupted settings:", clearError);
        }
      }
    };

    loadPrinterSettings();
  }, []);

  // Save printer settings to localStorage whenever settings change
  useEffect(() => {
    const savePrinterSettings = () => {
      try {
        // Check if localStorage is available
        if (typeof window === "undefined" || !window.localStorage) {
          console.warn("localStorage is not available, cannot save settings");
          return;
        }

        const settings = {
          printerName,
          printerModel,
          printerMac,
          printerEnabled,
          printerConfigName,
          printerAddress,
          printerSeries,
          receiptColumns,
          receiptCopies,
          printLogo,
          printQrCode,
          autoPrintManual,
          isCashierPrinter,
          paperWidth,
          characterWidth,
          encoding,
          chunkSize,
          delayBetweenChunks,
          // Add timestamp for debugging
          lastUpdated: new Date().toISOString(),
        };

        // Validate settings before saving
        if (
          settings.printerName ||
          settings.printerAddress ||
          settings.printerConfigName
        ) {
          localStorage.setItem("printerSettings", JSON.stringify(settings));
          console.log("Printer settings saved to localStorage:", settings);

          // Create backup to sessionStorage
          try {
            import("../utils/printerUtilsUpdated")
              .then(({ backupPrinterSettings }) => {
                // Cast to any to avoid strict coupling with PrinterSettings type,
                // since we intentionally do not persist printLogo/printQrCode here.
                backupPrinterSettings(settings as any);
              })
              .catch((backupError) => {
                console.warn("Could not create backup:", backupError);
              });
          } catch (backupError) {
            console.warn("Could not create backup:", backupError);
          }
        } else {
          console.log("No significant printer settings to save");
        }
      } catch (error) {
        console.error("Error saving printer settings:", error);

        // Try to save minimal settings if full save fails
        try {
          const minimalSettings = {
            printerName: printerName || "",
            printerAddress: printerAddress || "",
            lastUpdated: new Date().toISOString(),
          };
          localStorage.setItem(
            "printerSettings",
            JSON.stringify(minimalSettings)
          );
          console.log("Saved minimal printer settings as fallback");
        } catch (fallbackError) {
          console.error("Failed to save even minimal settings:", fallbackError);
        }
      }
    };

    // Only save if we have meaningful data
    if (printerName || printerAddress || printerConfigName) {
      savePrinterSettings();
    }
  }, [
    printerName,
    printerModel,
    printerMac,
    printerEnabled,
    printerConfigName,
    printerAddress,
    printerSeries,
    receiptColumns,
    receiptCopies,
    printLogo,
    printQrCode,
    autoPrintManual,
    isCashierPrinter,
  ]);

  // Verify settings persistence on component mount and before unmount
  useEffect(() => {
    const verifySettingsPersistence = () => {
      try {
        if (typeof window !== "undefined" && window.localStorage) {
          const savedSettings = localStorage.getItem("printerSettings");
          if (savedSettings) {
            const settings = JSON.parse(savedSettings);
            console.log("Settings persistence verified:", {
              hasPrinterName: !!settings.printerName,
              hasPrinterAddress: !!settings.printerAddress,
              lastUpdated: settings.lastUpdated,
            });
          }
        }
      } catch (error) {
        console.error("Error verifying settings persistence:", error);
      }
    };

    // Verify on mount
    verifySettingsPersistence();

    // Set up beforeunload event to ensure data is saved
    const handleBeforeUnload = () => {
      try {
        const settings = {
          printerName,
          printerModel,
          printerMac,
          printerEnabled,
          printerConfigName,
          printerAddress,
          printerSeries,
          receiptColumns,
          receiptCopies,
          printLogo,
          printQrCode,
          autoPrintManual,
          isCashierPrinter,
          lastUpdated: new Date().toISOString(),
        };
        localStorage.setItem("printerSettings", JSON.stringify(settings));
        console.log("Settings saved before page unload");
      } catch (error) {
        console.error("Error saving settings before unload:", error);
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [
    printerName,
    printerModel,
    printerMac,
    printerEnabled,
    printerConfigName,
    printerAddress,
    printerSeries,
    receiptColumns,
    receiptCopies,
    printLogo,
    printQrCode,
    autoPrintManual,
    isCashierPrinter,
    paperWidth,
    characterWidth,
    encoding,
    chunkSize,
    delayBetweenChunks,
  ]);

  // Connection monitoring with real-time updates
  useEffect(() => {
    // Subscribe to connection service status updates
    const unsubscribe = connectionService.subscribe((status) => {
      setConnectionStatus(status.state);
      try {
        if (status.state === "disconnected") {
          const ts = Date.now();
          setDisconnectedAt(ts);
          if (typeof window !== "undefined") {
            localStorage.setItem("printerDisconnectedAt", String(ts));
          }

          // Trigger auto-reconnect if printer was enabled
          if (printerEnabled && printerName) {
            if (!manualAction.reloading && !manualAction.toggling) {
              handleAutoReconnect();
            }
          }
          // Pastikan status toggle printer di UI ikut mati ketika koneksi benar-benar terputus
          setPrinterEnabled(false);
        } else if (status.state === "connected") {
          setDisconnectedAt(null);
          setShowDisconnectedBox(false);
          if (typeof window !== "undefined") {
            localStorage.removeItem("printerDisconnectedAt");
          }
        }
      } catch {}
    });

    return () => {
      unsubscribe();
    };
  }, [
    printerEnabled,
    printerName,
    manualAction.reloading,
    manualAction.toggling,
  ]);

  // Load persisted disconnectedAt on mount
  useEffect(() => {
    try {
      const saved =
        typeof window !== "undefined"
          ? localStorage.getItem("printerDisconnectedAt")
          : null;
      if (saved) setDisconnectedAt(Number(saved));
    } catch {}
  }, []);

  // Auto-remove UI after 2 hours disconnected
  useEffect(() => {
    const check = () => {
      if (!disconnectedAt) return;
      const elapsed = Date.now() - disconnectedAt;
      const twoHours = 2 * 60 * 60 * 1000;
      if (elapsed > twoHours && connectionStatus === "disconnected") {
        try {
          // Reset printer settings and hide connected UI
          setPrinterName("");
          setPrinterModel("");
          setPrinterMac("");
          setPrinterEnabled(false);
          if (typeof window !== "undefined") {
            localStorage.removeItem("printerSettings");
          }
        } catch {}
      }
    };
    const id = setInterval(check, 60 * 1000);
    return () => clearInterval(id);
  }, [disconnectedAt, connectionStatus]);

  // Lock background scroll when modals are open
  useEffect(() => {
    if (showPrinterModal || showPrinterConfig || showDeleteConfirmation) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [showPrinterModal, showPrinterConfig, showDeleteConfirmation]);

  // Show queued confirmation after overlays hidden
  useEffect(() => {
    if (!loadingModal.show && pendingConfirm) {
      setConfirmModal({
        show: true,
        message: pendingConfirm,
        onConfirm: () => {
          handleAutoReconnect();
        },
      });
      setPendingConfirm(null);
    }
  }, [loadingModal.show]);

  // Function to test print with real printer and progress tracking
  // Menggunakan formatter struk yang sama dengan POS (formatEnhancedReceipt)
  // dan selalu mencetak sebagai struk PELANGGAN dengan data dummy.
  const testPrint = async () => {
    if (isTestPrinting) return;
    setIsTestPrinting(true);
    try {
      // Check if autoPrintManual is true (Manual mode)
      if (autoPrintManual) {
        // Manual mode: ask for confirmation before printing
        const confirmPrint = await notifyWithVibration(
          "info",
          "Apakah Anda ingin mencetak struk test secara manual?"
        );
        if (!confirmPrint) {
          return; // User cancelled
        }
      }

      // Show progress modal
      setShowPrintProgress(true);
      setPrintProgress(0);
      setPrintStage("preparing");
      setPrintError(null);

      // Stage 1: Preparing (0-25%)
      setPrintStage("preparing");
      setPrintProgress(10);
      await new Promise((resolve) => setTimeout(resolve, 500));

      // Stage 2: Connecting (25-50%)
      setPrintStage("connecting");
      setPrintProgress(25);

      // Get connection for printing (auto-connects if needed)
      const connection = await connectionService.getConnectionForPrinting();
      void connection; // hanya memastikan koneksi aktif
      setPrintProgress(50);

      // Stage 3: Formatting (50-75%)
      setPrintStage("formatting");
      setPrintProgress(60);

      // Bangun data dummy EnhancedReceiptData: 4 produk (2 normal, 2 promo)
      const now = new Date();
      const kasirName =
        (user as any)?.full_name || (user as any)?.username || "Kasir";
      const cashierFirstName = String(kasirName).trim().split(" ")[0] || "Kasir";

      const dummyItems = [
        // 2 produk normal
        { name: "Nasi Goreng Original", qty: 1, price: 20000 },
        { name: "Es Teh Manis", qty: 2, price: 5000 },
        // 2 produk promo (harga promo lebih murah dari normal)
        {
          name: "Paket Ayam Promo",
          qty: 1,
          price: 25000, // harga normal
          isPromo: true,
          normalPrice: 25000,
          promoUnitPrice: 20000,
          promoDiscountPerUnit: 5000,
        },
        {
          name: "Kopi Susu Promo",
          qty: 2,
          price: 15000, // harga normal
          isPromo: true,
          normalPrice: 15000,
          promoUnitPrice: 12000,
          promoDiscountPerUnit: 3000,
        },
      ];

      // Hitung subtotal (semua pakai harga normal)
      const subtotal = dummyItems.reduce((sum, it) => {
        return sum + Number(it.price || 0) * Number(it.qty || 0);
      }, 0);

      // Hitung total diskon dari item promo
      const discount = dummyItems.reduce((sum, it: any) => {
        if (!it.isPromo) return sum;
        const perUnit = Number(it.promoDiscountPerUnit || 0);
        const qty = Number(it.qty || 0);
        return sum + perUnit * qty;
      }, 0);

      const totalAfterDiscount = Math.max(0, subtotal - discount);

      const enhancedTestData: EnhancedReceiptData = {
        transactionId: `TEST-${now.getTime()}`,
        date: now.toLocaleString("id-ID"),
        kasir: cashierFirstName,
        buyerName: "Pelanggan Test",
        buyerWhatsapp: "+6281234567890",
        items: dummyItems,
        subtotal,
        discount,
        total: totalAfterDiscount,
        paymentMethod: "Cash",
        cashReceived: totalAfterDiscount,
        change: 0,
        notes: "TEST PRINT STRUK PELANGGAN",
        outletName: printerName || "Outlet Test",
        outletAddress: printerAddress || "Alamat Outlet Test",
        outletPhone: "0812-3456-7890",
      };

      const logoPath = "/images/dawa-logo-1.png";

      // Ambil pengaturan printer terkini & fungsi kirim data Uint8Array
      const { loadPrinterSettings, printUint8ArrayData } = await import(
        "../utils/printerUtilsUpdated"
      );
      const printerSettings = loadPrinterSettings();
      if (!printerSettings) {
        throw new Error("Pengaturan printer tidak ditemukan");
      }

      const receiptBytes = await formatEnhancedReceipt(
        enhancedTestData,
        logoPath,
        "customer"
      );

      await printUint8ArrayData(receiptBytes, printerSettings);

      // Stage 4: Sending (75-90%)
      setPrintStage("sending");
      setPrintProgress(75);
      await new Promise((resolve) => setTimeout(resolve, 1000));

      // Stage 5: Printing (90-100%)
      setPrintStage("printing");
      setPrintProgress(90);
      await new Promise((resolve) => setTimeout(resolve, 1000));

      // Stage 6: Complete
      setPrintStage("complete");
      setPrintProgress(100);

      await notifyWithVibration(
        "success",
        "Test print berhasil dikirim ke printer!"
      );

      // Close progress modal after 2 seconds
      setTimeout(() => {
        setShowPrintProgress(false);
      }, 2000);
    } catch (error: any) {
      console.error("Test print error:", error);
      setPrintStage("error");
      setPrintError(
        error?.message ||
          "Terjadi kesalahan saat melakukan test print. Silakan coba lagi."
      );
      setPrintProgress(0);
    } finally {
      setIsTestPrinting(false);
    }
  };

  // Print functions for different printer types
  const printToIware = async (data: any, settings: any) => {
    try {
      const { printToIware: printIware } = await import(
        "../utils/printerUtilsUpdated"
      );
      await printIware(data, settings);
    } catch (error) {
      console.error("Error importing printToIware:", error);
      throw error;
    }
  };

  const printToEppos = async (data: any, settings: any) => {
    try {
      const { printToEppos: printEppos } = await import(
        "../utils/printerUtilsUpdated"
      );
      await printEppos(data, settings);
    } catch (error) {
      console.error("Error importing printToEppos:", error);
      throw error;
    }
  };

  const printToVSC = async (data: any, settings: any) => {
    try {
      const { printToVSC: printVSC } = await import(
        "../utils/printerUtilsUpdated"
      );
      await printVSC(data, settings);
    } catch (error) {
      console.error("Error importing printToVSC:", error);
      throw error;
    }
  };

  // Smart printer toggle with auto-reconnect
  const handlePrinterToggle = async (newState: boolean) => {
    if (debToggle) return;
    debounce2s(setDebToggle);
    if (newState) {
      // AKTIF: Mengaktifkan printer
      setLoadingModal({
        show: true,
        type: 4,
        status: "loading",
        toggleMode: "activate",
      });
      setManualAction((m) => ({ ...m, toggling: true }));
      setConnectionStatus("connecting");

      try {
        const savedDevice = await loadPrinterDevice();
        if (savedDevice && savedDevice.name) {
          // Coba connect otomatis menggunakan connection service
          const result = await connectionService.reload();

          if (result.success) {
            setPrinterEnabled(true);
            setShowDisconnectedBox(false);
            setPrinterProcessResult("success");

            // Show success
            setLoadingModal({
              show: true,
              type: 4,
              status: "success",
              toggleMode: "activate",
            });
            await notifyWithVibration("success", "Printer berhasil terhubung!");

            setTimeout(() => {
              setLoadingModal({ ...loadingModal, show: false });
            }, 2000);
          } else {
            // Show failed
            setLoadingModal({
              show: true,
              type: 4,
              status: "failed",
              toggleMode: "activate",
            });
            await notifyWithVibration("error", "Gagal menghubungkan printer");
            setShowDisconnectedBox(true);
            setPrinterEnabled(false);
            setPrinterProcessResult("failed");

            setTimeout(() => {
              setLoadingModal({ ...loadingModal, show: false });
            }, 2000);
          }
        } else {
          // Tidak ada device tersimpan, scan manual
          setLoadingModal({
            show: false,
            type: 4,
            status: "loading",
            toggleMode: "activate",
          });
          scanBluetoothPrinters();
        }
      } catch (error) {
        // Silent error handling
        setLoadingModal({
          show: true,
          type: 4,
          status: "failed",
          toggleMode: "activate",
        });
        await notifyWithVibration("error", "Gagal menghubungkan printer");
        setShowDisconnectedBox(true);
        setPrinterEnabled(false);
        setPrinterProcessResult("failed");

        setTimeout(() => {
          setLoadingModal({ ...loadingModal, show: false });
        }, 2000);
      } finally {
        setManualAction((m) => ({ ...m, toggling: false }));
      }
    } else {
      // NONAKTIF: Menonaktifkan printer
      setLoadingModal({
        show: true,
        type: 4,
        status: "loading",
        toggleMode: "deactivate",
      });
      setManualAction((m) => ({ ...m, toggling: true }));

      try {
        await connectionService.disconnect();
        setPrinterEnabled(false);
        setShowDisconnectedBox(true);
        setPrinterProcessResult("success");

        // Show success
        setLoadingModal({
          show: true,
          type: 4,
          status: "success",
          toggleMode: "deactivate",
        });
        await notifyWithVibration("info", "Printer dinonaktifkan");

        setTimeout(() => {
          setLoadingModal({ ...loadingModal, show: false });
        }, 2000);
      } catch (error) {
        // Silent error handling
        setLoadingModal({
          show: true,
          type: 4,
          status: "failed",
          toggleMode: "deactivate",
        });
        await notifyWithVibration("error", "Gagal menonaktifkan printer");
        setPrinterProcessResult("failed");

        setTimeout(() => {
          setLoadingModal({ ...loadingModal, show: false });
        }, 2000);
      } finally {
        setManualAction((m) => ({ ...m, toggling: false }));
      }
    }
  };

  // Enhanced reload function with loading animation
  const handleReload = async () => {
    if (isReloading || debReload) return; // Prevent multiple reloads
    debounce2s(setDebReload);
    try {
      if (printerMac) {
        const last = getReloadCooldown(printerMac);
        const now = Date.now();
        const windowMs = 2 * 60 * 1000;
        if (last && now < last + windowMs) {
          const remaining = Math.ceil((last + windowMs - now) / 1000);
          alert(
            `Fitur Reload dapat digunakan kembali setelah ${Math.ceil(
              remaining / 60
            )} menit (maks 2 menit).`
          );
          return;
        }
      }
    } catch {}

    try {
      setIsReloading(true);
      setManualAction((m) => ({ ...m, reloading: true }));

      // Show loading modal Type 2
      setLoadingModal({
        show: true,
        type: 2,
        status: "loading",
        toggleMode: undefined,
      });

      // Use connection service reload (respect context)
      const deviceId = printerMac;
      const result =
        printerProcessResult === "failed"
          ? await ((connectionService as any).reconnectWithTimeout?.(
              deviceId,
              20000
            ) ?? connectionService.reload())
          : await connectionService.reload();

      if (result.success) {
        setPrinterProcessResult("success");
        // Show success
        setLoadingModal({
          show: true,
          type: 2,
          status: "success",
          toggleMode: undefined,
        });
        await notifyWithVibration("success", "Berhasil terhubung kembali!");
        setShowDisconnectedBox(false);

        // Close after 2 seconds
        setTimeout(() => {
          setLoadingModal({ ...loadingModal, show: false });
        }, 2000);
      } else {
        setPrinterProcessResult("failed");
        // Show failed (NO confirmation for reload!)
        setLoadingModal({
          show: true,
          type: 2,
          status: "failed",
          toggleMode: undefined,
        });
        await notifyWithVibration(
          "error",
          `Gagal terhubung kembali ke ${printerName || "Printer"}`
        );
        setShowDisconnectedBox(true);

        // Close after 2 seconds
        setTimeout(() => {
          setLoadingModal({ ...loadingModal, show: false });
        }, 2000);
      }
    } catch (error) {
      // Silent error handling (NO confirmation for reload!)
      setLoadingModal({
        show: true,
        type: 2,
        status: "failed",
        toggleMode: undefined,
      });
      await notifyWithVibration("error", "Error saat reload printer");
      setShowDisconnectedBox(true);
      setPrinterProcessResult("failed");

      // Close after 2 seconds
      setTimeout(() => {
        setLoadingModal({ ...loadingModal, show: false });
      }, 2000);
    } finally {
      try {
        if (printerMac) setReloadCooldown(printerMac, Date.now());
      } catch {}
      setIsReloading(false);
      setManualAction((m) => ({ ...m, reloading: false }));
    }
  };

  // Function to handle auto-reconnect with confirmation
  const handleAutoReconnect = async () => {
    // Show loading modal Type 3
    setLoadingModal({
      show: true,
      type: 3,
      status: "loading",
      toggleMode: undefined,
    });

    try {
      // Attempt reconnect - only 1 attempt
      const result = await connectionService.attemptReconnectPublic();

      if (result.success) {
        // Show success
        setLoadingModal({
          show: true,
          type: 3,
          status: "success",
          toggleMode: undefined,
        });
        setShowDisconnectedBox(false);
        setPrinterProcessResult("success");
        await notifyWithVibration("success", "Berhasil menghubungkan kembali!");

        setTimeout(() => {
          setLoadingModal({ ...loadingModal, show: false });
        }, 2000);
      } else {
        // Show failed sebentar lalu tutup modal, dan tawarkan retry via confirm modal
        setLoadingModal({
          show: true,
          type: 3,
          status: "failed",
          toggleMode: undefined,
        });
        setPrinterProcessResult("failed");

        const msg = "Koneksi printer gagal. Apakah Anda ingin mencoba lagi?";
        setPendingConfirm(msg);

        setTimeout(() => {
          setLoadingModal((prev) => ({ ...prev, show: false }));
        }, 2000);
      }
    } catch (error) {
      // Silent error handling
      setLoadingModal({
        show: true,
        type: 3,
        status: "failed",
        toggleMode: undefined,
      });
      setPrinterProcessResult("failed");

      const msg = "Koneksi printer gagal. Apakah Anda ingin mencoba lagi?";
      setPendingConfirm(msg);

      setTimeout(() => {
        setLoadingModal((prev) => ({ ...prev, show: false }));
      }, 2000);
    }
  };

  // Function to scan for Bluetooth printers
  const scanBluetoothPrinters = async () => {
    try {
      // Check if Web Bluetooth API is supported
      if (!("bluetooth" in navigator)) {
        alert(
          "Browser tidak mendukung Web Bluetooth API. Gunakan Chrome atau Edge."
        );
        return;
      }

      // Request Bluetooth device with enhanced filters
      if (debConnect) return;
      debounce2s(setDebConnect);
      const deviceResult = await requestBluetoothDeviceWithFilters();

      // Check if user cancelled device selection
      if (!deviceResult.success || !deviceResult.device) {
        return;
      }

      const device = deviceResult.device;

      // Store the scanned device
      setScannedDevice(device);

      // Get device identity
      const deviceIdentity = getDeviceIdentity(device);

      // Save device to backend
      await savePrinterDevice(deviceIdentity);
      await savePersistentPrinterSession({
        hasEverConnected: true,
        lastKnownDevice: deviceIdentity,
      });
      setHasEverConnected(true);

      // Update printer settings with Bluetooth device info
      setPrinterConfigName(device.name || "Bluetooth Printer");
      setPrinterAddress("Bluetooth"); // Indicate Bluetooth connection
      setPrinterMac((device as any).id || ""); // Store device ID
      setPrinterModel(deviceIdentity.type);
      setPrinterEnabled(true);

      await notifyWithVibration(
        "success",
        `Printer Bluetooth ditemukan: ${device.name || "Unknown Device"}`
      );
    } catch (error) {
      // Silent error handling
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      await notifyWithVibration(
        "error",
        `Gagal mencari printer Bluetooth: ${errorMessage}`
      );
    }
  };

  return (
    <>
      <div className="w-full overflow-x-auto min-h-screen bg-[#f5f7fb]">
        <div className="min-w-[380px] max-w-5xl mx-auto p-4 sm:p-6 space-y-6">
          {/* Header */}
          <div className="bg-[#1283e3] rounded-2xl text-white p-3 sm:p-6 flex items-center space-x-4">
            <div className="w-13 sm:w-16 h-13 sm:h-16 bg-white/20 rounded-full flex items-center justify-center text-lg sm:text-2xl font-bold">
              {(() => {
                const fullName =
                  (user?.full_name as string) || user?.username || "";
                const firstName = fullName
                  ? fullName.split(" ")[0]
                  : user?.username || "";
                return (firstName || "?").trim().charAt(0).toUpperCase() || "?";
              })()}
            </div>
            <div>
              <div className="text-lg sm:text-xl font-semibold">
                {(() => {
                  const fullName =
                    (user?.full_name as string) || user?.username || "";
                  return fullName
                    ? fullName.split(" ")[0]
                    : user?.username || "-";
                })()}
              </div>
              <div className="text-white/90 text-xs sm:text-sm">
                {user?.username || "Outlet Kasir"}
              </div>
            </div>
          </div>

          {/* Box Printer */}
          <div className="bg-white rounded-lg border overflow-hidden">
            <div className="px-4 py-1.5 sm:py-3 text-md sm:text-lg font-bold text-gray-900 border-b border-gray-200">
              Pengaturan Printer
            </div>
            <div className="divide-y">
              {/* Printer display - show if we have printer info and either still connected or have a disconnected box */}
              {printerName &&
              (connectionStatus === "connected" || showDisconnectedBox) ? (
                <div className="relative">
                  <div className="relative border border-gray-400">
                    {/* Full-box loading overlay */}
                    {printerLoading && (
                      <div className="absolute inset-0 bg-white/95 flex items-center justify-center z-10 rounded-lg">
                        <div className="text-center">
                          <svg
                            className="w-10 sm:w-12 h-10 sm:h-12 text-blue-600 animate-spin mx-auto mb-4"
                            fill="none"
                            viewBox="0 0 24 24"
                          >
                            <circle
                              cx="12"
                              cy="12"
                              r="9"
                              stroke="currentColor"
                              strokeWidth="2"
                              opacity="0.25"
                            />
                            <path
                              d="M21 12a9 9 0 00-9-9"
                              stroke="currentColor"
                              strokeWidth="2"
                            />
                          </svg>
                          <p className="text-gray-700 font-medium">
                            {loadingMessage}
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Keterangan Printer Modal */}
                    <div className="px-4 py-3 flex items-center justify-between ">
                      <div className="text-gray-900 font-medium space-x-2">
                        {printerName || "-"}
                      </div>
                      {/* Enhanced Status Indikator */}
                      <div className="flex items-center space-x-2">
                        <span
                          className={`w-3 h-3 rounded-full ${
                            showDisconnectedBox ||
                            connectionStatus === "disconnected" ||
                            connectionStatus === "error"
                              ? "bg-red-500"
                              : !printerEnabled
                              ? "bg-gray-300"
                              : connectionStatus === "connected"
                              ? "bg-green-500"
                              : connectionStatus === "reconnecting"
                              ? "bg-yellow-500 animate-pulse"
                              : connectionStatus === "connecting"
                              ? "bg-blue-500 animate-pulse"
                              : "bg-red-500"
                          }`}
                        ></span>
                        <span className="text-xs text-gray-600">
                          {showDisconnectedBox ||
                          connectionStatus === "disconnected" ||
                          connectionStatus === "error"
                            ? "Terputus"
                            : !printerEnabled
                            ? "Nonaktif"
                            : connectionStatus === "connected"
                            ? "Terhubung"
                            : connectionStatus === "reconnecting" ||
                              connectionStatus === "connecting"
                            ? "Menghubungkan..."
                            : "Terputus"}
                        </span>
                      </div>
                    </div>

                    {/* Loading states for printer operations */}
                    {showReconnectOverlay && (
                      <div className="px-4 py-3 bg-blue-50 border-l-4 border-blue-400">
                        <div className="flex items-center space-x-3">
                          {reconnectFailed ? (
                            <svg
                              className="w-6 h-6 text-red-600"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M6 18L18 6M6 6l12 12"
                              />
                            </svg>
                          ) : (
                            <svg
                              className="w-6 h-6 text-blue-600 animate-spin"
                              viewBox="0 0 24 24"
                              fill="none"
                              xmlns="http://www.w3.org/2000/svg"
                            >
                              <circle
                                cx="12"
                                cy="12"
                                r="9"
                                stroke="currentColor"
                                strokeWidth="2"
                                opacity="0.25"
                              />
                              <path
                                d="M21 12a9 9 0 00-9-9"
                                stroke="currentColor"
                                strokeWidth="2"
                              />
                            </svg>
                          )}
                          <div className="text-xs sm:text-sm font-medium text-gray-800">
                            {reconnectFailed
                              ? "Gagal Menghubungkan Ulang"
                              : "Menghubungkan ulang"}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Keterangan Printer */}
                    <div className="px-4 py-3 grid grid-cols-2 gap-4 text-gray-700">
                      <div>
                        <div className="text-sm font-semibold text-gray-700">
                          Model:
                        </div>
                        <div className="font-medium text-gray-900">
                          {printerModel || "-"}
                        </div>
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-gray-700">
                          Koneksi:
                        </div>
                        <div className="font-medium text-gray-900">
                          {printerMac || "-"}
                        </div>
                      </div>
                      {/* Toggle Aktif/Nonaktif Printer */}
                      <div>
                        <div className="text-sm font-semibold text-gray-700">
                          {printerEnabled ? "Aktif" : "Nonaktif"}
                        </div>
                        <div className="flex items-center space-x-2 mt-1">
                          <button
                            onClick={() => handlePrinterToggle(!printerEnabled)}
                            disabled={connectionStatus === "connecting"}
                            className={`w-10 h-6 rounded-full relative ${
                              connectionStatus === "connecting"
                                ? "bg-gray-300"
                                : printerEnabled
                                ? "bg-green-500 cursor-pointer"
                                : "bg-gray-300 cursor-pointer"
                            }`}
                          >
                            <span
                              className={`absolute top-0.5 ${
                                !printerEnabled ? "left-0.5" : "right-0.5"
                              } w-5 h-5 bg-white rounded-full transition-all`}
                            ></span>
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Action buttons for connected/disconnected printer */}
                    <div className="px-4 py-3 flex items-center justify-between gap-3 border-t">
                      {/* Reload */}
                      <button
                        onClick={handleReload}
                        disabled={isReloading}
                        className={`flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-500 text-white font-medium ${
                          isReloading
                            ? "opacity-50"
                            : "hover:bg-blue-600 cursor-pointer"
                        }`}
                        title="Reload koneksi Bluetooth"
                      >
                        <svg
                          className={`w-5 h-5 ${
                            isReloading ? "animate-spin" : ""
                          }`}
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                          />
                        </svg>
                        <span>
                          {isReloading
                            ? reloadProgress || "Menghubungkan Ulang..."
                            : "Reload"}
                        </span>
                      </button>

                      {/* Test Print */}
                      <button
                        onClick={() => {
                          if (isTestPrinting) return;
                          const connected =
                            printerEnabled &&
                            connectionStatus === "connected" &&
                            !!printerMac;
                          if (!connected) {
                            const go = window.confirm(
                              "Anda belum menghubungkan Printer!! pergi ke Pengaturan dan Setting printer nya"
                            );
                            if (go) {
                              setShowPrinterModal(true);
                            }
                            return;
                          }
                          testPrint();
                        }}
                        disabled={showDisconnectedBox || isTestPrinting}
                        className={`flex items-center gap-2 px-4 py-2 rounded-lg bg-green-600 text-white font-medium ${
                          showDisconnectedBox || isTestPrinting
                            ? "opacity-50 cursor-not-allowed"
                            : "hover:bg-green-700 cursor-pointer"
                        }`}
                      >
                        <span>{isTestPrinting ? "Mencetak..." : "🖨️ Test Cetak"}</span>
                      </button>

                      {/* Delete Printer Setting */}
                      <button
                        onClick={() => setShowDeleteConfirmation(true)}
                        className="flex items-center gap-2 px-4 py-2 rounded-lg bg-red-500 text-white hover:bg-red-600 font-medium cursor-pointer"
                      >
                        <svg
                          className="w-5 h-5"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                          />
                        </svg>
                        <span>Hapus</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : null}

              {/* Add/Change printer */}
              <div
                onClick={() => setShowPrinterModal(true)}
                className="px-4 py-4 flex items-center space-x-3 cursor-pointer hover:bg-gray-50"
              >
                <div
                  className={`w-10 sm:w-12 h-10 sm:h-12 ${
                    (hasEverConnected || hasAttemptedConnect) &&
                    printerName &&
                    printerMac
                      ? "bg-blue-500/20 text-blue-600"
                      : "bg-teal-500/20 text-teal-600"
                  } rounded-full flex items-center justify-center text-xl sm:text-2xl`}
                >
                  {(hasEverConnected || hasAttemptedConnect) &&
                  printerName &&
                  printerMac ? (
                    <svg
                      className="w-5 sm:w-6 h-5 sm:h-6"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                      />
                    </svg>
                  ) : (
                    "+"
                  )}
                </div>
                <div>
                  <div className="font-semibold text-gray-900 text-md sm:text-base">
                    {!loadingModal.show &&
                    (hasEverConnected || hasAttemptedConnect) &&
                    printerName &&
                    printerMac
                      ? "Ganti Printer"
                      : "Tambah Printer"}
                  </div>
                  <div className="text-gray-700 text-sm sm:text-base">
                    {(hasEverConnected || hasAttemptedConnect) &&
                    printerName &&
                    printerMac
                      ? "Ubah pengaturan printer"
                      : "Mulai tambahkan printer disini"}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Tambahan */}
          <div className="bg-white rounded-lg border overflow-hidden">
            <div className="px-4 py-3 text-md sm:text-lg font-semibold text-gray-900">
              Tambahan
            </div>
            <div className="divide-y">
              {/* Enhanced Notification Settings */}
              <div className="px-4 py-3">
                <div className="font-medium text-gray-900 mb-2">
                  Notifikasi Suara & Getar
                </div>
                <div className="space-y-3 mb-4">
                  {/* Vibration Toggle */}
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-sm text-gray-700">
                        Getar (Mobile)
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        const newState = !notificationSettings.vibration;
                        setNotificationSettings((prev) => ({
                          ...prev,
                          vibration: newState,
                        }));
                        saveNotificationSettings({
                          ...notificationSettings,
                          vibration: newState,
                        });
                      }}
                      className={`w-10 h-6 rounded-full ${
                        notificationSettings.vibration
                          ? "bg-green-500"
                          : "bg-gray-300"
                      } relative`}
                    >
                      <span
                        className={`absolute top-0.5 ${
                          notificationSettings.vibration
                            ? "right-0.5"
                            : "left-0.5"
                        } w-5 h-5 bg-white rounded-full transition-all`}
                      ></span>
                    </button>
                  </div>
                </div>

                <div className="font-medium text-gray-900 mb-2">
                  Opsi Cetak Struk
                </div>
                <div className="space-y-3">
                  {(() => {
                    const canTogglePrintOptions =
                      printerEnabled && connectionStatus === "connected";

                    return (
                      <>
                        {/* Cetak Logo */}
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="text-xs sm:text-sm text-gray-800">
                              Cetak Logo di Struk
                            </div>
                            {!canTogglePrintOptions && (
                              <div className="text-xs sm:text-sm text-gray-500 mt-0.5">
                                Hubungkan printer terlebih dahulu untuk
                                mengubah opsi ini.
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            disabled={!canTogglePrintOptions}
                            onClick={() => {
                              if (!canTogglePrintOptions) return;
                              setPrintLogo((v) => !v);
                            }}
                            className={`w-10 h-6 rounded-full relative ${
                              !canTogglePrintOptions
                                ? "bg-gray-300 cursor-not-allowed opacity-60"
                                : printLogo
                                ? "bg-green-500 cursor-pointer"
                                : "bg-gray-300 cursor-pointer"
                            }`}
                          >
                            <span
                              className={`absolute top-0.5 ${
                                printLogo ? "right-0.5" : "left-0.5"
                              } w-5 h-5 bg-white rounded-full transition-all`}
                            ></span>
                          </button>
                        </div>

                        {/* Cetak QR Code */}
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="text-xs sm:text-sm text-gray-800">
                              Cetak QR Code
                            </div>
                            {!canTogglePrintOptions && (
                              <div className="text-xs sm:text-sm text-gray-500 mt-0.5">
                                Hubungkan printer terlebih dahulu untuk
                                mengubah opsi ini.
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            disabled={!canTogglePrintOptions}
                            onClick={() => {
                              if (!canTogglePrintOptions) return;
                              setPrintQrCode((v) => !v);
                            }}
                            className={`w-10 h-6 rounded-full relative ${
                              !canTogglePrintOptions
                                ? "bg-gray-300 cursor-not-allowed opacity-60"
                                : printQrCode
                                ? "bg-green-500 cursor-pointer"
                                : "bg-gray-300 cursor-pointer"
                            }`}
                          >
                            <span
                              className={`absolute top-0.5 ${
                                printQrCode ? "right-0.5" : "left-0.5"
                              } w-5 h-5 bg-white rounded-full transition-all`}
                            ></span>
                          </button>
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Printer Brand Modal */}
      {showPrinterModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overscroll-none"
          onClick={() => setShowPrinterModal(false)}
        >
          <div
            className="bg-white rounded-xl w-full max-w-md max-h-[80vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-2 sm:py-3 border-b bg-white">
              <h3 className="text-md sm:text-lg font-semibold text-gray-900">
                Merk Printer
              </h3>
            </div>
            <div className="flex-1 overflow-y-auto">
              {printerBrands.map((brand) => (
                <label
                  key={brand}
                  className="flex items-center justify-between px-4 py-2 sm:py-3 border-b cursor-pointer hover:bg-gray-50"
                >
                  <span className="text-gray-900 font-medium bg-white text-sm sm:text-base">
                    {brand}
                  </span>
                  <input
                    type="radio"
                    name="printerBrand"
                    checked={selectedPrinterBrand === brand}
                    onChange={() => setSelectedPrinterBrand(brand)}
                    className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 focus:ring-blue-500 cursor-pointer"
                  />
                </label>
              ))}
            </div>
            <div className="px-4 py-3 border-t bg-white flex items-center justify-end space-x-2">
              <button
                onClick={() => {
                  setShowPrinterModal(false);
                  setSelectedPrinterBrand("");
                }}
                className="px-3 sm:px-4 py-1 sm:py-2 rounded-lg border border-gray-300 text-white bg-red-500 hover:bg-red-600 font-semibold cursor-pointer text-sm sm:text-base"
              >
                Batal
              </button>
              <button
                onClick={() => {
                  if (selectedPrinterBrand) {
                    setPrinterName(selectedPrinterBrand);
                    setPrinterModel("");
                    setPrinterMac("");
                    setPrinterEnabled(true);
                    // apply default config for selected brand
                    applyPrinterBrandDefaults(selectedPrinterBrand);
                    // open config screen with suggested name/series
                    setPrinterConfigName(
                      printerConfigName || `${selectedPrinterBrand} 150603`
                    );
                    if (!printerSeries) {
                      setPrinterSeries("C58BT");
                    }
                    setShowPrinterConfig(true);
                  }
                  setShowPrinterModal(false);
                }}
                disabled={!selectedPrinterBrand}
                className="px-3 sm:px-4 py-1 sm:py-2 rounded-lg bg-blue-600 text-white disabled:bg-gray-300 font-semibold hover:bg-blue-700 cursor-pointer text-sm sm:text-base"
              >
                Pilih
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Printer Config Modal */}
      {showPrinterConfig && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overscroll-none"
          onClick={() => {
            // Hanya tutup jika tidak ada input yang diisi/diubah (konfigurasi masih default/kosong)
            const isDefaultConfig =
              !printerConfigName &&
              !printerAddress &&
              !printerSeries &&
              !scannedDevice &&
              receiptColumns === 32 &&
              receiptCopies === 1 &&
              printLogo === true &&
              autoPrintManual === true &&
              isCashierPrinter === true &&
              paperWidth === 58 &&
              characterWidth === 32 &&
              encoding === "UTF-8" &&
              chunkSize === 20 &&
              delayBetweenChunks === 50;

            if (isDefaultConfig) {
              handleCloseConfig();
            }
          }}
        >
          <div
            className="bg-white rounded-xl w-full max-w-md max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b flex items-center justify-between bg-slate-800 text-white">
              <h3 className="text-[15px] sm:text-lg font-semibold">
                {printerName || "Printer"} (Bluetooth)
              </h3>

              {/* close modal button */}
              <button
                onClick={handleCloseConfig}
                className="text-white hover:text-red-400 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {/* scan bluetooth printer button 1 */}
              <button
                onClick={scanBluetoothPrinters}
                className={`w-full py-2 sm:py-3 rounded-lg font-semibold text-sm sm:text-base ${
                  scannedDevice
                    ? "bg-green-600 text-white hover:bg-green-700"
                    : "bg-blue-600 text-white hover:bg-blue-700"
                } cursor-pointer`}
              >
                {scannedDevice
                  ? `✅ ${scannedDevice.name || "Printer Terpilih"}`
                  : "🔍 Cari Printer"}
              </button>

              <div>
                <div className="text-xs sm:text-sm text-gray-700 font-semibold mb-1">
                  Nama:
                </div>
                <input
                  value={printerConfigName}
                  onChange={(e) => setPrinterConfigName(e.target.value)}
                  className="w-full border rounded-lg px-3 py-2 bg-white text-gray-900 placeholder-gray-600 text-sm sm:text-base"
                />
              </div>

              <div>
                <div className="text-xs sm:text-sm text-gray-700 font-semibold mb-1">
                  Alamat Printer:
                </div>
                <div className="flex items-center space-x-2">
                  <input
                    value={printerAddress}
                    onChange={(e) => setPrinterAddress(e.target.value)}
                    placeholder="Alamat/Bluetooth MAC"
                    className="flex-1 border rounded-lg px-3 py-2 bg-white text-gray-900 placeholder-gray-900 text-sm sm:text-base"
                  />

                  {/* scan bluetooth printer button 2 */}
                  <button
                    onClick={scanBluetoothPrinters}
                    disabled={!!scannedDevice}
                    className={`w-9 sm:w-10 h-9 sm:h-10 rounded-full text-white ${
                      scannedDevice
                        ? "bg-green-600 cursor-not-allowed"
                        : "bg-blue-600 hover:bg-blue-700"
                    } cursor-pointer`}
                  >
                    {scannedDevice ? "✅" : "🔍"}
                  </button>
                </div>
              </div>

              <div>
                <div className="text-xs sm:text-sm text-gray-700 font-semibold mb-1">
                  Series Printer:
                </div>
                <input
                  value={printerSeries}
                  onChange={(e) => setPrinterSeries(e.target.value)}
                  className="w-full border rounded-lg px-3 py-2 bg-white text-gray-900 placeholder-gray-600 text-sm sm:text-base"
                />
              </div>

              <div>
                <div className="text-xs sm:text-sm text-gray-700 font-semibold mb-1">
                  Kolom Resi:
                </div>
                <input
                  type="number"
                  value={receiptColumns}
                  onChange={(e) =>
                    setReceiptColumns(parseInt(e.target.value || "0"))
                  }
                  className="w-full border rounded-lg px-3 py-2 bg-white text-gray-900 placeholder-gray-600 text-sm sm:text-base"
                />
              </div>

              <div>
                <div className="text-xs sm:text-sm text-gray-700 font-semibold mb-1">
                  Jumlah Salinan:
                </div>
                <input
                  type="number"
                  value={receiptCopies}
                  onChange={(e) =>
                    setReceiptCopies(parseInt(e.target.value || "0"))
                  }
                  className="w-full border rounded-lg px-3 py-2 bg-white text-gray-900 placeholder-gray-600 text-sm sm:text-base"
                />
              </div>
              <div className="pt-2 border-t border-dashed border-gray-300">
                <button
                  type="button"
                  onClick={() => setShowAdvancedConfig((v) => !v)}
                  className="text-xs text-blue-600 underline cursor-pointer"
                >
                  {showAdvancedConfig
                    ? "Sembunyikan Pengaturan Lanjutan"
                    : "Tampilkan Pengaturan Lanjutan (Opsional)"}
                </button>

                {showAdvancedConfig && (
                  <div className="mt-3 space-y-3">
                    {/* Dynamic printer config inputs */}
                    <div>
                      <div className="text-xs sm:text-sm text-gray-700 font-semibold mb-1">
                        Lebar Kertas (mm):
                      </div>
                      <select
                        value={paperWidth}
                        onChange={(e) =>
                          setPaperWidth(parseInt(e.target.value))
                        }
                        className="w-full border rounded-lg px-3 py-2 bg-white text-gray-900 placeholder-gray-600 text-sm sm:text-base"
                      >
                        <option value="58">58mm</option>
                        <option value="80">80mm</option>
                      </select>
                    </div>

                    <div>
                      <div className="text-xs sm:text-sm text-gray-700 font-semibold mb-1">
                        Karakter Per Baris:
                      </div>
                      <input
                        type="number"
                        value={characterWidth}
                        onChange={(e) =>
                          setCharacterWidth(parseInt(e.target.value))
                        }
                        className="w-full border rounded-lg px-3 py-2 bg-white text-gray-900 placeholder-gray-600 text-sm sm:text-base"
                      />
                    </div>

                    <div>
                      <div className="text-xs sm:text-sm text-gray-700 font-semibold mb-1">
                        Encoding:
                      </div>
                      <select
                        value={encoding}
                        onChange={(e) => setEncoding(e.target.value)}
                        className="w-full border rounded-lg px-3 py-2 bg-white text-gray-900 placeholder-gray-600 text-sm sm:text-base"
                      >
                        <option value="UTF-8">UTF-8</option>
                        <option value="GB2312">GB2312</option>
                        <option value="ISO-8859-1">ISO-8859-1</option>
                      </select>
                    </div>

                    <div>
                      <div className="text-xs sm:text-sm text-gray-700 font-semibold mb-1">
                        Chunk Size (bytes):
                      </div>
                      <input
                        type="number"
                        value={chunkSize}
                        onChange={(e) => setChunkSize(parseInt(e.target.value))}
                        className="w-full border rounded-lg px-3 py-2 bg-white text-gray-900 placeholder-gray-600 text-sm sm:text-base"
                      />
                    </div>

                    <div>
                      <div className="text-xs sm:text-sm text-gray-700 font-semibold mb-1">
                        Delay Between Chunks (ms):
                      </div>
                      <input
                        type="number"
                        value={delayBetweenChunks}
                        onChange={(e) =>
                          setDelayBetweenChunks(parseInt(e.target.value))
                        }
                        className="w-full border rounded-lg px-3 py-2 bg-white text-gray-900 placeholder-gray-600 text-sm sm:text-base"
                      />
                    </div>
                  </div>
                )}
              </div>

              <hr className="border-gray-500 my-4" />

            </div>
            <div className="px-4 py-3 border-t flex items-center justify-between">
              {/* cancel button */}
              <button
                onClick={handleCloseConfig}
                className="px-4 py-2 rounded-lg border border-gray-300 text-white bg-red-500 hover:bg-red-600 font-medium cursor-pointer text-sm sm:text-base"
              >
                Batal
              </button>

              {/* Hubungkan Bluetooth Printer */}
              <button
                disabled={!scannedDevice}
                onClick={async () => {
                  if (!scannedDevice) {
                    await notifyWithVibration(
                      "info",
                      "Silakan scan dan pilih printer terlebih dahulu"
                    );
                    return;
                  }
                  try {
                    // Close modal immediately and show loading Type 1
                    setShowPrinterConfig(false);
                    setLoadingModal({
                      show: true,
                      type: 1,
                      status: "loading",
                      toggleMode: undefined,
                    });
                    try {
                      if (typeof window !== "undefined")
                        sessionStorage.setItem("hasAttemptedConnect", "true");
                    } catch {}
                    setHasAttemptedConnect(true);

                    // Gunakan hasil scan yang sudah dipilih
                    const device = scannedDevice;

                    // Pre-fill model and MAC so they remain visible even if connection fails
                    setPrinterModel(device.name || "Bluetooth Printer");
                    setPrinterMac((device as any).id || "");
                    setPrinterAddress("Bluetooth");

                    // Reset config inputs to defaults after initiating connect
                    setPrinterConfigName("");
                    setPrinterSeries("");
                    setReceiptColumns(32);
                    setReceiptCopies(1);
                    setPrintLogo(true);
                    setPrintQrCode(true);
                    setAutoPrintManual(true);
                    setIsCashierPrinter(true);
                    setPaperWidth(58);
                    setCharacterWidth(32);
                    setEncoding("UTF-8");
                    setChunkSize(20);
                    setDelayBetweenChunks(50);
                    setScannedDevice(null);

                    // Attempt connection dengan timeout safety agar loading tidak menggantung selamanya
                    let finished = false;
                    const CONNECT_TIMEOUT_MS = 60000; // batas maksimal koneksi

                    const timeoutId = setTimeout(async () => {
                      if (finished) return;

                      try {
                        // Jika pada saat timeout sebenarnya sudah terhubung
                        // berdasarkan status service, anggap sebagai sukses
                        // dan jangan paksa gagal.
                        const statusSnapshot = connectionService.getStatus();
                        if (statusSnapshot.state === "connected") {
                          finished = true;
                          setPrinterEnabled(true);
                          setPrintLogo(true);
                          setPrintQrCode(true);
                          setPrinterProcessResult("success");
                          setShowDisconnectedBox(false);

                          setLoadingModal({
                            show: true,
                            type: 1,
                            status: "success",
                            toggleMode: undefined,
                          });
                          await notifyWithVibration(
                            "success",
                            "Printer berhasil terhubung!"
                          );

                          setTimeout(() => {
                            setLoadingModal({ ...loadingModal, show: false });
                          }, 2000);
                          return;
                        }
                      } catch {}

                      // Jika masih belum terhubung juga sampai timeout, baru anggap gagal
                      finished = true;

                      setLoadingModal({
                        show: true,
                        type: 1,
                        status: "failed",
                        toggleMode: undefined,
                      });
                      setShowDisconnectedBox(true);
                      setPrinterProcessResult("failed");
                      setPrinterEnabled(false);
                      try {
                        await connectionService.disconnect();
                      } catch {}
                      await notifyWithVibration(
                        "error",
                        "Koneksi printer terlalu lama, dianggap gagal"
                      );

                      setTimeout(() => {
                        setLoadingModal({ ...loadingModal, show: false });
                      }, 2000);
                    }, CONNECT_TIMEOUT_MS);

                    const result = await connectionService.connect(device);

                    if (finished) {
                      clearTimeout(timeoutId);
                      return;
                    }

                    finished = true;
                    clearTimeout(timeoutId);

                    if (result.success) {
                      setPrinterEnabled(true);
                      setPrintLogo(true);
                      setPrintQrCode(true);
                      setPrinterProcessResult("success");
                      setHasEverConnected(true);
                      try {
                        await savePersistentPrinterSession({
                          hasEverConnected: true,
                        });
                      } catch {}

                      // Show success
                      setLoadingModal({
                        show: true,
                        type: 1,
                        status: "success",
                        toggleMode: undefined,
                      });
                      await notifyWithVibration(
                        "success",
                        "Printer berhasil terhubung!"
                      );

                      // Close after 2 seconds
                      setTimeout(() => {
                        setLoadingModal({ ...loadingModal, show: false });
                      }, 2000);
                    } else {
                      // Show failed and disconnected box
                      setLoadingModal({
                        show: true,
                        type: 1,
                        status: "failed",
                        toggleMode: undefined,
                      });
                      setShowDisconnectedBox(true);
                      setPrinterProcessResult("failed");
                      setPrinterEnabled(false);
                      try {
                        await connectionService.disconnect();
                      } catch {}
                      await notifyWithVibration(
                        "error",
                        "Gagal menghubungkan printer"
                      );

                      setTimeout(() => {
                        setLoadingModal({ ...loadingModal, show: false });
                      }, 2000);
                    }
                  } catch (error) {
                    // Silent error handling
                    setLoadingModal({
                      show: true,
                      type: 1,
                      status: "failed",
                      toggleMode: undefined,
                    });
                    setShowDisconnectedBox(true);
                    setPrinterProcessResult("failed");
                    setPrinterEnabled(false);
                    try {
                      await connectionService.disconnect();
                    } catch {}
                    await notifyWithVibration(
                      "error",
                      "Gagal mengkoneksikan Printer"
                    );

                    setTimeout(() => {
                      setLoadingModal({ ...loadingModal, show: false });
                    }, 2000);
                  }
                }}
                className={`px-4 py-2 rounded-lg font-medium flex items-center gap-2 text-sm sm:text-base ${
                  scannedDevice
                    ? "bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
                    : "bg-gray-300 text-gray-500 cursor-not-allowed"
                }`}
              >
                <svg
                  className="w-4 sm:w-5 h-4 sm:h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
                  />
                </svg>
                Hubungkan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirmation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overscroll-none">
          <div className="bg-white rounded-xl w-full max-w-sm max-h-[80vh] flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b bg-red-50">
              <h3 className="text-lg font-semibold text-gray-900">
                Konfirmasi Hapus
              </h3>
            </div>
            <div className="flex-1 p-4">
              <p className="text-gray-700 text-center">
                Apakah Anda yakin ingin menghapus pengaturan printer ini?
              </p>
            </div>
            <div className="px-4 py-3 border-t bg-gray-50 flex items-center justify-end space-x-3">
              <button
                onClick={() => setShowDeleteConfirmation(false)}
                className="px-4 py-2 rounded-lg border border-gray-300 text-gray-700 bg-white hover:bg-gray-50 font-medium cursor-pointer"
              >
                Tidak
              </button>
              <button
                onClick={async () => {
                  // Clear all printer settings
                  setPrinterName("");
                  setPrinterModel("");
                  setPrinterMac("");
                  setPrinterEnabled(false);
                  setPrinterConfigName("");
                  setPrinterAddress("");
                  setPrinterSeries("");
                  setReceiptColumns(32);
                  setReceiptCopies(1);
                  setPrintLogo(false);
                  setAutoPrintManual(true);
                  setIsCashierPrinter(true);
                  setHasEverConnected(false);
                  try {
                    if (typeof window !== "undefined")
                      sessionStorage.setItem("hasAttemptedConnect", "false");
                  } catch {}
                  setHasAttemptedConnect(false);

                  // Disconnect Bluetooth properly menggunakan connectionService
                  try {
                    // Disconnect menggunakan connectionService untuk memastikan status terupdate
                    await connectionService.disconnect();

                    // Juga clear connection state
                    const { clearConnection } = await import(
                      "../utils/bluetoothUtils"
                    );
                    clearConnection();

                    // Update UI state untuk memastikan status disconnected
                    setConnectionStatus("disconnected");
                    setShowDisconnectedBox(true);
                    setPrinterEnabled(false);

                    console.log(
                      "Bluetooth printer disconnected and connection cleared"
                    );
                  } catch (error) {
                    console.error("Error disconnecting Bluetooth:", error);
                    // Tetap update UI state meskipun ada error
                    setConnectionStatus("disconnected");
                    setShowDisconnectedBox(true);
                    setPrinterEnabled(false);
                  }

                  // Clear all persisted data for current printer (including cooldown)
                  try {
                    await clearAllForCurrent();
                  } catch {}

                  // Close modals
                  setShowDeleteConfirmation(false);
                  setShowPrinterConfig(false);

                  alert(
                    "Pengaturan printer telah dihapus dan koneksi Bluetooth terputus."
                  );

                  try {
                    if (typeof window !== "undefined") {
                      window.location.reload();
                    }
                  } catch {}
                }}
                className="px-4 py-2 rounded-lg bg-red-600 text-white hover:bg-red-700 font-medium cursor-pointer"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sequential modal rendering: Confirmation -> Loading -> Progress */}
      {(() => {
        const showConfirm = confirmModal.show;
        const showLoading = !showConfirm && loadingModal.show;
        const showProgress = !showConfirm && !showLoading && showPrintProgress;

        if (showConfirm) {
          return (
            <ConfirmationModal
              show={true}
              message={confirmModal.message}
              onConfirm={() => {
                confirmModal.onConfirm();
                setConfirmModal({ ...confirmModal, show: false });
              }}
              onCancel={() => {
                setConfirmModal({ ...confirmModal, show: false });
                setShowDisconnectedBox(true);
              }}
            />
          );
        }

        if (showLoading) {
          return (
            <PrinterLoadingModal
              type={loadingModal.type}
              status={loadingModal.status}
              toggleMode={loadingModal.toggleMode}
              show={true}
              onClose={() => setLoadingModal({ ...loadingModal, show: false })}
            />
          );
        }

        if (showProgress) {
          return (
            <PrintProgressModal
              show={true}
              progress={printProgress}
              stage={printStage}
              error={printError || undefined}
              onCancel={() => setShowPrintProgress(false)}
            />
          );
        }

        return null;
      })()}
    </>
  );
}

export default function PengaturanPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <PengaturanPageContent />
    </Suspense>
  );
}
