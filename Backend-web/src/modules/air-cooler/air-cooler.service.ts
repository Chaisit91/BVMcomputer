import { airCoolerRepository } from './air-cooler.repository'

// ponytail: passes data straight through — swap in a Zod schema per module
// (mirroring admin-web/src/schemas) before this handles real traffic.
export const airCoolerService = {
  list: () => airCoolerRepository.findMany(),
  getById: (id: string) => airCoolerRepository.findById(id),
  create: (data: unknown) => airCoolerRepository.create(data),
  update: (id: string, data: unknown) => airCoolerRepository.update(id, data),
  remove: (id: string) => airCoolerRepository.remove(id),
}
