"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";

interface SOWarning {
  id: string;
  code: string;
  name: string;
  description: string;
  mode: string;
  date: string;
  today_date: string;
  is_tolerance: boolean;
  related_to?: string;
  url_code: string;
  user_id?: string;
  outlet_id?: string;
}

interface SOWarningContextType {
  warnings: SOWarning[];
  isVisible: boolean;
  isWarningTime: boolean;
  checkWarnings: () => Promise<void>;
  dismissWarning: () => void;
  markAsCompleted: (soId: string) => void;
  isLoading: boolean;
}

const SOWarningContext = createContext<SOWarningContextType | undefined>(undefined);

export function useSOWarning() {
  const context = useContext(SOWarningContext);
  if (!context) {
    throw new Error("useSOWarning must be used within SOWarningProvider");
  }
  return context;
}

interface SOWarningProviderProps {
  children: React.ReactNode;
}

export function SOWarningProvider({ children }: SOWarningProviderProps) {
  const [warnings, setWarnings] = useState<SOWarning[]>([]);
  const [isVisible, setIsVisible] = useState(false);
  const [isWarningTime, setIsWarningTime] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [dismissedAt, setDismissedAt] = useState<Date | null>(null);
  const [completedSOs, setCompletedSOs] = useState<Set<string>>(new Set());

  const checkWarnings = useCallback(async () => {
    try {
      setIsLoading(true);
      const response = await fetch("/api/stock-opname/check-active");
      const result = await response.json();

      // console.log("📊 FRONTEND DEBUG: API Response:", result);

      if (result.success) {
        setIsWarningTime(result.is_warning_time);
        
        // Get current user and outlet info
        const userResponse = await fetch("/api/auth/me");
        const userResult = await userResponse.json();
        
        const outletResponse = await fetch("/api/outlet/current");
        const outletResult = await outletResponse.json();
        
        // Get SO categories data for mapping
        const categoriesResponse = await fetch("/api/stock-opname-category");
        const categoriesResult = await categoriesResponse.json();
        const categoriesMap = new Map();
        
        if (categoriesResult.success && categoriesResult.data) {
          categoriesResult.data.forEach((category: any) => {
            categoriesMap.set(category.code, category);
          });
        }
        
        // Convert grouped object to flat array with dates (only non-tolerance)
        const allWarnings: SOWarning[] = [];
        
        Object.entries(result.data).forEach(([soCode, soData]: [string, any]) => {
          const category = categoriesMap.get(soCode);
          if (category && Array.isArray(soData)) {
            soData.forEach((so: any) => {
              if (so.dates && Array.isArray(so.dates)) {
                so.dates.forEach((dateInfo: any) => {
                  // Only include non-tolerance dates for UI display
                  if (!dateInfo.is_tolerance) {
                    allWarnings.push({
                      id: category.id,
                      code: category.code,
                      name: category.name,
                      description: category.description || '',
                      mode: category.default_frequency || 'monthly',
                      date: dateInfo.date,
                      today_date: new Date().toISOString().split('T')[0],
                      is_tolerance: dateInfo.is_tolerance,
                      related_to: dateInfo.related_to,
                      url_code: category.url_code || category.code.replace(/_/g, '-'),
                      user_id: userResult.user?.id,
                      outlet_id: outletResult.data?.id
                    });
                  }
                });
              }
            });
          }
        });
        
        // Filter out completed SOs
        const activeWarnings = allWarnings.filter((warning: SOWarning) => 
          !completedSOs.has(warning.id)
        );
        
        setWarnings(activeWarnings);
        
        // Show warning if there are active warnings and it's warning time
        if (activeWarnings.length > 0 && result.is_warning_time) {
          // Check if we recently dismissed (within 1 minute)
          const now = new Date();
          if (dismissedAt && (now.getTime() - dismissedAt.getTime()) < 60000) {
            setIsVisible(false);
          } else {
            setIsVisible(true);
          }
        } else {
          setIsVisible(false);
        }
      }
    } catch (error) {
      console.error("❌ FRONTEND DEBUG: Error checking SO warnings:", error);
    } finally {
      setIsLoading(false);
    }
  }, [completedSOs, dismissedAt]);

  const dismissWarning = useCallback(() => {
    setIsVisible(false);
    setDismissedAt(new Date());
    
    // Set up reminder after 1 minute
    setTimeout(() => {
      if (isWarningTime) {
        checkWarnings();
      }
    }, 60000);
  }, [isWarningTime, checkWarnings]);

  const markAsCompleted = useCallback((soId: string) => {
    setCompletedSOs(prev => new Set([...prev, soId]));
    
    // Remove this warning from active warnings
    setWarnings(prev => prev.filter(w => w.id !== soId));
    
    // Hide warning if no more active warnings
    setWarnings(prev => {
      if (prev.length === 0) {
        setIsVisible(false);
      }
      return prev;
    });
  }, []);

  // Check warnings on mount and set up interval
  useEffect(() => {
    checkWarnings();
    
    // Check every 5 minutes when it's warning time, every 30 minutes otherwise
    const interval = setInterval(() => {
      checkWarnings();
    }, isWarningTime ? 5 * 60 * 1000 : 30 * 60 * 1000);

    return () => clearInterval(interval);
  }, [checkWarnings, isWarningTime]);

  // Check if current page is a SO report page
  useEffect(() => {
    const checkCurrentPage = () => {
      if (typeof window !== 'undefined') {
        const pathname = window.location.pathname;
        
        const soReportPattern = /^\/cashier\/inventory\/laporan\/([^\/]+)$/;
        const match = pathname.match(soReportPattern);
        
        if (match) {
          const urlCode = match[1];
          
          // Convert URL code back to database code (dashes to underscores)
          const dbCode = urlCode.replace(/-/g, '_');
          
          // Check if this SO is in our warnings and mark as completed
          const matchingWarning = warnings.find(w => w.code === dbCode);
          
          if (matchingWarning) {
            
            // Check if user has unsaved data in the form
            const savedData = localStorage.getItem(`stock-opname-${urlCode}`);
            // console.log("💾 FRONTEND DEBUG: Saved data from localStorage:", savedData ? "Found" : "Not found");
            
            if (savedData) {
              try {
                const parsed = JSON.parse(savedData);
                const hasUnsavedData = 
                  (parsed.tableData && Object.keys(parsed.tableData).length > 0) ||
                  (parsed.catatan && parsed.catatan.trim() !== '') ||
                  (parsed.selectedSpecialCategory && parsed.selectedSpecialCategory.trim() !== '');
                
                // If user has unsaved data, don't dismiss the warning
                if (hasUnsavedData) {
                  return;
                }
              } catch (error) {
                console.error("❌ FRONTEND DEBUG: Error parsing saved data:", error);
                // If parsing fails, assume no unsaved data
              }
            }
            
            // Check if user already submitted SO for this category today
            const checkSubmission = async () => {
              try {
                const response = await fetch(`/api/stock-opname?so_category=${matchingWarning.id}`);
                const result = await response.json();
                
                if (result.success && result.data) {
                  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
                  
                  const hasSubmittedToday = result.data.some((item: any) => {
                    const resultDate = new Date(item.opname_date).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
                    return resultDate === today;
                  });
                  
                  if (hasSubmittedToday) {
                    markAsCompleted(matchingWarning.id);
                  }
                }
              } catch (error) {
                console.error("❌ FRONTEND DEBUG: Error checking SO submission:", error);
              }
            };
            
            checkSubmission();
          }
        }
      }
    };

    checkCurrentPage();
  }, [warnings, markAsCompleted]);

  const value: SOWarningContextType = {
    warnings,
    isVisible,
    isWarningTime,
    checkWarnings,
    dismissWarning,
    markAsCompleted,
    isLoading,
  };

  return (
    <SOWarningContext.Provider value={value}>
      {children}
    </SOWarningContext.Provider>
  );
}
