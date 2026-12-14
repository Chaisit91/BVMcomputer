import { Component, type ReactNode } from 'react';

/**
 * Keeps a failure in the 3D view (its chunk failing to download, WebGL unavailable, a broken
 * model) inside the view: the message replaces the viewer, and the rest of the popup, with the
 * customer's picks, stays as it is.
 */
export class Build3DErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error('[build-3d] the 3D view failed', error);
  }

  render() {
    if (this.state.failed) {
      return (
        <div role="alert" className="flex flex-1 items-center justify-center rounded-xl bg-slate-100 p-6 text-center text-sm text-red-500">
          แสดงมุมมอง 3D ไม่ได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง
        </div>
      );
    }
    return this.props.children;
  }
}
