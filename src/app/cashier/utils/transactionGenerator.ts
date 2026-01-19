// Transaction number generator dengan format AA-BB-CC-DD-XXXXX
// AA = Kode outlet, BB = Tanggal, CC = Bulan, DD = Tahun, XXXXX = Nomor urut
// Prefix: S = Success, C = Cancelled, D = Draft
// Generate di server untuk memastikan unik dan konsisten

// Function otomatis generate order number dengan parameter outlet_id dan status
export const generateOrderNumberTransaction = async (outletId: string, status: string = 'success'): Promise<string> => {
  try {
    // Panggil API dengan outlet_id dan status parameter
    const response = await fetch('/api/transaction/generate-order-number', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        outletId: outletId,
        status: status
      })
    });

    if (!response.ok) {
      throw new Error(`Failed to generate order number: ${response.status}`);
    }

    const data = await response.json();
    
    if (!data.success || !data.orderNumber) {
      throw new Error('Invalid response from server');
    }

    return data.orderNumber;
  } catch (error) {
    console.error('Error generating order number with outlet ID and status:', error);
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
