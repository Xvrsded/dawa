// Database service layer for fetching data from all tables
// This service centralizes all API calls to the database

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || '';

export async function fetchDashboardOverview() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/dashboard/overview`);
    if (!response.ok) {
      throw new Error('Failed to fetch dashboard overview');
    }
    return await response.json();
  } catch (error) {
    console.error('Error fetching dashboard overview:', error);
    return null;
  }
}

export async function fetchMonitoringTransactionSummary() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/monitoring/transaction-summary`);
    if (!response.ok) throw new Error('Failed to fetch monitoring transaction summary');
    return await response.json();
  } catch (error) {
    console.error('Error fetching monitoring transaction summary:', error);
    return { success: false, today: 0, yesterday: 0 } as {
      success: boolean;
      today: number;
      yesterday: number;
    };
  }
}

export async function fetchMonitoringOutletPerformance(params?: {
  month?: string;
  limit?: number;
}) {
  try {
    const searchParams = new URLSearchParams();
    if (params?.month) searchParams.set('month', params.month);
    if (typeof params?.limit === 'number') searchParams.set('limit', String(params.limit));

    const qs = searchParams.toString();
    const url = `${API_BASE_URL}/api/monitoring/outlet-performance${qs ? `?${qs}` : ''}`;

    const response = await fetch(url);
    if (!response.ok) throw new Error('Failed to fetch monitoring outlet performance');
    return await response.json();
  } catch (error) {
    console.error('Error fetching monitoring outlet performance:', error);
    return { success: false, data: [] } as {
      success: boolean;
      data: { outlet_id: string; outlet_name: string; omzet: number }[];
    };
  }
}

export async function fetchCampaigns() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/campaign`);
    if (!response.ok) throw new Error('Failed to fetch campaigns');
    return await response.json();
  } catch (error) {
    console.error('Error fetching campaigns:', error);
    return [];
  }
}

export async function fetchCashLedger() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/cash-ledger`);
    if (!response.ok) throw new Error('Failed to fetch cash ledger');
    return await response.json();
  } catch (error) {
    console.error('Error fetching cash ledger:', error);
    return [];
  }
}

export async function fetchCashLedgerCategory() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/cash-ledger-category`);
    if (!response.ok) throw new Error('Failed to fetch cash ledger categories');
    return await response.json();
  } catch (error) {
    console.error('Error fetching cash ledger categories:', error);
    return [];
  }
}

export async function fetchCustomers() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/customer`);
    if (!response.ok) throw new Error('Failed to fetch customers');
    return await response.json();
  } catch (error) {
    console.error('Error fetching customers:', error);
    return [];
  }
}

export async function fetchExpenses() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/expense`);
    if (!response.ok) throw new Error('Failed to fetch expenses');
    return await response.json();
  } catch (error) {
    console.error('Error fetching expenses:', error);
    return [];
  }
}

export async function fetchGoodsIssues() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/goods-issue`);
    if (!response.ok) throw new Error('Failed to fetch goods issues');
    return await response.json();
  } catch (error) {
    console.error('Error fetching goods issues:', error);
    return [];
  }
}

export async function fetchGoodsIssueItems() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/goods-issue-item`);
    if (!response.ok) throw new Error('Failed to fetch goods issue items');
    return await response.json();
  } catch (error) {
    console.error('Error fetching goods issue items:', error);
    return [];
  }
}

export async function fetchGoodsReceipts() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/goods-receipt`);
    if (!response.ok) throw new Error('Failed to fetch goods receipts');
    return await response.json();
  } catch (error) {
    console.error('Error fetching goods receipts:', error);
    return [];
  }
}

export async function fetchGoodsReceiptItems() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/goods-receipt-item`);
    if (!response.ok) throw new Error('Failed to fetch goods receipt items');
    return await response.json();
  } catch (error) {
    console.error('Error fetching goods receipt items:', error);
    return [];
  }
}

export async function fetchItems() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/item`);
    if (!response.ok) throw new Error('Failed to fetch items');
    return await response.json();
  } catch (error) {
    console.error('Error fetching items:', error);
    return [];
  }
}

export async function fetchItemCategories() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/item-category`);
    if (!response.ok) throw new Error('Failed to fetch item categories');
    return await response.json();
  } catch (error) {
    console.error('Error fetching item categories:', error);
    return [];
  }
}

export async function fetchMaintenanceJobs() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/maintenance-job`);
    if (!response.ok) throw new Error('Failed to fetch maintenance jobs');
    return await response.json();
  } catch (error) {
    console.error('Error fetching maintenance jobs:', error);
    return [];
  }
}

export async function fetchMaintenanceJobItems() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/maintenance-job-item`);
    if (!response.ok) throw new Error('Failed to fetch maintenance job items');
    return await response.json();
  } catch (error) {
    console.error('Error fetching maintenance job items:', error);
    return [];
  }
}

export async function fetchMaintenanceJobTechnicians() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/maintenance-job-technician`);
    if (!response.ok) throw new Error('Failed to fetch maintenance job technicians');
    return await response.json();
  } catch (error) {
    console.error('Error fetching maintenance job technicians:', error);
    return [];
  }
}

export async function fetchOutletAttendance(params?: {
  start?: string;
  end?: string;
  q?: string;
  outlet_id?: string;
}) {
  try {
    let url = `${API_BASE_URL}/api/outlet-attendance`;
    if (params) {
      const search = new URLSearchParams();
      if (params.start) search.append('start', params.start);
      if (params.end) search.append('end', params.end);
      if (params.q) search.append('q', params.q);
      if (params.outlet_id) search.append('outlet_id', params.outlet_id);
      const qs = search.toString();
      if (qs) url += `?${qs}`;
    }

    const response = await fetch(url);
    if (!response.ok) throw new Error('Failed to fetch outlet attendance');
    return await response.json();
  } catch (error) {
    console.error('Error fetching outlet attendance:', error);
    return { ok: false, data: [] } as { ok: boolean; data: any[] };
  }
}

export async function fetchMenus() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/menu`);
    if (!response.ok) throw new Error('Failed to fetch menus');
    return await response.json();
  } catch (error) {
    console.error('Error fetching menus:', error);
    return [];
  }
}

export async function fetchMenuCategories() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/menu-category`);
    if (!response.ok) throw new Error('Failed to fetch menu categories');
    return await response.json();
  } catch (error) {
    console.error('Error fetching menu categories:', error);
    return [];
  }
}

export async function fetchOutlets() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/outlet`);
    if (!response.ok) throw new Error('Failed to fetch outlets');
    return await response.json();
  } catch (error) {
    console.error('Error fetching outlets:', error);
    return [];
  }
}

export async function fetchOutletKeepers() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/outlet-keeper`);
    if (!response.ok) throw new Error('Failed to fetch outlet keepers');
    return await response.json();
  } catch (error) {
    console.error('Error fetching outlet keepers:', error);
    return [];
  }
}

export async function fetchOutletOwners() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/outlet-owner`);
    if (!response.ok) throw new Error('Failed to fetch outlet owners');
    return await response.json();
  } catch (error) {
    console.error('Error fetching outlet owners:', error);
    return [];
  }
}

export async function fetchOutletPurchases() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/outlet-purchase`);
    if (!response.ok) throw new Error('Failed to fetch outlet purchases');
    return await response.json();
  } catch (error) {
    console.error('Error fetching outlet purchases:', error);
    return [];
  }
}

export async function fetchOutletPurchaseItems() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/outlet-purchase-item`);
    if (!response.ok) throw new Error('Failed to fetch outlet purchase items');
    return await response.json();
  } catch (error) {
    console.error('Error fetching outlet purchase items:', error);
    return [];
  }
}

export async function fetchProfitLossReports() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/profit-loss-report`);
    if (!response.ok) throw new Error('Failed to fetch profit loss reports');
    return await response.json();
  } catch (error) {
    console.error('Error fetching profit loss reports:', error);
    return [];
  }
}

export async function fetchProfitLossVariables() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/profit-loss-variable`);
    if (!response.ok) throw new Error('Failed to fetch profit loss variables');
    return await response.json();
  } catch (error) {
    console.error('Error fetching profit loss variables:', error);
    return [];
  }
}

export async function fetchRecipes() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/recipe`);
    if (!response.ok) throw new Error('Failed to fetch recipes');
    return await response.json();
  } catch (error) {
    console.error('Error fetching recipes:', error);
    return [];
  }
}

export async function fetchRecipeItems() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/recipe-item`);
    if (!response.ok) throw new Error('Failed to fetch recipe items');
    return await response.json();
  } catch (error) {
    console.error('Error fetching recipe items:', error);
    return [];
  }
}

export async function fetchRoles() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/role`);
    if (!response.ok) throw new Error('Failed to fetch roles');
    return await response.json();
  } catch (error) {
    console.error('Error fetching roles:', error);
    return [];
  }
}

export async function fetchStocks() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/stock`);
    if (!response.ok) throw new Error('Failed to fetch stocks');
    return await response.json();
  } catch (error) {
    console.error('Error fetching stocks:', error);
    return [];
  }
}

export async function fetchStockAudits() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/stock-audit`);
    if (!response.ok) throw new Error('Failed to fetch stock audits');
    return await response.json();
  } catch (error) {
    console.error('Error fetching stock audits:', error);
    return [];
  }
}

export async function fetchStockBatches() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/stock-batch`);
    if (!response.ok) throw new Error('Failed to fetch stock batches');
    return await response.json();
  } catch (error) {
    console.error('Error fetching stock batches:', error);
    return [];
  }
}

export async function fetchStockOpnames() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/stock-opname`);
    if (!response.ok) throw new Error('Failed to fetch stock opnames');
    return await response.json();
  } catch (error) {
    console.error('Error fetching stock opnames:', error);
    return [];
  }
}

export async function fetchStockOpnameDates() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/stock-opname-date`);
    if (!response.ok) throw new Error('Failed to fetch stock opname dates');
    return await response.json();
  } catch (error) {
    console.error('Error fetching stock opname dates:', error);
    return [];
  }
}

export async function fetchStockOpnameItems() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/stock-opname-item`);
    if (!response.ok) throw new Error('Failed to fetch stock opname items');
    return await response.json();
  } catch (error) {
    console.error('Error fetching stock opname items:', error);
    return [];
  }
}

export async function fetchSuppliers() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/supplier`);
    if (!response.ok) throw new Error('Failed to fetch suppliers');
    return await response.json();
  } catch (error) {
    console.error('Error fetching suppliers:', error);
    return [];
  }
}

export async function fetchTechnicians() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/technician`);
    if (!response.ok) throw new Error('Failed to fetch technicians');
    return await response.json();
  } catch (error) {
    console.error('Error fetching technicians:', error);
    return [];
  }
}

export async function fetchTransactions(params?: {
  start_date?: string;
  end_date?: string;
  outlet_id?: string;
}) {
  try {
    let url = `${API_BASE_URL}/api/transaction`;
    if (params) {
      const search = new URLSearchParams();
      if (params.start_date) search.append('start_date', params.start_date);
      if (params.end_date) search.append('end_date', params.end_date);
      if (params.outlet_id) search.append('outlet_id', params.outlet_id);
      const qs = search.toString();
      if (qs) url += `?${qs}`;
    }

    const response = await fetch(url);
    if (!response.ok) throw new Error('Failed to fetch transactions');
    return await response.json();
  } catch (error) {
    console.error('Error fetching transactions:', error);
    return { success: false, total: 0, data: [] } as {
      success: boolean;
      total: number;
      data: any[];
    };
  }
}

export async function fetchTransactionItems() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/transaction-item`);
    if (!response.ok) throw new Error('Failed to fetch transaction items');
    return await response.json();
  } catch (error) {
    console.error('Error fetching transaction items:', error);
    return [];
  }
}

export async function fetchTransferRequests() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/transfer-request`);
    if (!response.ok) throw new Error('Failed to fetch transfer requests');
    return await response.json();
  } catch (error) {
    console.error('Error fetching transfer requests:', error);
    return [];
  }
}

export async function fetchTransferRequestItems() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/transfer-request-item`);
    if (!response.ok) throw new Error('Failed to fetch transfer request items');
    return await response.json();
  } catch (error) {
    console.error('Error fetching transfer request items:', error);
    return [];
  }
}

export async function fetchUnits() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/unit`);
    if (!response.ok) throw new Error('Failed to fetch units');
    return await response.json();
  } catch (error) {
    console.error('Error fetching units:', error);
    return [];
  }
}

export async function fetchUsers() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/user`);
    if (!response.ok) throw new Error('Failed to fetch users');
    return await response.json();
  } catch (error) {
    console.error('Error fetching users:', error);
    return [];
  }
}

