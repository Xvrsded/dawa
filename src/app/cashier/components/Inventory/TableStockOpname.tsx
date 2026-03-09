"use client";

import React from "react";

export interface TableColumn {
  key: string;
  header: string;
  width?: string;
  minWidth?: string;
  textAlign?: "left" | "center" | "right";
  type: "text" | "number" | "select" | "readonly";
  placeholder?: string;
  options?: { value: string; label: string }[];
  colSpan?: number;
  rowSpan?: number;
}

export interface TableConfig {
  columns: TableColumn[];
  data: any[];
  size?: "small" | "medium" | "large";
  theme?: {
    headerBg?: string;
    headerText?: string;
    bodyBg?: string;
    bodyText?: string;
    border?: string;
    hover?: string;
  };
  loading?: boolean;
  emptyMessage?: string;
  soData?: {
    date: string;
    type: string;
  };
}

export default function TableStockOpname({
  config,
  onCellChange,
  onRowAction,
  onBlur,
  complaintData,
}: {
  config: TableConfig;
  onCellChange?: (rowIndex: number, columnKey: string, value: any) => void;
  onRowAction?: (rowIndex: number, action: string) => void;
  onBlur?: (rowIndex: number, columnKey: string, value: any) => void;
  complaintData?: Array<{
    complaint_item_id: string;
    item_id: string;
    qty_problem: number;
  }>;
}) {
  const {
    columns,
    data,
    size = "large",
    theme = {
      headerBg: "bg-green-200",
      headerText: "text-green-700",
      bodyBg: "bg-white",
      bodyText: "text-gray-700",
      border: "border-green-600",
      hover: "hover:bg-gray-50",
    },
    loading = false,
    emptyMessage = "Tidak ada data",
  } = config;

  // Size configurations
  const sizeConfig = {
    small: {
      padding: "px-1 py-1",
      fontSize: "text-xs",
      headerFontSize: "text-xs",
      subHeaderFontSize: "text-[10px]",
      iconSize: "w-3 h-3",
      inputPadding: "px-1 py-1",
    },
    medium: {
      padding: "px-2 py-1",
      fontSize: "text-sm",
      headerFontSize: "text-sm",
      subHeaderFontSize: "text-xs",
      iconSize: "w-4 h-4",
      inputPadding: "px-2 py-1.5",
    },
    large: {
      padding: "px-2 py-1 sm:py-2",
      fontSize: "text-sm",
      headerFontSize: "text-[13px] sm:text-[16px]",
      subHeaderFontSize: "text-xs sm:text-sm",
      iconSize: "w-4 sm:w-5 h-4 sm:h-5",
      inputPadding: "px-2 py-2",
    },
  };

  const currentSize = sizeConfig[size];

  // Group columns by rowSpan for complex headers
  const renderHeader = () => {
    const headers = [];

    // Add main header row with SO data
    headers.push(
      <tr key="main-header" className={`text-left ${theme.headerText} ${theme.headerBg}`}>
        {columns.map((column, index) => {
          // Check if this is one of the status columns
          const isStatusColumn = ['konversi_kg', 'qty', 'rusak', 'keterangan'].includes(column.key);

          // Find the first status column to display SO data
          const isFirstStatusColumn = isStatusColumn && columns.findIndex(col => ['konversi_kg', 'qty', 'rusak', 'keterangan'].includes(col.key)) === index;

          if (isFirstStatusColumn && config.soData) {
            const statusColCount = columns.filter(c => ['konversi_kg', 'qty', 'rusak', 'keterangan'].includes(c.key)).length;
            return (
              <th
                key={column.key}
                colSpan={statusColCount} // Span across valid status columns
                className={`${currentSize.padding} ${currentSize.headerFontSize} text-center border ${theme.border} ${column.width || ""
                  } ${column.minWidth ? `min-w-[${column.minWidth}]` : ""
                  }`}
              >
                {config.soData.date} {config.soData.type}
              </th>
            );
          }

          // Skip other status columns as they're covered by colSpan
          if (isStatusColumn && !isFirstStatusColumn) {
            return null;
          }

          return (
            <th
              key={column.key}
              rowSpan={column.rowSpan || 2} // Make it span 2 rows for main columns
              className={`${currentSize.padding} ${currentSize.headerFontSize} text-center border ${theme.border} ${column.width || ""
                } ${column.minWidth ? `min-w-[${column.minWidth}]` : ""
                }`}
            >
              {column.header}
            </th>
          );
        })}
      </tr>
    );

    // Add sub-header row for individual status columns
    const statusColumns = columns.filter(col => ['konversi_kg', 'qty', 'rusak', 'keterangan'].includes(col.key));
    if (statusColumns.length > 0) {
      headers.push(
        <tr key="sub-header" className={`text-left ${currentSize.subHeaderFontSize} ${theme.headerText} ${theme.headerBg}`}>
          {statusColumns.map((column) => (
            <th
              key={`${column.key}-sub`}
              className={`${currentSize.padding} min-w-[80px] sm:min-w-[100px] text-center border ${theme.border} ${column.width || ""
                } ${column.minWidth ? `min-w-[${column.minWidth}]` : ""
                }`}
            >
              {column.header}
            </th>
          ))}
        </tr>
      );
    }

    return headers;
  };

  const renderCell = (row: any, column: TableColumn, rowIndex: number) => {
    const value = row[column.key];
    const textAlign = column.textAlign || "left";

    // Handle action column
    if (column.key === "actions") {
      return (
        <div className="flex justify-center">
          <button
            onClick={() => onRowAction?.(rowIndex, "reset")}
            className="text-blue-600 hover:text-blue-800 p-1 cursor-pointer"
            title="Reset baris"
          >
            <svg
              className={`${currentSize.iconSize}`}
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
          </button>
        </div>
      );
    }

    if (column.type === "readonly") {
      return (
        <div className={`w-full ${currentSize.inputPadding} border rounded bg-gray-50 break-words whitespace-normal text-${textAlign}`}>
          {value || column.placeholder || "-"}
        </div>
      );
    }

    if (column.type === "select" && column.options) {
      return (
        <select
          value={value || ""}
          onChange={(e) => onCellChange?.(rowIndex, column.key, e.target.value)}
          className={`w-full ${currentSize.inputPadding} border rounded bg-white text-${textAlign}`}
        >
          <option value="">{column.placeholder || "Pilih..."}</option>
          {column.options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      );
    }

    if (column.type === "number") {
      return (
        <input
          type="number"
          value={value || ""}
          onChange={(e) => {
            const inputValue = e.target.value;
            // Allow only positive numbers and decimals, no negatives or symbols
            if (inputValue === '' || (/^\d*\.?\d*$/.test(inputValue) && parseFloat(inputValue) >= 0)) {
              onCellChange?.(rowIndex, column.key, inputValue);
            }
          }}
          onBlur={(e) => {
            const inputValue = e.target.value;
            // Call onBlur handler for auto-restore logic
            onBlur?.(rowIndex, column.key, inputValue);
          }}
          onKeyPress={(e) => {
            // Prevent entering 'e', '-', '+', and other non-numeric characters
            if (['e', 'E', '-', '+'].includes(e.key)) {
              e.preventDefault();
            }
          }}
          placeholder={column.placeholder || ""}
          min="0"
          step="0.01"
          className={`w-full ${currentSize.inputPadding} border rounded bg-gray-50 text-${textAlign}`}
        />
      );
    }

    // Default text input
    return (
      <input
        type="text"
        value={value || ""}
        onChange={(e) => onCellChange?.(rowIndex, column.key, e.target.value)}
        placeholder={column.placeholder || ""}
        className={`w-full ${currentSize.inputPadding} border rounded bg-gray-50 break-words whitespace-normal text-${textAlign}`}
      />
    );
  };

  return (
    <div className="mb-2 sm:mb-4 md:mb-6">
      <div className={`${theme.bodyBg} ${theme.bodyText} ${theme.border} overflow-x-auto shadow-sm`}>
        <table className="w-full table-auto" style={{ minWidth: "1200px" }}>
          <thead>{renderHeader()}</thead>
          <tbody>
            {loading ? (
              <tr className={theme.hover}>
                {columns.map((column, index) => (
                  <td key={column.key} className={`${currentSize.padding} ${currentSize.fontSize}`}>
                    <div className={`w-full ${currentSize.inputPadding} border rounded bg-gray-50`}>
                      Memuat...
                    </div>
                  </td>
                ))}
              </tr>
            ) : data.length === 0 ? (
              <tr className={theme.hover}>
                <td colSpan={columns.length} className={`${currentSize.padding} text-center text-gray-500`}>
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              data.map((row, rowIndex) => (
                <tr key={rowIndex} className={theme.hover}>
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      className={`${currentSize.padding} ${currentSize.fontSize} ${column.width || ""
                        } ${column.minWidth ? `min-w-[${column.minWidth}]` : ""
                        }`}
                    >
                      {renderCell(row, column, rowIndex)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}