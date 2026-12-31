import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import {
  BsBank,
  BsCashCoin,
  BsCheckCircleFill,
  BsCreditCard2Front,
  BsQrCode,
  BsShieldCheck,
} from 'react-icons/bs';
import { FiAlertCircle, FiChevronDown, FiLock, FiShoppingCart, FiTag } from 'react-icons/fi';
import type { IconType } from 'react-icons';
import { TbCalendar, TbTruck } from 'react-icons/tb';
import { FastDeliveryVanIcon } from '../../components/checkout/FastDeliveryVanIcon';
import { RequireLogin } from '../../components/account/RequireLogin';
import { CardPaymentPanel } from '../../components/checkout/CardPaymentPanel';
import { BankPaymentPanel } from '../../components/checkout/BankPaymentPanel';
import { ChosenPaymentRow } from '../../components/checkout/ChosenPaymentRow';
import { CheckoutStepper, type CheckoutStep } from '../../components/checkout/CheckoutStepper';
import { defaultPaymentBankId } from '../../components/checkout/paymentBanks';
import { RadioDot } from '../../components/ui/RadioDot';
import { AddCardModal } from '../../components/account/AddCardModal';
import { fetchPaymentMethods } from '../../features/paymentMethod/paymentMethodSlice';
import { Container } from '../../components/ui/Container';
import { EmptyState } from '../../components/ui/EmptyState';
import { Spinner } from '../../components/ui/Spinner';
import { ShippingInfoSection, type AccountAddressBook } from '../../components/checkout/ShippingInfoSection';
import { categoryIcons } from '../../components/home/categoryIcons';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { selectCheckoutItems } from '../../features/cart/cartSelectors';
import { refreshCart } from '../../features/cart/cartSlice';
import { placeOrder, resetOrder } from '../../features/order/orderSlice';
import { fetchAddresses } from '../../features/address/addressSlice';
import { fetchTaxAddresses } from '../../features/taxAddress/taxAddressSlice';
import { clearCheckoutDraft, saveCheckoutDraft } from '../../features/checkout/checkoutSlice';
import { ACCOUNT_ADDRESS_ROUTES, type CheckoutReturnState } from '../../features/checkout/checkoutReturn';
import { validateCoupon } from '../../api/orderApi';
import { getErrorMessage } from '../../api/apiError';
import { pickOrigin } from '../../lib/orderOrigin';
import { formatTHB } from '../../lib/format';
import { ResendVerification } from '../../components/auth/ResendVerification';
import { cn } from '../../lib/cn';
import type {
  CheckoutTaxInvoice,
  CreateOrderResponse,
  PaymentBankId,
  PaymentMethodId,
  SavedAddress,
  ShippingAddress,
  ShippingMethodId,
  TaxAddress,
} from '../../types/api';

/**
 * Checkout has two stages on the same page: 'review' (fill in the details, then "ยืนยันการสั่งซื้อ") and
 * 'payment' (check the order, accept the terms, then "ชำระเงิน"). They are steps 1 and 2 of the stepper
 * (รายละเอียด → ตรวจสอบคำสั่งซื้อ → ชำระเงิน); step 3 is the payment itself, once "ชำระเงิน" is pressed.
 */
type CheckoutStage = 'review' | 'payment';

const shippingMethods: { id: ShippingMethodId; icon: IconType; label: string; subtitle: string; fee: number; recommended?: boolean }[] = [
  { id: 'standard', icon: TbTruck, label: 'จัดส่งมาตรฐาน', subtitle: '1 - 3 วันทำการ', fee: 0, recommended: true },
  { id: 'express', icon: FastDeliveryVanIcon, label: 'จัดส่งด่วน', subtitle: 'ภายใน 1 วัน', fee: 50 },
];

/**
 * Payment options. `enabled: false` hides an option from checkout WITHOUT removing anything behind it:
 * - card: the expanding saved-card list (CardPaymentPanel), the add-card modal, card selection in the
 *   order (`savedCardId`) and the saved-cards fetch — all still wired up, just never reached.
 * - cod: the +฿50 fee (COD_FEE) in the totals.
 * To bring an option back, set its `enabled` to true — nothing else needs to change.
 */
const paymentMethods: {
  id: PaymentMethodId;
  icon: typeof BsBank;
  label: string;
  subtitle: string;
  feeNote?: string;
  enabled: boolean;
}[] = [
  { id: 'bank', icon: BsBank, label: 'โอนผ่านธนาคาร', subtitle: 'ชำระผ่านแอปธนาคาร / Internet Banking', enabled: false },
  { id: 'card', icon: BsCreditCard2Front, label: 'บัตรเครดิต / เดบิต', subtitle: 'Visa, Mastercard, JCB', enabled: false },
  { id: 'qr', icon: BsQrCode, label: 'QR Payment', subtitle: 'สแกน QR ผ่านแอปธนาคาร', enabled: true },
  { id: 'cod', icon: BsCashCoin, label: 'เก็บเงินปลายทาง (COD)', subtitle: 'ชำระเงินเมื่อได้รับสินค้า', feeNote: '+ ฿50', enabled: false },
];

const availablePaymentMethods = paymentMethods.filter((method) => method.enabled);
const isPaymentEnabled = (id: PaymentMethodId) => availablePaymentMethods.some((method) => method.id === id);

const trustNotes = [
  'จัดส่งทั่วประเทศไทย',
  'สินค้าของแท้ 100%',
  'ชำระเงินปลอดภัย ข้อมูลลูกค้าปลอดภัย',
  'ตรวจสอบสถานะคำสั่งซื้อได้ทุกขั้นตอน',
];

const VAT_RATE = 0.07;

/** Display-only: "GIGABYTE" → "Gigabyte", "cooler master" → "Cooler Master". The stored brand is untouched. */
function brandLabel(brand: string) {
  return brand
    .trim()
    .toLowerCase()
    .replace(/(^|[\s-])(\S)/g, (_, sep: string, first: string) => sep + first.toUpperCase());
}

const COD_FEE = 50;

/** The order's shipping address, from a saved account address. */
const toShippingAddress = (saved: SavedAddress): ShippingAddress => ({
  fullName: saved.recipientName,
  phone: saved.phone,
  address: saved.addressLine,
  province: saved.province,
  district: saved.district,
  subdistrict: saved.subdistrict,
  postalCode: saved.postalCode,
});

/** The order's tax-invoice details, from a saved account tax address (without its id / default flag). */
const toCheckoutTaxInvoice = ({ payerType, name, taxId, phone, addressLine, subdistrict, district, province, postalCode }: TaxAddress): CheckoutTaxInvoice => ({
  payerType,
  name,
  taxId,
  phone,
  addressLine,
  subdistrict,
  district,
  province,
  postalCode,
});

/** The order's pick if it's still in the list, else the account default, else the first one. */
function pickSaved<T extends { id: string; isDefault: boolean }>(items: T[], selectedId: string | null): T | null {
  return items.find((item) => item.id === selectedId) ?? items.find((item) => item.isDefault) ?? items[0] ?? null;
}

/**
 * The address and tax details come from ShippingInfoSection's modals; the form itself holds the two method picks.
 * Both start as null: nothing is chosen for the customer — they pick a shipping method and a payment method themselves.
 */
interface CheckoutFormValues {
  shippingMethod: ShippingMethodId | null;
  paymentMethod: PaymentMethodId | null;
}

/** Checkout now always requires a signed-in customer — same gate every account page uses. */
export function CheckoutPage() {
  return (
    <RequireLogin>
      <CheckoutContent />
    </RequireLogin>
  );
}

function CheckoutContent() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  // "ซื้อเลย" from a product page checks out just that item; otherwise checkout sells the cart.
  const cartItems = useAppSelector(selectCheckoutItems);
  const buyNowItems = useAppSelector((state) => state.checkout.buyNow);
  const items = buyNowItems ?? cartItems;
  const { status: orderStatus, error: orderError, lastOrder } = useAppSelector((state) => state.order);
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const addressState = useAppSelector((state) => state.address);
  const taxAddressState = useAppSelector((state) => state.taxAddress);

  // Picks saved before a trip to the account pages (see checkoutSlice) — frozen at mount, used as initial values.
  const storedDraft = useAppSelector((state) => state.checkout.draft);
  const [draft] = useState(storedDraft);
  const { register, handleSubmit, control, setValue } = useForm<CheckoutFormValues>({
    defaultValues: {
      shippingMethod: draft?.shippingMethod ?? null,
      paymentMethod: draft?.paymentMethod ?? null,
    },
  });

  // Guest checkout — details kept for this order only (nothing is saved to an account).
  const [guestAddress, setGuestAddress] = useState<ShippingAddress | null>(null);
  const [saveAddress, setSaveAddress] = useState(false);
  const [taxRequested, setTaxRequested] = useState(draft?.taxRequested ?? false);
  const [guestTaxInvoice, setGuestTaxInvoice] = useState<CheckoutTaxInvoice | null>(null);

  // Signed in — which saved account address this order uses (the account default is never changed here).
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(draft?.selectedAddressId ?? null);
  const [selectedTaxAddressId, setSelectedTaxAddressId] = useState<string | null>(draft?.selectedTaxAddressId ?? null);
  const selectedAddress = isAuthenticated ? pickSaved(addressState.addresses, selectedAddressId) : null;
  const selectedTaxAddress = isAuthenticated ? pickSaved(taxAddressState.addresses, selectedTaxAddressId) : null;

  // "บัตรเครดิต / เดบิต" — which saved account card pays for this order (defaults to the account's default card).
  const cardState = useAppSelector((state) => state.paymentMethod);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(draft?.selectedCardId ?? null);
  const selectedCard = isAuthenticated ? pickSaved(cardState.methods, selectedCardId) : null;
  const [addingCard, setAddingCard] = useState(false);

  // "โอนผ่านธนาคาร" — the bank in the expanded list. SCB is chosen for real (it is the state, not just a
  // coloured radio) from the start, and again whenever "โอนผ่านธนาคาร" is picked, so there's always one.
  const [selectedBankId, setSelectedBankId] = useState<PaymentBankId>(draft?.selectedBankId ?? defaultPaymentBankId);

  const shippingAddress = isAuthenticated ? (selectedAddress && toShippingAddress(selectedAddress)) : guestAddress;
  const taxInvoice = isAuthenticated ? (selectedTaxAddress && toCheckoutTaxInvoice(selectedTaxAddress)) : guestTaxInvoice;
  // Saved details still on their way: confirming now would be taken as "no address" and go nowhere.
  const loadingDetails =
    isAuthenticated &&
    ((!shippingAddress && ['idle', 'loading'].includes(addressState.status)) ||
      (taxRequested && !taxInvoice && ['idle', 'loading'].includes(taxAddressState.status)));
  // Only point at missing details after the customer has tried to place the order.
  const [submitAttempted, setSubmitAttempted] = useState(false);

  // Which checkout stage is showing (kept across a trip to the account pages via the draft).
  const [stage, setStage] = useState<CheckoutStage>(draft?.stage ?? 'review');
  // "คุณยอมรับ นโยบายส่วนตัว และ ข้อตกลงในการใช้บริการ" — unticked every time the payment stage opens.
  const [termsAccepted, setTermsAccepted] = useState(false);
  const missing = {
    address: submitAttempted && !shippingAddress,
    taxInvoice: submitAttempted && taxRequested && !taxInvoice,
  };

  // Both drive the live fee/total in the summary column.
  const shippingMethod = useWatch({ control, name: 'shippingMethod' });
  const paymentMethod = useWatch({ control, name: 'paymentMethod' });
  // The option chosen in step 1, for step 2's summary (undefined until one is chosen — there is no default).
  const chosenPayment = availablePaymentMethods.find((method) => method.id === paymentMethod);
  // Both are required before the order can move on (step 1's button) or be placed (step 2's button).
  const methodsChosen = shippingMethod !== null && paymentMethod !== null;

  const [couponCode, setCouponCode] = useState(draft?.couponCode ?? '');
  const [coupon, setCoupon] = useState<{ code: string; discount: number; subtotal: number } | null>(draft?.coupon ?? null);
  const [couponChecking, setCouponChecking] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);

  // Leaving the page clears the "order placed" screen so the next visit starts fresh.
  useEffect(() => {
    return () => {
      dispatch(resetOrder());
    };
  }, [dispatch]);

  // Show today's prices, not the ones from when each item was added.
  useEffect(() => {
    void dispatch(refreshCart());
  }, [dispatch]);

  // The draft is one-shot: it has been copied into this page's state above, so drop it.
  useEffect(() => {
    dispatch(clearCheckoutDraft());
  }, [dispatch]);

  // Real side effect: load the signed-in customer's saved addresses fresh from the account every
  // time checkout opens, so anything added or edited there shows up here. Both run in parallel.
  useEffect(() => {
    if (!isAuthenticated) return;
    void dispatch(fetchAddresses({ force: true }));
    void dispatch(fetchTaxAddresses({ force: true }));
    // Saved cards are only needed while card payment is offered.
    if (isPaymentEnabled('card')) void dispatch(fetchPaymentMethods({ force: true }));
  }, [isAuthenticated, dispatch]);

  /** "+ เพิ่ม…" for a signed-in customer: keep this page's picks, then add it on the account page. */
  const goAddInAccount = (kind: 'address' | 'tax') => {
    dispatch(
      saveCheckoutDraft({
        shippingMethod,
        paymentMethod,
        couponCode,
        coupon,
        taxRequested,
        selectedAddressId: selectedAddress?.id ?? null,
        selectedTaxAddressId: selectedTaxAddress?.id ?? null,
        selectedCardId: selectedCard?.id ?? null,
        selectedBankId,
        stage,
      }),
    );
    // replace: the account page takes this entry's place, and comes back here with replace too,
    // so Back never ping-pongs between checkout and the account page.
    navigate(ACCOUNT_ADDRESS_ROUTES[kind], {
      replace: true,
      state: { from: 'checkout', autoOpenAdd: true } satisfies CheckoutReturnState,
    });
  };

  const accountBook: AccountAddressBook | undefined = isAuthenticated
    ? {
        addresses: {
          items: addressState.addresses,
          status: addressState.status,
          error: addressState.error,
          onRetry: () => void dispatch(fetchAddresses({ force: true })),
          selected: selectedAddress,
          onSelect: setSelectedAddressId,
        },
        taxAddresses: {
          items: taxAddressState.addresses,
          status: taxAddressState.status,
          error: taxAddressState.error,
          onRetry: () => void dispatch(fetchTaxAddresses({ force: true })),
          selected: selectedTaxAddress,
          onSelect: setSelectedTaxAddressId,
        },
        onAdd: goAddInAccount,
      }
    : undefined;

  const subtotal = items.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  // The amount changed after the code was applied (a price or stock update, another product ticked):
  // ask again what the code takes off now, and drop it if it no longer applies.
  const recheckCode = coupon && coupon.subtotal !== subtotal ? coupon.code : null;
  useEffect(() => {
    if (!recheckCode) return;
    let stale = false;
    validateCoupon(recheckCode, subtotal)
      .then((result) => {
        if (stale) return;
        setCoupon(result.valid ? { code: recheckCode, discount: result.discount, subtotal } : null);
        if (!result.valid) setCouponError(result.message ?? 'โค้ดส่วนลดนี้ไม่สามารถใช้ได้');
      })
      .catch((error: unknown) => {
        if (stale) return;
        setCoupon(null);
        setCouponError(getErrorMessage(error));
      });
    return () => {
      stale = true;
    };
  }, [recheckCode, subtotal]);
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const shippingFee = shippingMethods.find((m) => m.id === shippingMethod)?.fee ?? 0;
  const codFee = paymentMethod === 'cod' ? COD_FEE : 0;
  const discount = coupon ? Math.min(coupon.discount, subtotal) : 0;
  const total = subtotal + shippingFee + codFee - discount;
  const vatIncluded = subtotal - subtotal / (1 + VAT_RATE);
  const isPlacingOrder = orderStatus === 'loading';
  // Which stepper step is current: 1 รายละเอียด, 2 ตรวจสอบคำสั่งซื้อ, 3 ชำระเงิน (while "ชำระเงิน" is being processed).
  const currentStep: CheckoutStep = isPlacingOrder ? 3 : stage === 'payment' ? 2 : 1;

  const handleApplyCoupon = async () => {
    const code = couponCode.trim();
    if (!code) return;
    setCouponChecking(true);
    setCouponError(null);
    try {
      const result = await validateCoupon(code, subtotal);
      if (result.valid) {
        setCoupon({ code, discount: result.discount, subtotal });
      } else {
        setCoupon(null);
        setCouponError(result.message ?? 'โค้ดส่วนลดนี้ไม่สามารถใช้ได้');
      }
    } catch (error) {
      setCouponError(getErrorMessage(error));
    } finally {
      setCouponChecking(false);
    }
  };

  const onSubmit = handleSubmit(async ({ shippingMethod: shipping, paymentMethod: payment }) => {
    // Nothing is chosen for the customer: without both picks no order goes anywhere (the buttons are disabled too).
    if (!shipping || !payment) return;
    if (!shippingAddress || (taxRequested && !taxInvoice)) {
      setSubmitAttempted(true);
      document.getElementById('checkout-shipping-info')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    // Paying by card needs a saved card to charge.
    if (payment === 'card' && !selectedCard) {
      setSubmitAttempted(true);
      document.getElementById('checkout-payment')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    // Step 1 → 2: "ยืนยันการสั่งซื้อ" only moves on to the payment stage — no order is created yet.
    if (stage === 'review') {
      setTermsAccepted(false);
      setStage('payment');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // Step 2: "ชำระเงิน" — only with the terms accepted. Double clicks are dropped by placeOrder's own
    // condition (one order in flight at a time), and the button is disabled while it runs.
    if (!termsAccepted) return;
    // QR Payment continues in its own tab. The tab is opened now, while the click still counts as the
    // customer's own action (a tab opened after the order request returns would be popup-blocked), and
    // is pointed at the QR page once the order exists.
    const payTab = payment === 'qr' ? openPendingTab() : null;
    const result = await dispatch(
      placeOrder({
        source: buyNowItems ? 'buy-now' : 'cart',
        request: {
        items: items.map(({ product, quantity }) => ({
          productId: product.id,
          category: product.category,
          quantity,
          unitPrice: product.price,
        })),
        shippingAddress,
        shippingMethod: shipping,
        paymentMethod: payment,
        couponCode: coupon?.code,
        // Only the saved card's id — never any card data. The backend charges it via the gateway token it holds.
        savedCardId: payment === 'card' ? selectedCard?.id : undefined,
        // Which bank, for a bank transfer.
        bank: payment === 'bank' ? selectedBankId : undefined,
        // A signed-in customer's address already lives in their account.
        saveAddress: isAuthenticated ? false : saveAddress,
        taxInvoice: taxRequested && taxInvoice ? taxInvoice : undefined,
        placedFrom: pickOrigin(items),
        },
      }),
    );
    // Card / QR payments continue on the payment gateway's own page when the backend provides one —
    // the payment itself is never completed or faked here.
    if (!placeOrder.fulfilled.match(result)) {
      payTab?.close();
      return;
    }
    if (payment === 'qr') {
      // If the browser blocked the tab, OrderSuccess offers a button that opens it instead.
      if (payTab) payTab.location.href = qrPaymentPath(result.payload.orderId);
      return;
    }
    if (result.payload.paymentUrl) {
      window.location.assign(result.payload.paymentUrl);
    }
  });

  if (orderStatus === 'succeeded' && lastOrder) {
    return <OrderSuccess order={lastOrder} />;
  }

  if (items.length === 0) {
    return (
      <section className="bg-slate-50 py-20">
        <Container>
          <EmptyState
            icon={FiShoppingCart}
            title="ยังไม่มีสินค้าสำหรับชำระเงิน"
            description="เลือกซื้อสินค้าก่อนแล้วค่อยกลับมาที่หน้านี้"
            action={
              <Link
                to="/"
                className="rounded-md bg-brand px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-dark"
              >
                เลือกซื้อสินค้าต่อ
              </Link>
            }
          />
        </Container>
      </section>
    );
  }

  return (
    <section className="bg-slate-50 py-6">
      <Container>
        {/* Going back is only offered from the payment stage: the finished step 1 reopens it (to change the
            address, the methods or the coupon, which step 2 hides). While the order is being placed nothing is clickable. */}
        <CheckoutStepper current={currentStep} onStepSelect={isPlacingOrder ? undefined : () => setStage('review')} />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_380px]">
          {/* Left column — the form; the submit button lives in the summary column and targets it by id. */}
          <form id="checkout-form" onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
            {/* 1. Shipping info — address card, "ขอใบกำกับภาษี", and the tax card while it's ticked */}
            <div id="checkout-shipping-info" className="scroll-mt-24 rounded-2xl border border-slate-100 bg-white p-5 sm:p-6">
              <SectionTitle number={1} title="ข้อมูลการจัดส่ง" />
              <ShippingInfoSection
                account={accountBook}
                address={guestAddress}
                saveAddress={saveAddress}
                onAddressChange={(next, save) => {
                  setGuestAddress(next);
                  setSaveAddress(save);
                }}
                taxRequested={taxRequested}
                onTaxRequestedChange={setTaxRequested}
                taxInvoice={guestTaxInvoice}
                onTaxInvoiceChange={setGuestTaxInvoice}
                missing={missing}
                readOnly={stage === 'payment'}
              />
            </div>

            {/* 2. Shipping method */}
            <div className="rounded-2xl border border-slate-100 bg-white p-5 sm:p-6">
              <SectionTitle number={2} title="วิธีการจัดส่ง" />
              {/* Selection is shown by background + border colour only (no check mark, no radio dot).
                  Same-height cards: the grid row stretches both to the taller one. */}
              <div role="radiogroup" aria-label="วิธีการจัดส่ง" className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
                {/* Step 2 shows only the method chosen in step 1, read-only (disabled, no hover);
                    step 1 is unchanged — both cards, clickable, with hover. */}
                {shippingMethods
                  .filter((method) => stage === 'review' || method.id === shippingMethod)
                  .map((method) => {
                  const selected = shippingMethod === method.id;
                  const interactive = stage === 'review';
                  return (
                    <button
                      key={method.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={!interactive}
                      onClick={() => setValue('shippingMethod', method.id)}
                      className={cn(
                        // ring-1 on top of the 1px border = a 2px red edge when selected, without shifting the layout.
                        // Hover matches the payment rows: grows ~5% (transform only) and an unselected card's border
                        // turns dark grey; a selected card keeps its red border + light-red bg.
                        'relative flex min-h-[124px] items-center gap-3 rounded-2xl border px-4 py-5 text-left outline-none transition duration-200 ease-out sm:gap-4 sm:px-5',
                        interactive
                          ? 'hover:scale-[1.05] focus-visible:ring-2 focus-visible:ring-brand/40 motion-reduce:hover:scale-100'
                          : 'cursor-default',
                        // Step 2 (read-only): plain white card with a light-grey border, like the address cards.
                        !interactive
                          ? 'border-slate-200 bg-white'
                          : selected
                            ? 'border-brand bg-red-50 ring-1 ring-brand'
                            : 'border-slate-200 bg-white hover:border-slate-500',
                      )}
                    >
                      {method.recommended && (
                        <span className="absolute right-3 top-3 rounded-md bg-ink px-2.5 py-0.5 text-[11px] font-semibold text-white">
                          แนะนำ
                        </span>
                      )}
                      <method.icon
                        size={40}
                        strokeWidth={1.6}
                        className={cn('shrink-0 transition-colors', selected ? 'text-brand' : 'text-slate-400')}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-base font-bold text-ink">{method.label}</p>
                        <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
                          <TbCalendar size={16} className="shrink-0 text-slate-400" aria-hidden="true" />
                          {method.subtitle}
                        </p>
                      </div>
                      <span className={cn('shrink-0 text-xl font-bold', selected ? 'text-brand' : 'text-ink')}>
                        {method.fee === 0 ? '฿0' : formatTHB(method.fee)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Payment method */}
            <div id="checkout-payment" className="scroll-mt-24 rounded-2xl border border-slate-100 bg-white p-5 sm:p-6">
              <SectionTitle number={3} title="ช่องทางการชำระเงิน" />
              {/* Step 2: a plain summary of the option chosen in step 1 (no radios — they're not rendered at all;
                  react-hook-form keeps the chosen value, so the order still gets paymentMethod). */}
              {stage === 'payment' ? (
                paymentMethod === 'bank' ? (
                  // Bank transfer: just the chosen bank's card — no heading, no grey box, no radio.
                  <BankPaymentPanel selectedBankId={selectedBankId} onSelectBank={setSelectedBankId} readOnly />
                ) : chosenPayment && (
                  // Any other option: its row as in step 1, without the radio (plus its detail, if it has one).
                  <ChosenPaymentRow method={chosenPayment}>
                    {paymentMethod === 'card' && (
                      <CardPaymentPanel
                        isAuthenticated={isAuthenticated}
                        cards={cardState.methods}
                        status={cardState.status}
                        error={cardState.error}
                        source={cardState.source}
                        onRetry={() => void dispatch(fetchPaymentMethods({ force: true }))}
                        selectedCardId={selectedCard?.id ?? null}
                        onSelectCard={setSelectedCardId}
                        onAddCard={() => setAddingCard(true)}
                        missing={false}
                        readOnly
                      />
                    )}
                  </ChosenPaymentRow>
                )
              ) : (
                <div className="flex flex-col gap-2.5">
                  {availablePaymentMethods.map((method) => {
                    const selected = paymentMethod === method.id;
                    // "บัตรเครดิต / เดบิต" and "โอนผ่านธนาคาร" have details; they open while the option is selected
                    // and close when another is picked.
                    const expandable = method.id === 'card' || method.id === 'bank';
                    const expanded = expandable && selected;
                    return (
                      <div
                        key={method.id}
                        // Every row is white with a light-grey border, selected or not — the chosen one is shown
                        // by its red radio alone. Hover darkens the border and grows the row slightly (transform
                        // only, so nothing around it moves); hovering never selects, only a click does.
                        // The opened bank / card option doesn't grow: zooming its whole list would be jarring.
                        className={cn(
                          'rounded-xl border border-slate-200 bg-white transition duration-200 ease-out hover:border-slate-500',
                          // The bank list's grey panel is clipped to the row's rounded corners.
                          method.id === 'bank' && 'overflow-hidden',
                          !expanded && 'hover:scale-[1.05] motion-reduce:hover:scale-100',
                        )}
                      >
                        <label
                          // min-h keeps every row's header the same height whatever it contains.
                          className="flex min-h-[68px] cursor-pointer items-center gap-3 p-3.5"
                        >
                          {/* The real input is visually hidden (still focusable / keyboard-operable); RadioDot is
                              what you see. */}
                          <input
                            type="radio"
                            value={method.id}
                            className="peer sr-only"
                            {...register('paymentMethod', {
                              // Choosing "โอนผ่านธนาคาร" chooses the default bank right away (kept in state, so it
                              // is what the order and step 2 use).
                              onChange: (e: { target: HTMLInputElement }) => {
                                if (e.target.value === 'bank') setSelectedBankId(defaultPaymentBankId);
                              },
                            })}
                          />
                          <RadioDot checked={selected} className="peer-focus-visible:ring-2 peer-focus-visible:ring-brand/40" />
                          <method.icon size={20} className={selected ? 'text-brand' : 'text-slate-400'} aria-hidden="true" />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-ink">{method.label}</p>
                            <p className="truncate text-xs text-slate-400">{method.subtitle}</p>
                          </div>
                          {method.feeNote && <span className="shrink-0 text-xs font-semibold text-brand">{method.feeNote}</span>}
                          {method.id === 'bank' && (
                            <FiChevronDown
                              size={20}
                              aria-hidden="true"
                              className={cn('shrink-0 transition-transform duration-300', expanded ? 'rotate-180 text-brand' : 'text-slate-400')}
                            />
                          )}
                        </label>

                        {expandable && (
                          // 0fr → 1fr grid rows animates the height to the content's real size (no fixed max-height).
                          // Collapsed content stays mounted for the closing animation but is inert (not focusable).
                          <div
                            className={cn(
                              'grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none',
                              expanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
                            )}
                            inert={!expanded}
                          >
                            <div className={cn('min-h-0 overflow-hidden', method.id === 'bank' && 'bg-slate-50')}>
                              {method.id === 'bank' ? (
                                <BankPaymentPanel selectedBankId={selectedBankId} onSelectBank={setSelectedBankId} />
                              ) : (
                                <CardPaymentPanel
                                  isAuthenticated={isAuthenticated}
                                  cards={cardState.methods}
                                  status={cardState.status}
                                  error={cardState.error}
                                  source={cardState.source}
                                  onRetry={() => void dispatch(fetchPaymentMethods({ force: true }))}
                                  selectedCardId={selectedCard?.id ?? null}
                                  onSelectCard={setSelectedCardId}
                                  onAddCard={() => setAddingCard(true)}
                                  missing={submitAttempted && expanded && !selectedCard}
                                />
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </form>

          {/* Outside the checkout <form> on purpose: React bubbles a submit from a portal's form up the
              component tree, so inside it "บันทึกบัตร" would also submit the order. */}
          {isAuthenticated && (
            <AddCardModal
              open={addingCard}
              isFirst={cardState.methods.length === 0}
              demo={cardState.source === 'demo'}
              onClose={() => setAddingCard(false)}
              onSaved={(savedId) => {
                setAddingCard(false);
                if (savedId) setSelectedCardId(savedId);
              }}
            />
          )}

          {/* Right: order summary */}
          <div className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
            <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-2.5">
                <h2 className="text-base font-bold text-ink">สรุปคำสั่งซื้อ</h2>
                <span className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-500">
                  {itemCount} รายการ
                </span>
              </div>

              <ul className="mt-3 divide-y divide-slate-100 border-b border-slate-100">
                {items.map(({ product, quantity }) => {
                  const Icon = categoryIcons[product.category];
                  return (
                    <li key={product.id} className="flex items-center gap-3 py-3">
                      <div className="relative h-16 w-16 shrink-0">
                        <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-1.5">
                          {product.imageUrl ? (
                            // multiply lets the photo's own white background take on the frame's light grey.
                            <img src={product.imageUrl} alt={product.name} className="h-full w-full object-contain mix-blend-multiply" />
                          ) : (
                            <Icon size={30} className="text-slate-300" aria-hidden="true" />
                          )}
                        </div>
                        <span
                          aria-label={`จำนวน ${quantity} ชิ้น`}
                          className="absolute -right-2 -top-2 z-10 flex h-6 min-w-6 items-center justify-center rounded-full bg-slate-700 px-1 text-[11px] font-bold leading-none text-white ring-2 ring-white"
                        >
                          {quantity}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-ink" title={product.name}>
                          {product.name}
                        </p>
                        {product.brand?.trim() && <p className="mt-0.5 truncate text-xs text-slate-400">{brandLabel(product.brand)}</p>}
                      </div>
                      <span className="shrink-0 text-sm font-bold text-ink">{formatTHB(product.price * quantity)}</span>
                    </li>
                  );
                })}
              </ul>

              {/* Coupon entry is part of step 1 only — step 2 shows no coupon UI at all (an applied
                  coupon still counts in the totals; step 1 can be reopened from the step indicator). */}
              {stage === 'review' && (
              <div className="pt-4">
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white py-1 pl-3 pr-1.5 transition-colors focus-within:border-brand">
                  <FiTag size={15} className="shrink-0 text-brand" aria-hidden="true" />
                  <input
                    id="checkout-coupon"
                    aria-label="โค้ดส่วนลด"
                    type="text"
                    value={couponCode}
                    onChange={(e) => {
                      setCouponCode(e.target.value);
                      setCoupon(null);
                      setCouponError(null);
                    }}
                    onKeyDown={(e) => {
                      // Enter applies the code instead of submitting the whole checkout form.
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        if (!couponChecking && couponCode.trim()) void handleApplyCoupon();
                      }
                    }}
                    placeholder="กรอกโค้ดส่วนลด"
                    className="h-8 min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-slate-400"
                  />
                  <button
                    type="button"
                    onClick={() => void handleApplyCoupon()}
                    disabled={couponChecking || !couponCode.trim()}
                    className="flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-md bg-ink px-2.5 text-xs font-semibold text-white transition-colors enabled:hover:bg-black disabled:cursor-not-allowed"
                  >
                    {couponChecking && <Spinner size={12} />}
                    ใช้โค้ด
                  </button>
                </div>
                {coupon && (
                  <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-emerald-600">
                    <BsCheckCircleFill size={12} aria-hidden="true" />
                    ใช้โค้ดส่วนลดสำเร็จ ลด {formatTHB(discount)}
                  </p>
                )}
                {couponError && (
                  <p role="alert" className="mt-2 text-xs text-red-500">
                    {couponError}
                  </p>
                )}
                {couponError?.includes('ยืนยันอีเมล') && <ResendVerification />}
              </div>
              )}

              <dl className="flex flex-col gap-2 pt-4 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-slate-500">ราคาสินค้า</dt>
                  <dd className="font-semibold text-ink">{formatTHB(subtotal)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-slate-500">ค่าจัดส่ง</dt>
                  {/* No fee is shown as "ฟรี" until a shipping method has actually been picked. */}
                  <dd
                    className={cn(
                      'font-semibold',
                      shippingMethod !== null && shippingFee + codFee === 0 ? 'text-emerald-600' : 'text-ink',
                    )}
                  >
                    {shippingMethod === null ? '-' : shippingFee + codFee === 0 ? 'ฟรี' : formatTHB(shippingFee + codFee)}
                  </dd>
                </div>
                {discount > 0 && (
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-slate-500">ส่วนลด{coupon ? ` (${coupon.code})` : ''}</dt>
                    <dd className="font-semibold text-emerald-600">- {formatTHB(discount)}</dd>
                  </div>
                )}
                <div className="flex items-center justify-between gap-3 text-xs text-slate-400">
                  <dt>ภาษีมูลค่าเพิ่ม (VAT 7%)</dt>
                  <dd className="text-right">{formatTHB(vatIncluded)} (รวมในราคาแล้ว)</dd>
                </div>
              </dl>

              <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <span className="text-base font-bold text-ink">ยอดรวมทั้งหมด</span>
                <span className="text-2xl font-bold text-brand">{formatTHB(total)}</span>
              </div>

              {orderStatus === 'failed' && orderError && (
                <p role="alert" className="mt-4 flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2.5 text-xs text-red-600">
                  <FiAlertCircle size={14} className="mt-px shrink-0" aria-hidden="true" />
                  {orderError}
                </p>
              )}

              {stage === 'review' ? (
                <button
                  type="submit"
                  form="checkout-form"
                  // Grey and unclickable until a shipping method and a payment method have both been picked.
                  disabled={!methodsChosen || loadingDetails}
                  className={cn(
                    'mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors',
                    methodsChosen && !loadingDetails ? 'bg-brand text-white hover:bg-brand-dark' : 'cursor-not-allowed bg-slate-200 text-slate-400',
                  )}
                >
                  {/* Measured from screenshots: centred by flexbox, the icon sat 1.5px below the centre of the
                      Thai letters (Noto Sans Thai's line box isn't centred on them) — lift it to line up. */}
                  <span className="flex shrink-0 -translate-y-[1.5px]">
                    <FiLock size={15} aria-hidden="true" />
                  </span>
                  <span>ยืนยันการสั่งซื้อ</span>
                </button>
              ) : (
                <>
                  {/* Directly under the net total, above "ชำระเงิน". The links open in a new tab so this
                      checkout (and everything filled in) stays as it is. */}
                  {/* 12px keeps the sentence on one line in the 380px sidebar; on very narrow phones it may
                      still wrap rather than overflow. The box is centred on the line and lifted 1px, because
                      Noto Sans Thai's letters sit just below the centre of its line box. */}
                  <label className="mt-4 flex cursor-pointer items-center gap-2 text-xs leading-5 text-slate-400">
                    <input
                      type="checkbox"
                      checked={termsAccepted}
                      onChange={(e) => setTermsAccepted(e.target.checked)}
                      className="h-4 w-4 shrink-0 -translate-y-px accent-brand"
                    />
                    <span>
                      คุณยอมรับ{' '}
                      <Link to="/privacy-policy" target="_blank" rel="noopener" className="font-semibold text-brand underline underline-offset-[3px] hover:text-brand-dark">
                        นโยบายส่วนตัว
                      </Link>{' '}
                      และ{' '}
                      <Link to="/terms" target="_blank" rel="noopener" className="font-semibold text-brand underline underline-offset-[3px] hover:text-brand-dark">
                        ข้อตกลงในการใช้บริการ
                      </Link>
                    </span>
                  </label>

                  <button
                    type="submit"
                    form="checkout-form"
                    disabled={!methodsChosen || !termsAccepted || isPlacingOrder}
                    className={cn(
                      'mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors',
                      !methodsChosen || !termsAccepted
                        ? 'cursor-not-allowed bg-slate-200 text-slate-400'
                        : 'bg-brand text-white hover:bg-brand-dark disabled:cursor-wait disabled:opacity-70',
                    )}
                  >
                    {isPlacingOrder && (
                      <span className="flex shrink-0 -translate-y-[1.5px]">
                        <Spinner size={15} />
                      </span>
                    )}
                    <span>{isPlacingOrder ? 'กำลังดำเนินการ...' : 'ชำระเงิน'}</span>
                  </button>
                </>
              )}
            </div>

            <div className="rounded-xl border border-slate-100 bg-white p-4">
              <ul className="flex flex-col gap-2.5">
                {trustNotes.map((note) => (
                  <li key={note} className="flex items-center gap-2 text-xs text-slate-600">
                    <BsShieldCheck size={14} className="shrink-0 text-brand" aria-hidden="true" />
                    {note}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}

/** The QR payment page of one order (QrPaymentPage). */
function qrPaymentPath(orderId: string) {
  return `/payment/qr/${encodeURIComponent(orderId)}`;
}

/** A blank tab with a short "please wait", for the QR page to load into once the order is created. */
function openPendingTab(): Window | null {
  const tab = window.open('', '_blank');
  if (tab) {
    tab.document.title = 'กำลังสร้างคำสั่งซื้อ…';
    tab.document.body.innerHTML =
      '<p style="font-family:sans-serif;color:#475569;text-align:center;margin-top:30vh">กำลังสร้างคำสั่งซื้อและ QR สำหรับชำระเงิน…</p>';
  }
  return tab;
}

function OrderSuccess({ order }: { order: CreateOrderResponse }) {
  const isQr = order.paymentMethod === 'qr';
  return (
    <section className="bg-slate-50 py-16">
      <Container>
        {/* Same stepper as the other checkout screens: the order has been placed, so payment (step 3) is where it is. */}
        <CheckoutStepper current={3} />
        <EmptyState
          icon={BsCheckCircleFill}
          title={isQr ? 'สั่งซื้อสำเร็จ รอชำระเงิน' : 'สั่งซื้อสำเร็จ ขอบคุณที่ใช้บริการ'}
          iconClassName="bg-emerald-50 text-emerald-500"
          description={
            <>
              หมายเลขคำสั่งซื้อ <span className="font-semibold text-ink">{order.orderNumber ?? order.orderId}</span>
              <br />
              ยอดชำระ <span className="font-semibold text-brand">{formatTHB(order.total)}</span>
              {isQr && (
                <>
                  <br />
                  หน้า QR สำหรับชำระเงินเปิดในแท็บใหม่แล้ว ถ้าไม่เห็น กดปุ่มด้านล่าง
                </>
              )}
            </>
          }
          action={
            <div className="flex flex-wrap justify-center gap-2">
              {isQr && (
                // rel="opener": a sign-in kept only for this browser session (no "remember me") lives in
                // sessionStorage, which a tab opened with noopener doesn't get — the QR page would ask to log in.
                <a
                  href={qrPaymentPath(order.orderId)}
                  target="_blank"
                  rel="opener"
                  className="flex items-center gap-1.5 rounded-md bg-brand px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-dark"
                >
                  <BsQrCode aria-hidden="true" />
                  เปิดหน้าชำระเงิน QR
                </a>
              )}
              <Link
                to="/"
                className={cn(
                  'rounded-md px-5 py-2.5 text-sm font-semibold transition-colors',
                  isQr ? 'border border-slate-200 bg-white text-ink hover:bg-slate-50' : 'bg-brand text-white hover:bg-brand-dark',
                )}
              >
                กลับไปเลือกซื้อสินค้า
              </Link>
            </div>
          }
        />
      </Container>
    </section>
  );
}

function SectionTitle({ number, title }: { number: number; title: string }) {
  return (
    <div className="mb-4 flex items-center gap-2.5">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-bold text-white">
        {number}
      </span>
      <h2 className="text-sm font-bold text-ink">{title}</h2>
    </div>
  );
}
