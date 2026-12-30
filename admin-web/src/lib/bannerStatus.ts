import type { BannerStatus } from '../types/banner'

// A banner shows on the storefront while its switch is on; it never expires on a date
// (Backend-web bannerRepository.findActive). So its status is just the switch.
export function deriveBannerStatus(active: boolean): BannerStatus {
  return active ? 'active' : 'inactive'
}
