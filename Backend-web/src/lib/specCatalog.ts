import type { PartCategory } from '../../generated/prisma'

// The spec sheet of each part category, in display order (cpu, gpu,
// motherboard, ram, storage, psu, case, cooling).
//
// An entry with `column` is already a real column (Product.brand, Cpu.*, Gpu.*,
// Ram.series) and is edited through that column. Every other entry is a row in
// SpecField, with values in ProductSpecValue. prisma/scripts/specCatalog.ts writes
// those rows. To add, remove or reorder a field, edit this list and run
// `npm run specs:sync`. Values are free text as shown to customers, units
// included (e.g. "128GB", "2572 MHz").
//
// admin-web renders its product forms from this list (GET /api/spec-fields/:category):
// a column entry is edited through the form fields in `input.fields`, any other
// entry through `specs.<key>`.
export interface ColumnInput {
  /** The product form's field name(s), e.g. ['cores', 'threads']. */
  fields: string[]
  number?: boolean
  step?: string
  unit?: string
  /**
   * A closed set of valid values (admin-web renders a real <select>, no blank
   * default, no free text) — for a field with a fixed real-world range, like
   * CPU brand/socket. Omit for everything else, which stays free text with
   * these as autocomplete suggestions only.
   */
  options?: string[]
}
export interface SpecCatalogEntry {
  key: string
  label: string
  column?: string
  input?: ColumnInput
  /** Several values, one per line (e.g. every CPU socket a cooler fits). */
  multiline?: boolean
}

function col(key: string, label: string, column: string, fields: string[], opts: Omit<ColumnInput, 'fields'> = {}): SpecCatalogEntry {
  return { key, label, column, input: { fields, ...opts } }
}
const brand = (label = 'Brand'): SpecCatalogEntry => col('brand', label, 'Product.brand', ['brand'])
const warranty: SpecCatalogEntry = { key: 'warranty', label: 'Warranty' }

export const SPEC_CATALOG: Record<PartCategory, SpecCatalogEntry[]> = {
  cpu: [
    // Unlike every other category's brand() (free text — too many GPU/case/etc.
    // manufacturers to enumerate), a CPU is always exactly one of these two —
    // a real closed dropdown, no default, matches cpu.schema.ts's z.enum.
    col('brand', 'Brand', 'Product.brand', ['brand'], { options: ['AMD', 'Intel'] }),
    col('series', 'Series', 'Cpu.series', ['series']),
    col('processorNumber', 'Processor Number', 'Cpu.processorNumber', ['processorNumber']),
    col('socket', 'Socket Type', 'Cpu.socket', ['socket']),
    col('coresThreads', 'Cores/Threads', 'Cpu.cores, Cpu.threads', ['cores', 'threads'], { number: true }),
    col('baseFrequency', 'Base Frequency', 'Cpu.baseFrequencyGhz', ['baseFrequencyGhz'], { number: true, step: '0.01', unit: 'GHz' }),
    col('maxTurboFrequency', 'Max Turbo Frequency', 'Cpu.maxTurboFrequencyGhz', ['maxTurboFrequencyGhz'], { number: true, step: '0.01', unit: 'GHz' }),
    col('l2Cache', 'L2 Cache', 'Cpu.l2CacheMb', ['l2CacheMb'], { number: true, step: '0.01', unit: 'MB' }),
    col('l3Cache', 'L3 Cache', 'Cpu.l3CacheMb', ['l3CacheMb'], { number: true, step: '0.01', unit: 'MB' }),
    col('graphicsModels', 'Graphics Models', 'Cpu.graphics', ['graphics']),
    { key: 'cpuCooler', label: 'CPU Cooler' },
    col('defaultTdp', 'Default TDP', 'Cpu.tdpWatts', ['tdpWatts'], { number: true, unit: 'W' }),
    // The form collects years (cpu.repository.ts converts to/from the stored
    // warrantyMonths column) — matches how warranty is actually sold and how
    // the storefront already displays it (formatWarrantyMonths).
    col('warranty', 'Warranty', 'Cpu.warrantyMonths', ['warrantyYears'], { number: true, step: '0.5', unit: 'ปี' }),
  ],
  gpu: [
    brand('Brands'),
    col('series', 'GPU Series', 'Gpu.series', ['series']),
    col('model', 'GPU Model', 'Gpu.model', ['model']),
    col('memorySize', 'Memory Size', 'Gpu.memorySize', ['memorySize']),
    { key: 'busStandards', label: 'Bus Standards' },
    { key: 'openGl', label: 'OpenGL' },
    { key: 'cudaCores', label: 'CUDA® Cores / Stream Processor' },
    { key: 'memoryInterface', label: 'Memory Interface' },
    { key: 'boostClock', label: 'Boost Clock' },
    { key: 'baseClock', label: 'Base Clock' },
    { key: 'memoryClock', label: 'Memory Clock' },
    { key: 'maxDigitalResolution', label: 'Max Digital Resolution' },
    { key: 'hdmiPort', label: 'HDMI Port' },
    { key: 'displayPort', label: 'Display Port' },
    { key: 'powerConnector', label: 'Power Connector' },
    { key: 'powerRequirement', label: 'Power Requirement' },
    { key: 'dimension', label: 'Dimension' },
    warranty,
  ],
  motherboard: [
    brand('Brands'),
    { key: 'cpuSupport', label: 'CPU Support' },
    { key: 'socket', label: 'CPU Socket' },
    { key: 'chipset', label: 'Chipset' },
    { key: 'memorySlots', label: 'Memory Slots' },
    { key: 'memoryType', label: 'Memory Type' },
    { key: 'maxMemory', label: 'Max Memory' },
    { key: 'onboardGraphics', label: 'Onboard Graphics' },
    { key: 'onboardAudioChipset', label: 'Onboard Audio Chipset' },
    { key: 'audioChannels', label: 'Audio Channels' },
    { key: 'expansionSlots', label: 'Expansion Slots' },
    { key: 'storage', label: 'Storage' },
    { key: 'rearPanelIo', label: 'Rear Panel I/O' },
    { key: 'lanChipset', label: 'LAN Chipset' },
    { key: 'lanSpeed', label: 'LAN Speed' },
    { key: 'dimensions', label: 'Dimensions' },
    { key: 'powerPin', label: 'Power Pin' },
    { key: 'formFactor', label: 'Form Factor' },
    warranty,
  ],
  ram: [
    brand(),
    col('series', 'Memory Series', 'Ram.series', ['series']),
    { key: 'capacity', label: 'Memory Capacity' },
    { key: 'speed', label: 'Speed' },
    { key: 'memoryType', label: 'Memory Type' },
    { key: 'casLatency', label: 'Cas Latency' },
    { key: 'testedLatency', label: 'Tested Latency' },
    { key: 'spdVoltage', label: 'SPD Voltage' },
    { key: 'memoryColor', label: 'Memory Color' },
    warranty,
  ],
  storage: [
    brand(),
    { key: 'formFactor', label: 'Form Factor' },
    { key: 'capacity', label: 'Capacity' },
    { key: 'interface', label: 'Interface' },
    { key: 'readSpeed', label: 'Read Speed' },
    { key: 'writeSpeed', label: 'Write Speed' },
    warranty,
  ],
  psu: [
    brand(),
    { key: 'energyEfficient', label: 'Energy Efficient' },
    { key: 'modular', label: 'Modular' },
    { key: 'formFactor', label: 'Form Factor' },
    { key: 'continuousPower', label: 'Continuous Power W' },
    { key: 'inputVoltage', label: 'Input Voltage' },
    { key: 'inputCurrent', label: 'Input Current' },
    { key: 'inputFrequency', label: 'Input Frequency' },
    { key: 'mbConnector', label: 'MB Connector' },
    { key: 'cpuConnector', label: 'CPU Connector' },
    { key: 'pcieConnector', label: 'PCIe Connector' },
    { key: 'sataConnector', label: 'SATA Connector' },
    { key: 'molexConnector', label: 'Molex Connector' },
    { key: 'fanSize', label: 'Fan Size' },
    warranty,
  ],
  case: [
    brand(),
    { key: 'model', label: 'Model' },
    { key: 'formFactor', label: 'Form Factor' },
    { key: 'mainboardSupport', label: 'Mainboard Support' },
    { key: 'vgaSupport', label: 'VGA Support' },
    { key: 'cpuCoolerSupport', label: 'CPU Cooler Support' },
    { key: 'powerSupplySupport', label: 'Power Supply Support' },
    { key: 'frontIo', label: 'Front I/O' },
    { key: 'expansionSlots', label: 'Expansion Slots' },
    { key: 'driveBaysSupport', label: 'Drive Bays Support' },
    { key: 'fanInstallment', label: 'Fan Installment' },
    { key: 'fanSupport', label: 'Fan Support' },
    { key: 'radiatorSupport', label: 'Radiator Support' },
    { key: 'color', label: 'Color' },
    { key: 'dimensions', label: 'Dimensions D x W x H' },
    { key: 'weight', label: 'Weight' },
    warranty,
  ],
  cooling: [
    brand(),
    { key: 'fanModel', label: 'Fan Model' },
    { key: 'dimension', label: 'Dimension W x D x H' },
    { key: 'fanSize', label: 'Fan Size' },
    { key: 'fanSpeed', label: 'Fan Speed' },
    { key: 'fanAirflow', label: 'Fan Airflow' },
    { key: 'fanPressure', label: 'Fan Pressure' },
    { key: 'fanNoise', label: 'Fan Noise' },
    { key: 'fanLedColor', label: 'Fan LED Color' },
    { key: 'fanConnector', label: 'Fan Connector' },
    { key: 'fanType', label: 'Fan Type' },
    warranty,
  ],
  air_cooler: [
    brand('Brands'),
    { key: 'model', label: 'Model' },
    { key: 'cpuSocket', label: 'CPU Socket', multiline: true },
    { key: 'dimensions', label: 'Dimensions' },
    { key: 'heatpipes', label: 'Heatpipes Quantity and Material' },
    { key: 'fanDimensions', label: 'Fan Dimensions' },
    { key: 'fanQuantity', label: 'Fan Quantity' },
    { key: 'fanSpeed', label: 'Fan Speed' },
    { key: 'fanAirflow', label: 'Fan Airflow' },
    { key: 'fanPressure', label: 'Fan Pressure' },
    { key: 'fanNoise', label: 'Fan Noise Level' },
    { key: 'fanConnector', label: 'Fan Power Connector' },
    { key: 'tdp', label: 'TDP' },
    { key: 'coolerType', label: 'Cooler Type' },
    warranty,
  ],
  liquid_cooler: [
    brand('Cooler Brand'),
    { key: 'model', label: 'Cooler Model' },
    { key: 'cpuSocket', label: 'CPU Socket', multiline: true },
    { key: 'radiatorDimensions', label: 'Radiator Dimensions' },
    { key: 'pumpSpeed', label: 'Pump Speed' },
    { key: 'fanDimensions', label: 'Fan Dimensions' },
    { key: 'tubeDimension', label: 'Tube Dimension' },
    { key: 'fanLedType', label: 'Fan LED Type' },
    { key: 'fanSpeed', label: 'Fan Speed' },
    { key: 'fanAirflow', label: 'Fan Airflow' },
    { key: 'fanQuantity', label: 'Fan Quantity' },
    { key: 'fanNoise', label: 'Fan Noise' },
    { key: 'coolerOption', label: 'Cooler Option' },
    { key: 'connector', label: 'Connector' },
    { key: 'coolerType', label: 'Cooler Type' },
    warranty,
  ],
}

/** The entries stored as SpecField rows (no `column`), in display order. */
export function specFieldsOf(category: PartCategory): SpecCatalogEntry[] {
  return SPEC_CATALOG[category].filter((entry) => !entry.column)
}
