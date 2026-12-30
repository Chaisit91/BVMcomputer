// Copies only the named fields out of a request body. Anything saved to the database must go through a list like
// this: Prisma also accepts nested writes, so a raw body could change another table (even an admin's role).
export const pick = (data: any, keys: readonly string[]): any =>
  Object.fromEntries(keys.filter((key) => data?.[key] !== undefined).map((key) => [key, data[key]]))
