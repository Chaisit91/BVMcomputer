// Cut from the official reference artwork (not redrawn), on a transparent background.
import scbLogo from '../../assets/payment/scb-logo.png';
import type { PaymentBankId } from '../../types/api';

export interface PaymentBank {
  id: PaymentBankId;
  /** Full name shown next to the logo. */
  label: string;
  logo: string;
}

/**
 * Banks offered under "โอนผ่านธนาคาร". Only SCB for now — add a bank here (and its id to
 * `PaymentBankId` in types/api.ts) and it shows up in the list automatically.
 */
export const paymentBanks: PaymentBank[] = [{ id: 'scb', label: 'ธนาคารไทยพาณิชย์ (SCB)', logo: scbLogo }];

/** The bank that is chosen for the customer as soon as "โอนผ่านธนาคาร" is selected. */
export const defaultPaymentBankId: PaymentBankId = paymentBanks[0].id;
