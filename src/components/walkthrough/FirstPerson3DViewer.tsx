import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Moon, Pause, Play, RotateCcw, Sun, Sunset } from 'lucide-react';
import { sanitizeUrl } from '../../lib/security';

type LightingMood = 'day' | 'evening' | 'night';
type GraphicsQuality = 'low' | 'medium' | 'high';
type CameraMode = 'manual' | 'auto_tour';

interface FirstPerson3DViewerProps {
  modelUrl: string;
  title?: string;
}

interface TourPose {
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
}

interface ResumeTransition {
  startPos: THREE.Vector3;
  startQuat: THREE.Quaternion;
  startFov: number;
  targetPos: THREE.Vector3;
  targetQuat: THREE.Quaternion;
  targetAngle: number;
  elapsed: number;
  duration: number;
}

const BASE_FOV = 62;
const FOV_MIN = 28;
const FOV_MAX = 82;
const PITCH_MIN = -1.42; // ~-81 deg to prevent camera flip
const PITCH_MAX = 1.42;  // ~+81 deg
const BASE_ROT_SENSITIVITY = 0.0045;
const WAYPOINT_COUNT = 8;
const WAYPOINT_STEP = (Math.PI * 2) / WAYPOINT_COUNT;
const TOUR_ANGULAR_SPEED = 0.22; // rad/s
const WORLD_UP = new THREE.Vector3(0, 1, 0);

const MOODS: Record<LightingMood, { label: string; bg: number; hemi: number; sun: number; sunColor: number; sunPos: [number, number, number] }> = {
  day: { label: 'Day', bg: 0x1a1a1d, hemi: 1.0, sun: 2.2, sunColor: 0xfff5e4, sunPos: [10, 14, 10] },
  evening: { label: 'Evening', bg: 0x1c141d, hemi: 0.65, sun: 2.0, sunColor: 0xffa06b, sunPos: [-12, 5, 8] },
  night: { label: 'Night', bg: 0x0b0a14, hemi: 0.38, sun: 1.35, sunColor: 0xa78bfa, sunPos: [4, 10, -8] },
};

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function normalizeAngle(a: number): number {
  const twoPi = Math.PI * 2;
  return ((a % twoPi) + twoPi) % twoPi;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function formatVec3(v: THREE.Vector3): string {
  return `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;
}

function formatQuat(q: THREE.Quaternion): string {
  return `${q.x.toFixed(4)},${q.y.toFixed(4)},${q.z.toFixed(4)},${q.w.toFixed(4)}`;
}

export function FirstPerson3DViewer({ modelUrl, title = 'Interactive 3D Model' }: FirstPerson3DViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mood, setMood] = useState<LightingMood>('day');
  const [quality, setQuality] = useState<GraphicsQuality>('medium');
  const [cameraMode, setCameraMode] = useState<CameraMode>('manual');
  const [hasPausedTour, setHasPausedTour] = useState(false);
  const [activeWaypoint, setActiveWaypoint] = useState(1);
  const [moveSpeed, setMoveSpeed] = useState(4.5);
  const [lookSensitivity, setLookSensitivity] = useState(1.0);

  const controlsRef = useRef<{
    mood: LightingMood;
    mode: CameraMode;
    hasPausedTour: boolean;
    speed: number;
    lookSensitivity: number;
    touchMove: { fwd: number; right: number };
    reset?: () => void;
    pauseTour?: () => void;
    startOrResumeTour?: () => void;
    restartTour?: () => void;
    interruptForUserInput?: () => void;
    applyMood?: (m: LightingMood) => void;
    applyQuality?: (q: GraphicsQuality) => void;
  }>({
    mood: 'day',
    mode: 'manual',
    hasPausedTour: false,
    speed: 4.5,
    lookSensitivity: 1.0,
    touchMove: { fwd: 0, right: 0 },
  });

  useEffect(() => {
    controlsRef.current.mood = mood;
    controlsRef.current.applyMood?.(mood);
  }, [mood]);

  useEffect(() => {
    controlsRef.current.applyQuality?.(quality);
  }, [quality]);

  useEffect(() => {
    controlsRef.current.speed = moveSpeed;
  }, [moveSpeed]);

  useEffect(() => {
    controlsRef.current.lookSensitivity = lookSensitivity;
  }, [lookSensitivity]);

  useEffect(() => {
    const container = containerRef.current;
    const safeUrl = sanitizeUrl(modelUrl, { allowRelative: true });
    if (!container || !safeUrl) {
      setError('Invalid or missing 3D model URL.');
      setLoading(false);
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setError('WebGL is unavailable on this browser or graphics device. Use Film or 360° mode instead.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    setProgress(0);
    setCameraMode('manual');
    setHasPausedTour(false);
    setActiveWaypoint(1);
    controlsRef.current.mode = 'manual';
    controlsRef.current.hasPausedTour = false;

    const w = container.clientWidth || 800;
    const h = container.clientHeight || 500;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(w, h);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.domElement.style.touchAction = 'none';
    renderer.domElement.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(MOODS.day.bg);

    const camera = new THREE.PerspectiveCamera(BASE_FOV, w / Math.max(1, h), 0.1, 500);
    camera.rotation.order = 'YXZ';

    const hemi = new THREE.HemisphereLight(0xf4f2ed, 0x242421, MOODS.day.hemi);
    const sun = new THREE.DirectionalLight(MOODS.day.sunColor, MOODS.day.sun);
    sun.position.set(...MOODS.day.sunPos);
    scene.add(hemi, sun);

    const grid = new THREE.GridHelper(60, 30, 0x6b5b95, 0x2d293a);
    scene.add(grid);

    const raycaster = new THREE.Raycaster();
    let colliders: THREE.Object3D[] = [];
    let bounds = new THREE.Box3(new THREE.Vector3(-12, 0, -12), new THREE.Vector3(12, 6, 12));
    let eyeHeight = 1.65;
    let homePos = new THREE.Vector3(0, 2.2, 10);
    let modelRoot: THREE.Object3D | null = null;
    let cancelled = false;

    // Single camera controller state (manual look + auto-tour route share one camera)
    let yaw = 0;
    let pitch = -0.14;
    let targetYaw = yaw;
    let targetPitch = pitch;
    let targetFov = BASE_FOV;
    let needsManualRotationWrite = false;
    let tourAngle = 0;
    let pausedTourAngle = 0;
    let resumeTransition: ResumeTransition | null = null;
    let lastUiWaypoint = 1;
    let telemetryTimer = 0;

    // Reusable scratch objects (zero per-frame allocations)
    const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
    const _lookMatrix = new THREE.Matrix4();
    const _lookTarget = new THREE.Vector3();
    const _forward = new THREE.Vector3();
    const _right = new THREE.Vector3();
    const _moveVec = new THREE.Vector3();

    const syncDatasetTelemetry = () => {
      container.dataset.cameraMode = controlsRef.current.mode;
      container.dataset.camPos = formatVec3(camera.position);
      container.dataset.camQuat = formatQuat(camera.quaternion);
      container.dataset.camFov = camera.fov.toFixed(2);
      container.dataset.tourWp = String(lastUiWaypoint);
      container.dataset.tourAngle = normalizeAngle(tourAngle).toFixed(4);
    };

    const syncAnglesFromCamera = () => {
      camera.rotation.order = 'YXZ';
      _euler.setFromQuaternion(camera.quaternion, 'YXZ');
      yaw = _euler.y;
      pitch = clamp(_euler.x, PITCH_MIN, PITCH_MAX);
      targetYaw = yaw;
      targetPitch = pitch;
      targetFov = clamp(camera.fov, FOV_MIN, FOV_MAX);
      needsManualRotationWrite = false;
    };

    const getTourPose = (angle: number): TourPose => {
      const radius = Math.max(10, bounds.max.z * 0.9);
      const y = Math.max(eyeHeight + 1.5, 4);
      const pos = new THREE.Vector3(Math.sin(angle) * radius, y, Math.cos(angle) * radius);
      _lookTarget.set(0, eyeHeight * 0.6, 0);
      _lookMatrix.lookAt(pos, _lookTarget, WORLD_UP);
      const quat = new THREE.Quaternion().setFromRotationMatrix(_lookMatrix);
      return { pos, quat };
    };

    const computeNextWaypointAngle = (currentPos: THREE.Vector3): number => {
      // Derive forward orbital angle from current world position if far enough from center,
      // otherwise continue from the angle where Auto Tour last paused.
      const horizDist = Math.hypot(currentPos.x, currentPos.z);
      const baseAngle = horizDist > 1.0 ? normalizeAngle(Math.atan2(currentPos.x, currentPos.z)) : normalizeAngle(pausedTourAngle);
      const idx = Math.floor((baseAngle + 0.08) / WAYPOINT_STEP) + 1;
      return idx * WAYPOINT_STEP;
    };

    const beginTransitionToAngle = (destAngle: number) => {
      const pose = getTourPose(destAngle);
      const dist = camera.position.distanceTo(pose.pos);
      const angDiff = camera.quaternion.angleTo(pose.quat);
      const duration = clamp(Math.max(dist / 6.0, angDiff / 0.85), 0.75, 2.8);
      resumeTransition = {
        startPos: camera.position.clone(),
        startQuat: camera.quaternion.clone(),
        startFov: camera.fov,
        targetPos: pose.pos,
        targetQuat: pose.quat,
        targetAngle: destAngle,
        elapsed: 0,
        duration,
      };
      controlsRef.current.mode = 'auto_tour';
      controlsRef.current.hasPausedTour = false;
      setCameraMode('auto_tour');
      setHasPausedTour(false);
      syncDatasetTelemetry();
    };

    const interruptAutoTour = () => {
      if (controlsRef.current.mode !== 'auto_tour' && !resumeTransition) return;
      // Preserve exact camera world position, quaternion, and FOV — zero jump on handover.
      pausedTourAngle = resumeTransition ? tourAngle : tourAngle;
      resumeTransition = null;
      syncAnglesFromCamera();
      controlsRef.current.mode = 'manual';
      controlsRef.current.hasPausedTour = true;
      setCameraMode('manual');
      setHasPausedTour(true);
      syncDatasetTelemetry();
    };

    const startOrResumeTour = () => {
      if (controlsRef.current.mode === 'auto_tour') return;
      if (controlsRef.current.hasPausedTour) {
        // Continue smoothly from current camera pose to the next suitable waypoint.
        const nextAngle = computeNextWaypointAngle(camera.position);
        beginTransitionToAngle(nextAngle);
      } else {
        // Fresh Auto Tour also transitions smoothly from current view to nearest forward waypoint.
        const nextAngle = computeNextWaypointAngle(camera.position);
        beginTransitionToAngle(nextAngle);
      }
    };

    const restartTour = () => {
      // Explicit restart transitions smoothly back to Waypoint 1 without an abrupt snap.
      beginTransitionToAngle(0);
    };

    const resetView = () => {
      resumeTransition = null;
      controlsRef.current.mode = 'manual';
      controlsRef.current.hasPausedTour = false;
      camera.position.copy(homePos);
      camera.fov = BASE_FOV;
      camera.updateProjectionMatrix();
      yaw = 0;
      pitch = -0.14;
      targetYaw = yaw;
      targetPitch = pitch;
      targetFov = BASE_FOV;
      needsManualRotationWrite = false;
      camera.rotation.order = 'YXZ';
      camera.rotation.set(pitch, yaw, 0);
      tourAngle = 0;
      pausedTourAngle = 0;
      lastUiWaypoint = 1;
      setCameraMode('manual');
      setHasPausedTour(false);
      setActiveWaypoint(1);
      syncDatasetTelemetry();
    };

    const applyMood = (m: LightingMood) => {
      const cfg = MOODS[m];
      scene.background = new THREE.Color(cfg.bg);
      hemi.intensity = cfg.hemi;
      sun.intensity = cfg.sun;
      sun.color.setHex(cfg.sunColor);
      sun.position.set(...cfg.sunPos);
    };

    const applyQuality = (q: GraphicsQuality) => {
      const maxDpr = q === 'low' ? 1.0 : q === 'medium' ? 1.5 : 2.0;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
      renderer.setSize(container.clientWidth || w, container.clientHeight || h);
    };

    controlsRef.current.reset = resetView;
    controlsRef.current.pauseTour = interruptAutoTour;
    controlsRef.current.startOrResumeTour = startOrResumeTour;
    controlsRef.current.restartTour = restartTour;
    controlsRef.current.interruptForUserInput = interruptAutoTour;
    controlsRef.current.applyMood = applyMood;
    controlsRef.current.applyQuality = applyQuality;
    applyMood(controlsRef.current.mood || 'day');

    const loader = new GLTFLoader();
    loader.setWithCredentials(true);
    loader.load(
      safeUrl,
      (gltf) => {
        if (cancelled) return;
        modelRoot = gltf.scene;
        const rawBox = new THREE.Box3().setFromObject(modelRoot);
        const size = rawBox.getSize(new THREE.Vector3());
        const center = rawBox.getCenter(new THREE.Vector3());
        const maxSpan = Math.max(size.x, size.y, size.z, 1);
        const scale = 14 / maxSpan;
        modelRoot.scale.setScalar(scale);
        modelRoot.position.set(-center.x * scale, -rawBox.min.y * scale, -center.z * scale);
        scene.add(modelRoot);

        bounds = new THREE.Box3().setFromObject(modelRoot).expandByScalar(6);
        colliders = [];
        modelRoot.traverse((obj) => {
          if (obj instanceof THREE.Mesh) colliders.push(obj);
        });
        eyeHeight = Math.max(1.2, Math.min(2.0, bounds.max.y * 0.35));
        homePos = new THREE.Vector3(0, Math.max(eyeHeight + 0.6, 2.2), Math.max(9, bounds.max.z * 0.95));
        resetView();
        setLoading(false);
      },
      (evt) => {
        if (evt.total > 0) setProgress(Math.min(99, Math.round((evt.loaded / evt.total) * 100)));
      },
      () => {
        if (!cancelled) {
          setError(`Failed to load 3D model (${title}).`);
          setLoading(false);
        }
      }
    );

    // Input handling:
    // - Drag (mouse or 1-finger touch) rotates viewing direction ONLY (position unchanged).
    // - Wheel / 2-finger pinch adjusts camera FOV zoom ONLY (position unchanged).
    // - WASD / Arrow keys / D-pad walk horizontally with collision guard.
    // Any manual input immediately interrupts Auto Tour while preserving exact pose.
    const keys = new Set<string>();
    const activePointers = new Map<number, { x: number; y: number }>();
    let lastPinchDist: number | null = null;
    const MOVEMENT_KEYS = new Set(['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright']);

    const getPinchDistance = (): number | null => {
      if (activePointers.size < 2) return null;
      const pts = Array.from(activePointers.values());
      return Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag && ['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;
      const key = e.key.toLowerCase();
      if (MOVEMENT_KEYS.has(key)) {
        interruptAutoTour();
      }
      keys.add(key);
    };
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
    const onWindowBlur = () => {
      keys.clear();
      activePointers.clear();
      lastPinchDist = null;
      controlsRef.current.touchMove = { fwd: 0, right: 0 };
    };

    const onPointerDown = (e: PointerEvent) => {
      // Stop Auto Tour immediately and preserve exact pose before pointer drag modifies rotation.
      interruptAutoTour();
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activePointers.size === 2) {
        lastPinchDist = getPinchDistance();
      } else {
        lastPinchDist = null;
      }
      try {
        renderer.domElement.setPointerCapture(e.pointerId);
      } catch {
        // Ignore browsers/synthetic events that disallow pointer capture.
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const prev = activePointers.get(e.pointerId);
      if (!prev) return;
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (activePointers.size >= 2) {
        // Pinch gesture adjusts FOV zoom without changing camera world position.
        const dist = getPinchDistance();
        if (dist !== null && lastPinchDist !== null && lastPinchDist > 4) {
          const delta = lastPinchDist - dist;
          targetFov = clamp(targetFov + delta * 0.14, FOV_MIN, FOV_MAX);
        }
        lastPinchDist = dist;
        return;
      }

      if (dx !== 0 || dy !== 0) {
        const sens = BASE_ROT_SENSITIVITY * (controlsRef.current.lookSensitivity || 1.0);
        targetYaw -= dx * sens;
        targetPitch = clamp(targetPitch - dy * sens, PITCH_MIN, PITCH_MAX);
        needsManualRotationWrite = true;
      }
    };

    const onPointerEnd = (e: PointerEvent) => {
      activePointers.delete(e.pointerId);
      if (activePointers.size < 2) lastPinchDist = null;
      try {
        if (renderer.domElement.hasPointerCapture(e.pointerId)) {
          renderer.domElement.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore capture release errors.
      }
      syncDatasetTelemetry();
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      // Interrupt Auto Tour seamlessly and zoom via FOV so camera.position never shifts.
      interruptAutoTour();
      const delta = clamp(e.deltaY * 0.04, -10, 10);
      targetFov = clamp(targetFov + delta, FOV_MIN, FOV_MAX);
      syncDatasetTelemetry();
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerEnd);
    window.addEventListener('pointercancel', onPointerEnd);
    dom.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);

    const resizeObs = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => {
          const nw = container.clientWidth || w;
          const nh = container.clientHeight || h;
          camera.aspect = nw / Math.max(1, nh);
          camera.updateProjectionMatrix();
          renderer.setSize(nw, nh);
        })
      : null;
    resizeObs?.observe(container);

    const clock = new THREE.Clock();
    let raf = 0;

    const animate = () => {
      raf = requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());

      if (controlsRef.current.mode === 'auto_tour') {
        if (resumeTransition) {
          resumeTransition.elapsed += dt;
          const rawT = clamp(resumeTransition.elapsed / resumeTransition.duration, 0, 1);
          const ease = easeInOutCubic(rawT);
          camera.position.lerpVectors(resumeTransition.startPos, resumeTransition.targetPos, ease);
          camera.quaternion.slerpQuaternions(resumeTransition.startQuat, resumeTransition.targetQuat, ease);
          const nextFov = THREE.MathUtils.lerp(resumeTransition.startFov, BASE_FOV, ease);
          if (Math.abs(nextFov - camera.fov) > 0.001) {
            camera.fov = nextFov;
            camera.updateProjectionMatrix();
          }
          if (rawT >= 1) {
            tourAngle = resumeTransition.targetAngle;
            resumeTransition = null;
          }
        } else {
          tourAngle += dt * TOUR_ANGULAR_SPEED;
          const pose = getTourPose(tourAngle);
          camera.position.copy(pose.pos);
          camera.quaternion.copy(pose.quat);
        }

        // Track waypoint indicator and mirror Euler angles safely for seamless handover.
        const wp = (Math.floor(normalizeAngle(tourAngle) / WAYPOINT_STEP) % WAYPOINT_COUNT) + 1;
        if (wp !== lastUiWaypoint) {
          lastUiWaypoint = wp;
          setActiveWaypoint(wp);
        }
        pausedTourAngle = tourAngle;
        _euler.setFromQuaternion(camera.quaternion, 'YXZ');
        yaw = _euler.y;
        pitch = clamp(_euler.x, PITCH_MIN, PITCH_MAX);
        targetYaw = yaw;
        targetPitch = pitch;
        targetFov = camera.fov;
      } else {
        // MANUAL MODE: automatic tour updates are completely stopped.
        const tm = controlsRef.current.touchMove;
        let fwdInput = tm.fwd;
        let rightInput = tm.right;
        if (keys.has('w') || keys.has('arrowup')) fwdInput += 1;
        if (keys.has('s') || keys.has('arrowdown')) fwdInput -= 1;
        if (keys.has('d') || keys.has('arrowright')) rightInput += 1;
        if (keys.has('a') || keys.has('arrowleft')) rightInput -= 1;

        if (fwdInput !== 0 || rightInput !== 0) {
          _forward.set(-Math.sin(yaw), 0, -Math.cos(yaw));
          _right.set(Math.cos(yaw), 0, -Math.sin(yaw));
          _moveVec.set(0, 0, 0).addScaledVector(_forward, fwdInput).addScaledVector(_right, rightInput).normalize();
          const step = (controlsRef.current.speed || 4.5) * dt;

          let blocked = false;
          if (colliders.length > 0) {
            raycaster.set(camera.position, _moveVec);
            raycaster.far = step + 0.55;
            const hits = raycaster.intersectObjects(colliders, false);
            if (hits.length > 0) blocked = true;
          }
          if (!blocked) {
            camera.position.addScaledVector(_moveVec, step);
          }
          camera.position.x = clamp(camera.position.x, bounds.min.x, bounds.max.x);
          camera.position.z = clamp(camera.position.z, bounds.min.z, bounds.max.z);
          if (camera.position.y < eyeHeight) camera.position.y = eyeHeight;
        }

        // Smooth manual rotation damping — ONLY touches quaternion when visitor actually rotated.
        const rotAlpha = 1 - Math.exp(-16 * dt);
        if (needsManualRotationWrite || Math.abs(targetYaw - yaw) > 1e-6 || Math.abs(targetPitch - pitch) > 1e-6) {
          yaw += (targetYaw - yaw) * rotAlpha;
          pitch += (targetPitch - pitch) * rotAlpha;
          if (Math.abs(targetYaw - yaw) <= 1e-5) yaw = targetYaw;
          if (Math.abs(targetPitch - pitch) <= 1e-5) pitch = targetPitch;
          camera.rotation.order = 'YXZ';
          camera.rotation.set(pitch, yaw, 0);
          if (yaw === targetYaw && pitch === targetPitch) needsManualRotationWrite = false;
        }

        // Smooth FOV zoom damping — NEVER modifies camera.position.
        if (Math.abs(targetFov - camera.fov) > 0.01) {
          const fovAlpha = 1 - Math.exp(-14 * dt);
          camera.fov += (targetFov - camera.fov) * fovAlpha;
          if (Math.abs(targetFov - camera.fov) <= 0.02) camera.fov = targetFov;
          camera.updateProjectionMatrix();
        }
      }

      telemetryTimer += dt;
      if (telemetryTimer >= 0.12) {
        telemetryTimer = 0;
        syncDatasetTelemetry();
      }

      renderer.render(scene, camera);
    };

    resetView();
    animate();

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      resizeObs?.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerEnd);
      window.removeEventListener('pointercancel', onPointerEnd);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
      grid.geometry.dispose();
      (grid.material as THREE.Material).dispose();
      if (modelRoot) {
        modelRoot.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            child.geometry?.dispose();
            const mats = Array.isArray(child.material) ? child.material : [child.material];
            mats.forEach((m) => {
              if (!m) return;
              Object.values(m).forEach((val) => {
                if (val && typeof val === 'object' && 'isTexture' in val) {
                  (val as THREE.Texture).dispose();
                }
              });
              m.dispose();
            });
          }
        });
      }
      renderer.dispose();
      container.innerHTML = '';
    };
  }, [modelUrl, title]);

  const setTouchMove = (fwd: number, right: number) => {
    if (fwd !== 0 || right !== 0) {
      controlsRef.current.interruptForUserInput?.();
    }
    controlsRef.current.touchMove = { fwd, right };
  };

  return (
    <div className="relative w-full h-full bg-[#07070B] text-[#F4F2FB] overflow-hidden select-none">
      <div
        ref={containerRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
        style={{ touchAction: 'none' }}
        aria-label={title}
      />

      {loading && !error && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/55 backdrop-blur-sm font-mono-arch text-xs uppercase tracking-[0.18em]">
          Loading 3D Model... {progress}%
        </div>
      )}

      {error && (
        <div className="absolute inset-0 flex items-center justify-center p-6 bg-[#07070B]/95">
          <div className="max-w-md border border-red-400/40 bg-[#141022] p-6 text-center space-y-2">
            <div className="font-mono-arch text-[11px] uppercase text-red-300">3D Mode Unavailable</div>
            <p className="text-sm text-[#D8D3E8]">{error}</p>
          </div>
        </div>
      )}

      {/* Top-left Lighting, Quality & Camera Mode Bar */}
      <div className="absolute top-16 left-3 right-3 md:left-5 md:right-auto z-10 flex flex-wrap items-center gap-1.5">
        {(['day', 'evening', 'night'] as LightingMood[]).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMood(m)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 border font-mono-arch text-[10px] uppercase backdrop-blur-md cursor-pointer ${
              mood === m ? 'bg-[#A78BFA] text-[#0D0A16] border-[#A78BFA] font-bold' : 'bg-[#0D0A16]/75 border-white/20'
            }`}
          >
            {m === 'day' ? <Sun className="w-3 h-3" /> : m === 'evening' ? <Sunset className="w-3 h-3" /> : <Moon className="w-3 h-3" />}
            <span>{MOODS[m].label}</span>
          </button>
        ))}
        <select
          aria-label="Graphics quality"
          value={quality}
          onChange={(e) => setQuality(e.target.value as GraphicsQuality)}
          className="px-2 py-1.5 bg-[#0D0A16]/85 border border-white/20 font-mono-arch text-[10px] uppercase text-[#F4F2FB]"
        >
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
        </select>

        {cameraMode === 'auto_tour' ? (
          <button
            type="button"
            onClick={() => controlsRef.current.pauseTour?.()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#A78BFA] text-[#0D0A16] border border-[#A78BFA] font-mono-arch text-[10px] uppercase font-bold cursor-pointer"
          >
            <Pause className="w-3 h-3" />
            <span>Pause Tour</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => controlsRef.current.startOrResumeTour?.()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#0D0A16]/75 border border-white/20 font-mono-arch text-[10px] uppercase cursor-pointer hover:border-[#A78BFA]"
          >
            <Play className="w-3 h-3" />
            <span>{hasPausedTour ? 'Resume Tour' : 'Auto-Tour'}</span>
          </button>
        )}

        {cameraMode === 'manual' && hasPausedTour && (
          <button
            type="button"
            onClick={() => controlsRef.current.restartTour?.()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#0D0A16]/75 border border-white/20 font-mono-arch text-[10px] uppercase cursor-pointer hover:border-[#A78BFA]"
            title="Smoothly restart Auto Tour from viewpoint 1"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Restart</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => controlsRef.current.reset?.()}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#0D0A16]/75 border border-white/20 font-mono-arch text-[10px] uppercase cursor-pointer hover:border-[#A78BFA]"
          title="Reset camera"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Reset</span>
        </button>

        <span
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-[#0D0A16]/80 border border-white/15 font-mono-arch text-[10px] uppercase text-[#D8D3E8]"
          aria-live="polite"
        >
          <span className={`w-1.5 h-1.5 rounded-full ${cameraMode === 'auto_tour' ? 'bg-[#A78BFA] animate-pulse' : 'bg-emerald-400'}`} />
          <span>
            {cameraMode === 'auto_tour'
              ? `Auto Tour · ${activeWaypoint}/${WAYPOINT_COUNT}`
              : hasPausedTour
                ? `Manual · Paused`
                : 'Manual'}
          </span>
        </span>
      </div>

      {/* Bottom Desktop Controls Hint & Mobile Touch D-Pad */}
      <div className="absolute bottom-24 left-3 md:left-5 z-10 flex flex-wrap items-end gap-3">
        <div className="grid grid-cols-3 gap-1 md:hidden">
          <div />
          <button
            type="button"
            onPointerDown={() => setTouchMove(1, 0)}
            onPointerUp={() => setTouchMove(0, 0)}
            onPointerLeave={() => setTouchMove(0, 0)}
            onPointerCancel={() => setTouchMove(0, 0)}
            className="w-10 h-10 bg-[#0D0A16]/80 border border-[#A78BFA]/50 text-xs font-bold"
            aria-label="Move forward"
          >
            ▲
          </button>
          <div />
          <button
            type="button"
            onPointerDown={() => setTouchMove(0, -1)}
            onPointerUp={() => setTouchMove(0, 0)}
            onPointerLeave={() => setTouchMove(0, 0)}
            onPointerCancel={() => setTouchMove(0, 0)}
            className="w-10 h-10 bg-[#0D0A16]/80 border border-[#A78BFA]/50 text-xs font-bold"
            aria-label="Move left"
          >
            ◀
          </button>
          <button
            type="button"
            onPointerDown={() => setTouchMove(-1, 0)}
            onPointerUp={() => setTouchMove(0, 0)}
            onPointerLeave={() => setTouchMove(0, 0)}
            onPointerCancel={() => setTouchMove(0, 0)}
            className="w-10 h-10 bg-[#0D0A16]/80 border border-[#A78BFA]/50 text-xs font-bold"
            aria-label="Move backward"
          >
            ▼
          </button>
          <button
            type="button"
            onPointerDown={() => setTouchMove(0, 1)}
            onPointerUp={() => setTouchMove(0, 0)}
            onPointerLeave={() => setTouchMove(0, 0)}
            onPointerCancel={() => setTouchMove(0, 0)}
            className="w-10 h-10 bg-[#0D0A16]/80 border border-[#A78BFA]/50 text-xs font-bold"
            aria-label="Move right"
          >
            ▶
          </button>
        </div>

        <div className="hidden sm:flex flex-wrap items-center gap-3 px-3 py-1.5 bg-[#0D0A16]/80 border border-white/15 font-mono-arch text-[10px] uppercase">
          <span>Drag Look · Wheel / Pinch Zoom · WASD / Arrows Move</span>
          <label className="inline-flex items-center gap-1.5">
            <span>Look</span>
            <input
              type="range"
              aria-label="Rotation sensitivity"
              min={0.3}
              max={2.0}
              step={0.1}
              value={lookSensitivity}
              onChange={(e) => setLookSensitivity(Number(e.target.value))}
              className="w-14 accent-[#A78BFA]"
            />
          </label>
          <label className="inline-flex items-center gap-1.5">
            <span>Speed</span>
            <input
              type="range"
              aria-label="Movement speed"
              min={2}
              max={10}
              step={0.5}
              value={moveSpeed}
              onChange={(e) => setMoveSpeed(Number(e.target.value))}
              className="w-14 accent-[#A78BFA]"
            />
          </label>
        </div>
      </div>
    </div>
  );
}
