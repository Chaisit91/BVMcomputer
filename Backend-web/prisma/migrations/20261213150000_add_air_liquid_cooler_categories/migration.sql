-- New sellable categories: air coolers (ซิงค์ลม) and liquid coolers (ชุดน้ำ).
-- Adding enum values only; no existing row changes.
ALTER TYPE "CatalogCategory" ADD VALUE IF NOT EXISTS 'air_cooler';
ALTER TYPE "CatalogCategory" ADD VALUE IF NOT EXISTS 'liquid_cooler';
ALTER TYPE "PartCategory" ADD VALUE IF NOT EXISTS 'air_cooler';
ALTER TYPE "PartCategory" ADD VALUE IF NOT EXISTS 'liquid_cooler';
