export interface PrinterConfig {
  brand: string;
  model: string;
  paperWidth: number;
  characterWidth: number;
  encoding: 'UTF-8' | 'GB2312' | 'ISO-8859-1';
  escPosCommands: Record<string, number[]>;
  chunkSize: number;
  delayBetweenChunks: number;
  serviceUUIDs: string[];
}

export const IWARE_58MM_CONFIG: PrinterConfig = {
  brand: 'Iware',
  model: '58MM',
  paperWidth: 58,
  characterWidth: 32,
  encoding: 'UTF-8',
  escPosCommands: {
    INIT: [0x1B, 0x40],
    LF: [0x0A],
    CENTER: [0x1B, 0x61, 0x01],
    LEFT: [0x1B, 0x61, 0x00],
    BOLD_ON: [0x1B, 0x21, 0x08],
    BOLD_OFF: [0x1B, 0x21, 0x00],
    FEED: [0x1B, 0x64, 0x03],
    CUT: [0x1D, 0x56, 0x42, 0x00],
  },
  chunkSize: 20,
  delayBetweenChunks: 50,
  serviceUUIDs: [
    '00001101-0000-1000-8000-00805f9b34fb',
    '0000fff0-0000-1000-8000-00805f9b34fb',
    '0000ffe0-0000-1000-8000-00805f9b34fb',
  ]
};

export const EPPOS_EP5881_CONFIG: PrinterConfig = {
  brand: 'Eppos',
  model: 'EP5881',
  paperWidth: 58,
  characterWidth: 32,
  encoding: 'GB2312',
  escPosCommands: {
    INIT: [0x1B, 0x40],
    LF: [0x0A],
    CENTER: [0x1B, 0x61, 0x01],
    LEFT: [0x1B, 0x61, 0x00],
    BOLD_ON: [0x1B, 0x21, 0x08],
    BOLD_OFF: [0x1B, 0x21, 0x00],
    FEED: [0x1B, 0x64, 0x04],
    CUT: [0x1D, 0x56, 0x00],
  },
  chunkSize: 32,
  delayBetweenChunks: 30,
  serviceUUIDs: [
    '00001101-0000-1000-8000-00805f9b34fb',
    '0000fff0-0000-1000-8000-00805f9b34fb'
  ]
};

export const VSC_CONFIG: PrinterConfig = {
  brand: 'VSC',
  model: 'Thermal',
  paperWidth: 80,
  characterWidth: 48,
  encoding: 'ISO-8859-1',
  escPosCommands: {
    INIT: [0x1B, 0x40],
    LF: [0x0A],
    CENTER: [0x1B, 0x61, 0x01],
    LEFT: [0x1B, 0x61, 0x00],
    BOLD_ON: [0x1B, 0x21, 0x08],
    BOLD_OFF: [0x1B, 0x21, 0x00],
    FEED: [0x1B, 0x64, 0x05],
    CUT: [0x1D, 0x56, 0x42, 0x00],
  },
  chunkSize: 64,
  delayBetweenChunks: 20,
  serviceUUIDs: [
    '00001101-0000-1000-8000-00805f9b34fb',
  ]
};

export const PRINTER_CONFIGS: Record<string, PrinterConfig> = {
  'Printer Iware 58MM': IWARE_58MM_CONFIG,
  'Printer Eppos EP5881': EPPOS_EP5881_CONFIG,
  'Printer VSC': VSC_CONFIG,
};

export function getPrinterConfig(brand: string): PrinterConfig {
  return PRINTER_CONFIGS[brand] || IWARE_58MM_CONFIG;
}

export function createDynamicConfig(userSettings: {
  brand: string;
  paperWidth?: number;
  characterWidth?: number;
  encoding?: 'UTF-8' | 'GB2312' | 'ISO-8859-1';
  chunkSize?: number;
  delayBetweenChunks?: number;
}): PrinterConfig {
  const base = getPrinterConfig(userSettings.brand);
  return {
    ...base,
    paperWidth: userSettings.paperWidth ?? base.paperWidth,
    characterWidth: userSettings.characterWidth ?? base.characterWidth,
    encoding: (userSettings.encoding ?? base.encoding) as any,
    chunkSize: userSettings.chunkSize ?? base.chunkSize,
    delayBetweenChunks: userSettings.delayBetweenChunks ?? base.delayBetweenChunks,
  };
}


