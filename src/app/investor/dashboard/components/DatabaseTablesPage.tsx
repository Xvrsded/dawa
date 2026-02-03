"use client";

import { useEffect, useState } from "react";

interface TableData {
  [key: string]: any[];
}

export default function DatabaseTablesPage() {
  const [tableData, setTableData] = useState<TableData>({});
  const [loading, setLoading] = useState(true);
  const [selectedTable, setSelectedTable] = useState<string>("");

  const tableNames = [
    "campaign",
    "cash_ledger",
    "cash_ledger_category",
    "customer",
    "expense",
    "goods_issue",
    "goods_issue_item",
    "goods_receipt",
    "goods_receipt_item",
    "item",
    "item_category",
    "maintenance_job",
    "maintenance_job_item",
    "maintenance_job_technician",
    "menu",
    "menu_category",
    "outlet",
    "outlet_keeper",
    "outlet_owner",
    "outlet_purchase",
    "outlet_purchase_item",
    "profit_loss_report",
    "profit_loss_variable",
    "recipe",
    "recipe_item",
    "role",
    "stock",
    "stock_audit",
    "stock_batch",
    "stock_opname",
    "stock_opname_date",
    "stock_opname_item",
    "supplier",
    "technician",
    "transaction",
    "transaction_item",
    "transfer_request",
    "transfer_request_item",
    "unit",
    "user",
  ];

  useEffect(() => {
    const fetchAllTables = async () => {
      try {
        setLoading(true);
        const promises = tableNames.map(async (tableName) => {
          try {
            const response = await fetch(`/api/${tableName.replace(/_/g, "-")}`);
            if (response.ok) {
              const data = await response.json();
              return { tableName, data };
            }
            return { tableName, data: [] };
          } catch (error) {
            console.error(`Error fetching ${tableName}:`, error);
            return { tableName, data: [] };
          }
        });

        const results = await Promise.all(promises);
        const dataMap: TableData = {};
        results.forEach((result) => {
          dataMap[result.tableName] = result.data;
        });
        setTableData(dataMap);
      } catch (error) {
        console.error("Error fetching tables:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchAllTables();
  }, []);

  const formatTableName = (name: string) => {
    return name
      .replace(/_/g, " ")
      .replace(/\b\w/g, (l) => l.toUpperCase());
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#1283e3] mx-auto mb-4"></div>
          <p className="text-gray-600">Memuat data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4">
      <div className="bg-white rounded-lg border border-[#e6eef7] p-4">
        <h2 className="text-lg font-semibold mb-4">Database Tables Overview</h2>
        
        {/* Tables Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 mb-6">
          {tableNames.map((tableName) => {
            const data = tableData[tableName] || [];
            const isEmpty = data.length === 0;
            
            return (
              <button
                key={tableName}
                onClick={() => setSelectedTable(tableName)}
                className={`text-left p-3 rounded-lg border transition-all ${
                  selectedTable === tableName
                    ? "border-[#1283e3] bg-[#e9f6ff]"
                    : "border-[#e6eef7] hover:border-[#1283e3] hover:bg-[#f2f7ff]"
                }`}
              >
                <div className="font-medium text-sm text-[#1d2430] mb-1">
                  {formatTableName(tableName)}
                </div>
                <div className="text-xs text-[#7a8190]">
                  {isEmpty ? "No data" : `${data.length} records`}
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Table Details */}
        {selectedTable && (
          <div className="mt-4 border-t border-[#e6eef7] pt-4">
            <h3 className="font-semibold text-base mb-3">
              {formatTableName(selectedTable)}
            </h3>
            
            {tableData[selectedTable] && tableData[selectedTable].length > 0 ? (
              <div className="overflow-x-auto">
                <table className="min-w-full border border-[#e6eef7] rounded-lg">
                  <thead className="bg-[#f6f7f9]">
                    <tr>
                      {Object.keys(tableData[selectedTable][0]).map((key) => (
                        <th
                          key={key}
                          className="px-4 py-2 text-left text-xs font-semibold text-[#1d2430] border-b border-[#e6eef7]"
                        >
                          {key}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {tableData[selectedTable].map((row, idx) => (
                      <tr key={idx} className="border-b border-[#e6eef7]">
                        {Object.values(row).map((value, cellIdx) => (
                          <td
                            key={cellIdx}
                            className="px-4 py-2 text-sm text-[#1d2430]"
                          >
                            {typeof value === "object"
                              ? JSON.stringify(value)
                              : String(value)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-8 text-[#7a8190]">
                <p>No data available in this table</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Summary Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-lg border border-[#e6eef7] p-4">
          <div className="text-sm text-[#7a8190] mb-1">Total Tables</div>
          <div className="text-2xl font-semibold text-[#1d2430]">
            {tableNames.length}
          </div>
        </div>
        
        <div className="bg-white rounded-lg border border-[#e6eef7] p-4">
          <div className="text-sm text-[#7a8190] mb-1">Tables with Data</div>
          <div className="text-2xl font-semibold text-[#1d2430]">
            {Object.values(tableData).filter(data => data.length > 0).length}
          </div>
        </div>
        
        <div className="bg-white rounded-lg border border-[#e6eef7] p-4">
          <div className="text-sm text-[#7a8190] mb-1">Empty Tables</div>
          <div className="text-2xl font-semibold text-[#1d2430]">
            {Object.values(tableData).filter(data => data.length === 0).length}
          </div>
        </div>
        
        <div className="bg-white rounded-lg border border-[#e6eef7] p-4">
          <div className="text-sm text-[#7a8190] mb-1">Total Records</div>
          <div className="text-2xl font-semibold text-[#1d2430]">
            {Object.values(tableData).reduce((sum, data) => sum + data.length, 0)}
          </div>
        </div>
      </div>
    </div>
  );
}

