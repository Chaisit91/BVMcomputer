import { CpuCoolerListPage, oneLine, type CpuCoolerListConfig } from '../../../components/inventory/CpuCoolerListPage'
import { deleteLiquidCooler, getLiquidCoolers } from '../../../services/liquid-cooler.service'

const config: CpuCoolerListConfig = {
  title: 'ชุดน้ำ (Liquid Cooler)',
  noun: 'ชุดน้ำ',
  basePath: '/inventory/liquid-cooler',
  load: getLiquidCoolers,
  remove: deleteLiquidCooler,
  filters: [
    { key: 'brand', title: 'แบรนด์ (Brand)' },
    { key: 'cpuSocket', title: 'ซ็อกเก็ต (CPU Socket)', multi: true },
    { key: 'fanQuantity', title: 'จำนวนพัดลม (Fan Quantity)' },
    { key: 'fanLedType', title: 'ไฟ LED (Fan LED Type)' },
  ],
  columns: [
    { title: 'CPU Socket', value: (row) => oneLine(row.specs.cpuSocket) },
    { title: 'Radiator', value: (row) => row.specs.radiatorDimensions ?? '' },
    { title: 'Fan Quantity', value: (row) => row.specs.fanQuantity ?? '' },
  ],
}

export function LiquidCoolerListPage() {
  return <CpuCoolerListPage config={config} />
}
