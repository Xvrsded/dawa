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
  
  // Check if date is valid
  if (isNaN(dateObj.getTime())) {
    return "";
  }
  
  // Use proper timezone formatting
  const options: Intl.DateTimeFormatOptions = {
    day: '2-digit',
    month: '2-digit', 
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    timeZone: 'Asia/Jakarta'
  };
  
  const formatted = dateObj.toLocaleString('en-GB', options);
  // Convert from "DD/MM/YYYY, HH:mm:ss" to "DD/M/YYYY, HH.MM.SS WIB"
  return formatted.replace(/\//g, '/').replace(/:/g, '.').replace(',', ',') + ' WIB';
}

/**
 * Format time only to "HH.MM.SS" format
 * @param date - Date object or string
 * @returns Formatted time string
 */
export function formatTimeOnly(date: Date | string): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  
  // Check if date is valid
  if (isNaN(dateObj.getTime())) {
    return "";
  }
  
  // Use proper timezone formatting
  const options: Intl.DateTimeFormatOptions = {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    timeZone: 'Asia/Jakarta'
  };
  
  const formatted = dateObj.toLocaleString('en-GB', options);
  // Convert from "HH:mm:ss" to "HH.MM.SS"
  return formatted.replace(/:/g, '.');
}

/**
 * Format date only to "DD/M/YYYY" format
 * @param date - Date object or string
 * @returns Formatted date string
 */
export function formatDateOnly(date: Date | string): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  
  // Check if date is valid
  if (isNaN(dateObj.getTime())) {
    return "";
  }
  
  // Use proper timezone formatting
  const options: Intl.DateTimeFormatOptions = {
    day: '2-digit',
    month: '2-digit', 
    year: 'numeric',
    timeZone: 'Asia/Jakarta'
  };
  
  const formatted = dateObj.toLocaleString('en-GB', options);
  // Convert from "DD/MM/YYYY" to "DD/M/YYYY"
  return formatted.replace(/\//g, '/');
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
