/**
 * Utility functions for date/time formatting with Jakarta timezone
 */

/**
 * Format date time to "DD/M/YYYY, HH.MM.SS WIB" format
 * @param date - Date object or string
 * @returns Formatted datetime string
 */
export function formatDateTimeLengkap(date: Date | string): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  
  // Convert to Jakarta timezone (UTC+7)
  const jakartaTime = new Date(dateObj.getTime() + (dateObj.getTimezoneOffset() * 60000) + (7 * 60 * 60 * 1000));
  
  const day = jakartaTime.getDate();
  const month = jakartaTime.getMonth() + 1;
  const year = jakartaTime.getFullYear();
  const hours = String(jakartaTime.getHours()).padStart(2, '0');
  const minutes = String(jakartaTime.getMinutes()).padStart(2, '0');
  const seconds = String(jakartaTime.getSeconds()).padStart(2, '0');
  
  return `${day}/${month}/${year}, ${hours}.${minutes}.${seconds} WIB`;
}

/**
 * Format time only to "HH.MM.SS" format
 * @param date - Date object or string
 * @returns Formatted time string
 */
export function formatTimeOnly(date: Date | string): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  
  // Convert to Jakarta timezone (UTC+7)
  const jakartaTime = new Date(dateObj.getTime() + (dateObj.getTimezoneOffset() * 60000) + (7 * 60 * 60 * 1000));
  
  const hours = String(jakartaTime.getHours()).padStart(2, '0');
  const minutes = String(jakartaTime.getMinutes()).padStart(2, '0');
  const seconds = String(jakartaTime.getSeconds()).padStart(2, '0');
  
  return `${hours}.${minutes}.${seconds}`;
}

/**
 * Format date only to "DD/M/YYYY" format
 * @param date - Date object or string
 * @returns Formatted date string
 */
export function formatDateOnly(date: Date | string): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  
  // Convert to Jakarta timezone (UTC+7)
  const jakartaTime = new Date(dateObj.getTime() + (dateObj.getTimezoneOffset() * 60000) + (7 * 60 * 60 * 1000));
  
  const day = jakartaTime.getDate();
  const month = jakartaTime.getMonth() + 1;
  const year = jakartaTime.getFullYear();
  
  return `${day}/${month}/${year}`;
}

/**
 * Format cell value for table display
 * @param v - Any value (Date, string, object, etc.)
 * @returns Formatted string value
 */
export function formatCell(v: any): string {
  if (v === null || v === undefined) return "";
  
  if (v instanceof Date) {
    return formatDateTimeLengkap(v);
  }
  
  if (typeof v === "object") return JSON.stringify(v);
  
  const s = String(v);
  
  // Check if it's an ISO date string
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(s)) {
    const d = new Date(s);
    if (!Number.isNaN(d.getTime())) {
      return formatDateTimeLengkap(d);
    }
  }
  
  // Truncate long strings with hyphens
  if (s.length > 28 && s.includes("-")) return s.slice(0, 8) + "…" + s.slice(-4);
  
  return s;
}
