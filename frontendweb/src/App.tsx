import { Suspense } from 'react';
import { Provider } from 'react-redux';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { store } from './app/store';
import { Layout } from './components/layout/Layout';
import { HomePage } from './pages/home/HomePage';
import { NotFoundPage } from './pages/not-found/NotFoundPage';
import { CategoryListingPage } from './components/category/CategoryListingPage';
import { RequireLogin } from './components/auth/RequireLogin';
import { SupportChat } from './components/chat/SupportChat';
import { lazyPage } from './lib/lazyPage';

const UpgradeGuidePage = lazyPage(() => import('./pages/upgrade/UpgradeGuidePage'), 'UpgradeGuidePage');
const CpuCategoryPage = lazyPage(() => import('./pages/category/CpuCategoryPage'), 'CpuCategoryPage');
const GpuCategoryPage = lazyPage(() => import('./pages/category/GpuCategoryPage'), 'GpuCategoryPage');
const MotherboardCategoryPage = lazyPage(() => import('./pages/category/MotherboardCategoryPage'), 'MotherboardCategoryPage');
const RamCategoryPage = lazyPage(() => import('./pages/category/RamCategoryPage'), 'RamCategoryPage');
const StorageCategoryPage = lazyPage(() => import('./pages/category/StorageCategoryPage'), 'StorageCategoryPage');
const PsuCategoryPage = lazyPage(() => import('./pages/category/PsuCategoryPage'), 'PsuCategoryPage');
const CaseCategoryPage = lazyPage(() => import('./pages/category/CaseCategoryPage'), 'CaseCategoryPage');
const CoolingCategoryPage = lazyPage(() => import('./pages/category/CoolingCategoryPage'), 'CoolingCategoryPage');
const PcSetCategoryPage = lazyPage(() => import('./pages/category/PcSetCategoryPage'), 'PcSetCategoryPage');
const BuildCategoryPage = lazyPage(() => import('./pages/build/BuildCategoryPage'), 'BuildCategoryPage');
const BuildShowroomPage = lazyPage(() => import('./pages/build/BuildShowroomPage'), 'BuildShowroomPage');
const ProductDetailPage = lazyPage(() => import('./pages/products/ProductDetailPage'), 'ProductDetailPage');
const CartPage = lazyPage(() => import('./pages/checkout/CartPage'), 'CartPage');
const CheckoutPage = lazyPage(() => import('./pages/checkout/CheckoutPage'), 'CheckoutPage');
const QrPaymentPage = lazyPage(() => import('./pages/checkout/QrPaymentPage'), 'QrPaymentPage');
const UpgradePcPage = lazyPage(() => import('./pages/upgrade/UpgradePcPage'), 'UpgradePcPage');
const UpgradeSelectPartsPage = lazyPage(() => import('./pages/upgrade/UpgradeSelectPartsPage'), 'UpgradeSelectPartsPage');
const UpgradeAnalyzePage = lazyPage(() => import('./pages/upgrade/UpgradeAnalyzePage'), 'UpgradeAnalyzePage');
const UpgradeSummaryPage = lazyPage(() => import('./pages/upgrade/UpgradeSummaryPage'), 'UpgradeSummaryPage');
const SearchPage = lazyPage(() => import('./pages/products/SearchPage'), 'SearchPage');
const AccountProfilePage = lazyPage(() => import('./pages/account/AccountProfilePage'), 'AccountProfilePage');
const AccountProfileEditPage = lazyPage(() => import('./pages/account/AccountProfileEditPage'), 'AccountProfileEditPage');
const AccountWishlistPage = lazyPage(() => import('./pages/account/AccountWishlistPage'), 'AccountWishlistPage');
const AccountOrdersPage = lazyPage(() => import('./pages/account/AccountOrdersPage'), 'AccountOrdersPage');
const AccountOrderDetailPage = lazyPage(() => import('./pages/account/AccountOrderDetailPage'), 'AccountOrderDetailPage');
const ArticlesPage = lazyPage(() => import('./pages/article/ArticlesPage'), 'ArticlesPage');
const DealsPage = lazyPage(() => import('./pages/products/DealsPage'), 'DealsPage');
const PopularProductsPage = lazyPage(() => import('./pages/products/PopularProductsPage'), 'PopularProductsPage');
const NewArrivalsPage = lazyPage(() => import('./pages/products/NewArrivalsPage'), 'NewArrivalsPage');
const ArticleDetailPage = lazyPage(() => import('./pages/article/ArticleDetailPage'), 'ArticleDetailPage');
const ServicesPage = lazyPage(() => import('./pages/services/ServicesPage'), 'ServicesPage');
const HelpPage = lazyPage(() => import('./pages/help/HelpPage'), 'HelpPage');
const PrivacyPolicyPage = lazyPage(() => import('./pages/legal/LegalPages'), 'PrivacyPolicyPage');
const TermsPage = lazyPage(() => import('./pages/legal/LegalPages'), 'TermsPage');
const SpecCheckGuidePage = lazyPage(() => import('./pages/help/SpecCheckGuidePage'), 'SpecCheckGuidePage');
const RegisterPage = lazyPage(() => import('./pages/auth/RegisterPage'), 'RegisterPage');
const ForgotPasswordPage = lazyPage(() => import('./pages/auth/ForgotPasswordPage'), 'ForgotPasswordPage');
const ResetPasswordPage = lazyPage(() => import('./pages/auth/ResetPasswordPage'), 'ResetPasswordPage');
const VerifyEmailPage = lazyPage(() => import('./pages/auth/VerifyEmailPage'), 'VerifyEmailPage');
const AccountAddressesPage = lazyPage(() => import('./pages/account/AccountAddressesPage'), 'AccountAddressesPage');
const AccountTaxAddressesPage = lazyPage(() => import('./pages/account/AccountTaxAddressesPage'), 'AccountTaxAddressesPage');
const AccountPaymentMethodsPage = lazyPage(() => import('./pages/account/AccountPaymentMethodsPage'), 'AccountPaymentMethodsPage');

function App() {
  return (
    <Provider store={store}>
      <BrowserRouter>
        <Routes>
          {/* Full-tab 3D view of a build, without the site header/footer. */}
          <Route path="/build/3d" element={<Suspense fallback={null}><BuildShowroomPage /></Suspense>} />
          <Route element={<Layout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/category/cpu" element={<CpuCategoryPage />} />
            <Route path="/category/gpu" element={<GpuCategoryPage />} />
            <Route path="/category/motherboard" element={<MotherboardCategoryPage />} />
            <Route path="/category/ram" element={<RamCategoryPage />} />
            <Route path="/category/storage" element={<StorageCategoryPage />} />
            <Route path="/category/psu" element={<PsuCategoryPage />} />
            <Route path="/category/case" element={<CaseCategoryPage />} />
            <Route path="/category/air-cooler" element={<CategoryListingPage slug="air-cooler" />} />
            <Route path="/category/liquid-cooler" element={<CategoryListingPage slug="liquid-cooler" />} />
            <Route path="/category/cooling" element={<CoolingCategoryPage />} />
            <Route path="/category/desktop-pc" element={<Navigate to="/" replace />} />
            <Route path="/category/pc-sets" element={<PcSetCategoryPage />} />
            <Route path="/build" element={<BuildCategoryPage />} />
            <Route path="/product/:category/:id" element={<ProductDetailPage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/articles" element={<ArticlesPage />} />
            <Route path="/guides/upgrade/:guideId" element={<UpgradeGuidePage />} />
            <Route path="/guides/check-pc-spec" element={<SpecCheckGuidePage />} />
            <Route path="/deals" element={<DealsPage />} />
            <Route path="/popular" element={<PopularProductsPage />} />
            <Route path="/new-arrivals" element={<NewArrivalsPage />} />
            <Route path="/articles/:slug" element={<ArticleDetailPage />} />
            <Route path="/services" element={<ServicesPage />} />
            <Route path="/help" element={<HelpPage />} />
            <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />
            <Route path="/cart" element={<CartPage />} />
            <Route path="/checkout" element={<RequireLogin><CheckoutPage /></RequireLogin>} />
            <Route path="/payment/qr/:orderId" element={<QrPaymentPage />} />
            <Route path="/account" element={<Navigate to="/account/profile" replace />} />
            <Route path="/account/profile" element={<AccountProfilePage />} />
            <Route path="/account/profile/edit" element={<AccountProfileEditPage />} />
            <Route path="/account/wishlist" element={<AccountWishlistPage />} />
            <Route path="/account/orders" element={<AccountOrdersPage />} />
            <Route path="/account/orders/:orderId" element={<AccountOrderDetailPage />} />
            <Route path="/account/orders/:orderId/tracking" element={<AccountOrderDetailPage />} />
            <Route path="/account/addresses" element={<AccountAddressesPage />} />
            <Route path="/account/tax-addresses" element={<AccountTaxAddressesPage />} />
            <Route path="/account/payment-methods" element={<AccountPaymentMethodsPage />} />
            <Route path="/upgrade-pc" element={<UpgradePcPage />} />
            <Route path="/upgrade-pc/select" element={<UpgradeSelectPartsPage />} />
            <Route path="/upgrade-pc/analyze" element={<UpgradeAnalyzePage />} />
            <Route path="/upgrade-pc/summary" element={<UpgradeSummaryPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
        <SupportChat />
      </BrowserRouter>
    </Provider>
  );
}

export default App;
