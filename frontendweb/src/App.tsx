import { Provider } from 'react-redux';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { store } from './app/store';
import { Layout } from './components/layout/Layout';
import { HomePage } from './pages/HomePage';
import { CpuCategoryPage } from './pages/CpuCategoryPage';
import { GpuCategoryPage } from './pages/GpuCategoryPage';
import { MotherboardCategoryPage } from './pages/MotherboardCategoryPage';
import { RamCategoryPage } from './pages/RamCategoryPage';
import { StorageCategoryPage } from './pages/StorageCategoryPage';
import { PsuCategoryPage } from './pages/PsuCategoryPage';
import { CaseCategoryPage } from './pages/CaseCategoryPage';
import { CoolingCategoryPage } from './pages/CoolingCategoryPage';
import { CategoryListingPage } from './components/category/CategoryListingPage';
import { PcSetCategoryPage } from './pages/PcSetCategoryPage';
import { BuildCategoryPage } from './pages/BuildCategoryPage';
import { BuildShowroomPage } from './pages/BuildShowroomPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { CartPage } from './pages/CartPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { QrPaymentPage } from './pages/QrPaymentPage';
import { RequireLogin } from './components/auth/RequireLogin';
import { UpgradePcPage } from './pages/UpgradePcPage';
import { UpgradeSelectPartsPage } from './pages/UpgradeSelectPartsPage';
import { UpgradeAnalyzePage } from './pages/UpgradeAnalyzePage';
import { UpgradeSummaryPage } from './pages/UpgradeSummaryPage';
import { SearchPage } from './pages/SearchPage';
import { AccountProfilePage } from './pages/AccountProfilePage';
import { AccountProfileEditPage } from './pages/AccountProfileEditPage';
import { AccountWishlistPage } from './pages/AccountWishlistPage';
import { AccountOrdersPage } from './pages/AccountOrdersPage';
import { AccountOrderDetailPage } from './pages/AccountOrderDetailPage';
import { ArticlesPage } from './pages/ArticlesPage';
import { DealsPage } from './pages/DealsPage';
import { PopularProductsPage } from './pages/PopularProductsPage';
import { NewArrivalsPage } from './pages/NewArrivalsPage';
import { ArticleDetailPage } from './pages/ArticleDetailPage';
import { ServicesPage } from './pages/ServicesPage';
import { HelpPage } from './pages/HelpPage';
import { PrivacyPolicyPage, TermsPage } from './pages/LegalPages';
import { SpecCheckGuidePage } from './pages/SpecCheckGuidePage';
import { RegisterPage } from './pages/RegisterPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { AccountAddressesPage } from './pages/AccountAddressesPage';
import { AccountTaxAddressesPage } from './pages/AccountTaxAddressesPage';
import { AccountPaymentMethodsPage } from './pages/AccountPaymentMethodsPage';
import { SupportChat } from './components/chat/SupportChat';

function App() {
  return (
    <Provider store={store}>
      <BrowserRouter>
        <Routes>
          {/* Full-tab 3D view of a build, without the site header/footer. */}
          <Route path="/build/3d" element={<BuildShowroomPage />} />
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
          </Route>
        </Routes>
        <SupportChat />
      </BrowserRouter>
    </Provider>
  );
}

export default App;
