import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { FiLoader } from 'react-icons/fi';
import { getBuildModels, type BuildModelPart } from '../../services/build/buildModelService';
import { assembleBuild } from './assembleBuild';
import { addDisplayStand, createStage, viewDirection, type StageMode } from './buildStage';
import { getErrorMessage } from '../../api/apiError';
import type { StepId } from '../../types/build';

// The picked parts assembled into one PC (assembleBuild.ts), shown in 3D: drag to
// turn, scroll to zoom, turns by itself until touched.

/** Our own messages are in Thai; anything else is a technical error that means nothing to a customer. */
const readable = (message: string) => (/[ก-๙]/.test(message) ? message : 'กรุณาตรวจชิ้นส่วนที่เลือก แล้วลองใหม่');

type Status = { state: 'loading' } | { state: 'ready'; parts: BuildModelPart[]; radiatorTooBig: boolean } | { state: 'empty' } | { state: 'error'; message: string };

export default function Build3DViewer({
  selected,
  mode = 'dark',
}: {
  selected: Partial<Record<StepId, string>>;
  /** showroom: the full-tab view (BuildShowroomPage) — clear backdrop and a display stand. */
  mode?: StageMode;
}) {
  const showroom = mode === 'showroom';
  const mountRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<Status>({ state: 'loading' });
  const selectedKey = JSON.stringify(selected);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;
    let disposed = false;
    const picked = JSON.parse(selectedKey) as Partial<Record<StepId, string>>;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: mode === 'showroom' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);
    const stage = createStage(renderer, mode);
    const scene = stage.scene;

    const camera = new THREE.PerspectiveCamera(35, 1, 0.01, 50);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 1.6;
    controls.addEventListener('start', () => { controls.autoRotate = false; });

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = container;
      if (!w || !h) return;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    resize();
    renderer.setAnimationLoop(() => {
      controls.update();
      renderer.render(scene, camera);
    });

    (async () => {
      const models = await getBuildModels(picked);
      if (disposed) return;
      if (!models.parts.length) {
        setStatus({ state: 'empty' });
        return;
      }
      const loader = new GLTFLoader();
      const urls = [...new Set([...models.parts.map((p) => p.url), ...Object.values(models.layout)])];
      const files = await Promise.all(urls.map(async (url) => [url, await loader.loadAsync(url)] as const));
      if (disposed) return;
      const build = assembleBuild(models, new Map(files));
      scene.add(build);
      const stand = mode === 'showroom' ? addDisplayStand(scene, build) : null;

      // Frame the whole build (and its stand), seen from the glass side.
      const box = new THREE.Box3().setFromObject(build);
      if (stand) box.expandByObject(stand);
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3()).length();
      controls.target.copy(center);
      // The showroom fills a whole tab, so the build can sit closer.
      camera.position.copy(center).add(viewDirection(build).multiplyScalar(size * (stand ? 1.3 : 1.5)));
      // Don't let the camera go under the stand.
      if (stand) controls.maxPolarAngle = Math.PI * 0.52;
      controls.minDistance = size * 0.4;
      controls.maxDistance = size * 4;
      controls.update();
      setStatus({ state: 'ready', parts: models.parts, radiatorTooBig: Boolean(build.userData.radiatorTooBig) });
    })().catch((error) => {
      if (!disposed) setStatus({ state: 'error', message: readable(getErrorMessage(error)) });
    });

    return () => {
      disposed = true;
      observer.disconnect();
      renderer.setAnimationLoop(null);
      controls.dispose();
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          (Array.isArray(o.material) ? o.material : [o.material]).forEach((m: THREE.Material) => m.dispose());
        }
      });
      stage.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [selectedKey, mode]);

  const standIns = status.state === 'ready' ? status.parts.filter((p) => !p.exact) : [];

  return (
    <div className="flex h-full flex-col gap-2">
      <div className={`relative min-h-[360px] flex-1 overflow-hidden ${showroom ? '' : 'rounded-xl bg-chrome'}`}>
        <div ref={mountRef} className="absolute inset-0 cursor-grab active:cursor-grabbing" />
        {status.state !== 'ready' && (
          <div
            className={`absolute inset-0 flex flex-col items-center justify-center gap-2 text-center ${showroom ? '' : 'bg-chrome'}`}
          >
            {status.state === 'loading' && (
              <>
                <FiLoader size={28} className="animate-spin text-brand" aria-hidden="true" />
                <p className={`text-sm font-semibold ${showroom ? 'text-ink' : 'text-white'}`}>กำลังประกอบเครื่องของคุณ...</p>
              </>
            )}
            {status.state === 'empty' && (
              <p className={`text-sm ${showroom ? 'text-slate-500' : 'text-slate-300'}`}>ยังไม่มีโมเดล 3D ของชิ้นส่วนที่เลือก</p>
            )}
            {status.state === 'error' && (
              <p role="alert" className={`text-sm ${showroom ? 'text-brand' : 'text-red-400'}`}>
                แสดงโมเดล 3D ไม่ได้: {status.message}
              </p>
            )}
          </div>
        )}
      </div>
      {status.state === 'ready' && status.radiatorTooBig && (
        <p role="status" className="text-center text-xs font-semibold text-amber-600">
          หม้อน้ำของชุดน้ำที่เลือกใหญ่กว่าที่เคสนี้ใส่ได้ จึงไม่แสดงหม้อน้ำในภาพ
        </p>
      )}
      <p className="text-center text-xs text-slate-400">
        ลากเพื่อหมุนดูรอบเครื่อง · เลื่อนเมาส์เพื่อซูม
        {standIns.length > 0 && <> · ใช้โมเดลตัวอย่างแทน: {standIns.map((p) => p.name).join(', ')}</>}
      </p>
      <p className="text-center text-xs leading-relaxed text-slate-400">
        ภาพ 3D ใช้ประกอบการตัดสินใจ รูปลักษณ์และขนาดจริงของสินค้าอาจแตกต่างจากโมเดล
      </p>
    </div>
  );
}
