import { useEffect, useState } from 'react';

/** province -> district -> [subdistrict, postal code][] (data/address/thaiAddress.json, MIT, see thaiAddress.NOTICE.txt beside it). */
export type AddressTree = Record<string, Record<string, [string, string][]>>;

export interface AddressParts {
  province: string;
  district: string;
  subdistrict: string;
  postalCode: string;
}

export const BANGKOK = 'กรุงเทพมหานคร';

let loading: Promise<AddressTree> | null = null;

/** Fetched on first use (about 160 KB) so pages without an address form never download it. */
export function loadThaiAddress(): Promise<AddressTree> {
  loading ??= import('../data/address/thaiAddress.json')
    .then((module) => module.default as unknown as AddressTree)
    .catch((error) => {
      loading = null; // let the next attempt retry
      throw error;
    });
  return loading;
}

/** `failed` means the list could not be loaded, so the form falls back to typing. */
export function useThaiAddressTree(): { tree: AddressTree | null; failed: boolean } {
  const [state, setState] = useState<{ tree: AddressTree | null; failed: boolean }>({ tree: null, failed: false });
  useEffect(() => {
    let cancelled = false;
    loadThaiAddress().then(
      (tree) => !cancelled && setState({ tree, failed: false }),
      () => !cancelled && setState({ tree: null, failed: true }),
    );
    return () => {
      cancelled = true;
    };
  }, []);
  return state;
}

export const pickProvince = (province: string): AddressParts => ({ province, district: '', subdistrict: '', postalCode: '' });

export const pickDistrict = (parts: AddressParts, district: string): AddressParts => ({ ...parts, district, subdistrict: '', postalCode: '' });

/** What is listed under this name; nothing for names every object inherits, such as "constructor". */
export const listed = <T,>(record: Record<string, T> | null | undefined, name: string): T | undefined =>
  record && Object.hasOwn(record, name) ? record[name] : undefined;

/** Choosing the subdistrict fills in its postal code. */
export function pickSubdistrict(tree: AddressTree | null, parts: AddressParts, subdistrict: string): AddressParts {
  const zip = listed(listed(tree, parts.province), parts.district)?.find(([name]) => name === subdistrict)?.[1];
  return { ...parts, subdistrict, postalCode: zip ?? parts.postalCode };
}

/** A value saved before this list existed (typed by hand) stays selectable, so editing an old address never blanks it. */
export const withCurrent = (names: string[], current: string): string[] => (current && !names.includes(current) ? [current, ...names] : names);

export function addressLabels(province: string) {
  const bangkok = province === BANGKOK;
  return {
    district: bangkok ? 'เขต' : province ? 'อำเภอ' : 'อำเภอ / เขต',
    subdistrict: bangkok ? 'แขวง' : province ? 'ตำบล' : 'ตำบล / แขวง',
  };
}
