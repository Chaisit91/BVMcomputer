import { linkPrivateFiles } from './utils/privateFiles'
import { privateFileRouter } from './modules/private-file.router'
import 'dotenv/config'
import compression from 'compression'
import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import { cancelUnpaidOrders } from './modules/customer-order/customer-order.repository'
import { authMiddleware } from './middleware/authMiddleware'
import { clearCacheOnWrite } from './lib/responseCache'
import { inputSize } from './middleware/inputSize'
import { errorMiddleware } from './middleware/errorMiddleware'
import { requireRole, salesReadProducts } from './middleware/roleMiddleware'
import { upgradePublicRouter } from './modules/compatibility/upgrade-public.router'
import { buildPublicRouter } from './modules/compatibility/build-public.router'
import { adminPasswordSetupRouter } from './modules/admin/admin-password-setup.router'
import { adminRouter } from './modules/admin/admin.router'
import { announcementRouter } from './modules/announcement/announcement.router'
import { authRouter } from './modules/auth/auth.router'
import { articlePublicRouter } from './modules/article/article-public.router'
import { articleRouter } from './modules/article/article.router'
import { bannerPublicRouter } from './modules/banner/banner-public.router'
import { bannerRouter } from './modules/banner/banner.router'
import { caseRouter } from './modules/case/case.router'
import { chatPublicRouter } from './modules/chat/chat-public.router'
import { chatRouter } from './modules/chat/chat.router'
import { computerUpgradePublicRouter } from './modules/computer-upgrade/computer-upgrade-public.router'
import { computerUpgradeRouter } from './modules/computer-upgrade/computer-upgrade.router'
import { coolingRouter } from './modules/cooling/cooling.router'
import { couponPublicRouter } from './modules/coupon/coupon-public.router'
import { couponRouter } from './modules/coupon/coupon.router'
import { customBuildRouter } from './modules/custom-build/custom-build.router'
import { customerServiceRequestRouter } from './modules/customer-service-request/customer-service-request.router'
import { customerAddressAdminRouter } from './modules/customer-address/customer-address-admin.router'
import { customerAddressRouter } from './modules/customer-address/customer-address.router'
import { customerPaymentMethodAdminRouter } from './modules/customer-payment-method/customer-payment-method-admin.router'
import { customerTaxAddressAdminRouter } from './modules/customer-tax-address/customer-tax-address-admin.router'
import { customerAuthRouter } from './modules/customer-auth/customer-auth.router'
import { customerOrderCreateRouter, customerOrderHistoryRouter } from './modules/customer-order/customer-order.router'
import { customerPaymentMethodRouter } from './modules/customer-payment-method/customer-payment-method.router'
import { customerTaxAddressRouter } from './modules/customer-tax-address/customer-tax-address.router'
import { customerWishlistRouter } from './modules/customer-wishlist/customer-wishlist.router'
import { customerProfileRouter } from './modules/customer-profile/customer-profile.router'
import { customerRouter } from './modules/customer/customer.router'
import { customerLookupRouter } from './modules/customer/customer-lookup.router'
import { desktopPcRouter } from './modules/desktop-pc/desktop-pc.router'
import { gpuRouter } from './modules/gpu/gpu.router'
import { motherboardRouter } from './modules/motherboard/motherboard.router'
import { airCoolerRouter } from './modules/air-cooler/air-cooler.router'
import { liquidCoolerRouter } from './modules/liquid-cooler/liquid-cooler.router'
import { orderRouter } from './modules/order/order.router'
import { productImageRouter } from './modules/product-image/product-image.router'
import { categoryRouter } from './modules/product-catalog/category.router'
import { dealsRouter } from './modules/product-catalog/deals.router'
import { productCatalogRouter } from './modules/product-catalog/product-catalog.router'
import { productModelAssetRouter } from './modules/product-model-asset/product-model-asset.router'
import { modelLookRouter } from './modules/model-look/model-look.router'
import { queuePendingConversions } from './modules/product-model-asset/modelConversion'
import { promoSetRouter } from './modules/promo-set/promo-set.router'
import { psuRouter } from './modules/psu/psu.router'
import { ramRouter } from './modules/ram/ram.router'
import { storageRouter } from './modules/storage/storage.router'
import { specFieldRouter } from './modules/spec-field/spec-field.router'
import { cpuRouter } from './modules/cpu/cpu.router'
import { dashboardRouter, productOptionsRouter } from './modules/dashboard/dashboard.router'

// `npm start` is the production server even when nobody set NODE_ENV: cookies must be Secure there.
if (process.env.npm_lifecycle_event === 'start') process.env.NODE_ENV ??= 'production'

const app = express()
// Behind a reverse proxy, set TRUST_PROXY to how many there are, so per-visitor limits see the visitor's address.
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY))

const allowedOrigins = (process.env.CORS_ORIGIN ?? '').split(',').map((origin) => origin.trim()).filter(Boolean)

// Outside production, any page served from this machine may call the API too —
// e.g. the mobile app's web preview (`npx expo start --web`, port 8081 or the
// next free one), whose port changes from run to run. Production stays limited
// to CORS_ORIGIN.
const isLocalDevOrigin = (origin: string) =>
  process.env.NODE_ENV !== 'production' && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)

app.use(
  cors({
    origin: (origin, callback) => {
      // no Origin header (curl, server-to-server) -> allow; browser requests always send one
      if (!origin || allowedOrigins.includes(origin) || isLocalDevOrigin(origin)) {
        callback(null, true)
        return
      }
      callback(Object.assign(new Error('Not allowed by CORS'), { status: 403 }))
    },
    credentials: true,
  }),
)
app.use(compression())
app.use(express.json())
app.use(linkPrivateFiles)
app.use('/api/public/files', privateFileRouter)
app.use(cookieParser())
app.use('/api/public', inputSize)
app.use(clearCacheOnWrite)

// No auth — lets infra (the Playwright test runner's webServer readiness
// check, uptime monitors) confirm the server is up without needing a session.
app.get('/health', (_req, res) => res.status(200).json({ ok: true }))

// Single source of truth for who can touch what — mirrors
// admin-web/src/lib/permissions.ts's sectionPrefixes exactly, so the two
// never drift apart. super_admin passes every requireRole check regardless
// of which role is named (see roleMiddleware.ts).
const inventory = [authMiddleware, requireRole('inventory_manager')] as const
const sales = [authMiddleware, requireRole('sales_staff')] as const
// Customers' build and upgrade requests: run by sales from chat to delivery, with inventory helping on parts.
const requests = [authMiddleware, requireRole('sales_staff', 'inventory_manager')] as const
const parts = [...requests, salesReadProducts] as const
const content = [authMiddleware, requireRole('content_moderator')] as const

app.use('/api/dashboard', ...inventory, dashboardRouter)
app.use('/api/product-options', ...requests, productOptionsRouter)
app.use('/api/cpus', ...parts, cpuRouter)
app.use('/api/gpus', ...parts, gpuRouter)
app.use('/api/motherboards', ...parts, motherboardRouter)
app.use('/api/air-coolers', ...parts, airCoolerRouter)
app.use('/api/liquid-coolers', ...parts, liquidCoolerRouter)
app.use('/api/rams', ...parts, ramRouter)
app.use('/api/storages', ...parts, storageRouter)
app.use('/api/cases', ...parts, caseRouter)
app.use('/api/psus', ...parts, psuRouter)
app.use('/api/coolings', ...inventory, coolingRouter)
app.use('/api/spec-fields', ...inventory, specFieldRouter)
app.use('/api/desktop-pcs', ...inventory, desktopPcRouter)
app.use('/api/products/:productId/model-assets', ...inventory, productModelAssetRouter)
app.use('/api/products/:productId/model-look', ...inventory, modelLookRouter)
app.use('/api/products/:productId/images', ...inventory, productImageRouter)
app.use('/api/promo-sets', ...inventory, promoSetRouter)
app.use('/api/custom-builds', ...requests, customBuildRouter)
app.use('/api/computer-upgrades', ...requests, computerUpgradeRouter)
// No auth — called by the storefront (frontendweb). Its dev origin is in
// CORS_ORIGIN (.env.example); add the production origin there too.
app.use('/api/public/computer-upgrades', computerUpgradePublicRouter)
// No auth, rate-limited per IP — the storefront's upgrade advisor. Both this and
// the PC builder check parts with the rules in modules/compatibility, reading
// specs straight from the database.
app.use('/api/public/upgrade', upgradePublicRouter)
// No auth, rate-limited per IP — compatibility marks on the storefront's PC builder.
app.use('/api/public/build', buildPublicRouter)
// No auth — a brand-new admin has no session yet when they click the emailed
// "set your password" link. Protected only by the one-time token itself.
app.use('/api/public/admin-password-setup', adminPasswordSetupRouter)
// No auth — customer-sent chat messages from the storefront land here;
// same reasoning as the public routers above.
app.use('/api/public/support', chatPublicRouter)
app.use('/api/public/banners', bannerPublicRouter)
app.use('/api/public/articles', articlePublicRouter)
app.use('/api/public/auth', customerAuthRouter)
app.use('/api/public/account/addresses', customerAddressRouter)
app.use('/api/public/account/tax-addresses', customerTaxAddressRouter)
app.use('/api/public/account/payment-methods', customerPaymentMethodRouter)
app.use('/api/public/wishlist', customerWishlistRouter)
app.use('/api/public/coupons', couponPublicRouter)
app.use('/api/public/categories', categoryRouter)
app.use('/api/public/products', productCatalogRouter)
app.use('/api/public/deals', dealsRouter)
app.use('/api/public/orders', customerOrderCreateRouter)
app.use('/api/public/account/orders', customerOrderHistoryRouter)
app.use('/api/public/account/service-requests', customerServiceRequestRouter)
// Must come after every other /api/public/account/* mount above — its own
// routes are just /profile and /summary, but as the shortest prefix it would
// otherwise intercept /account/orders, /account/addresses, etc. first.
app.use('/api/public/account', customerProfileRouter)
app.use('/api/customer-lookup', authMiddleware, requireRole('inventory_manager', 'sales_staff'), customerLookupRouter)
app.use('/api/customers', ...sales, customerRouter)
app.use('/api/customers/:customerId/addresses', ...sales, customerAddressAdminRouter)
app.use('/api/customers/:customerId/tax-addresses', ...sales, customerTaxAddressAdminRouter)
app.use('/api/customers/:customerId/payment-methods', ...sales, customerPaymentMethodAdminRouter)
app.use('/api/orders', ...sales, orderRouter)
app.use('/api/coupons', ...sales, couponRouter)
app.use('/api/chats', ...sales, chatRouter)
app.use('/api/banners', ...content, bannerRouter)
app.use('/api/articles', ...content, articleRouter)
// adminRouter guards itself per-route (list/create/delete are super_admin
// only; view/edit is self-or-team-lead-or-super_admin) — see admin.router.ts.
app.use('/api/admins', adminRouter)
// Every role can read announcements (scoped per-department inside the
// service); announcementRouter itself guards who can post.
app.use('/api/announcements', authMiddleware, announcementRouter)
app.use('/api/auth', authRouter)

app.use(errorMiddleware)

const PORT = process.env.PORT ?? 8080
app.listen(PORT, () => {
  console.log(`Backend-web listening on port ${PORT}`)
  queuePendingConversions().catch((error) => console.error('[models] start-up check failed', error))
  const expire = () =>
    cancelUnpaidOrders()
      .then((count) => count && console.log(`[orders] cancelled ${count} unpaid order(s)`))
      .catch((error) => console.error('[orders] unpaid order check failed', error))
  void expire()
  setInterval(expire, 10 * 60_000).unref()
})
