"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { connectionService } from "../cashier/utils/bluetoothConnectionService";

interface User {
  id?: string;
  username: string;
  role: string; // taken from DB role.name
  full_name?: string | null;
  email?: string | null;
  phone?: string | null;
  outlet_id?: string | null;
  loginTime: string;
}

interface AuthContextType {
  user: User | null;
  login: (username: string, password: string) => Promise<boolean>;
  logout: () => void;
  isLoading: boolean;
  reloadUser: () => Promise<void>;
  // Printer warning state
  showPrinterWarning: boolean;
  setShowPrinterWarning: (show: boolean) => void;
  hasShownPrinterWarning: boolean;
  setHasShownPrinterWarning: (shown: boolean) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();
  
  // Printer warning state with localStorage persistence (client-side only)
  const [showPrinterWarning, setShowPrinterWarning] = useState(false);
  const [hasShownPrinterWarning, setHasShownPrinterWarning] = useState(false);
  const [isClient, setIsClient] = useState(false);

  // Initialize state from localStorage only on client-side
  useEffect(() => {
    setIsClient(true);
    if (typeof window !== 'undefined') {
      const savedShowWarning = localStorage.getItem('showPrinterWarning');
      const savedHasShown = localStorage.getItem('hasShownPrinterWarning');
      
      if (savedShowWarning !== null) {
        setShowPrinterWarning(JSON.parse(savedShowWarning));
      }
      if (savedHasShown !== null) {
        setHasShownPrinterWarning(JSON.parse(savedHasShown));
      }
    }
  }, []);

  // Save to localStorage when state changes (only on client-side)
  useEffect(() => {
    if (isClient && typeof window !== 'undefined') {
      localStorage.setItem('showPrinterWarning', JSON.stringify(showPrinterWarning));
    }
  }, [showPrinterWarning, isClient]);

  useEffect(() => {
    if (isClient && typeof window !== 'undefined') {
      localStorage.setItem('hasShownPrinterWarning', JSON.stringify(hasShownPrinterWarning));
    }
  }, [hasShownPrinterWarning, isClient]);

  // Helper function to clear user-specific localStorage data
  const clearUserLocalStorage = (userId?: string) => {
    try {
      // If userId provided, only clear that user's data
      // Otherwise, clear all user-specific keys
      const keysToCheck = [
        "warningSilenceUntil",
        "fromWhatsAppAck",
        "peringatanAck",
        "lastScheduleKey",
        "drafts",
        "printerProcessResult",
        "printerSession",
        "stock_opname_warning_notifications",
      ];

      if (userId) {
        // Clear scoped data for specific user
        keysToCheck.forEach((key) => {
          const scopedKey = `${key}_user_${userId}`;
          localStorage.removeItem(scopedKey);
        });
        // Also clear unscoped version for backward compatibility
        keysToCheck.forEach((key) => {
          localStorage.removeItem(key);
        });
      } else {
        // Clear all user-specific keys (fallback)
        keysToCheck.forEach((key) => {
          localStorage.removeItem(key);
        });
        // Also clear any scoped keys
        Object.keys(localStorage).forEach((key) => {
          if (
            key.includes("_user_") &&
            keysToCheck.some((k) => key.startsWith(k + "_user_"))
          ) {
            localStorage.removeItem(key);
          }
        });
      }
    } catch {}
  };

  const reloadUser = async () => {
    let cancelled = false;

    const bootstrap = async () => {
      // ALWAYS validate against server first (authoritative source)
      // Don't trust localStorage - it can contain stale data from other users
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          const apiUser = data?.user;
          if (apiUser && !cancelled) {
            const roleLower = String(apiUser.role || "").toLowerCase();
            if (roleLower === "teknisi" || roleLower === "technician") {
              // Block technician accounts from being set
              localStorage.removeItem("user");
              // Clear all user-specific localStorage data
              clearUserLocalStorage();
            } else {
              const sessionUser = {
                id: apiUser.id,
                username: apiUser.username,
                role: apiUser.role || "",
                full_name: apiUser.full_name ?? null,
                email: apiUser.email ?? null,
                phone: apiUser.phone ?? null,
                outlet_id: apiUser.outlet_id ?? null,
                loginTime: new Date().toISOString(),
              } as User;

              // Check if localStorage has different user - if so, clear old data
              try {
                const storedUserData = localStorage.getItem("user");
                if (storedUserData) {
                  const storedUser = JSON.parse(storedUserData);
                  if (storedUser.id && storedUser.id !== apiUser.id) {
                    // Different user detected - clear all user-specific data
                    clearUserLocalStorage(storedUser.id);
                  }
                }
              } catch {}

              // Update localStorage with current user
              localStorage.setItem("user", JSON.stringify(sessionUser));
              setUser(sessionUser);
            }
          } else if (!cancelled) {
            // No valid session from server - clear localStorage
            localStorage.removeItem("user");
            clearUserLocalStorage();
            setUser(null);
          }
        } else if (!cancelled) {
          // Server returned error - clear localStorage
          localStorage.removeItem("user");
          clearUserLocalStorage();
          setUser(null);
        }
      } catch (err) {
        // Network error - don't trust localStorage, clear it
        if (!cancelled) {
          localStorage.removeItem("user");
          clearUserLocalStorage();
          setUser(null);
        }
      }

      if (!cancelled) setIsLoading(false);
    };

    await bootstrap();
    if (!cancelled) setIsLoading(false);
  };

  useEffect(() => {
    reloadUser();
  }, []);

  const login = async (
    username: string,
    password: string
  ): Promise<boolean> => {
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      if (!res.ok) {
        // Store error message for display
        try {
          const errorData = await res.json();
          if (errorData?.error) {
            localStorage.setItem("login_error", errorData.error);
          }
        } catch {}
        return false;
      }
      const data = await res.json();
      const apiUser = data?.user;
      if (!apiUser) return false;

      const roleLower = String(apiUser.role || "").toLowerCase();
      if (roleLower === "teknisi" || roleLower === "technician") {
        // Disallow technician role from logging in
        try {
          localStorage.setItem("blocked_role", "technician");
          localStorage.setItem(
            "blocked_role_redirect",
            "https://beta-kring-dawa.leeasy.id/"
          );
        } catch {}
        return false;
      }

      const sessionUser: User = {
        id: apiUser.id,
        username: apiUser.username,
        role: apiUser.role,
        full_name: apiUser.full_name ?? null,
        email: apiUser.email ?? null,
        phone: apiUser.phone ?? null,
        outlet_id: apiUser.outlet_id ?? null,
        loginTime: new Date().toISOString(),
      };

      // Check if there's a different user in localStorage - if so, clear their data
      try {
        const storedUserData = localStorage.getItem("user");
        if (storedUserData) {
          const storedUser = JSON.parse(storedUserData);
          if (storedUser.id && storedUser.id !== apiUser.id) {
            // Different user detected - clear all user-specific data
            clearUserLocalStorage(storedUser.id);
          }
        }
      } catch {}

      localStorage.setItem("user", JSON.stringify(sessionUser));
      setUser(sessionUser);
      return true;
    } catch {
      return false;
    }
  };

  const logout = async () => {
    // Best-effort: putuskan koneksi Bluetooth printer saat user logout
    try {
      connectionService.disconnect();
    } catch {}

    // Call server to clear cookie
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        cache: "no-store",
      });
    } catch (e) {
      console.error("Failed to call logout API", e);
    }

    // Get current user ID before clearing
    let userId: string | undefined;
    try {
      const userData = localStorage.getItem("user");
      if (userData) {
        const parsedUser = JSON.parse(userData);
        userId = parsedUser?.id;
      }
    } catch {}

    localStorage.removeItem("user");

    // Clear user-specific localStorage data
    if (userId) {
      clearUserLocalStorage(userId);
    } else {
      clearUserLocalStorage();
    }

    setUser(null);
    router.push("/login");
  };

  return (
    <AuthContext.Provider 
      value={{ 
        user, 
        login, 
        logout, 
        isLoading, 
        reloadUser,
        showPrinterWarning,
        setShowPrinterWarning,
        hasShownPrinterWarning,
        setHasShownPrinterWarning
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
