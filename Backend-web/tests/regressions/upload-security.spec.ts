import { test, expect } from '@playwright/test'
import { assertSelfContained } from '../../src/modules/product-model-asset/modelConversion'
import { realImage } from '../../src/utils/realImage'
import { safeExtension, uploadImage } from '../../src/utils/uploadImage'

test('a crafted media file is refused without being parsed', async () => {
  const asf = Buffer.concat([Buffer.from('3026b2758e66cf11a6d900aa0062ce6c', 'hex'), Buffer.alloc(64)])
  // The same file hidden behind an ID3 tag, which the detector would skip over.
  const tagged = Buffer.concat([Buffer.from('49443303000000000000', 'hex'), asf])
  for (const buffer of [asf, tagged]) await expect(realImage({ buffer })).rejects.toThrow('ไม่ใช่รูปภาพ')
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
  expect(await realImage({ buffer: png })).toEqual({ ext: 'png', mime: 'image/png' })
})

test('a storage key cannot climb into another folder', async () => {
  for (const key of ['product-images/../payment-slips/x.png', 'a/b?c.png', 'a/%2e%2e.png', '/a.png', 'a\\b.png']) {
    await expect(uploadImage(key, Buffer.from('x'), 'image/png'), key).rejects.toThrow('ชื่อที่เก็บไฟล์ไม่ถูกต้อง')
  }
  expect(safeExtension('case.GLB')).toBe('glb')
  expect(safeExtension('x./../../evil')).toBe('bin')
  expect(safeExtension('เอกสาร')).toBe('bin')
})

test('a 3D model may not point at files on the server', () => {
  const glb = (json: object) => {
    const body = Buffer.from(JSON.stringify(json))
    const head = Buffer.alloc(20)
    head.write('glTF', 0)
    head.writeUInt32LE(body.length, 12)
    return Buffer.concat([head, body])
  }
  const outside = [{ buffers: [{ uri: '../../.env' }] }, { images: [{ uri: 'C:/secret.png' }] }, { buffers: [{ uri: 'data:../../.env' }] }]
  for (const json of outside) {
    expect(() => assertSelfContained(Buffer.from(JSON.stringify(json)))).toThrow('outside itself')
    expect(() => assertSelfContained(glb(json))).toThrow('outside itself')
  }
  const inside = { buffers: [{ uri: 'data:application/octet-stream;base64,AAAA' }], images: [{ bufferView: 0 }] }
  expect(() => assertSelfContained(Buffer.from(JSON.stringify(inside)))).not.toThrow()
  expect(() => assertSelfContained(glb({ buffers: [{ byteLength: 4 }] }))).not.toThrow()
})
