import { joinFilled } from '../../lib/format';
import { loadBuild, saveBuild } from '../../features/build/buildStorage';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from 'react-redux';
import { BsCpu, BsGpuCard, BsHdd, BsMemory, BsMotherboard, BsPlug, BsSnow2 } from 'react-icons/bs';
import { PiComputerTower } from 'react-icons/pi';
import { Container } from '../../components/ui/Container';
import { BuildHeroBanner } from '../../components/build/BuildHeroBanner';
import { BuildOptionCard } from '../../components/build/BuildOptionCard';
import { BuildSearchFilter } from '../../components/build/BuildSearchFilter';
import { AdminHelpButton } from '../../components/shared/AdminHelpButton';
import { BuildAdvisorChat } from '../../components/build/BuildAdvisorChat';
import { BuildSummarySidebar, type BuildSummaryRow } from '../../components/build/BuildSummarySidebar';
import { BuildCartPreviewModal, type BuildCartPreviewItem, type BuildVerdict } from '../../components/build/BuildCartPreviewModal';
import { ErrorState } from '../../components/ui/ErrorState';
import { Toast } from '../../components/ui/Toast';
import { LoadingOverlay } from '../../components/ui/LoadingOverlay';
import { atLeast } from '../../lib/minDuration';
import { useRequireLogin } from '../../hooks/useRequireLogin';
import { ProductGridSkeleton } from '../../components/category/ProductGridSkeleton';
import { ProductPagination } from '../../components/category/ProductPagination';
import { useAppDispatch } from '../../app/hooks';
import type { RootState } from '../../app/store';
import { useCatalogs } from '../../hooks/useCatalogs';
import { addToCart } from '../../features/cart/cartSlice';
import { runCompatibilityCheck, type BuildCompatibility, type OptionCompatibilityStatus } from '../../services/build/compatibilityService';
import type { AdvisorProposal } from '../../services/build/advisorService';
import type { CategoryIconKey } from '../../types';
import type { StepId } from '../../types/build';
import { browseStep, buildStepTitles, emptyBrowseState, filterOptionsFor, hasActiveBrowse, type BrowseState, type BuildSort } from '../../data/catalog/buildFilters';
import type { ProductCategorySlug } from '../../data/catalog/catalog';
import type { CpuProduct } from '../../data/products/cpuProducts';
import type { MotherboardProduct } from '../../data/products/motherboardProducts';
import type { GpuProduct } from '../../data/products/gpuProducts';
import type { RamProduct } from '../../data/products/ramProducts';
import type { StorageProduct } from '../../data/products/storageProducts';
import type { PsuProduct } from '../../data/products/psuProducts';
import type { CaseProduct } from '../../data/products/caseProducts';
import type { CoolingProduct } from '../../data/products/coolingProducts';

// Module-level so useCatalogs gets a stable array and doesn't refetch on every render.
// The "cooling" step offers CPU coolers only: air coolers + liquid coolers. Case fans
// (the shop's "cooling" category) are sold on their own listing page, not in a build.
const BUILD_CATEGORIES = [
  'cpu', 'motherboard', 'gpu', 'ram', 'storage', 'psu', 'case', 'air-cooler', 'liquid-cooler',
] as const satisfies readonly ProductCategorySlug[];

const PAGE_SIZE = 12;

// Offline fallback socket match: spacing/case differences ("LGA 1700" vs "LGA1700") don't count,
// and a part with no socket on file (e.g. a case fan) isn't filtered out.
const normSocket = (socket: string) => socket.toUpperCase().replace(/[\s-]/g, '');
// A cooler lists every socket it fits ("LGA1700, AM5"); it matches when any one of them does.
const sameSocket = (a: string, b: string) => {
  const list = (s: string) => s.split(/[,\n]/).map(normSocket).filter(Boolean);
  const as = list(a);
  const bs = list(b);
  return !as.length || !bs.length || as.some((x) => bs.includes(x));
};

// An LGA1700 cooler fits LGA1851 too: same mounting holes.
const coolerFits = (coolerSockets: string, cpuSocket: string) =>
  sameSocket(coolerSockets, cpuSocket) || (normSocket(cpuSocket) === 'LGA1851' && sameSocket(coolerSockets, 'LGA1700'));

// Wait before each automatic new try of a check that failed; the last one repeats.
const RETRY_DELAYS = [5_000, 15_000, 30_000, 60_000];

// Options that fit first, ones that don't last; the shop's own order is kept within each group.
const COMPATIBILITY_ORDER: Record<OptionCompatibilityStatus, number> = {
  compatible: 0, unchecked: 1, warning: 2, unmapped: 3, incompatible: 4,
};

export function BuildCategoryPage() {
  const dispatch = useAppDispatch();
  // All 8 part lists are fetched in parallel (Promise.all) the first time the page opens.
  const { catalogs, status: catalogStatus, error: catalogError, reload: reloadCatalogs } = useCatalogs(BUILD_CATEGORIES);
  const [activeStep, setActiveStep] = useState<StepId>('cpu');
  const [showCartPreview, setShowCartPreview] = useState(false);
  // "ยืนยันการสั่งซื้อ" in the popup: adding to the cart → loading overlay; failure → message in the popup.
  // idle → loading (overlay up, at least 1.5s and until the cart has the parts) → leaving (overlay fades out,
  // then we go to the cart). The popup stays locked in both loading and leaving.
  const [cartPhase, setCartPhase] = useState<'idle' | 'loading' | 'leaving'>('idle');
  const [addToCartError, setAddToCartError] = useState<string | null>(null);
  const addingToCartRef = useRef(false); // blocks a second click before the re-render lands
  const navigate = useNavigate();
  const store = useStore<RootState>();
  const requireLogin = useRequireLogin();
  const [pageState, setPageState] = useState<{ step: StepId; page: number }>({ step: 'cpu', page: 1 });
  const sectionRef = useRef<HTMLElement>(null);
  const optionsRef = useRef<HTMLDivElement>(null);
  // "Added to / removed from <category>" notice. Only the category is shown; a new id restarts it, replacing the old one.
  const [toast, setToast] = useState<{ id: number; kind: 'added' | 'removed'; step: StepId; dropped: StepId[] } | null>(null);
  const dismissToast = useCallback(() => setToast(null), []);
  const toastCount = useRef(0);
  const notify = (kind: 'added' | 'removed', step: StepId, dropped: StepId[] = []) => {
    toastCount.current += 1;
    setToast({ id: toastCount.current, kind, step, dropped });
  };
  // Search / dropdown filters / sort of the step being browsed. Tagged with its step, so moving to another
  // category starts clean (empty search, no filters) without needing an effect to reset it.
  const [browseState, setBrowseState] = useState<{ step: StepId; state: BrowseState }>({ step: 'cpu', state: emptyBrowseState });
  const browse = browseState.step === activeStep ? browseState.state : emptyBrowseState;

  const [selectedCpu, setSelectedCpu] = useState<CpuProduct | null>(null);
  const [selectedMotherboard, setSelectedMotherboard] = useState<MotherboardProduct | null>(null);
  const [selectedGpu, setSelectedGpu] = useState<GpuProduct | null>(null);
  const [selectedRam, setSelectedRam] = useState<RamProduct | null>(null);
  const [selectedStorage, setSelectedStorage] = useState<StorageProduct | null>(null);
  const [selectedPsu, setSelectedPsu] = useState<PsuProduct | null>(null);
  const [selectedCase, setSelectedCase] = useState<CaseProduct | null>(null);
  const [selectedCooling, setSelectedCooling] = useState<CoolingProduct | null>(null);

  /** Returns the parts taken out because the new CPU can't use them. */
  const handleSelectCpu = (product: CpuProduct): StepId[] => {
    setSelectedCpu(product);
    // Picking a new CPU can make the current motherboard/cooler socket-incompatible —
    // drop them right here rather than leaving a stale, invalid pick in the summary.
    const dropped: StepId[] = [];
    if (selectedMotherboard && !sameSocket(selectedMotherboard.socket, product.socket)) {
      setSelectedMotherboard(null);
      dropped.push('motherboard');
    }
    if (selectedCooling && !coolerFits(selectedCooling.socket, product.socket)) {
      setSelectedCooling(null);
      dropped.push('cooling');
    }
    return dropped;
  };

  // Compatible motherboards/coolers are derived from the chosen CPU's socket — pure
  // derived data, so useMemo (not useEffect) is the right tool.
  const compatibleMotherboards = useMemo(
    () =>
      selectedCpu ? catalogs.motherboard.filter((m) => sameSocket(m.socket, selectedCpu.socket)) : catalogs.motherboard,
    [selectedCpu, catalogs.motherboard],
  );
  const coolers = useMemo(
    () => [...catalogs['air-cooler'], ...catalogs['liquid-cooler']],
    [catalogs],
  );
  const airCoolerIds = useMemo(() => new Set(catalogs['air-cooler'].map((c) => c.id)), [catalogs]);
  const coolerSlug = (id: string) => (airCoolerIds.has(id) ? 'air-cooler' : 'liquid-cooler');
  const compatibleCoolers = useMemo(
    () => (selectedCpu ? coolers.filter((c) => coolerFits(c.socket, selectedCpu.socket)) : coolers),
    [selectedCpu, coolers],
  );

  // ---- compatibility (Backend-web rules over the shop's spec data) ----
  // Re-checked whenever a pick or the browsed step changes. null = check unavailable
  // (mock mode, backend down): the builder then falls back to the socket filter above.
  const selectedIds = useMemo(
    () => ({
      cpu: selectedCpu?.id, motherboard: selectedMotherboard?.id, gpu: selectedGpu?.id, ram: selectedRam?.id,
      storage: selectedStorage?.id, psu: selectedPsu?.id, case: selectedCase?.id, cooling: selectedCooling?.id,
    }),
    [selectedCpu, selectedMotherboard, selectedGpu, selectedRam, selectedStorage, selectedPsu, selectedCase, selectedCooling],
  );
  // Put back the build from before a reload or a visit to a product page, once the part lists are here.
  const [restored, setRestored] = useState(false);
  if (!restored && catalogStatus === 'succeeded') {
    setRestored(true);
    const saved = loadBuild();
    const find = <T extends { id: string }>(list: T[], id: string | undefined) => list.find((p) => p.id === id) ?? null;
    setSelectedCpu((prev) => prev ?? find(catalogs.cpu, saved.cpu));
    setSelectedMotherboard((prev) => prev ?? find(catalogs.motherboard, saved.motherboard));
    setSelectedGpu((prev) => prev ?? find(catalogs.gpu, saved.gpu));
    setSelectedRam((prev) => prev ?? find(catalogs.ram, saved.ram));
    setSelectedStorage((prev) => prev ?? find(catalogs.storage, saved.storage));
    setSelectedPsu((prev) => prev ?? find(catalogs.psu, saved.psu));
    setSelectedCase((prev) => prev ?? find(catalogs.case, saved.case));
    setSelectedCooling((prev) => prev ?? find(coolers, saved.cooling));
  }
  useEffect(() => {
    if (restored) saveBuild(selectedIds);
  }, [restored, selectedIds]);

  const [compatibility, setCompatibility] = useState<BuildCompatibility | null>(null);
  const [compatibilityLoading, setCompatibilityLoading] = useState(false);
  // The check didn't answer: says so on the page, tries again by itself, and holds back the order until it has.
  const [compatibilityFailed, setCompatibilityFailed] = useState(false);
  const [checkRun, setCheckRun] = useState(0);
  const failuresRef = useRef(0);
  const retryCheck = useCallback(() => setCheckRun((run) => run + 1), []);
  useEffect(() => {
    let cancelled = false;
    let retryTimer: number | undefined;
    setCompatibilityLoading(true);
    const timer = window.setTimeout(() => {
      const picked = Object.fromEntries(Object.entries(selectedIds).filter(([, id]) => id)) as Partial<Record<StepId, string>>;
      runCompatibilityCheck(picked, activeStep).then(({ result, failed }) => {
        if (cancelled) return;
        setCompatibility(result);
        setCompatibilityFailed(failed);
        setCompatibilityLoading(false);
        failuresRef.current = failed ? failuresRef.current + 1 : 0;
        if (failed) retryTimer = window.setTimeout(retryCheck, RETRY_DELAYS[Math.min(failuresRef.current, RETRY_DELAYS.length) - 1]);
      });
    }, 200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.clearTimeout(retryTimer);
    };
  }, [selectedIds, activeStep, checkRun, retryCheck]);

  // Verdicts only apply to the step they were computed for (a response can lag a step change).
  const aiOptions = compatibility && compatibility.category === activeStep ? compatibility.options : null;
  const aiOrder = <T extends { id: string }>(list: T[]) =>
    [...list].sort(
      (a, b) =>
        COMPATIBILITY_ORDER[aiOptions?.[a.id]?.status ?? 'unmapped'] - COMPATIBILITY_ORDER[aiOptions?.[b.id]?.status ?? 'unmapped'],
    );
  // ---- "ปรึกษา AI" (BuildAdvisorChat) ----
  // Once the customer accepts the advisor's picks, each step shows only the picked parts that also
  // fit what is already selected (the rule verdicts above). A step the advisor skipped (not needed for
  // that use) shows nothing; a step with no picks at all isn't narrowed.
  const [advisorFilter, setAdvisorFilter] = useState<AdvisorProposal | null>(null);
  const advisorIds = advisorFilter?.picks[activeStep] ?? [];
  const advisorSkips = advisorFilter?.skip?.includes(activeStep) ?? false;
  const advisorNarrows = advisorSkips || advisorIds.length > 0;
  const narrowToAdvisor = <T extends { id: string }>(list: T[]) =>
    advisorNarrows ? list.filter((p) => advisorIds.includes(p.id) && aiOptions?.[p.id]?.status !== 'incompatible') : list;
  const pickedIds = Object.fromEntries(Object.entries(selectedIds).filter(([, id]) => id)) as Partial<Record<StepId, string>>;

  // With the backend check available every option is listed and marked; otherwise the socket filter applies.
  const optionsFor = <T extends { id: string }>(all: T[], fallback: T[]) => narrowToAdvisor(aiOptions ? aiOrder(all) : fallback);

  // No verdict yet for the step being browsed (a pick just changed, or the check is still running): nothing can be
  // added until it's known, rather than letting a part through by default.
  const compatibilityPending = compatibilityLoading || (compatibility !== null && compatibility.category !== activeStep);
  // The one gate for adding a part — used by the "+" button AND re-checked in the handler, so an "ใช้ร่วมกันไม่ได้"
  // part can't get in any other way. Reuses the existing verdicts; no rules of its own.
  const canPick = (step: StepId, id: string) => {
    if (compatibilityPending) return false;
    if (aiOptions) return aiOptions[id]?.status !== 'incompatible';
    // Check unavailable (mock mode / backend down): the same socket filter the lists already fall back to.
    if (step === 'motherboard') return compatibleMotherboards.some((m) => m.id === id);
    if (step === 'cooling') return compatibleCoolers.some((c) => c.id === id);
    return true;
  };
  const pick = (step: StepId, id: string, apply: () => StepId[] | void) => {
    if (!canPick(step, id)) return;
    notify('added', step, apply() ?? []);
  };
  const cannotAdd = ({ id }: { id: string }) => aiOptions?.[id]?.status === 'incompatible';

  const totalPrice =
    (selectedCpu?.price ?? 0) +
    (selectedMotherboard?.price ?? 0) +
    (selectedGpu?.price ?? 0) +
    (selectedRam?.price ?? 0) +
    (selectedStorage?.price ?? 0) +
    (selectedPsu?.price ?? 0) +
    (selectedCase?.price ?? 0) +
    (selectedCooling?.price ?? 0);

  const filledSteps = new Set<string>(
    (
      [
        selectedCpu && 'cpu',
        selectedMotherboard && 'motherboard',
        selectedGpu && 'gpu',
        selectedRam && 'ram',
        selectedStorage && 'storage',
        selectedPsu && 'psu',
        selectedCase && 'case',
        selectedCooling && 'cooling',
      ] as const
    ).filter((value): value is StepId => Boolean(value)),
  );

  const hasSelection = filledSteps.size > 0;

  const summaryRowsBase: BuildSummaryRow[] = [
    { id: 'cpu', label: 'ซีพียู', icon: BsCpu, required: true, selectedName: selectedCpu?.name ?? null, imageUrl: selectedCpu?.imageUrl, href: selectedCpu ? '/product/' + 'cpu' + '/' + selectedCpu.id : undefined, price: selectedCpu?.price ?? 0 },
    { id: 'motherboard', label: 'เมนบอร์ด', icon: BsMotherboard, required: true, selectedName: selectedMotherboard?.name ?? null, imageUrl: selectedMotherboard?.imageUrl, href: selectedMotherboard ? '/product/' + 'motherboard' + '/' + selectedMotherboard.id : undefined, price: selectedMotherboard?.price ?? 0 },
    { id: 'gpu', label: 'การ์ดจอ', icon: BsGpuCard, required: false, selectedName: selectedGpu?.name ?? null, imageUrl: selectedGpu?.imageUrl, href: selectedGpu ? '/product/' + 'gpu' + '/' + selectedGpu.id : undefined, price: selectedGpu?.price ?? 0 },
    { id: 'ram', label: 'แรม', icon: BsMemory, required: true, selectedName: selectedRam?.name ?? null, imageUrl: selectedRam?.imageUrl, href: selectedRam ? '/product/' + 'ram' + '/' + selectedRam.id : undefined, price: selectedRam?.price ?? 0 },
    { id: 'storage', label: 'สตอเรจ', icon: BsHdd, required: true, selectedName: selectedStorage?.name ?? null, imageUrl: selectedStorage?.imageUrl, href: selectedStorage ? '/product/' + 'storage' + '/' + selectedStorage.id : undefined, price: selectedStorage?.price ?? 0 },
    { id: 'psu', label: 'พาวเวอร์ซัพพลาย', icon: BsPlug, required: true, selectedName: selectedPsu?.name ?? null, imageUrl: selectedPsu?.imageUrl, href: selectedPsu ? '/product/' + 'psu' + '/' + selectedPsu.id : undefined, price: selectedPsu?.price ?? 0 },
    { id: 'case', label: 'เคส', icon: PiComputerTower, required: true, selectedName: selectedCase?.name ?? null, imageUrl: selectedCase?.imageUrl, href: selectedCase ? '/product/' + 'case' + '/' + selectedCase.id : undefined, price: selectedCase?.price ?? 0 },
    { id: 'cooling', label: 'ซิงค์ลม / ชุดน้ำ', icon: BsSnow2, required: false, selectedName: selectedCooling?.name ?? null, imageUrl: selectedCooling?.imageUrl, href: selectedCooling ? '/product/' + coolerSlug(selectedCooling.id) + '/' + selectedCooling.id : undefined, price: selectedCooling?.price ?? 0 },
  ];

  const summaryRows = summaryRowsBase.map((row) => ({ ...row, active: row.id === activeStep }));

  const handleReset = () => {
    setSelectedCpu(null);
    setSelectedMotherboard(null);
    setSelectedGpu(null);
    setSelectedRam(null);
    setSelectedStorage(null);
    setSelectedPsu(null);
    setSelectedCase(null);
    setSelectedCooling(null);
  };

  const handleRemoveStep = (id: string) => {
    const clear: Record<string, () => void> = {
      cpu: () => setSelectedCpu(null),
      motherboard: () => setSelectedMotherboard(null),
      gpu: () => setSelectedGpu(null),
      ram: () => setSelectedRam(null),
      storage: () => setSelectedStorage(null),
      psu: () => setSelectedPsu(null),
      case: () => setSelectedCase(null),
      cooling: () => setSelectedCooling(null),
    };
    clear[id]?.();
    notify('removed', id as StepId);
  };

  const cartPreviewItems: BuildCartPreviewItem[] = useMemo(() => {
    const items: BuildCartPreviewItem[] = [];
    if (selectedCpu) {
      items.push({
        categoryId: 'cpu',
        categoryLabel: 'CPU',
        productId: selectedCpu.id,
        icon: BsCpu,
        name: selectedCpu.name,
        brand: selectedCpu.brand,
        specLine: joinFilled(' · ', `${selectedCpu.cores}C/${selectedCpu.threads}T`, selectedCpu.clock, selectedCpu.socket),
        image: selectedCpu.imageUrl,
        unitPrice: selectedCpu.price,
      });
    }
    if (selectedMotherboard) {
      items.push({
        categoryId: 'motherboard',
        categoryLabel: 'Mainboard',
        productId: selectedMotherboard.id,
        icon: BsMotherboard,
        name: selectedMotherboard.name,
        brand: selectedMotherboard.brand,
        specLine: joinFilled(' · ', selectedMotherboard.chipset, selectedMotherboard.socket, selectedMotherboard.formFactor),
        image: selectedMotherboard.imageUrl,
        unitPrice: selectedMotherboard.price,
      });
    }
    if (selectedGpu) {
      items.push({
        categoryId: 'gpu',
        categoryLabel: 'VGA',
        productId: selectedGpu.id,
        icon: BsGpuCard,
        name: selectedGpu.name,
        brand: selectedGpu.brand,
        specLine: joinFilled(' · ', selectedGpu.memorySize, selectedGpu.boostClock, selectedGpu.model),
        image: selectedGpu.imageUrl,
        unitPrice: selectedGpu.price,
      });
    }
    if (selectedRam) {
      items.push({
        categoryId: 'ram',
        categoryLabel: 'RAM',
        productId: selectedRam.id,
        icon: BsMemory,
        name: selectedRam.name,
        brand: selectedRam.brand,
        specLine: joinFilled(' · ', selectedRam.capacity, selectedRam.memoryType, selectedRam.speed),
        image: selectedRam.imageUrl,
        unitPrice: selectedRam.price,
      });
    }
    if (selectedStorage) {
      items.push({
        categoryId: 'storage',
        categoryLabel: 'SSD',
        productId: selectedStorage.id,
        icon: BsHdd,
        name: selectedStorage.name,
        brand: selectedStorage.brand,
        specLine: joinFilled(' · ', selectedStorage.capacity, selectedStorage.type, selectedStorage.readSpeed),
        image: selectedStorage.imageUrl,
        unitPrice: selectedStorage.price,
      });
    }
    if (selectedPsu) {
      items.push({
        categoryId: 'psu',
        categoryLabel: 'Power Supply',
        productId: selectedPsu.id,
        icon: BsPlug,
        name: selectedPsu.name,
        brand: selectedPsu.brand,
        specLine: joinFilled(' · ', selectedPsu.wattage, selectedPsu.certification, selectedPsu.modular),
        image: selectedPsu.imageUrl,
        unitPrice: selectedPsu.price,
      });
    }
    if (selectedCase) {
      items.push({
        categoryId: 'case',
        categoryLabel: 'Case',
        productId: selectedCase.id,
        icon: PiComputerTower,
        name: selectedCase.name,
        brand: selectedCase.brand,
        specLine: joinFilled(' · ', selectedCase.formFactor, selectedCase.sidePanel),
        image: selectedCase.imageUrl,
        unitPrice: selectedCase.price,
      });
    }
    if (selectedCooling) {
      items.push({
        categoryId: 'cooling',
        categoryLabel: 'CPU Cooler',
        productId: selectedCooling.id,
        icon: BsSnow2,
        name: selectedCooling.name,
        brand: selectedCooling.brand,
        specLine: joinFilled(' · ', selectedCooling.type, selectedCooling.fanSize, selectedCooling.socket),
        image: selectedCooling.imageUrl,
        unitPrice: selectedCooling.price,
      });
    }
    return items;
  }, [
    selectedCpu,
    selectedMotherboard,
    selectedGpu,
    selectedRam,
    selectedStorage,
    selectedPsu,
    selectedCase,
    selectedCooling,
  ]);

  const handleConfirmCartPreview = async () => {
    if (addingToCartRef.current) return;
    // Signed out: nothing is added and no loading starts. The popup closes so the login dialog can be used
    // (the popup is modal); the picks stay, so after signing in "สร้างชุดสเปคคอม" opens it again as it was.
    if (!requireLogin()) {
      setShowCartPreview(false);
      return;
    }
    addingToCartRef.current = true;
    dismissToast(); // the add/remove notice (z-60) would otherwise sit on top of the overlay
    setAddToCartError(null);
    setCartPhase('loading');
    const categoryMap: Record<StepId, CategoryIconKey> = {
      cpu: 'cpu',
      motherboard: 'motherboard',
      gpu: 'gpu',
      ram: 'ram',
      storage: 'storage',
      psu: 'psu',
      case: 'case',
      cooling: 'cooling',
    };
    const addPartsToCart = async () => {
      // Let the overlay paint before the work starts (waits for the browser's next frames, not a fixed delay).
      await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      if (cartPreviewItems.length === 0) throw new Error('no items');
      const quantityOf = (id: string) => store.getState().cart.items.find((line) => line.product.id === id)?.quantity ?? 0;
      // TODO(backend): the cart only lives in Redux today. When a server cart API exists, await it here
      // (Promise.all over the items) and only continue once it has answered.
      cartPreviewItems.forEach((item) => {
        dispatch(
          addToCart({
            id: item.productId,
            name: item.name,
            slug: item.productId,
            price: item.unitPrice,
            category: categoryMap[item.categoryId],
            brand: item.brand,
            imageUrl: item.image,
            shortSpec: item.specLine,
          }),
        );
      });
      // Go to the cart only if every part really is in it (a line already at the shop's last unit stays as it is).
      const allAdded = cartPreviewItems.every((item) => quantityOf(item.productId) > 0);
      if (!allAdded) throw new Error('cart not updated');
    };
    try {
      await atLeast(addPartsToCart(), 1500);
      setCartPhase('leaving'); // the overlay fades out; onHidden then opens the cart
    } catch {
      addingToCartRef.current = false;
      setCartPhase('idle');
      setAddToCartError('เพิ่มสินค้าลงตะกร้าไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
    }
  };

  const renderStepOptions = () => {
    switch (activeStep) {
      case 'cpu':
        return browseStep('cpu', optionsFor(catalogs.cpu, catalogs.cpu), browse, cannotAdd).map((p) => (
          <BuildOptionCard
            key={p.id}
            icon={BsCpu}
            href={`/product/${'cpu'}/${p.id}`}
            selected={selectedCpu?.id === p.id}
            onSelect={() => pick('cpu', p.id, () => handleSelectCpu(p))}
            checking={compatibilityPending}
            compatibility={aiOptions?.[p.id]}
            onRemove={() => { setSelectedCpu(null); notify('removed', 'cpu'); }}
            item={{
              id: p.id,
              name: p.name,
              price: p.price,
              badge: p.badge,
              inStock: p.inStock,
              imageUrl: p.imageUrl,
            }}
          />
        ));
      case 'motherboard':
        return browseStep('motherboard', optionsFor(catalogs.motherboard, compatibleMotherboards), browse, cannotAdd).map((p) => (
          <BuildOptionCard
            key={p.id}
            icon={BsMotherboard}
            href={`/product/${'motherboard'}/${p.id}`}
            selected={selectedMotherboard?.id === p.id}
            onSelect={() => pick('motherboard', p.id, () => setSelectedMotherboard(p))}
            checking={compatibilityPending}
            compatibility={aiOptions?.[p.id]}
            onRemove={() => { setSelectedMotherboard(null); notify('removed', 'motherboard'); }}
            item={{
              id: p.id,
              name: p.name,
              price: p.price,
              badge: p.badge,
              inStock: p.inStock,
              imageUrl: p.imageUrl,
            }}
          />
        ));
      case 'gpu':
        return browseStep('gpu', optionsFor(catalogs.gpu, catalogs.gpu), browse, cannotAdd).map((p) => (
          <BuildOptionCard
            key={p.id}
            icon={BsGpuCard}
            href={`/product/${'gpu'}/${p.id}`}
            selected={selectedGpu?.id === p.id}
            onSelect={() => pick('gpu', p.id, () => setSelectedGpu(p))}
            checking={compatibilityPending}
            compatibility={aiOptions?.[p.id]}
            onRemove={() => { setSelectedGpu(null); notify('removed', 'gpu'); }}
            item={{
              id: p.id,
              name: p.name,
              price: p.price,
              badge: p.badge,
              inStock: p.inStock,
              imageUrl: p.imageUrl,
            }}
          />
        ));
      case 'ram':
        return browseStep('ram', optionsFor(catalogs.ram, catalogs.ram), browse, cannotAdd).map((p) => (
          <BuildOptionCard
            key={p.id}
            icon={BsMemory}
            href={`/product/${'ram'}/${p.id}`}
            selected={selectedRam?.id === p.id}
            onSelect={() => pick('ram', p.id, () => setSelectedRam(p))}
            checking={compatibilityPending}
            compatibility={aiOptions?.[p.id]}
            onRemove={() => { setSelectedRam(null); notify('removed', 'ram'); }}
            item={{
              id: p.id,
              name: p.name,
              price: p.price,
              badge: p.badge,
              inStock: p.inStock,
              imageUrl: p.imageUrl,
            }}
          />
        ));
      case 'storage':
        return browseStep('storage', optionsFor(catalogs.storage, catalogs.storage), browse, cannotAdd).map((p) => (
          <BuildOptionCard
            key={p.id}
            icon={BsHdd}
            href={`/product/${'storage'}/${p.id}`}
            selected={selectedStorage?.id === p.id}
            onSelect={() => pick('storage', p.id, () => setSelectedStorage(p))}
            checking={compatibilityPending}
            compatibility={aiOptions?.[p.id]}
            onRemove={() => { setSelectedStorage(null); notify('removed', 'storage'); }}
            item={{
              id: p.id,
              name: p.name,
              price: p.price,
              badge: p.badge,
              inStock: p.inStock,
              imageUrl: p.imageUrl,
            }}
          />
        ));
      case 'psu':
        return browseStep('psu', optionsFor(catalogs.psu, catalogs.psu), browse, cannotAdd).map((p) => (
          <BuildOptionCard
            key={p.id}
            icon={BsPlug}
            href={`/product/${'psu'}/${p.id}`}
            selected={selectedPsu?.id === p.id}
            onSelect={() => pick('psu', p.id, () => setSelectedPsu(p))}
            checking={compatibilityPending}
            compatibility={aiOptions?.[p.id]}
            onRemove={() => { setSelectedPsu(null); notify('removed', 'psu'); }}
            item={{
              id: p.id,
              name: p.name,
              price: p.price,
              badge: p.badge,
              inStock: p.inStock,
              imageUrl: p.imageUrl,
            }}
          />
        ));
      case 'case':
        return browseStep('case', optionsFor(catalogs.case, catalogs.case), browse, cannotAdd).map((p) => (
          <BuildOptionCard
            key={p.id}
            icon={PiComputerTower}
            href={`/product/${'case'}/${p.id}`}
            selected={selectedCase?.id === p.id}
            onSelect={() => pick('case', p.id, () => setSelectedCase(p))}
            checking={compatibilityPending}
            compatibility={aiOptions?.[p.id]}
            onRemove={() => { setSelectedCase(null); notify('removed', 'case'); }}
            item={{
              id: p.id,
              name: p.name,
              price: p.price,
              badge: p.badge,
              inStock: p.inStock,
              imageUrl: p.imageUrl,
            }}
          />
        ));
      case 'cooling':
        return browseStep('cooling', optionsFor(coolers, compatibleCoolers), browse, cannotAdd).map((p) => (
          <BuildOptionCard
            key={p.id}
            icon={BsSnow2}
            href={`/product/${coolerSlug(p.id)}/${p.id}`}
            selected={selectedCooling?.id === p.id}
            onSelect={() => pick('cooling', p.id, () => setSelectedCooling(p))}
            checking={compatibilityPending}
            compatibility={aiOptions?.[p.id]}
            onRemove={() => { setSelectedCooling(null); notify('removed', 'cooling'); }}
            item={{
              id: p.id,
              name: p.name,
              price: p.price,
              badge: p.badge,
              inStock: p.inStock,
              imageUrl: p.imageUrl,
            }}
          />
        ));
      default:
        return null;
    }
  };

  // Same 12-per-page pagination as the category pages. The page number is stored together with
  // the step it belongs to, so switching category starts back at page 1.
  const stepOptions = renderStepOptions() ?? [];
  const totalPages = Math.max(1, Math.ceil(stepOptions.length / PAGE_SIZE));
  const currentPage = Math.min(pageState.step === activeStep ? pageState.page : 1, totalPages);
  const pageOptions = stepOptions.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const sourceByStep = {
    cpu: catalogs.cpu, motherboard: catalogs.motherboard, gpu: catalogs.gpu, ram: catalogs.ram,
    storage: catalogs.storage, psu: catalogs.psu, case: catalogs.case, cooling: coolers,
  };
  // Dropdown choices come from the whole category (not just what survived the other filters), so they stay stable.
  // Every part of this category clashes with what is picked: the way on is to change a pick, so say which.
  const nothingFits = Boolean(aiOptions) && !compatibilityPending && hasSelection
    && sourceByStep[activeStep].length > 0 && sourceByStep[activeStep].every((p) => aiOptions?.[p.id]?.status === 'incompatible');
  const someBlocked = Boolean(aiOptions) && Object.values(aiOptions ?? {}).some((option) => option.status === 'incompatible');
  const verdict: BuildVerdict = compatibilityLoading
    ? { state: 'checking' }
    : compatibilityFailed
      ? { state: 'failed' }
      : compatibility
        ? { state: 'done', build: compatibility.build }
        : { state: 'off' };
  const filterFields = filterOptionsFor(activeStep, sourceByStep[activeStep] as never[]).map((field) => ({
    ...field,
    value: browse.filters[field.key] ?? '',
  }));
  const updateBrowse = (next: BrowseState) => {
    setBrowseState({ step: activeStep, state: next });
    setPageState({ step: activeStep, page: 1 });
  };

  const handlePageChange = (next: number) => {
    setPageState({ step: activeStep, page: next });
    (window.matchMedia('(min-width: 1024px)').matches ? sectionRef : optionsRef).current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <>
      <BuildHeroBanner />

      <section ref={sectionRef} className="scroll-mt-20 bg-slate-50 pb-16 pt-8">
        <Container>
          <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
            <BuildSummarySidebar
              rows={summaryRows}
              totalPrice={totalPrice}
              hasSelection={hasSelection}
              onEditStep={(id) => {
                setActiveStep(id as StepId);
                setBrowseState({ step: id as StepId, state: emptyBrowseState });
                // On a phone the parts are far below the summary — go there, or the tap seems to do nothing.
                if (!window.matchMedia('(min-width: 1024px)').matches) optionsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              onRemoveStep={handleRemoveStep}
              onAddAllToCart={() => { dismissToast(); setShowCartPreview(true); }}
              onReset={handleReset}
              compatibility={compatibility?.build ?? null}
              compatibilityLoading={compatibilityLoading}
            />

            <div className="min-w-0 flex-1">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
                <p className="text-sm text-slate-600">ไม่แน่ใจว่าควรเลือกอะไร? ให้ AI ช่วยคัดชิ้นส่วน หรือส่งให้แอดมินจัดสเปคและคิดราคาให้</p>
                <div className="flex flex-wrap gap-2">
                  <AdminHelpButton
                    type="build"
                    parts={summaryRows.flatMap((row) => {
                      const productId = pickedIds[row.id as StepId];
                      return productId && row.selectedName ? [{ slot: row.id, productId, name: row.selectedName }] : [];
                    })}
                  />
                  <BuildAdvisorChat
                    selected={pickedIds}
                    onApply={(proposal) => {
                      setAdvisorFilter(proposal);
                      setPageState({ step: activeStep, page: 1 });
                    }}
                  />
                </div>
              </div>

              <div ref={optionsRef} className="scroll-mt-20" />
              {catalogStatus === 'succeeded' && (
                <div className="mb-5">
                  <BuildSearchFilter
                    title={buildStepTitles[activeStep]}
                    count={stepOptions.length}
                    query={browse.query}
                    onQueryChange={(query) => updateBrowse({ ...browse, query })}
                    filters={filterFields}
                    onFilterChange={(key, value) => updateBrowse({ ...browse, filters: { ...browse.filters, [key]: value } })}
                    sort={browse.sort}
                    onSortChange={(sort: BuildSort) => updateBrowse({ ...browse, sort })}
                    canClear={hasActiveBrowse(browse)}
                    onClear={() => updateBrowse({ ...emptyBrowseState, sort: browse.sort })}
                  />
                </div>
              )}

              <div>
                {advisorFilter && (
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand/30 bg-brand/5 px-3.5 py-2.5 text-sm">
                    <span className="text-ink">
                      {advisorSkips ? (
                        <>งาน <strong>{advisorFilter.usage}</strong> ไม่จำเป็นต้องใช้{buildStepTitles[activeStep]} ข้ามขั้นนี้ได้เลย</>
                      ) : advisorNarrows ? (
                        stepOptions.length > 0 ? (
                          <>
                            แสดงเฉพาะรุ่นที่ AI คัดสำหรับ <strong>{advisorFilter.usage}</strong>
                            {advisorFilter.budget ? <> งบ {advisorFilter.budget.toLocaleString('th-TH')} บาท</> : null}
                            {hasSelection && ' และใช้ร่วมกับชิ้นที่เลือกได้'}
                          </>
                        ) : (
                          <>ไม่มีรุ่นที่ AI คัดสำหรับ <strong>{advisorFilter.usage}</strong> ที่ตรงกับตัวกรองหรือใช้ร่วมกับชิ้นที่เลือกได้</>
                        )
                      ) : (
                        <>AI ไม่ได้คัดหมวดนี้สำหรับ <strong>{advisorFilter.usage}</strong> แสดงทุกรุ่น</>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => setAdvisorFilter(null)}
                      className="text-xs font-semibold text-brand hover:underline"
                    >
                      แสดงสินค้าทั้งหมด
                    </button>
                  </div>
                )}

                {compatibilityFailed && (
                  <div role="alert" className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-800">
                    <span>ตรวจความเข้ากันได้ไม่ได้ชั่วคราว รายการด้านล่างยังไม่ได้กรองตามชิ้นที่เลือก</span>
                    <button type="button" onClick={retryCheck} disabled={compatibilityLoading} className="font-semibold underline underline-offset-2 disabled:no-underline disabled:opacity-60">
                      {compatibilityLoading ? 'กำลังตรวจ...' : 'ตรวจอีกครั้ง'}
                    </button>
                  </div>
                )}

                {nothingFits && (
                  <div role="status" className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
                    ไม่มี{buildStepTitles[activeStep]}ที่ใช้กับชิ้นที่เลือกไว้ได้ ลองเปลี่ยนหรือเอาชิ้นที่ขัดกันออกก่อน (ดูเหตุผลใต้สินค้าแต่ละรุ่น)
                  </div>
                )}

                {aiOptions ? (
                  hasSelection && (
                    <div className="mb-3 flex justify-end">
                      <span className="text-xs text-slate-400">
                        {compatibilityLoading ? 'กำลังตรวจความเข้ากันได้...' : someBlocked && !nothingFits
                            ? 'รุ่นที่ใช้ร่วมกันไม่ได้อยู่ท้ายรายการ ถ้าจะเลือก ต้องเอาชิ้นที่ขัดกันออกก่อน'
                            : 'ตรวจความเข้ากันได้กับชิ้นที่เลือกแล้วจากข้อมูลสเปก'}
                      </span>
                    </div>
                  )
                ) : (
                  (activeStep === 'motherboard' || activeStep === 'cooling') && selectedCpu && (
                    <div className="mb-3 flex justify-end">
                      <span className="text-xs text-slate-400">กรองให้ตรง socket: {selectedCpu.socket}</span>
                    </div>
                  )
                )}

                {catalogStatus === 'failed' ? (
                  <ErrorState message={catalogError} onRetry={reloadCatalogs} />
                ) : catalogStatus !== 'succeeded' ? (
                  <ProductGridSkeleton />
                ) : stepOptions.length === 0 && !advisorFilter ? (
                  <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-white px-4 py-14 text-center">
                    <p className="text-sm text-slate-500">
                      {browse.query.trim() ? <>ไม่พบ{buildStepTitles[activeStep]}ที่ตรงกับ “{browse.query.trim()}”</> : <>ไม่พบ{buildStepTitles[activeStep]}ที่ตรงกับตัวกรอง</>}
                    </p>
                    {hasActiveBrowse(browse) && (
                      <button type="button" onClick={() => updateBrowse({ ...emptyBrowseState, sort: browse.sort })} className="text-sm font-semibold text-brand hover:underline">
                        ล้างคำค้นและตัวกรอง
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">{pageOptions}</div>
                )}

                {catalogStatus === 'succeeded' && (
                  <ProductPagination
                    currentPage={currentPage}
                    totalPages={totalPages}
                    pageSize={PAGE_SIZE}
                    totalItems={stepOptions.length}
                    onPageChange={handlePageChange}
                  />
                )}
              </div>
            </div>
          </div>
        </Container>
      </section>


      {toast && (
        <Toast
          key={toast.id}
          variant="dark"
          tone={toast.kind === 'added' ? 'success' : 'danger'}
          message={
            <>
              {toast.kind === 'added' ? 'เพิ่มสินค้าในหมวดหมู่ ' : 'ลบสินค้าในหมวดหมู่ '}
              <strong className="font-bold">{buildStepTitles[toast.step]}</strong> แล้ว
              {toast.dropped.length > 0 && <> และเอา{toast.dropped.map((step) => buildStepTitles[step]).join(' กับ ')}ออก เพราะใส่กับซีพียูนี้ไม่ได้</>}
            </>
          }
          onDismiss={dismissToast}
        />
      )}

      {showCartPreview && (
        <BuildCartPreviewModal
          items={cartPreviewItems}
          onClose={() => { setShowCartPreview(false); setAddToCartError(null); }}
          onConfirm={handleConfirmCartPreview}
          busy={cartPhase !== 'idle'}
          error={addToCartError}
          verdict={verdict}
          onRetryCheck={retryCheck}
          missing={summaryRows.filter((row) => row.required && !row.selectedName).map((row) => row.label)}
        />
      )}
      <LoadingOverlay
        open={cartPhase === 'loading'}
        label="กำลังโหลดสเปค..."
        onHidden={() => { if (cartPhase === 'leaving') navigate('/cart'); }}
      />
    </>
  );
}
