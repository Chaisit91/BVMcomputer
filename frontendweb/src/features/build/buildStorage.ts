import type { StepId } from '../../types/build';

export type SavedBuild = Partial<Record<StepId, string>>;

const KEY = 'bvm.build';

/** The parts picked in the PC builder, kept for this tab so a reload or a look at a product page doesn't lose them. */
export function loadBuild(): SavedBuild {
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? '{}');
    return saved && typeof saved === 'object' ? (saved as SavedBuild) : {};
  } catch {
    return {};
  }
}

export function clearBuild(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Storage blocked — nothing was saved.
  }
}

export function saveBuild(build: SavedBuild): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(build));
  } catch {
    // Storage blocked — the build just won't survive a reload.
  }
}
