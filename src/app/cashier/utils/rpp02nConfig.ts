// RPP02N Printer Configuration
// Based on self-test data from printer

export const RPP02N_CONFIG = {
  // Device Information (from self-test)
  deviceName: 'RPPO2N',
  macAddress: '80-67-7a-6a-8e-ca',
  pin: '0000',
  
  // Technical Specifications
  baudrate: 115200,
  cmdType: 'ESC', // ESC/POS commands
  printMode: 'S', // Standard mode
  speed: 1,
  printTemperature: 30, // Celsius
  
  // Bluetooth Settings
  multipleConnections: true, // BT Mul Conn: enable
  broadcastValue: 32, // BT BROADCAST: 32
  sleepTime: 3600, // seconds
  
  // Communication Settings
  // Perbesar chunkSize dan kurangi delay agar pengiriman data (terutama gambar besar)
  // jauh lebih cepat. Nilai ini diasumsikan masih aman berdasarkan pengujian.
  chunkSize: 192, // bytes per chunk (sebelumnya 128)
  delayBetweenChunks: 5, // milliseconds (sebelumnya 10)
  maxRetries: 3,
  connectionTimeout: 10000, // milliseconds
  
  // Service UUIDs (prioritized for RPP02N)
  serviceUUIDs: [
    // Primary ESC/POS services
    '00001101-0000-1000-8000-00805f9b34fb', // Serial Port Profile (SPP)
    '0000fff0-0000-1000-8000-00805f9b34fb', // Common thermal printer
    '0000ffe0-0000-1000-8000-00805f9b34fb', // HM-10 Bluetooth module
    '6e400001-b5a3-f393-e0a9-e50e24dcca9e', // Nordic UART Service
    
    // RPP02N specific patterns
    '0000ff00-0000-1000-8000-00805f9b34fb',
    '0000ff01-0000-1000-8000-00805f9b34fb',
    '0000ff02-0000-1000-8000-00805f9b34fb',
    '0000ffa0-0000-1000-8000-00805f9b34fb',
    '0000ffb0-0000-1000-8000-00805f9b34fb',
    '0000ff10-0000-1000-8000-00805f9b34fb',
    '0000ff20-0000-1000-8000-00805f9b34fb',
    
    // Standard GATT services
    '00001800-0000-1000-8000-00805f9b34fb', // Generic Access
    '00001801-0000-1000-8000-00805f9b34fb', // Generic Attribute
    '0000180a-0000-1000-8000-00805f9b34fb', // Device Information
    '000018f0-0000-1000-8000-00805f9b34fb', // Vendor specific
    '49535343-fe7d-4ae5-8fa9-9fafd205e455', // Custom service
    '0000ae30-0000-1000-8000-00805f9b34fb'  // Some thermal printers
  ],
  
  // ESC/POS Commands for RPP02N
  escPosCommands: {
    // Basic commands
    INIT: [0x1B, 0x40], // Initialize printer
    LF: [0x0A], // Line feed
    CR: [0x0D], // Carriage return
    FF: [0x0C], // Form feed
    
    // Text formatting
    CENTER: [0x1B, 0x61, 0x01], // Center alignment
    LEFT: [0x1B, 0x61, 0x00], // Left alignment
    RIGHT: [0x1B, 0x61, 0x02], // Right alignment
    
    // Font styles
    BOLD_ON: [0x1B, 0x21, 0x08], // Bold text on
    BOLD_OFF: [0x1B, 0x21, 0x00], // Bold text off
    DOUBLE_HEIGHT_ON: [0x1B, 0x21, 0x10], // Double height on
    DOUBLE_HEIGHT_OFF: [0x1B, 0x21, 0x00], // Double height off
    UNDERLINE_ON: [0x1B, 0x2D, 0x01], // Underline on
    UNDERLINE_OFF: [0x1B, 0x2D, 0x00], // Underline off
    
    // Paper control
    CUT: [0x1D, 0x56, 0x42, 0x00], // Full cut
    PARTIAL_CUT: [0x1D, 0x56, 0x41, 0x00], // Partial cut
    FEED: [0x1B, 0x64, 0x03], // Feed 3 lines
    
    // Character sets
    CHARSET_PC850: [0x1B, 0x52, 0x00], // PC850 charset
    CHARSET_PC437: [0x1B, 0x52, 0x01], // PC437 charset
  },
  
  // Supported barcode types (from self-test)
  supportedBarcodes: [
    'UPC-A', 'UPC-E',
    'EAN(JAN)13', 'EAN(JAN)8',
    'CODE39', 'CODEBAR',
    'ITF', 'CODE93',
    'CODE128', 'QR'
  ],
  
  // Printer capabilities
  capabilities: {
    maxWidth: 32, // characters per line (58mm)
    supportsBarcode: true,
    supportsQR: true,
    supportsImage: false, // Not mentioned in self-test
    supportsCut: true,
    supportsFeed: true,
    supportsMultipleConnections: true
  }
};

// Helper function to get ESC/POS command as Uint8Array
export const getEscPosCommand = (command: keyof typeof RPP02N_CONFIG.escPosCommands): Uint8Array => {
  return new Uint8Array(RPP02N_CONFIG.escPosCommands[command]);
};

// Helper function to format text for RPP02N
export const formatTextForRPP02N = (text: string, options: {
  center?: boolean;
  bold?: boolean;
  doubleHeight?: boolean;
  underline?: boolean;
} = {}): Uint8Array => {
  const parts: number[] = [];
  
  // Initialize printer
  parts.push(...RPP02N_CONFIG.escPosCommands.INIT);
  
  // Set alignment
  if (options.center) {
    parts.push(...RPP02N_CONFIG.escPosCommands.CENTER);
  } else {
    parts.push(...RPP02N_CONFIG.escPosCommands.LEFT);
  }
  
  // Set font styles
  if (options.bold) {
    parts.push(...RPP02N_CONFIG.escPosCommands.BOLD_ON);
  }
  if (options.doubleHeight) {
    parts.push(...RPP02N_CONFIG.escPosCommands.DOUBLE_HEIGHT_ON);
  }
  if (options.underline) {
    parts.push(...RPP02N_CONFIG.escPosCommands.UNDERLINE_ON);
  }
  
  // Add text
  const textBytes = new TextEncoder().encode(text);
  parts.push(...textBytes);
  
  // Reset styles
  if (options.underline) {
    parts.push(...RPP02N_CONFIG.escPosCommands.UNDERLINE_OFF);
  }
  if (options.doubleHeight) {
    parts.push(...RPP02N_CONFIG.escPosCommands.DOUBLE_HEIGHT_OFF);
  }
  if (options.bold) {
    parts.push(...RPP02N_CONFIG.escPosCommands.BOLD_OFF);
  }
  
  // Line feed
  parts.push(...RPP02N_CONFIG.escPosCommands.LF);
  
  return new Uint8Array(parts);
};

// Helper function to create receipt for RPP02N
export const createReceiptForRPP02N = (data: {
  header: string;
  items: Array<{name: string, qty: number, price: number}>;
  total: number;
  footer: string;
}): Uint8Array => {
  const parts: number[] = [];
  
  // Initialize printer
  parts.push(...RPP02N_CONFIG.escPosCommands.INIT);
  
  // Header - centered and bold
  parts.push(...RPP02N_CONFIG.escPosCommands.CENTER);
  parts.push(...RPP02N_CONFIG.escPosCommands.BOLD_ON);
  parts.push(...new TextEncoder().encode(data.header));
  parts.push(...RPP02N_CONFIG.escPosCommands.LF);
  parts.push(...RPP02N_CONFIG.escPosCommands.BOLD_OFF);
  
  // Separator line
  parts.push(...new TextEncoder().encode('='.repeat(RPP02N_CONFIG.capabilities.maxWidth)));
  parts.push(...RPP02N_CONFIG.escPosCommands.LF);
  
  // Items
  parts.push(...RPP02N_CONFIG.escPosCommands.LEFT);
  data.items.forEach(item => {
    // Item name
    parts.push(...new TextEncoder().encode(item.name));
    parts.push(...RPP02N_CONFIG.escPosCommands.LF);
    
    // Quantity and price
    const qtyPrice = `  ${item.qty}x ${item.price.toLocaleString('id-ID')} = ${(item.qty * item.price).toLocaleString('id-ID')}`;
    parts.push(...new TextEncoder().encode(qtyPrice));
    parts.push(...RPP02N_CONFIG.escPosCommands.LF);
  });
  
  // Separator
  parts.push(...new TextEncoder().encode('-'.repeat(RPP02N_CONFIG.capabilities.maxWidth)));
  parts.push(...RPP02N_CONFIG.escPosCommands.LF);
  
  // Total - bold
  parts.push(...RPP02N_CONFIG.escPosCommands.BOLD_ON);
  parts.push(...new TextEncoder().encode(`TOTAL: ${data.total.toLocaleString('id-ID')}`));
  parts.push(...RPP02N_CONFIG.escPosCommands.LF);
  parts.push(...RPP02N_CONFIG.escPosCommands.BOLD_OFF);
  
  // Separator
  parts.push(...new TextEncoder().encode('='.repeat(RPP02N_CONFIG.capabilities.maxWidth)));
  parts.push(...RPP02N_CONFIG.escPosCommands.LF);
  
  // Footer - centered
  parts.push(...RPP02N_CONFIG.escPosCommands.CENTER);
  parts.push(...new TextEncoder().encode(data.footer));
  parts.push(...RPP02N_CONFIG.escPosCommands.LF);
  
  // Feed and cut
  parts.push(...RPP02N_CONFIG.escPosCommands.FEED);
  parts.push(...RPP02N_CONFIG.escPosCommands.CUT);
  
  return new Uint8Array(parts);
};
