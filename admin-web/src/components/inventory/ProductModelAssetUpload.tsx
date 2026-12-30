import { ProductFileSection } from './ProductFileSection'
import { ProductModelLook } from './ProductModelLook'
import { typed } from '../../i18n'
import {
  deleteModelAsset,
  listModelAssets,
  uploadModelAssets,
  type ProductModelAsset,
} from '../../services/productModelAsset.service'

// The product's 3D model. Its .glb is what the storefront's PC builder loads for
// "ดูเครื่องแบบ 3D" (Backend-web src/modules/build-model). Backend-web converts
// every uploaded model into a web .glb by itself (product-model-asset/modelConversion.ts).
// Below it, the model's colours read from the product photo (ProductModelLook).
export function ProductModelAssetUpload({
  productId,
  readOnly = false,
  stagedFiles,
  onStagedFilesChange,
}: {
  productId?: string
  readOnly?: boolean
  stagedFiles?: File[]
  onStagedFilesChange?: (files: File[]) => void
}) {
  return (
    <>
    <ProductFileSection<ProductModelAsset>
      productId={productId}
      readOnly={readOnly}
      stagedFiles={stagedFiles}
      onStagedFilesChange={onStagedFilesChange}
      inputId="product-model-asset-input"
      title="ไฟล์โมเดล 3D (ใช้ประกอบเครื่องในหน้าจัดสเปค)"
      description="ลูกค้าเห็นโมเดลนี้ในมุมมอง 3D ของหน้าจัดสเปค — อัปโหลดไฟล์ .blend, .glb, .fbx หรือ .obj ได้ ระบบแปลงเป็นไฟล์สำหรับเว็บ (.web.glb) ให้เองภายในไม่กี่นาที"
      emptyLabel="ยังไม่มีไฟล์โมเดลปั้น"
      savePrompt="บันทึกสินค้าก่อน จึงเพิ่มไฟล์โมเดลปั้นได้"
      confirmDeleteLabel={(label) => `ลบไฟล์โมเดล "${typed(label)}" นี้?`}
      list={listModelAssets}
      upload={uploadModelAssets}
      remove={deleteModelAsset}
      toItem={(asset) => ({ id: asset.id, url: asset.url, label: asset.fileName })}
    />
    <ProductModelLook productId={productId} readOnly={readOnly} />
    </>
  )
}
