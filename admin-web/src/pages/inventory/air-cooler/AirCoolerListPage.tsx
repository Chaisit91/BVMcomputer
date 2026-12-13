import { CpuCoolerListPage, oneLine, type CpuCoolerListConfig } from '../../../components/inventory/CpuCoolerListPage'
import { deleteAirCooler, getAirCoolers } from '../../../services/air-cooler.service'

const config: CpuCoolerListConfig = {
  title: 'ซิงค์ลม (Air Cooler)',
  noun: 'ซิงค์ลม',
  basePath: '/inventory/air-cooler',
  load: getAirCoolers,
  remove: deleteAirCooler,
  filters: [
    { key: 'brand', title: 'แบรนด์ (Brand)' },
    { key: 'cpuSocket', title: 'ซ็อกเก็ต (CPU Socket)', multi: true },
    { key: 'fanQuantity', title: 'จำนวนพัดลม (Fan Quantity)' },
    { key: 'tdp', title: 'TDP' },
  ],
  columns: [
    { title: 'CPU Socket', value: (row) => oneLine(row.specs.cpuSocket) },
    { title: 'Dimensions', value: (row) => row.specs.dimensions ?? '' },
    { title: 'TDP', value: (row) => row.specs.tdp ?? '' },
  ],
}

export function AirCoolerListPage() {
  return <CpuCoolerListPage config={config} />
}
