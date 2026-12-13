import { liquidCoolerRepository } from './liquid-cooler.repository'

// ponytail: passes data straight through — swap in a Zod schema per module
// (mirroring admin-web/src/schemas) before this handles real traffic.
export const liquidCoolerService = {
  list: () => liquidCoolerRepository.findMany(),
  getById: (id: string) => liquidCoolerRepository.findById(id),
  create: (data: unknown) => liquidCoolerRepository.create(data),
  update: (id: string, data: unknown) => liquidCoolerRepository.update(id, data),
  remove: (id: string) => liquidCoolerRepository.remove(id),
}
