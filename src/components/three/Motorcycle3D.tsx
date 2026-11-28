import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { VehicleCategory } from '../../types/bikesos';
import { useTheme } from '../../context/ThemeContext';

interface Motorcycle3DProps {
  category?: VehicleCategory;
  accentColor?: string;
  interactive?: boolean;
  emergencyPulse?: boolean;
  className?: string;
  fallbackImage?: string;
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

export const Motorcycle3D: React.FC<Motorcycle3DProps> = ({
  category = 'sport',
  accentColor = '#E53935',
  interactive = true,
  emergencyPulse = false,
  className = 'w-full h-56',
  fallbackImage,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      const isSoftwareGl = detectSoftwareGl();
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      const w = container.clientWidth || 360;
      const h = container.clientHeight || 220;
      renderer.setSize(w, h);
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.fog = new THREE.FogExp2(isDark ? 0x11151b : 0xf2efe9, 0.038);

      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTexture;
      pmremGenerator.dispose();

      const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 100);
      camera.position.set(3.2, 1.55, 3.6);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.06;
      controls.enablePan = false;
      controls.enableZoom = interactive;
      controls.enableRotate = interactive;
      controls.minDistance = 2.4;
      controls.maxDistance = 6.2;
      controls.minPolarAngle = 0.35;
      controls.maxPolarAngle = Math.PI / 2 - 0.06;
      controls.target.set(0, 0.52, 0);

      // Warm key + studio sky/ground fill + accent rim
      const hemi = new THREE.HemisphereLight(
        isDark ? 0x9cb4d8 : 0xffffff,
        isDark ? 0x171a20 : 0xd6d2c9,
        isDark ? 0.78 : 1.05
      );
      scene.add(hemi);

      const keyLight = new THREE.DirectionalLight(0xfff1e0, 2.2);
      keyLight.position.set(4, 6, 4);
      if (!isSoftwareGl) {
        keyLight.castShadow = true;
        keyLight.shadow.mapSize.set(1024, 1024);
        keyLight.shadow.camera.left = -3;
        keyLight.shadow.camera.right = 3;
        keyLight.shadow.camera.top = 3;
        keyLight.shadow.camera.bottom = -3;
        keyLight.shadow.bias = -0.0005;
      }
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(
        emergencyPulse ? 0xe53935 : 0x5c7cfa,
        emergencyPulse ? 2.4 : 1.15
      );
      rimLight.position.set(-4, 3, -3);
      scene.add(rimLight);

      // Materials
      const paintMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(accentColor),
        metalness: 0.78,
        roughness: 0.22,
        clearcoat: 1.0,
        clearcoatRoughness: 0.12,
      });
      const frameMat = new THREE.MeshStandardMaterial({
        color: 0x20252e,
        metalness: 0.85,
        roughness: 0.38,
      });
      const chromeMat = new THREE.MeshStandardMaterial({
        color: 0xd6dce5,
        metalness: 0.96,
        roughness: 0.14,
      });
      const rubberMat = new THREE.MeshStandardMaterial({
        color: 0x15171c,
        metalness: 0.05,
        roughness: 0.88,
      });
      const seatMat = new THREE.MeshStandardMaterial({
        color: 0x1d2026,
        metalness: 0.08,
        roughness: 0.74,
      });
      const headlampMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xfff5dc,
        emissiveIntensity: 1.8,
        roughness: 0.15,
      });
      const tailMat = new THREE.MeshStandardMaterial({
        color: 0xe53935,
        emissive: 0xe53935,
        emissiveIntensity: emergencyPulse ? 2.8 : 1.4,
        roughness: 0.2,
      });

      // Composite 10+ part Procedural Two-Wheeler Group
      const bikeGroup = new THREE.Group();

      const isScooter = category === 'scooter' || category === 'ev';
      const isCruiser = category === 'cruiser';
      const wheelRadius = isScooter ? 0.31 : 0.41;
      const wheelTube = isScooter ? 0.085 : 0.095;
      const wheelbase = isScooter ? 1.42 : isCruiser ? 1.62 : 1.54;

      const buildWheel = (xPos: number) => {
        const wg = new THREE.Group();
        wg.position.set(xPos, wheelRadius, 0);

        const tire = new THREE.Mesh(new THREE.TorusGeometry(wheelRadius - wheelTube * 0.45, wheelTube, 18, 36), rubberMat);
        tire.castShadow = !isSoftwareGl;
        wg.add(tire);

        const rim = new THREE.Mesh(
          new THREE.TorusGeometry(wheelRadius - wheelTube * 1.15, 0.025, 10, 32),
          chromeMat
        );
        wg.add(rim);

        const hub = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.08, 0.12, 16),
          frameMat
        );
        hub.rotation.x = Math.PI / 2;
        wg.add(hub);

        // Brake rotor
        const rotor = new THREE.Mesh(
          new THREE.CylinderGeometry(wheelRadius * 0.56, wheelRadius * 0.56, 0.015, 24),
          chromeMat
        );
        rotor.rotation.x = Math.PI / 2;
        rotor.position.z = 0.065;
        wg.add(rotor);

        // Spokes
        const spokeCount = isCruiser ? 8 : 5;
        for (let i = 0; i < spokeCount; i++) {
          const spoke = new THREE.Mesh(
            new THREE.BoxGeometry(0.024, (wheelRadius - wheelTube) * 1.8, 0.02),
            frameMat
          );
          spoke.rotation.z = (i * Math.PI) / spokeCount;
          wg.add(spoke);
        }

        return wg;
      };

      const frontWheel = buildWheel(wheelbase / 2);
      const rearWheel = buildWheel(-wheelbase / 2);
      bikeGroup.add(frontWheel, rearWheel);

      // Swingarm & Chassis Frame
      const swingarm = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.07, 0.22), frameMat);
      swingarm.position.set(-wheelbase / 2 + 0.34, wheelRadius + 0.04, 0);
      swingarm.rotation.z = 0.12;
      bikeGroup.add(swingarm);

      // Engine / Drivetrain Block
      const engineBlock = new THREE.Mesh(
        new THREE.BoxGeometry(isScooter ? 0.46 : 0.42, isScooter ? 0.24 : 0.38, 0.28),
        frameMat
      );
      engineBlock.position.set(isScooter ? -0.35 : 0.02, wheelRadius + 0.18, 0);
      engineBlock.castShadow = !isSoftwareGl;
      bikeGroup.add(engineBlock);

      const clutchCover = new THREE.Mesh(
        new THREE.CylinderGeometry(0.13, 0.13, 0.32, 20),
        chromeMat
      );
      clutchCover.rotation.x = Math.PI / 2;
      clutchCover.position.set(isScooter ? -0.45 : -0.05, wheelRadius + 0.1, 0);
      bikeGroup.add(clutchCover);

      // Exhaust Muffler
      const exhaust = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.045, 0.72, 16),
        chromeMat
      );
      exhaust.rotation.z = Math.PI / 2 - 0.14;
      exhaust.position.set(-0.46, wheelRadius + 0.05, 0.18);
      bikeGroup.add(exhaust);

      // Body / Tank / Floorboard
      if (isScooter) {
        const floorboard = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.08, 0.34), frameMat);
        floorboard.position.set(0.08, wheelRadius + 0.04, 0);
        bikeGroup.add(floorboard);

        const rearBody = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.32, 0.38), paintMat);
        rearBody.position.set(-0.42, wheelRadius + 0.34, 0);
        rearBody.castShadow = !isSoftwareGl;
        bikeGroup.add(rearBody);

        const frontApron = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.64, 0.34), paintMat);
        frontApron.position.set(0.45, wheelRadius + 0.42, 0);
        frontApron.rotation.z = 0.22;
        frontApron.castShadow = !isSoftwareGl;
        bikeGroup.add(frontApron);
      } else {
        // Sculpted Fuel Tank
        const tank = new THREE.Mesh(
          new THREE.BoxGeometry(0.56, 0.25, 0.32),
          paintMat
        );
        tank.position.set(0.16, wheelRadius + 0.56, 0);
        tank.rotation.z = isCruiser ? -0.06 : -0.18;
        tank.castShadow = !isSoftwareGl;
        bikeGroup.add(tank);

        const sideFairing = new THREE.Mesh(
          new THREE.BoxGeometry(0.44, 0.22, 0.28),
          frameMat
        );
        sideFairing.position.set(-0.1, wheelRadius + 0.38, 0);
        bikeGroup.add(sideFairing);

        const tailCowl = new THREE.Mesh(
          new THREE.BoxGeometry(0.48, 0.12, 0.24),
          paintMat
        );
        tailCowl.position.set(-0.58, wheelRadius + 0.52, 0);
        tailCowl.rotation.z = 0.22;
        bikeGroup.add(tailCowl);
      }

      // Seat
      const seat = new THREE.Mesh(
        new THREE.BoxGeometry(isScooter ? 0.68 : 0.64, 0.11, 0.27),
        seatMat
      );
      seat.position.set(-0.34, wheelRadius + (isScooter ? 0.53 : 0.5), 0);
      seat.rotation.z = isScooter ? 0.04 : 0.08;
      bikeGroup.add(seat);

      // Front Forks & Handlebars
      const forkLen = isScooter ? 0.58 : 0.78;
      [-0.09, 0.09].forEach((zOff) => {
        const fork = new THREE.Mesh(
          new THREE.CylinderGeometry(0.025, 0.025, forkLen, 12),
          chromeMat
        );
        fork.position.set(wheelbase / 2 - 0.16, wheelRadius + forkLen * 0.42, zOff);
        fork.rotation.z = 0.32;
        bikeGroup.add(fork);
      });

      const handlebar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.02, 0.66, 12),
        frameMat
      );
      handlebar.rotation.x = Math.PI / 2;
      handlebar.position.set(wheelbase / 2 - 0.32, wheelRadius + (isScooter ? 0.82 : 0.72), 0);
      bikeGroup.add(handlebar);

      // Headlamp & Tail Lamp
      const headlamp = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.09, 0.12, 18),
        headlampMat
      );
      headlamp.rotation.z = Math.PI / 2;
      headlamp.position.set(wheelbase / 2 - 0.16, wheelRadius + (isScooter ? 0.58 : 0.56), 0);
      bikeGroup.add(headlamp);

      const tailLight = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.16), tailMat);
      tailLight.position.set(-wheelbase / 2 - 0.08, wheelRadius + 0.52, 0);
      bikeGroup.add(tailLight);

      // Front Fender
      const fender = new THREE.Mesh(
        new THREE.TorusGeometry(wheelRadius + 0.05, 0.04, 8, 16, Math.PI * 0.55),
        paintMat
      );
      fender.position.set(wheelbase / 2, wheelRadius, 0);
      fender.rotation.z = 0.65;
      bikeGroup.add(fender);

      // Ground Showroom Disc + Contact Shadow
      const platform = new THREE.Mesh(
        new THREE.CylinderGeometry(1.55, 1.65, 0.04, 48),
        new THREE.MeshStandardMaterial({
          color: isDark ? 0x1d232c : 0xe9edf1,
          metalness: isDark ? 0.4 : 0.15,
          roughness: isDark ? 0.65 : 0.48,
        })
      );
      platform.position.y = -0.02;
      platform.receiveShadow = !isSoftwareGl;
      scene.add(platform);

      const ringGeo = new THREE.RingGeometry(1.48, 1.53, 48);
      const ringMat = new THREE.MeshBasicMaterial({
        color: emergencyPulse ? 0xd92732 : isDark ? 0x303844 : 0xcbd2da,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.005;
      scene.add(ring);

      scene.add(bikeGroup);

      // Animation / Render Loop
      let frameId = 0;
      let disposed = false;
      const clock = new THREE.Clock();

      function afterDraw(cb: () => void) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl || !gl.fenceSync) {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      }

      const tick = () => {
        if (disposed) return;
        const dt = clock.getDelta();
        const elapsed = clock.getElapsedTime();

        if (!prefersReducedMotion) {
          bikeGroup.rotation.y += dt * (emergencyPulse ? 0.55 : 0.28);
          if (emergencyPulse) {
            const s = 1 + Math.sin(elapsed * 4.5) * 0.04;
            ring.scale.set(s, s, 1);
            tailMat.emissiveIntensity = 1.6 + Math.sin(elapsed * 6) * 1.1;
          }
        }
        controls.update();
        renderer.render(scene, camera);

        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          frameId = requestAnimationFrame(tick);
        }
      };

      const onResize = () => {
        if (!container || disposed) return;
        const nw = container.clientWidth || 360;
        const nh = container.clientHeight || 220;
        camera.aspect = nw / nh;
        camera.updateProjectionMatrix();
        renderer.setSize(nw, nh);
      };

      const ro = new ResizeObserver(onResize);
      ro.observe(container);
      tick();

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        ro.disconnect();
        controls.dispose();
        envTexture.dispose();
        scene.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry.dispose();
            if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
            else obj.material.dispose();
          }
        });
        renderer.dispose();
      };
    } catch {
      setWebglFailed(true);
    }
  }, [category, accentColor, interactive, emergencyPulse, isDark]);

  if (webglFailed && fallbackImage) {
    return (
      <div className={`relative overflow-hidden rounded-2xl bg-[var(--surface-secondary)] ${className}`}>
        <img
          src={fallbackImage}
          alt="Two-wheeler preview"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden rounded-2xl ${
        isDark
          ? 'bg-[radial-gradient(circle_at_center,#252D37_0%,#11151B_100%)]'
          : 'bg-[radial-gradient(circle_at_center,#FFFFFF_0%,#EDEAE2_100%)]'
      } ${className}`}
    >
      <div ref={mountRef} className="w-full h-full" />
    </div>
  );
};
