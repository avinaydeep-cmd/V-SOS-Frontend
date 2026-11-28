import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { useTheme } from '../../context/ThemeContext';

export type EngineSubsystem = 'all' | 'spark' | 'battery' | 'cooling' | 'exhaust' | 'chain';

interface Engine3DProps {
  highlightedPart: EngineSubsystem;
  onSelectPart?: (part: EngineSubsystem) => void;
  className?: string;
}

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const Engine3D: React.FC<Engine3DProps> = ({
  highlightedPart,
  onSelectPart,
  className = 'w-full h-64',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const highlightedRef = useRef<EngineSubsystem>(highlightedPart);
  const onSelectRef = useRef(onSelectPart);
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  useEffect(() => {
    highlightedRef.current = highlightedPart;
  }, [highlightedPart]);

  useEffect(() => {
    onSelectRef.current = onSelectPart;
  }, [onSelectPart]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));

    const w = container.clientWidth || 360;
    const h = container.clientHeight || 240;
    renderer.setSize(w, h);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 50);
    camera.position.set(2.3, 1.5, 2.5);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 1.8;
    controls.maxDistance = 4.5;
    controls.target.set(0, 0.25, 0);

    scene.add(new THREE.HemisphereLight(0xa5b4fc, 0x171a20, 0.8));
    const key = new THREE.DirectionalLight(0xfff1dc, 2.0);
    key.position.set(3, 5, 4);
    scene.add(key);

    const metalDark = new THREE.MeshStandardMaterial({ color: 0x262c36, metalness: 0.85, roughness: 0.34 });
    const alloyMat = new THREE.MeshStandardMaterial({ color: 0x9aa3b2, metalness: 0.92, roughness: 0.2 });

    const makePartMat = (baseHex: number) =>
      new THREE.MeshStandardMaterial({
        color: baseHex,
        metalness: 0.78,
        roughness: 0.28,
        emissive: 0x000000,
        emissiveIntensity: 0,
      });

    const partMeshes: Record<Exclude<EngineSubsystem, 'all'>, THREE.Mesh[]> = {
      spark: [],
      battery: [],
      cooling: [],
      exhaust: [],
      chain: [],
    };

    const engineGroup = new THREE.Group();

    // Crankcase base
    const crankcase = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.48, 0.62), metalDark);
    crankcase.position.set(0, 0, 0);
    engineGroup.add(crankcase);

    // Cylinder block + Cooling Fins (cooling)
    const coolingMat = makePartMat(0x8892a0);
    for (let i = 0; i < 6; i++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.035, 0.48), coolingMat);
      fin.position.set(0.05, 0.34 + i * 0.075, 0);
      fin.userData.subsystem = 'cooling';
      partMeshes.cooling.push(fin);
      engineGroup.add(fin);
    }
    const cylinderHead = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.16, 0.44), alloyMat);
    cylinderHead.position.set(0.05, 0.82, 0);
    engineGroup.add(cylinderHead);

    // Spark Plug & Ignition Coil (spark)
    const sparkMat = makePartMat(0xf5a623);
    const sparkPlug = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.24, 14), sparkMat);
    sparkPlug.position.set(0.24, 0.96, 0.12);
    sparkPlug.rotation.z = -0.35;
    sparkPlug.userData.subsystem = 'spark';
    partMeshes.spark.push(sparkPlug);
    engineGroup.add(sparkPlug);

    // Exhaust Header Pipe (exhaust)
    const exhaustMat = makePartMat(0xc4cdd8);
    const header = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.75, 16), exhaustMat);
    header.position.set(0.56, 0.42, 0.18);
    header.rotation.z = -0.78;
    header.userData.subsystem = 'exhaust';
    partMeshes.exhaust.push(header);
    engineGroup.add(header);

    // Stator / Battery Module (battery)
    const batteryMat = makePartMat(0x35c98a);
    const statorCover = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 24), batteryMat);
    statorCover.rotation.x = Math.PI / 2;
    statorCover.position.set(-0.18, 0.04, 0.34);
    statorCover.userData.subsystem = 'battery';
    partMeshes.battery.push(statorCover);
    engineGroup.add(statorCover);

    // Drive Sprocket & Chain (chain)
    const chainMat = makePartMat(0xd4a348);
    const sprocket = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.06, 20), chainMat);
    sprocket.rotation.x = Math.PI / 2;
    sprocket.position.set(-0.56, -0.04, -0.26);
    sprocket.userData.subsystem = 'chain';
    partMeshes.chain.push(sprocket);
    engineGroup.add(sprocket);

    scene.add(engineGroup);

    // Raycaster for clicking engine parts
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const handleClick = (e: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(engineGroup.children, true);
      const hitSub = hits.find((h) => h.object.userData?.subsystem)?.object.userData.subsystem;
      if (hitSub && onSelectRef.current) {
        onSelectRef.current(hitSub);
      }
    };
    renderer.domElement.addEventListener('click', handleClick);

    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    const tick = () => {
      if (disposed) return;
      const dt = clock.getDelta();
      const t = clock.getElapsedTime();
      engineGroup.rotation.y += dt * 0.25;

      const active = highlightedRef.current;
      (Object.keys(partMeshes) as Exclude<EngineSubsystem, 'all'>[]).forEach((sub) => {
        const isLit = active === sub;
        partMeshes[sub].forEach((mesh) => {
          const mat = mesh.material as THREE.MeshStandardMaterial;
          mat.emissive.setHex(isLit ? 0xe53935 : 0x000000);
          mat.emissiveIntensity = isLit ? 1.1 + Math.sin(t * 5) * 0.45 : 0;
        });
      });

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        frameId = window.setTimeout(tick, 90);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    const ro = new ResizeObserver(() => {
      if (!container || disposed) return;
      const nw = container.clientWidth || 360;
      const nh = container.clientHeight || 240;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    });
    ro.observe(container);
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      renderer.domElement.removeEventListener('click', handleClick);
      controls.dispose();
      envTex.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      renderer.dispose();
    };
  }, []);

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-[var(--border)] ${
        isDark
          ? 'bg-gradient-to-b from-[#1D232C] to-[#11151B]'
          : 'bg-gradient-to-b from-[#FFFFFF] to-[#EAE7DF]'
      } ${className}`}
    >
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
    </div>
  );
};
