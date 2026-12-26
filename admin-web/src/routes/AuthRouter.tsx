import { Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from '../components/layout/AppLayout'
import { DashboardPage } from '../pages/dashboard/DashboardPage'
import { NotFoundPage } from '../pages/status/NotFoundPage'
import { LoginPage } from '../pages/login/LoginPage'
import { ForgotPasswordPage } from '../pages/set-password/ForgotPasswordPage'
import { SetPasswordPage } from '../pages/set-password/SetPasswordPage'
import { ProtectedRoute } from './ProtectedRoute'
import { lazyPage } from '../lib/lazyPage'

const AdminCreatePage = lazyPage(() => import('../pages/admins/AdminCreatePage'), 'AdminCreatePage')
const AdminEditPage = lazyPage(() => import('../pages/admins/AdminEditPage'), 'AdminEditPage')
const AdminListPage = lazyPage(() => import('../pages/admins/AdminListPage'), 'AdminListPage')
const AnnouncementsPage = lazyPage(() => import('../pages/announcements/AnnouncementsPage'), 'AnnouncementsPage')
const CaseCreatePage = lazyPage(() => import('../pages/inventory/case/CaseCreatePage'), 'CaseCreatePage')
const CaseEditPage = lazyPage(() => import('../pages/inventory/case/CaseEditPage'), 'CaseEditPage')
const CaseListPage = lazyPage(() => import('../pages/inventory/case/CaseListPage'), 'CaseListPage')
const ComputerUpgradeCreatePage = lazyPage(() => import('../pages/inventory/computer-upgrade/ComputerUpgradeCreatePage'), 'ComputerUpgradeCreatePage')
const ComputerUpgradeEditPage = lazyPage(() => import('../pages/inventory/computer-upgrade/ComputerUpgradeEditPage'), 'ComputerUpgradeEditPage')
const ComputerUpgradeListPage = lazyPage(() => import('../pages/inventory/computer-upgrade/ComputerUpgradeListPage'), 'ComputerUpgradeListPage')
const CoolingCreatePage = lazyPage(() => import('../pages/inventory/cooling/CoolingCreatePage'), 'CoolingCreatePage')
const AirCoolerCreatePage = lazyPage(() => import('../pages/inventory/air-cooler/AirCoolerCreatePage'), 'AirCoolerCreatePage')
const AirCoolerEditPage = lazyPage(() => import('../pages/inventory/air-cooler/AirCoolerEditPage'), 'AirCoolerEditPage')
const AirCoolerListPage = lazyPage(() => import('../pages/inventory/air-cooler/AirCoolerListPage'), 'AirCoolerListPage')
const LiquidCoolerCreatePage = lazyPage(() => import('../pages/inventory/liquid-cooler/LiquidCoolerCreatePage'), 'LiquidCoolerCreatePage')
const LiquidCoolerEditPage = lazyPage(() => import('../pages/inventory/liquid-cooler/LiquidCoolerEditPage'), 'LiquidCoolerEditPage')
const LiquidCoolerListPage = lazyPage(() => import('../pages/inventory/liquid-cooler/LiquidCoolerListPage'), 'LiquidCoolerListPage')
const CoolingEditPage = lazyPage(() => import('../pages/inventory/cooling/CoolingEditPage'), 'CoolingEditPage')
const CoolingListPage = lazyPage(() => import('../pages/inventory/cooling/CoolingListPage'), 'CoolingListPage')
const CpuCreatePage = lazyPage(() => import('../pages/inventory/cpu/CpuCreatePage'), 'CpuCreatePage')
const CpuEditPage = lazyPage(() => import('../pages/inventory/cpu/CpuEditPage'), 'CpuEditPage')
const CpuListPage = lazyPage(() => import('../pages/inventory/cpu/CpuListPage'), 'CpuListPage')
const CustomBuildCreatePage = lazyPage(() => import('../pages/inventory/custom-build/CustomBuildCreatePage'), 'CustomBuildCreatePage')
const CustomBuildEditPage = lazyPage(() => import('../pages/inventory/custom-build/CustomBuildEditPage'), 'CustomBuildEditPage')
const CustomBuildPage = lazyPage(() => import('../pages/inventory/custom-build/CustomBuildPage'), 'CustomBuildPage')
const GpuCreatePage = lazyPage(() => import('../pages/inventory/gpu/GpuCreatePage'), 'GpuCreatePage')
const GpuEditPage = lazyPage(() => import('../pages/inventory/gpu/GpuEditPage'), 'GpuEditPage')
const GpuListPage = lazyPage(() => import('../pages/inventory/gpu/GpuListPage'), 'GpuListPage')
const MotherboardCreatePage = lazyPage(() => import('../pages/inventory/motherboard/MotherboardCreatePage'), 'MotherboardCreatePage')
const MotherboardEditPage = lazyPage(() => import('../pages/inventory/motherboard/MotherboardEditPage'), 'MotherboardEditPage')
const MotherboardListPage = lazyPage(() => import('../pages/inventory/motherboard/MotherboardListPage'), 'MotherboardListPage')
const PromoSetCreatePage = lazyPage(() => import('../pages/inventory/promo-sets/PromoSetCreatePage'), 'PromoSetCreatePage')
const PromoSetEditPage = lazyPage(() => import('../pages/inventory/promo-sets/PromoSetEditPage'), 'PromoSetEditPage')
const PromoSetListPage = lazyPage(() => import('../pages/inventory/promo-sets/PromoSetListPage'), 'PromoSetListPage')
const PsuCreatePage = lazyPage(() => import('../pages/inventory/psu/PsuCreatePage'), 'PsuCreatePage')
const PsuEditPage = lazyPage(() => import('../pages/inventory/psu/PsuEditPage'), 'PsuEditPage')
const PsuListPage = lazyPage(() => import('../pages/inventory/psu/PsuListPage'), 'PsuListPage')
const RamCreatePage = lazyPage(() => import('../pages/inventory/ram/RamCreatePage'), 'RamCreatePage')
const RamEditPage = lazyPage(() => import('../pages/inventory/ram/RamEditPage'), 'RamEditPage')
const RamListPage = lazyPage(() => import('../pages/inventory/ram/RamListPage'), 'RamListPage')
const StorageCreatePage = lazyPage(() => import('../pages/inventory/storage/StorageCreatePage'), 'StorageCreatePage')
const StorageEditPage = lazyPage(() => import('../pages/inventory/storage/StorageEditPage'), 'StorageEditPage')
const StorageListPage = lazyPage(() => import('../pages/inventory/storage/StorageListPage'), 'StorageListPage')
const ChatPage = lazyPage(() => import('../pages/manage/chats/ChatPage'), 'ChatPage')
const ArticleCreatePage = lazyPage(() => import('../pages/manage/articles/ArticleCreatePage'), 'ArticleCreatePage')
const ArticleEditPage = lazyPage(() => import('../pages/manage/articles/ArticleEditPage'), 'ArticleEditPage')
const ArticleListPage = lazyPage(() => import('../pages/manage/articles/ArticleListPage'), 'ArticleListPage')
const BannerCreatePage = lazyPage(() => import('../pages/manage/banners/BannerCreatePage'), 'BannerCreatePage')
const BannerEditPage = lazyPage(() => import('../pages/manage/banners/BannerEditPage'), 'BannerEditPage')
const BannerListPage = lazyPage(() => import('../pages/manage/banners/BannerListPage'), 'BannerListPage')
const CouponCreatePage = lazyPage(() => import('../pages/manage/coupons/CouponCreatePage'), 'CouponCreatePage')
const CouponEditPage = lazyPage(() => import('../pages/manage/coupons/CouponEditPage'), 'CouponEditPage')
const CouponListPage = lazyPage(() => import('../pages/manage/coupons/CouponListPage'), 'CouponListPage')
const OrderEditPage = lazyPage(() => import('../pages/manage/orders/OrderEditPage'), 'OrderEditPage')
const OrderListPage = lazyPage(() => import('../pages/manage/orders/OrderListPage'), 'OrderListPage')
const UserCreatePage = lazyPage(() => import('../pages/manage/users/UserCreatePage'), 'UserCreatePage')
const UserEditPage = lazyPage(() => import('../pages/manage/users/UserEditPage'), 'UserEditPage')
const UserListPage = lazyPage(() => import('../pages/manage/users/UserListPage'), 'UserListPage')

export function AuthRouter() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/set-password" element={<SetPasswordPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/inventory/computer-upgrade" element={<ComputerUpgradeListPage />} />
          <Route path="/inventory/computer-upgrade/new" element={<ComputerUpgradeCreatePage />} />
          <Route path="/inventory/computer-upgrade/:upgradeId" element={<ComputerUpgradeEditPage readOnly />} />
          <Route path="/inventory/computer-upgrade/:upgradeId/edit" element={<ComputerUpgradeEditPage />} />
          <Route path="/inventory/custom-build" element={<CustomBuildPage />} />
          <Route path="/inventory/custom-build/new" element={<CustomBuildCreatePage />} />
          <Route path="/inventory/custom-build/:orderId" element={<CustomBuildEditPage readOnly />} />
          <Route path="/inventory/custom-build/:orderId/edit" element={<CustomBuildEditPage />} />
          <Route path="/inventory/promo-sets" element={<PromoSetListPage />} />
          <Route path="/inventory/promo-sets/new" element={<PromoSetCreatePage />} />
          <Route path="/inventory/promo-sets/:setId" element={<PromoSetEditPage readOnly />} />
          <Route path="/inventory/promo-sets/:setId/edit" element={<PromoSetEditPage />} />
          <Route path="/inventory/cpu" element={<CpuListPage />} />
          <Route path="/inventory/cpu/new" element={<CpuCreatePage />} />
          <Route path="/inventory/cpu/:cpuId" element={<CpuEditPage readOnly />} />
          <Route path="/inventory/cpu/:cpuId/edit" element={<CpuEditPage />} />
          <Route path="/inventory/gpu" element={<GpuListPage />} />
          <Route path="/inventory/gpu/new" element={<GpuCreatePage />} />
          <Route path="/inventory/gpu/:gpuId" element={<GpuEditPage readOnly />} />
          <Route path="/inventory/gpu/:gpuId/edit" element={<GpuEditPage />} />
          <Route path="/inventory/motherboard" element={<MotherboardListPage />} />
          <Route path="/inventory/motherboard/new" element={<MotherboardCreatePage />} />
          <Route path="/inventory/motherboard/:motherboardId" element={<MotherboardEditPage readOnly />} />
          <Route path="/inventory/motherboard/:motherboardId/edit" element={<MotherboardEditPage />} />
          <Route path="/inventory/ram" element={<RamListPage />} />
          <Route path="/inventory/ram/new" element={<RamCreatePage />} />
          <Route path="/inventory/ram/:ramId" element={<RamEditPage readOnly />} />
          <Route path="/inventory/ram/:ramId/edit" element={<RamEditPage />} />
          <Route path="/inventory/storage" element={<StorageListPage />} />
          <Route path="/inventory/storage/new" element={<StorageCreatePage />} />
          <Route path="/inventory/storage/:storageId" element={<StorageEditPage readOnly />} />
          <Route path="/inventory/storage/:storageId/edit" element={<StorageEditPage />} />
          <Route path="/inventory/case" element={<CaseListPage />} />
          <Route path="/inventory/case/new" element={<CaseCreatePage />} />
          <Route path="/inventory/case/:caseId" element={<CaseEditPage readOnly />} />
          <Route path="/inventory/case/:caseId/edit" element={<CaseEditPage />} />
          <Route path="/inventory/psu" element={<PsuListPage />} />
          <Route path="/inventory/psu/new" element={<PsuCreatePage />} />
          <Route path="/inventory/psu/:psuId" element={<PsuEditPage readOnly />} />
          <Route path="/inventory/psu/:psuId/edit" element={<PsuEditPage />} />
          <Route path="/inventory/air-cooler" element={<AirCoolerListPage />} />
          <Route path="/inventory/air-cooler/new" element={<AirCoolerCreatePage />} />
          <Route path="/inventory/air-cooler/:airCoolerId" element={<AirCoolerEditPage readOnly />} />
          <Route path="/inventory/air-cooler/:airCoolerId/edit" element={<AirCoolerEditPage />} />
          <Route path="/inventory/liquid-cooler" element={<LiquidCoolerListPage />} />
          <Route path="/inventory/liquid-cooler/new" element={<LiquidCoolerCreatePage />} />
          <Route path="/inventory/liquid-cooler/:liquidCoolerId" element={<LiquidCoolerEditPage readOnly />} />
          <Route path="/inventory/liquid-cooler/:liquidCoolerId/edit" element={<LiquidCoolerEditPage />} />
          <Route path="/inventory/cooling" element={<CoolingListPage />} />
          <Route path="/inventory/cooling/new" element={<CoolingCreatePage />} />
          <Route path="/inventory/cooling/:coolingId" element={<CoolingEditPage readOnly />} />
          <Route path="/inventory/cooling/:coolingId/edit" element={<CoolingEditPage />} />
          <Route path="/manage/users" element={<UserListPage />} />
          <Route path="/manage/users/new" element={<UserCreatePage />} />
          <Route path="/manage/users/:userId/edit" element={<UserEditPage />} />
          <Route path="/manage/orders" element={<OrderListPage />} />
          <Route path="/manage/orders/:orderId/edit" element={<OrderEditPage />} />
          <Route path="/manage/chats" element={<ChatPage />} />
          <Route path="/manage/chats/:conversationId" element={<ChatPage />} />
          <Route path="/manage/banners" element={<BannerListPage />} />
          <Route path="/manage/banners/new" element={<BannerCreatePage />} />
          <Route path="/manage/banners/:bannerId/edit" element={<BannerEditPage />} />
          <Route path="/manage/articles" element={<ArticleListPage />} />
          <Route path="/manage/articles/new" element={<ArticleCreatePage />} />
          <Route path="/manage/articles/:articleId/edit" element={<ArticleEditPage />} />
          <Route path="/manage/coupons" element={<CouponListPage />} />
          <Route path="/manage/coupons/new" element={<CouponCreatePage />} />
          <Route path="/manage/coupons/:couponId/edit" element={<CouponEditPage />} />
          <Route path="/announcements" element={<AnnouncementsPage />} />
          <Route path="/admins" element={<AdminListPage />} />
          <Route path="/admins/new" element={<AdminCreatePage />} />
          <Route path="/admins/:adminId/edit" element={<AdminEditPage />} />
        </Route>
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
