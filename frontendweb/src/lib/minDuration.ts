/**
 * Settles with `work`'s result once BOTH the work has finished and at least `ms` have passed since this
 * call — so a loading state never just flashes. The timer only sets the minimum display time; success
 * still comes from `work` alone. If `work` fails, the rejection is passed on straight away (no waiting).
 */
export async function atLeast<T>(work: Promise<T>, ms: number): Promise<T> {
  const [result] = await Promise.all([work, new Promise<void>((resolve) => window.setTimeout(resolve, ms))]);
  return result;
}
