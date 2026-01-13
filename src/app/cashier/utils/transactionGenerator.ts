// Transaction number generator with daily reset
// Format: TRX-YYYYMMDD-### (reset daily)

export const generateTransactionNumber = async (): Promise<string> => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      throw new Error('localStorage not available');
    }

    const today = new Date();
    const dateKey = today.toISOString().slice(0, 10).replace(/-/g, ''); // YYYYMMDD format
    
    // Load counters from storage
    const counters = JSON.parse(localStorage.getItem('transactionCounters') || '{}');
    
    // Reset if different day
    if (counters.lastDate !== dateKey) {
      counters[dateKey] = 1;
      counters.lastDate = dateKey;
    } else {
      counters[dateKey] = (counters[dateKey] || 0) + 1;
    }
    
    // Save updated counters
    localStorage.setItem('transactionCounters', JSON.stringify(counters));
    
    // Generate transaction number: TRX-YYYYMMDD-###
    const number = String(counters[dateKey]).padStart(3, '0');
    const transactionId = `TRX-${dateKey}-${number}`;
    return transactionId;
  } catch (error) {
    throw error;
  }
};

// Get current day's transaction count
export const getCurrentDayTransactionCount = (): number => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return 0;
    }

    const today = new Date();
    const dateKey = today.toISOString().slice(0, 10).replace(/-/g, '');
    const counters = JSON.parse(localStorage.getItem('transactionCounters') || '{}');
    
    return counters[dateKey] || 0;
  } catch (error) {
    return 0;
  }
};

// Get transaction count for specific date
export const getTransactionCountForDate = (date: Date): number => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return 0;
    }

    const dateKey = date.toISOString().slice(0, 10).replace(/-/g, '');
    const counters = JSON.parse(localStorage.getItem('transactionCounters') || '{}');
    
    return counters[dateKey] || 0;
  } catch (error) {
    return 0;
  }
};

// Reset transaction counter for current day (for testing)
export const resetCurrentDayCounter = (): void => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }

    const today = new Date();
    const dateKey = today.toISOString().slice(0, 10).replace(/-/g, '');
    const counters = JSON.parse(localStorage.getItem('transactionCounters') || '{}');
    
    counters[dateKey] = 0;
    localStorage.setItem('transactionCounters', JSON.stringify(counters));
  } catch (error) {}
};

// Get all transaction counters (for analytics)
export const getAllTransactionCounters = (): Record<string, number> => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return {};
    }

    const counters = JSON.parse(localStorage.getItem('transactionCounters') || '{}');
    return counters;
  } catch (error) {
    return {};
  }
};
