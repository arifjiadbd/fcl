'use client';

/* FCL Living Stadium — code-built 3D view (second Highlights option).
   Pure visual layer: reads the current ball, never touches replay logic.
   Lazy: three.js is imported only when this view is opened. */

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import styles from './LivingStadium3D.module.css';

export type StadiumBall = {
  key: number;          // position — changes every ball
  zone: number;         // 0 FineLeg 1 SquareLeg 2 MidWkt/LongOn 3 LongOff/Straight 4 Cover/Point 5 ThirdMan
  runs: number;
  wicket: boolean;
  legal: boolean;
  bowler: string;
  batter: string;
  dismissal?: 'bowled' | 'caught' | 'lbw' | 'caught & bowled' | 'stumped' | 'runout';
  fielder?: string;
  drama?: 'dropSix' | 'dropCatch' | 'misfield' | null;
};

type Props = {
  ball: StadiumBall | null;
  playing: boolean;
  lite: boolean;
  batColor: string;
  bowlColor: string;
  teams?: [string, string];
  captains?: [string, string];
  squads?: [string[], string[]];
  batTeamIndex?: number;
  atBreak?: boolean;
  overIndex?: number;
  ballInOver?: number;
  onFail: (reason?: string) => void;
  onStageClick?: () => void;
};

const ZONE_ANGLE = [2.55, 1.85, 1.05, 0.35, -0.75, -2.35]; // radians around pitch, leg side positive x

/* Camera presets: yaw/pitch/dist around the pitch + look-at point.
   Pitch runs along z: bowler's end z<0, striker's end z>0. */
type CamPreset = 'auto' | 'broadcast' | 'bowler' | 'batter' | 'aerial' | 'side' | 'custom';
const CAM_PRESETS: Record<Exclude<CamPreset, 'custom' | 'auto'>, { label: string; yaw: number; pitch: number; dist: number; look: [number, number, number] }> = {
  broadcast: { label: 'Broadcast', yaw: 0.32, pitch: 0.42, dist: 46, look: [0, 1.2, 1] },
  bowler: { label: 'Bowler', yaw: Math.PI - 0.1, pitch: 0.27, dist: 34, look: [0, 1.1, 5] },
  batter: { label: 'Batter', yaw: 0.1, pitch: 0.2, dist: 25, look: [0, 1.2, -3] },
  aerial: { label: 'Aerial', yaw: 0.72, pitch: 1.02, dist: 74, look: [0, 0, 0] },
  side: { label: 'Side', yaw: Math.PI / 2, pitch: 0.34, dist: 48, look: [0, 1.2, 0] },
};

export default function LivingStadium3D({
  ball,
  playing,
  lite,
  batColor,
  bowlColor,
  teams,
  captains,
  squads,
  batTeamIndex = 0,
  atBreak = false,
  overIndex = 0,
  ballInOver = 0,
  onFail,
  onStageClick,
}: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef({ ball, playing, atBreak, overIndex, ballInOver, squads, batTeamIndex });
  stateRef.current = { ball, playing, atBreak, overIndex, ballInOver, squads, batTeamIndex };
  const failRef = useRef(onFail);
  failRef.current = onFail;
  const stageClickRef = useRef(onStageClick);
  stageClickRef.current = onStageClick;
  type TurfMode = 'checker' | 'stripes' | 'emerald' | 'nightPro';
  const [preset, setPreset] = useState<CamPreset>('auto');
  const [night, setNight] = useState(true);
  const [turf, setTurf] = useState<TurfMode>('checker');
  const [placardZooming, setPlacardZooming] = useState(false);
  const [controlsOpen, setControlsOpen] = useState(false);
  useEffect(()=>{const open=()=>setControlsOpen(true);window.addEventListener('fcl-3d-controls',open);return()=>window.removeEventListener('fcl-3d-controls',open);},[]);
  // Portal target must live INSIDE the fullscreen element: anything portalled
  // to document.body is not rendered while another element is fullscreen.
  const [portalTarget, setPortalTarget] = useState<Element | null>(null);
  // stadiumView is rendered twice (mobile + desktop stage, one display:none).
  // Only the VISIBLE instance may render the controls portal — otherwise the
  // hidden instance's panel sits on top and its buttons change state on an
  // instance with no scene, so taps appear to do nothing.
  const [stageVisible, setStageVisible] = useState(false);
  useEffect(() => {
    const checkVisible = () => {
      const host = hostRef.current;
      setStageVisible(!!host && host.offsetParent !== null && host.clientWidth > 0 && host.clientHeight > 0);
    };
    const sync = () => { setPortalTarget(document.fullscreenElement ?? document.body); checkVisible(); };
    sync();
    const t1 = window.setTimeout(checkVisible, 60);
    const t2 = window.setTimeout(checkVisible, 350);
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync);
    window.addEventListener('resize', checkVisible);
    window.addEventListener('orientationchange', checkVisible);
    const ro = typeof ResizeObserver !== 'undefined' && hostRef.current ? new ResizeObserver(checkVisible) : null;
    if (ro && hostRef.current) ro.observe(hostRef.current);
    return () => { window.clearTimeout(t1); window.clearTimeout(t2); document.removeEventListener('fullscreenchange', sync); document.removeEventListener('webkitfullscreenchange', sync); window.removeEventListener('resize', checkVisible); window.removeEventListener('orientationchange', checkVisible); ro?.disconnect(); };
  }, []);
  const teamKey = (teams ?? []).join('|');
  const captainKey = (captains ?? []).join('|');
  const squadKey = (squads ?? [[], []]).map(s => s.join(',')).join('|');
  const controlRef = useRef({ preset, night, turf });
  controlRef.current = { preset, night, turf };

  useEffect(() => {
    let disposed = false;
    let cleanup = () => {};
    (async () => {
      const host = hostRef.current;
      if (!host || disposed) return;
      // Do not spin up a second WebGL context inside a hidden (display:none) mobile/desktop duplicate stage
      if (host.offsetParent === null || (host.clientWidth === 0 && host.clientHeight === 0)) {
        return;
      }
      let THREE: typeof import('three');
      try {
        THREE = await import('three');
      } catch {
        failRef.current('3D engine (three.js) not installed. Run "npm install" and restart.');
        return;
      }
      if (disposed) return;
      let renderer: import('three').WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: !lite, powerPreference: 'high-performance' });
      } catch {
        failRef.current('WebGL is unavailable or disabled in this browser.');
        return;
      }
      const W = () => host.clientWidth || 960;
      const H = () => host.clientHeight || 540;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lite ? 1.35 : 1.75));
      renderer.setSize(W(), H());
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.07;
      host.appendChild(renderer.domElement);
      renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';

      const scene = new THREE.Scene();
      scene.fog = new THREE.Fog(0xcfe0ee, 150, 360);
      const camera = new THREE.PerspectiveCamera(44, W() / H(), 0.5, 700);

      const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
      const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a), 0, 1);
      const smooth = (t: number) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
      const rand = (a: number, b: number) => a + Math.random() * (b - a);

      const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) => {
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        draw(c.getContext('2d')!, w, h);
        const t = new THREE.CanvasTexture(c);
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 4;
        return t;
      };

      /* sky + sun */
      const skyMat = new THREE.ShaderMaterial({
          side: THREE.BackSide, depthWrite: false, fog: false,
          uniforms: { top: { value: new THREE.Color(0x4f93d4) }, mid: { value: new THREE.Color(0xa9cdea) }, bot: { value: new THREE.Color(0xf2d9ae) } },
          vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
          fragmentShader: 'uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying vec3 vP;' +
            'void main(){ float h = normalize(vP).y; vec3 c = h > 0.16 ? mix(mid, top, smoothstep(0.16,0.62,h)) : mix(bot, mid, smoothstep(-0.06,0.16,h)); gl_FragColor = vec4(c,1.0); }',
        });
      const sky = new THREE.Mesh(new THREE.SphereGeometry(430, 24, 16), skyMat);
      scene.add(sky);
      const hemi = new THREE.HemisphereLight(0xcfe4f7, 0x47663a, 0.85);
      scene.add(hemi);
      const sun = new THREE.DirectionalLight(0xffe2ae, 2.9);
      sun.position.set(-68, 56, -30);
      sun.castShadow = true;
      const sh = lite ? 1024 : 2048;
      sun.shadow.mapSize.set(sh, sh);
      Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 10, far: 220 });
      sun.shadow.bias = -0.0006;
      scene.add(sun, sun.target);
      const fill = new THREE.DirectionalLight(0xbcd6f2, 0.35);
      fill.position.set(60, 40, 70);
      scene.add(fill);

      const fitText = (
        g: CanvasRenderingContext2D,
        text: string,
        x: number,
        y: number,
        maxW: number,
        maxSize: number,
        minSize: number,
        weight = '900',
        family = 'Arial, "Noto Sans Bengali", sans-serif',
      ) => {
        let size = maxSize;
        g.font = `${weight} ${size}px ${family}`;
        while (g.measureText(text).width > maxW && size > minSize) {
          size -= 2;
          g.font = `${weight} ${size}px ${family}`;
        }
        g.fillText(text, x, y, maxW);
      };

      /* outfield turf variants: checker, stripes, emerald, nightPro */
      const makeTurfTex = (mode: TurfMode) => {
        const tex = canvasTex(1024, 1024, (g, w, h) => {
          if (mode === 'stripes') {
            for (let i = 0; i < 12; i++) {
              g.fillStyle = i % 2 === 0 ? '#3e9338' : '#2d7429';
              g.fillRect((i * w) / 12, 0, w / 12 + 1, h);
            }
          } else if (mode === 'emerald') {
            g.fillStyle = '#1b6b3a';
            g.fillRect(0, 0, w, h);
            for (let r = 0; r < 6; r++) {
              g.fillStyle = r % 2 === 0 ? 'rgba(34,197,94,0.14)' : 'rgba(6,78,59,0.18)';
              g.fillRect(0, (r * h) / 6, w, h / 6);
            }
          } else if (mode === 'nightPro') {
            g.fillStyle = '#16422b';
            g.fillRect(0, 0, w, h);
            for (let i = 0; i < 10; i++) {
              g.fillStyle = i % 2 === 0 ? 'rgba(22,101,52,0.35)' : 'rgba(13,38,28,0.45)';
              g.fillRect((i * w) / 10, 0, w / 10 + 1, h);
            }
          } else {
            const cells = 8;
            const cw = w / cells;
            const ch = h / cells;
            for (let r = 0; r < cells; r++) {
              for (let c = 0; c < cells; c++) {
                g.fillStyle = (r + c) % 2 === 0 ? '#3f9138' : '#2f762b';
                g.fillRect(c * cw, r * ch, cw + 1, ch + 1);
              }
            }
          }
          for (let n = 0; n < 12000; n++) {
            g.fillStyle = Math.random() < 0.5 ? 'rgba(14,58,14,0.13)' : 'rgba(165,230,130,0.09)';
            g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
          }
          g.save();
          g.fillStyle = 'rgba(255, 255, 255, 0.14)';
          g.font = '900 50px Arial, sans-serif';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText('FCL SPORTS', w * 0.5, h * 0.22);
          g.fillText('FCL LIVE', w * 0.5, h * 0.78);
          g.restore();
        });
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(3, 3);
        return tex;
      };
      const turfMaps: Record<TurfMode, import('three').CanvasTexture> = {
        checker: makeTurfTex('checker'),
        stripes: makeTurfTex('stripes'),
        emerald: makeTurfTex('emerald'),
        nightPro: makeTurfTex('nightPro'),
      };
      const outfieldMat = new THREE.MeshStandardMaterial({ map: turfMaps.checker, roughness: 0.96 });
      const outfield = new THREE.Mesh(new THREE.CircleGeometry(62, 72), outfieldMat);
      outfield.rotation.x = -Math.PI / 2;
      outfield.scale.set(1, 0.86, 1);
      outfield.receiveShadow = true;
      scene.add(outfield);

      /* pitch */
      const pitchTex = canvasTex(256, 1024, (g, w, h) => {
        g.fillStyle = '#c9b183'; g.fillRect(0, 0, w, h);
        for (let n = 0; n < 9000; n++) {
          g.fillStyle = Math.random() < 0.5 ? 'rgba(140,110,66,0.18)' : 'rgba(232,214,170,0.16)';
          g.fillRect(Math.random() * w, Math.random() * h, 2, 3);
        }
        g.fillStyle = 'rgba(255,255,255,0.92)';
        [0.06, 0.115, 0.885, 0.94].forEach((y) => g.fillRect(14, y * h, w - 28, 4));
        g.fillRect(w / 2 - 34, 0.06 * h, 4, 0.055 * h); g.fillRect(w / 2 + 30, 0.06 * h, 4, 0.055 * h);
        g.fillRect(w / 2 - 34, 0.885 * h, 4, 0.055 * h); g.fillRect(w / 2 + 30, 0.885 * h, 4, 0.055 * h);
      });
      const pitch = new THREE.Mesh(
        new THREE.BoxGeometry(3.05, 0.09, 20.12),
        new THREE.MeshStandardMaterial({ map: pitchTex, roughness: 0.92 }),
      );
      pitch.position.y = 0.045;
      pitch.receiveShadow = true;
      scene.add(pitch);

      const BOUND_X = 52, BOUND_Z = 44;
      const ellipse = (rx: number, rz: number, y: number) => {
        const pts: import('three').Vector3[] = [];
        for (let i = 0; i <= 96; i++) { const a = (i / 96) * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * rx, y, Math.sin(a) * rz)); }
        return pts;
      };
      const rope = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ellipse(BOUND_X, BOUND_Z, 0.12), true), 128, 0.1, 8, true),
        new THREE.MeshStandardMaterial({ color: 0xf4f2ea, roughness: 0.7 }),
      );
      rope.castShadow = true;
      scene.add(rope);
      const circle = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(ellipse(27.4, 24.5, 0.05)),
        new THREE.LineDashedMaterial({ color: 0xffffff, dashSize: 1.6, gapSize: 1.1, transparent: true, opacity: 0.7 }),
      );
      circle.computeLineDistances();
      scene.add(circle);

      /* instanced grass */
      const grassCount = lite ? 2600 : 9000;
      const grass = new THREE.InstancedMesh(
        new THREE.ConeGeometry(0.03, 0.18, 4),
        new THREE.MeshStandardMaterial({ roughness: 1 }),
        grassCount,
      );
      {
        const d = new THREE.Object3D(); const col = new THREE.Color();
        for (let i = 0; i < grassCount; i++) {
          const a = Math.random() * Math.PI * 2; const r = Math.sqrt(Math.random());
          const x = Math.cos(a) * r * 58; const z = Math.sin(a) * r * 50;
          d.position.set(x, 0.08, z);
          d.rotation.set(rand(-0.18, 0.18), Math.random() * Math.PI, rand(-0.18, 0.18));
          const s = rand(0.7, 1.5); d.scale.set(s, s, s);
          d.updateMatrix();
          grass.setMatrixAt(i, d.matrix);
          grass.setColorAt(i, col.setHSL(0.29 + Math.random() * 0.04, 0.55, rand(0.24, 0.4)));
        }
      }
      scene.add(grass);

      const glowMats: { mat: import('three').MeshStandardMaterial; day: number }[] = [];

      const proceduralStadiumGrp = new THREE.Group();
      scene.add(proceduralStadiumGrp);

      /* 3-tier stadium bowl: white concrete architecture, blue/red seating blocks,
         iconic pavilion & sightscreen, and scalloped green-and-white canopy roof */
      const standMat = new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.82 });
      const fasciaMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45, metalness: 0.12 });
      const roofTex = canvasTex(1024, 256, (g, w, h) => {
        g.fillStyle = '#f1f5f9';
        g.fillRect(0, 0, w, h);
        const scallops = 16;
        const sw = w / scallops;
        for (let i = 0; i < scallops; i++) {
          g.fillStyle = '#0f5c3a';
          g.beginPath();
          g.moveTo(i * sw + sw * 0.14, 0);
          g.quadraticCurveTo(i * sw + sw * 0.5, h * 0.92, (i + 1) * sw - sw * 0.14, 0);
          g.closePath();
          g.fill();
        }
      });
      roofTex.wrapS = THREE.RepeatWrapping;
      roofTex.repeat.set(2, 1);
      const roofMat = new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.55, metalness: 0.15, side: THREE.DoubleSide });

      for (let tier = 0; tier < 3; tier++) {
        const rBot = 62.5 + tier * 7.5;
        const rTop = 67.5 + tier * 7.5;
        const yBase = 1.6 + tier * 6.0;
        const bowl = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, 5.4, 72, 1, true), standMat);
        bowl.position.y = yBase + 2.7;
        bowl.scale.z = 0.86;
        proceduralStadiumGrp.add(bowl);

        // Crisp white concrete tier balcony / fascia
        const fascia = new THREE.Mesh(new THREE.CylinderGeometry(rBot + 0.18, rBot - 0.15, 0.82, 72, 1, true), fasciaMat);
        fascia.position.y = yBase + 0.4;
        fascia.scale.z = 0.86;
        proceduralStadiumGrp.add(fascia);
      }

      // Scalloped green-and-white canopy roof
      const roof = new THREE.Mesh(new THREE.CylinderGeometry(91, 80, 3.6, 72, 1, true), roofMat);
      roof.position.y = 22.8;
      roof.scale.z = 0.86;
      proceduralStadiumGrp.add(roof);

      // Iconic White Multi-Level Pavilion & Dark Sightscreen at bowler's end (z < 0)
      {
        const pavGrp = new THREE.Group();
        const whiteConcrete = new THREE.MeshStandardMaterial({ color: 0xeef2f6, roughness: 0.7 });
        const darkGlass = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.25, metalness: 0.65 });
        const sightMat = new THREE.MeshStandardMaterial({ color: 0x1e242b, roughness: 0.92 });

        const mainBlock = new THREE.Mesh(new THREE.BoxGeometry(36, 17, 10), whiteConcrete);
        mainBlock.position.set(0, 8.5, -59);
        pavGrp.add(mainBlock);

        // Ground-level dark sightscreen
        const sightscreen = new THREE.Mesh(new THREE.BoxGeometry(15, 5.2, 0.6), sightMat);
        sightscreen.position.set(0, 2.9, -53.8);
        pavGrp.add(sightscreen);

        // 3 levels of dark media/VIP glass balconies with white floor slabs + blue under-glow
        const blueGlowMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, emissive: 0x3b82f6, emissiveIntensity: 0.7, roughness: 0.3 });
        glowMats.push({ mat: blueGlowMat, day: 0.15 });
        for (let lv = 0; lv < 3; lv++) {
          const glassBand = new THREE.Mesh(new THREE.BoxGeometry(32, 2.1, 0.6), darkGlass);
          glassBand.position.set(0, 7.2 + lv * 3.1, -53.8);
          pavGrp.add(glassBand);
          const slab = new THREE.Mesh(new THREE.BoxGeometry(34, 0.55, 1.4), whiteConcrete);
          slab.position.set(0, 5.9 + lv * 3.1, -53.6);
          pavGrp.add(slab);
        }
        const glowStrip = new THREE.Mesh(new THREE.BoxGeometry(34, 0.35, 0.4), blueGlowMat);
        glowStrip.position.set(0, 15.8, -53.2);
        pavGrp.add(glowStrip);

        // Pavilion roof spires (matching reference-5 skyline)
        for (let sp = -3; sp <= 3; sp++) {
          const spire = new THREE.Mesh(new THREE.ConeGeometry(0.42, 3.2, 6), whiteConcrete);
          spire.position.set(sp * 4.4, 18.6, -55);
          pavGrp.add(spire);
        }
        proceduralStadiumGrp.add(pavGrp);
      }

      /* Cricket 07-style 3D Commentary Box (upper pavilion interior: desk, laptops, 2 headphone commentators) */
      const commBoxGrp = new THREE.Group();
      commBoxGrp.position.set(0, 13.4, -52.2);
      const commHeadA = new THREE.Group();
      const commHeadB = new THREE.Group();
      const commArmA = new THREE.Group();
      const commArmB = new THREE.Group();
      {
        const deskMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.25 });
        const screenMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.85, roughness: 0.2 });
        const suitA = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 });
        const suitB = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.7 });
        const skinC = new THREE.MeshStandardMaterial({ color: 0x9b6b43, roughness: 0.65 });
        const hpMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.4, metalness: 0.5 });

        // Broadcast desk + FCL ON AIR front plate
        const desk = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.9, 2.2), deskMat);
        desk.position.set(0, 0.45, 0.4);
        commBoxGrp.add(desk);

        const onAirTex = canvasTex(512, 128, (g, w, h) => {
          g.fillStyle = '#0b1220'; g.fillRect(0, 0, w, h);
          g.fillStyle = '#dc2626'; g.fillRect(18, 28, 134, 72);
          g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
          fitText(g, 'ON AIR', 85, 65, 118, 34, 18, '900');
          g.fillStyle = '#f8fafc'; g.textAlign = 'left';
          fitText(g, 'FCL COMMENTARY', 168, 65, w - 186, 34, 18, '800');
        });
        const onAirPlate = new THREE.Mesh(
          new THREE.PlaneGeometry(5.4, 0.75),
          new THREE.MeshBasicMaterial({ map: onAirTex }),
        );
        onAirPlate.position.set(0, 0.48, 1.52);
        commBoxGrp.add(onAirPlate);

        // 2 glowing laptops on desk
        [-1.8, 1.8].forEach((lx) => {
          const base = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.06, 0.65), hpMat);
          base.position.set(lx, 0.93, 0.4);
          const lid = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.62, 0.05), screenMat);
          lid.position.set(lx, 1.22, 0.7);
          lid.rotation.x = -0.25;
          commBoxGrp.add(base, lid);
        });

        // 2 3D commentators wearing headphones & gesturing
        const buildComm = (xPos: number, suitMat: import('three').Material, headRef: import('three').Group, armRef: import('three').Group) => {
          const cGrp = new THREE.Group();
          cGrp.position.set(xPos, 0.2, -0.45);
          const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.65, 4, 10), suitMat);
          torso.position.y = 1.05;
          cGrp.add(torso);
          headRef.position.set(0, 1.72, 0);
          const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), skinC);
          headRef.add(head);
          // Headphones band + earcups + mic boom
          const band = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.03, 6, 16, Math.PI), hpMat);
          band.position.y = 0.02;
          const cupL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 10), hpMat);
          cupL.rotation.z = Math.PI / 2; cupL.position.set(-0.23, 0, 0);
          const cupR = cupL.clone(); cupR.position.x = 0.23;
          const mic = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.025, 0.025), hpMat);
          mic.position.set(0.14, -0.08, 0.16);
          headRef.add(band, cupL, cupR, mic);
          cGrp.add(headRef);
          armRef.position.set(0.36, 1.32, 0.15);
          const armM = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.45, 3, 8), suitMat);
          armM.position.y = -0.2;
          armRef.add(armM);
          cGrp.add(armRef);
          commBoxGrp.add(cGrp);
        };
        buildComm(-1.8, suitA, commHeadA, commArmA);
        buildComm(1.8, suitB, commHeadB, commArmB);
      }
      scene.add(commBoxGrp);

      // Real instanced stadium seats arranged in stepped rows with white concrete aisles
      {
        const rowsPerTier = lite ? 3 : 5;
        const seatsPerRow = lite ? 72 : 120;
        const totalSeats = 3 * rowsPerTier * seatsPerRow;
        const seatGeo = new THREE.BoxGeometry(0.68, 0.58, 0.56);
        const seatMat = new THREE.MeshStandardMaterial({ roughness: 0.58, metalness: 0.08 });
        const seatMesh = new THREE.InstancedMesh(seatGeo, seatMat, totalSeats);
        const sd = new THREE.Object3D();
        const sc = new THREE.Color();
        const tierPalettes = [
          [0x15803d, 0x22c55e, 0x1d4ed8, 0x2563eb], // Lower tier: emerald green & royal blue blocks (reference-5)
          [0x16a34a, 0xdc2626, 0x2563eb, 0xea580c], // Middle tier: green, red, blue & amber sections
          [0x2563eb, 0xdc2626, 0x15803d, 0xf59e0b], // Upper tier: colourful floodlit bowl
        ];
        let si = 0;
        for (let tier = 0; tier < 3; tier++) {
          const rBot = 63.0 + tier * 7.5;
          const yBase = 2.2 + tier * 6.0;
          const pal = tierPalettes[tier];
          for (let row = 0; row < rowsPerTier; row++) {
            const frac = row / Math.max(1, rowsPerTier - 1);
            const rr = rBot + frac * 4.3;
            const yy = yBase + frac * 4.2;
            for (let k = 0; k < seatsPerRow; k++) {
              // Leave crisp white concrete stairways every 15 seats
              const isAisle = k % 15 === 0;
              const a = (k / seatsPerRow) * Math.PI * 2;
              const x = Math.cos(a) * rr;
              const z = Math.sin(a) * rr * 0.86;
              sd.position.set(x, isAisle ? -100 : yy, z);
              sd.rotation.set(0, Math.atan2(-x, -z), 0);
              sd.updateMatrix();
              seatMesh.setMatrixAt(si, sd.matrix);
              seatMesh.setColorAt(si, sc.set(pal[Math.floor(k / 15) % pal.length]));
              si++;
            }
          }
        }
        seatMesh.instanceMatrix.needsUpdate = true;
        if (seatMesh.instanceColor) seatMesh.instanceColor.needsUpdate = true;
        proceduralStadiumGrp.add(seatMesh);
      }

      /* GLB stadium disabled by request: always use built-in 3D stadium */
      let glbStadium: import('three').Object3D | null = null;



      const crowdCount = lite ? 3200 : 9500;
      const crowd = new THREE.InstancedMesh(
        new THREE.CapsuleGeometry(0.32, 0.55, 3, 6),
        new THREE.MeshStandardMaterial({ roughness: 0.9 }),
        crowdCount,
      );
      const crowdBase: { x: number; y: number; z: number; s: number; ph: number }[] = [];
      {
        const d = new THREE.Object3D(); const col = new THREE.Color();
        const palette = [0xe8e3d8, 0xc8102e, 0x1d6fb8, 0xf2b705, 0x2e9e5b, 0xe87aa0, 0x7a4fd0, 0x30363f, 0xf0f0f0, 0xff7a3c];
        for (let i = 0; i < crowdCount; i++) {
          const a = Math.random() * Math.PI * 2;
          const tier = Math.floor(Math.random() * 3);
          const frac = Math.random();
          const rr = 63.1 + tier * 7.5 + frac * 4.2;
          const x = Math.cos(a) * rr; const z = Math.sin(a) * rr * 0.86;
          const y = 2.85 + tier * 6.0 + frac * 4.1;
          const s = rand(0.85, 1.15);
          crowdBase.push({ x, y, z, s, ph: Math.random() * Math.PI * 2 });
          d.position.set(x, y, z); d.scale.set(s, s, s); d.rotation.y = -a;
          d.updateMatrix();
          crowd.setMatrixAt(i, d.matrix);
          crowd.setColorAt(i, col.set(palette[Math.floor(Math.random() * palette.length)]));
        }
      }
      scene.add(crowd);

      /* fan placards in the stands: both teams, both captains and the
         gallery's own hand-painted boards. Canvas boards, slight tilt,
         gentle bobbing like fans holding them up. */
      const placardGroups: { grp: import('three').Group; baseY: number; ph: number }[] = [];
      {
        const [teamAName, teamBName] = (teamKey ? teamKey.split('|') : []) as string[];
        const [captainA, captainB] = (captainKey ? captainKey.split('|') : []) as string[];
        const boards: { main: string; sub?: string; bg: string; fg: string; accent: string }[] = [
          ...(teamAName ? [{ main: `${teamAName.toUpperCase()} — জিততে চাই!`, sub: 'জিতবোই ইনশাআল্লাহ', bg: '#fdf6e3', fg: '#8f0d24', accent: '#c8102e' }] : []),
          ...(teamBName ? [{ main: `${teamBName.toUpperCase()} — জিততে এসেছি!`, sub: 'মাঠ ছাড়বো না', bg: '#eef6ff', fg: '#0b3a6e', accent: '#1d6fb8' }] : []),
          ...(captainA ? [{ main: captainA.toUpperCase(), sub: 'আমাদের ক্যাপ্টেন (C)', bg: '#fff8e6', fg: '#7a4a00', accent: '#f2b705' }] : []),
          ...(captainB ? [{ main: captainB.toUpperCase(), sub: 'আমাদের ক্যাপ্টেন (C)', bg: '#fff8e6', fg: '#7a4a00', accent: '#f2b705' }] : []),
          { main: 'মারোওওও!', sub: 'ছক্কা চাইইই', bg: '#ffffff', fg: '#c8102e', accent: '#c8102e' },
          { main: '২০ টাকার পেপসি,', sub: 'আরিফ ভাই সেক্সি', bg: '#eaf6ff', fg: '#073578', accent: '#37bbeb' },
          { main: 'ডন জাহিন', sub: '★ DON ★', bg: '#16181d', fg: '#ffd75e', accent: '#ffd75e' },
          { main: 'ক্যাচ ধরিস না ভাই!', sub: 'বাউন্ডারি পাঠা', bg: '#fff1f2', fg: '#9f1239', accent: '#e11d48' },
          { main: 'বোলার ভাই একটু আস্তে!', sub: 'ডট দিও না', bg: '#fefce8', fg: '#854d0e', accent: '#eab308' },
          { main: 'ফিল্ডাররা ঘুমাইতেছে নাকি?', sub: 'চোখ খোলা রাখো', bg: '#f0fdf4', fg: '#166534', accent: '#16a34a' },
          { main: 'ডিফেন্স না, অ্যাটাক চাই!', sub: 'POWERPLAY MODE', bg: '#eff6ff', fg: '#1e40af', accent: '#2563eb' },
          { main: 'কিপার ভাই রেডি তো?', sub: 'স্টাম্পিং হবে আজ', bg: '#faf5ff', fg: '#6b21a8', accent: '#9333ea' },
          { main: 'শেষ ওভারের থ্রিলার!', sub: 'FCL SPORTS HD', bg: '#0f172a', fg: '#38bdf8', accent: '#0284c7' },
          { main: 'মারোওওও!', sub: 'FCL POWER', bg: '#fdf6e3', fg: '#0c4a2a', accent: '#2e9e5b' },
          ...(teamAName ? [{ main: `${teamAName.toUpperCase()} — আজকের ম্যাচ!`, sub: '★ FCL CHAMPION ★', bg: '#ffffff', fg: '#8f0d24', accent: '#c8102e' }] : []),
        ];
        const placardTex = (b: typeof boards[number]) => canvasTex(1024, 320, (g, w, h) => {
          g.fillStyle = b.bg; g.fillRect(0, 0, w, h);
          g.strokeStyle = b.accent; g.lineWidth = 22; g.strokeRect(14, 14, w - 28, h - 28);
          /* tape corners, hand-made feel */
          g.fillStyle = 'rgba(240,220,160,0.85)';
          [[8, 8], [w - 108, 8], [8, h - 44], [w - 108, h - 44]].forEach(([x, y]) => g.fillRect(x, y, 100, 36));
          g.fillStyle = b.fg; g.textAlign = 'center'; g.textBaseline = 'middle';
          let size = 118;
          g.font = `900 ${size}px Arial, "Noto Sans Bengali", sans-serif`;
          while (g.measureText(b.main).width > w - 120 && size > 44) {
            size -= 6;
            g.font = `900 ${size}px Arial, "Noto Sans Bengali", sans-serif`;
          }
          g.fillText(b.main, w / 2, b.sub ? h / 2 - 42 : h / 2);
          if (b.sub) {
            g.fillStyle = b.accent;
            g.font = '800 58px Arial, "Noto Sans Bengali", sans-serif';
            g.fillText(b.sub, w / 2, h / 2 + 78);
          }
        });
        boards.forEach((b, i) => {
          const tex = placardTex(b);
          const grp = new THREE.Group();
          const board = new THREE.Mesh(
            new THREE.BoxGeometry(8.6, 2.7, 0.12),
            new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.18 }),
          );
          glowMats.push({ mat: board.material as import('three').MeshStandardMaterial, day: 0.18 });
          grp.add(board);
          [-3.4, 3.4].forEach((x) => {
            const stick = new THREE.Mesh(
              new THREE.CylinderGeometry(0.045, 0.045, 1.6, 6),
              new THREE.MeshStandardMaterial({ color: 0x8a6b45, roughness: 0.9 }),
            );
            stick.position.set(x, -2.05, -0.08);
            grp.add(stick);
          });
          /* spread cleanly in front of the lower/middle tier balconies so zero clipping/sinking */
          const a = (i / boards.length) * Math.PI * 2 + 0.35;
          const rr = 60.8;
          const x = Math.cos(a) * rr;
          const z = Math.sin(a) * rr * 0.86;
          const y = 8.4 + (i % 3) * 2.1;
          grp.position.set(x, y, z);
          grp.lookAt(0, y - 0.4, 0);
          grp.rotateZ(rand(-0.035, 0.035));
          scene.add(grp);
          placardGroups.push({ grp, baseY: y, ph: Math.random() * Math.PI * 2 });
        });
      }

      /* ad boards + big screen + floodlights */
      const boardTex = (text: string, bg: string, fg: string) => canvasTex(512, 64, (g, w, h) => {
        g.fillStyle = bg; g.fillRect(0, 0, w, h);
        g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
        fitText(g, text, w / 2, h / 2 + 1, w - 44, 34, 16, '900');
      });
      const boards: [string, string, string][] = [
        ['FCL SPORTS HD', '#0b1e33', '#ffd75e'], ['FACEBOOK CRICKET LEAGUE', '#c8102e', '#ffffff'],
        ['FCL ONLINE', '#073578', '#7fe3ff'], ['SINCE 2013', '#0c4a2a', '#d8ffd8'],
      ];
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const [t, bg, fg] = boards[i % boards.length];
        const tex = boardTex(t, bg, fg);
        const m = new THREE.Mesh(
          new THREE.BoxGeometry(9.5, 1.1, 0.18),
          new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.22 }),
        );
        glowMats.push({ mat: m.material as import('three').MeshStandardMaterial, day: 0.22 });
        m.position.set(Math.cos(a) * 55.5, 0.62, Math.sin(a) * 47.5);
        m.rotation.y = -a - Math.PI / 2 + (Math.cos(a) < 0 ? Math.PI : 0);
        m.lookAt(0, 0.62, 0);
        scene.add(m);
      }
      const screenTex = canvasTex(512, 288, (g, w, h) => {
        g.fillStyle = '#07182e'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#c8102e'; g.fillRect(0, 0, w, 56);
        g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
        fitText(g, 'FCL SPORTS HD', w / 2, 29, w - 48, 32, 18, '900');
        g.fillStyle = '#ffd75e';
        fitText(g, 'LIVE', w / 2, 145, w - 64, 62, 28, '900');
        g.fillStyle = '#9fc3e8';
        fitText(g, 'MATCH HIGHLIGHTS · 3D STADIUM', w / 2, 212, w - 48, 24, 14, '700');
      });
      const screen = new THREE.Mesh(
        new THREE.BoxGeometry(22, 12.4, 0.6),
        new THREE.MeshStandardMaterial({ map: screenTex, emissive: 0xffffff, emissiveMap: screenTex, emissiveIntensity: 0.55, roughness: 0.4 }),
      );
      screen.position.set(0, 15, -66);
      glowMats.push({ mat: screen.material as import('three').MeshStandardMaterial, day: 0.55 });
      scene.add(screen);
      const floodHeads: import('three').Mesh[] = [];
      [[-58, -44], [58, -44], [-58, 44], [58, 44]].forEach(([x, z]) => {
        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.35, 0.5, 30, 8),
          new THREE.MeshStandardMaterial({ color: 0x8b98a5, roughness: 0.45, metalness: 0.7 }),
        );
        pole.position.set(x, 15, z);
        scene.add(pole);
        const head = new THREE.Mesh(
          new THREE.BoxGeometry(5.4, 2.6, 0.5),
          new THREE.MeshStandardMaterial({ color: 0x222a33, roughness: 0.5, emissive: 0xfff3cf, emissiveIntensity: 0.35 }),
        );
        head.position.set(x, 31, z);
        head.lookAt(0, 2, 0);
        scene.add(head);
        floodHeads.push(head);
      });
      /* real floodlight beams for night mode (intensity driven by toggle) */
      const floodBeams: import('three').SpotLight[] = [];
      [[-58, -44], [58, 44]].forEach(([x, z]) => {
        const beam = new THREE.SpotLight(0xfff1cf, 0, 260, 0.62, 0.55, 0.6);
        beam.position.set(x, 31, z);
        beam.target.position.set(0, 0, 0);
        scene.add(beam, beam.target);
        floodBeams.push(beam);
      });

      /* stumps */
      const stumpGroups: import('three').Group[] = [];
      const makeStumps = (z: number) => {
        const grp = new THREE.Group();
        const wood = new THREE.MeshStandardMaterial({ color: 0xe8c25a, roughness: 0.55 });
        [-0.11, 0, 0.11].forEach((x) => {
          const s = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.71, 10), wood);
          s.position.set(x, 0.36, 0); s.castShadow = true;
          grp.add(s);
        });
        [-0.055, 0.055].forEach((x) => {
          const bail = new THREE.Mesh(
            new THREE.CylinderGeometry(0.013, 0.013, 0.1, 8),
            new THREE.MeshStandardMaterial({ color: 0xc8102e, roughness: 0.5 }),
          );
          bail.rotation.z = Math.PI / 2;
          bail.position.set(x, 0.73, 0);
          grp.add(bail);
        });
        grp.position.set(0, 0.09, z);
        scene.add(grp);
        stumpGroups.push(grp);
        return grp;
      };
      makeStumps(10.06);
      makeStumps(-10.06);

      /* players */
      type Player = { grp: import('three').Group; armR: import('three').Group; armL: import('three').Group; legR: import('three').Group; legL: import('three').Group; bat?: import('three').Group; namePlane: import('three').Mesh; headTag: import('three').Sprite; currentName: string };
      const skinTones = [0x8a5a3b, 0x6e452a, 0xa06a42, 0x7c4f30];
      const makePlayer = (jersey: string, trouser: number, withBat: boolean): Player => {
        const grp = new THREE.Group();
        const jm = new THREE.MeshStandardMaterial({ color: new THREE.Color(jersey), roughness: 0.75 });
        const tm = new THREE.MeshStandardMaterial({ color: trouser, roughness: 0.85 });
        const sm = new THREE.MeshStandardMaterial({ color: skinTones[Math.floor(Math.random() * skinTones.length)], roughness: 0.65 });
        const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 0.42, 4, 10), jm);
        torso.position.y = 1.12; torso.castShadow = true;
        grp.add(torso);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), sm);
        head.position.y = 1.68; head.castShadow = true;
        grp.add(head);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10, 0, Math.PI * 2, 0, withBat ? Math.PI / 1.85 : Math.PI / 2.3), jm);
        cap.position.y = 1.71;
        grp.add(cap);
        if (withBat) {
          // Cricket helmet visor & grille for batters
          const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.14), jm);
          visor.position.set(0, 1.71, 0.14);
          const grille = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.04), new THREE.MeshStandardMaterial({ color: 0x1f2937, metalness: 0.7, roughness: 0.3 }));
          grille.position.set(0, 1.62, 0.16);
          grp.add(visor, grille);
        } else {
          // Cap peak for bowlers & fielders
          const peak = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 0.12), jm);
          peak.position.set(0, 1.73, 0.13);
          grp.add(peak);
        }
        const limb = (mat: import('three').Material, len: number, r: number) => {
          const pivot = new THREE.Group();
          const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 3, 8), mat);
          m.position.y = -len / 2;
          m.castShadow = true;
          pivot.add(m);
          return pivot;
        };
        const padMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });
        const armL = limb(jm, 0.52, 0.068); armL.position.set(-0.28, 1.38, 0);
        const armR = limb(jm, 0.52, 0.068); armR.position.set(0.28, 1.38, 0);
        const legL = limb(tm, 0.78, 0.088); legL.position.set(-0.12, 0.86, 0);
        const legR = limb(tm, 0.78, 0.088); legR.position.set(0.12, 0.86, 0);
        if (withBat) {
          // Batting pads on front of shins + batting gloves
          const padL = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.44, 0.11), padMat);
          padL.position.set(0, -0.54, 0.06);
          const padR = padL.clone();
          legL.add(padL); legR.add(padR);
          const gloveL = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), padMat);
          gloveL.position.set(0, -0.52, 0);
          const gloveR = gloveL.clone();
          armL.add(gloveL); armR.add(gloveR);
        }
        grp.add(armL, armR, legL, legR);
        const namePlane = new THREE.Mesh(
          new THREE.PlaneGeometry(0.42, 0.16),
          new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide }),
        );
        namePlane.position.set(0, 1.24, -0.225);
        namePlane.rotation.y = Math.PI;
        grp.add(namePlane);

        // Floating crisp name label above player's head (follows player movement)
        const headTag = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false }));
        headTag.position.set(0, 2.32, 0);
        headTag.scale.set(2.3, 0.58, 1);
        headTag.visible = false;
        grp.add(headTag);

        let bat: import('three').Group | undefined;
        if (withBat) {
          bat = new THREE.Group();
          const blade = new THREE.Mesh(
            new THREE.BoxGeometry(0.115, 0.64, 0.048),
            new THREE.MeshStandardMaterial({ color: 0xe2c385, roughness: 0.55 }),
          );
          blade.position.y = -0.42; blade.castShadow = true;
          const handle = new THREE.Mesh(
            new THREE.CylinderGeometry(0.022, 0.022, 0.3, 8),
            new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 }),
          );
          handle.position.y = -0.02;
          bat.add(blade, handle);
          bat.position.set(0.05, -0.55, 0.05);
          armR.add(bat);
        }
        scene.add(grp);
        return { grp, armR, armL, legR, legL, bat, namePlane, headTag, currentName: '' };
      };
      const setName = (p: Player, name: string, showHeadTag = true) => {
        const cleanLabel = (name || '').replace(/\*$/, '').trim();
        if (p.currentName === cleanLabel && p.headTag.visible === (showHeadTag && !!cleanLabel)) return;
        p.currentName = cleanLabel;
        if (!cleanLabel) {
          p.headTag.visible = false;
          return;
        }
        const shortJersey = cleanLabel.split(' ').slice(-1)[0].toUpperCase().slice(0, 12);
        const tex = canvasTex(256, 96, (g, w, h) => {
          g.clearRect(0, 0, w, h);
          g.fillStyle = 'rgba(255,255,255,0.95)';
          g.textAlign = 'center'; g.textBaseline = 'middle';
          fitText(g, shortJersey, w / 2, h / 2, w - 24, 42, 18, '900');
        });
        (p.namePlane.material as import('three').MeshBasicMaterial).map = tex;
        (p.namePlane.material as import('three').MeshBasicMaterial).needsUpdate = true;

        const tagTex = canvasTex(320, 80, (g, w, h) => {
          g.clearRect(0, 0, w, h);
          g.fillStyle = 'rgba(10, 15, 26, 0.84)';
          g.beginPath();
          g.roundRect(10, 10, w - 20, h - 20, 28);
          g.fill();
          g.strokeStyle = 'rgba(255, 255, 255, 0.34)';
          g.lineWidth = 3;
          g.stroke();
          g.fillStyle = '#f8fafc';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          fitText(g, cleanLabel.slice(0, 18), w / 2, h / 2 + 1, w - 44, 30, 16, '800');
        });
        (p.headTag.material as import('three').SpriteMaterial).map = tagTex;
        (p.headTag.material as import('three').SpriteMaterial).needsUpdate = true;
        p.headTag.visible = showHeadTag;
      };

      const bowler = makePlayer(bowlColor, 0x1c2733, false);
      const batter = makePlayer(batColor, 0xf0ead8, true);
      const nonStriker = makePlayer(batColor, 0xf0ead8, true);
      const keeper = makePlayer(bowlColor, 0x1c2733, false);
      const fieldSpots: [number, number][] = [
        [6, 16], [16, 8], [24, -4], [12, -18], [-12, -18], [-24, -4], [-16, 8], [-7, 17], [30, 22],
      ];
      const fielders = fieldSpots.map(([x, z]) => {
        const f = makePlayer(bowlColor, 0x1c2733, false);
        f.grp.position.set(x, 0, z);
        f.grp.lookAt(0, 0, 8);
        return f;
      });
      batter.grp.position.set(0.55, 0, 8.9);
      batter.grp.rotation.y = Math.PI;
      nonStriker.grp.position.set(-0.8, 0, -8.6);
      keeper.grp.position.set(0, 0, 12.6);
      keeper.grp.rotation.y = Math.PI;
      keeper.grp.scale.y = 0.82;
      // Assign real squad nicknames to fielders & non-striker (never invent names)
      const applySquadLabels = (curBowler?: string, curBatter?: string) => {
        const sq = stateRef.current.squads;
        if (!sq) return;
        const bi = stateRef.current.batTeamIndex === 1 ? 1 : 0;
        const batSq = sq[bi] || [];
        const bowlSq = sq[1 - bi] || [];
        const otherBat = batSq.find(n => n && n !== curBatter);
        if (otherBat) setName(nonStriker, otherBat, !lite);
        const availFielders = bowlSq.filter(n => n && n !== curBowler);
        if (availFielders[0]) setName(keeper, availFielders[0], !lite);
        fielders.forEach((f, idx) => {
          const fn = availFielders[idx + 1];
          if (fn) setName(f, fn, !lite);
        });
      };
      applySquadLabels(stateRef.current.ball?.bowler, stateRef.current.ball?.batter);

      const ballMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 16, 12),
        new THREE.MeshStandardMaterial({ color: 0xf5f2ea, roughness: 0.35 }),
      );
      ballMesh.castShadow = true;
      scene.add(ballMesh);

      /* camera: broadcast + drag orbit */
      let yaw = CAM_PRESETS.broadcast.yaw, pitchA = CAM_PRESETS.broadcast.pitch, dist = CAM_PRESETS.broadcast.dist;
      const lookAt = { x: 0, y: 1.2, z: 1 };
      let dragging = false, downX = 0, downY = 0, lastX = 0, lastY = 0;
      const raycaster = new THREE.Raycaster();
      const pointerNdc = new THREE.Vector2();
      const tmpVec = new THREE.Vector3();
      const tmpNormal = new THREE.Vector3();
      let placardZoomUntil = 0;
      const placardCamPos = new THREE.Vector3();
      const placardLookPos = new THREE.Vector3();
      const placardMeshes = placardGroups.map(pg => pg.grp.children[0]).filter(Boolean);

      const el = renderer.domElement;
      el.style.touchAction = 'none';
      const onDown = (e: PointerEvent) => {
        dragging = true;
        downX = lastX = e.clientX;
        downY = lastY = e.clientY;
      };
      const onMove = (e: PointerEvent) => {
        if (!dragging) return;
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) {
          if (placardZoomUntil > 0) { placardZoomUntil = 0; setPlacardZooming(false); }
          setPreset('custom');
        }
        yaw -= dx * 0.005;
        pitchA = clamp(pitchA + dy * 0.004, 0.16, 1.05);
        lastX = e.clientX; lastY = e.clientY;
      };
      const onUp = (e: PointerEvent) => {
        if (!dragging) return;
        const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
        dragging = false;
        if (moved < 6) {
          // Click/tap: if already zoomed on a placard, cancel early; else raycast placards
          if (placardZoomUntil > clock.getElapsedTime()) {
            placardZoomUntil = 0;
            setPlacardZooming(false);
            return;
          }
          const rect = el.getBoundingClientRect();
          pointerNdc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
          raycaster.setFromCamera(pointerNdc, camera);
          const hits = raycaster.intersectObjects(placardMeshes, false);
          const commHits = hits.length === 0 ? raycaster.intersectObject(commBoxGrp, true) : [];
          if (hits.length > 0) {
            const hitObj = hits[0].object;
            hitObj.getWorldPosition(placardLookPos);
            tmpNormal.copy(placardLookPos).setY(0).normalize().negate();
            placardCamPos.copy(placardLookPos).addScaledVector(tmpNormal, 10.5);
            placardCamPos.y = placardLookPos.y + 0.4;
            placardZoomUntil = clock.getElapsedTime() + 3.6;
            setPlacardZooming(true);
          } else if (commHits.length > 0) {
            // Click commentary box / commentators -> zoom in for 3.6s
            commBoxGrp.getWorldPosition(placardLookPos);
            placardLookPos.y += 1.4;
            placardCamPos.set(0, 15.4, -44.5);
            placardZoomUntil = clock.getElapsedTime() + 3.6;
            setPlacardZooming(true);
          } else {
            // Clean click/tap on 3D TV screen -> toggle Play/Pause
            stageClickRef.current?.();
          }
        }
      };
      el.addEventListener('pointerdown', onDown);
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);

      const onResize = () => {
        camera.aspect = W() / H();
        camera.updateProjectionMatrix();
        renderer.setSize(W(), H());
      };
      const ro = new ResizeObserver(onResize);
      ro.observe(host);

      /* delivery animation */
      let animStart = -10;
      let lastKey = -1;
      let celebrateUntil = -10;
      const clock = new THREE.Clock();
      let raf = 0;
      let prevT = 0;
      let nightMix = 0;
      const daySky = { top: new THREE.Color(0x4f93d4), mid: new THREE.Color(0xa9cdea), bot: new THREE.Color(0xf2d9ae), fog: new THREE.Color(0xcfe0ee) };
      const nightSky = { top: new THREE.Color(0x04122e), mid: new THREE.Color(0x0a2547), bot: new THREE.Color(0x274b63), fog: new THREE.Color(0x0a1e33) };
      const dummy = new THREE.Object3D();

      const animate = () => {
        raf = requestAnimationFrame(animate);
        const t = clock.getElapsedTime();
        const dt = Math.min(0.05, Math.max(0.001, t - prevT));
        prevT = t;
        const { ball: b, playing: isPlaying } = stateRef.current;
        if (b && b.key !== lastKey) {
          lastKey = b.key;
          animStart = t;
          setName(bowler, b.bowler, true);
          setName(batter, b.batter, true);
          applySquadLabels(b.bowler, b.batter);
          if (b.runs >= 4 || b.wicket) celebrateUntil = t + 3.4;
        }
        const at = b ? t - animStart : 99;
        const zone = b ? ZONE_ANGLE[clamp(b.zone, 0, 5)] : 0.35;
        const runs = b ? b.runs : 0;
        const wicket = !!b?.wicket;

        /* bowler run-up: z -26 -> -9.4, then follow-through */
        const run = smooth(seg(at, 0, 1.15));
        bowler.grp.position.set(1.6 - run * 1.1, Math.abs(Math.sin(at * 11)) * 0.07 * (at < 1.15 ? 1 : 0), -26 + run * 16.6);
        bowler.grp.rotation.y = 0;
        const stride = at < 1.15 ? Math.sin(at * 11) * 0.75 : 0;
        bowler.legL.rotation.x = stride;
        bowler.legR.rotation.x = -stride;
        const bowlArm = seg(at, 1.0, 1.45);
        bowler.armR.rotation.x = at < 1.0 ? Math.sin(at * 11) * 0.5 : -Math.PI * smooth(bowlArm) + smooth(seg(at, 1.45, 1.9)) * 1.2;
        bowler.armL.rotation.x = at < 1.0 ? -Math.sin(at * 11) * 0.5 : -0.7;

        /* batter shot */
        const shot = seg(at, 1.75, 2.05);
        batter.armR.rotation.x = -0.5 - smooth(shot) * 1.5 + smooth(seg(at, 2.3, 3)) * 1.2;
        batter.armL.rotation.x = -0.4 - smooth(shot) * 1.1 + smooth(seg(at, 2.3, 3)) * 0.9;
        batter.grp.rotation.y = Math.PI + smooth(shot) * (zone > 0 ? -0.55 : 0.55) * (1 - smooth(seg(at, 2.4, 3.2)));
        batter.legL.rotation.x = 0.25; batter.legR.rotation.x = -0.2;
        nonStriker.armR.rotation.x = -0.5;
        keeper.armL.rotation.x = -0.9; keeper.armR.rotation.x = -0.9;

        const dismissal = b?.dismissal || 'bowled';
        const drama = b?.drama || null;
        const isCaught = wicket && dismissal === 'caught';
        const isCB = wicket && dismissal === 'caught & bowled';
        const isRunout = wicket && dismissal === 'runout';
        const isDropSix = !wicket && drama === 'dropSix';
        const isDropCatch = !wicket && drama === 'dropCatch';
        const isMisfield = !wicket && drama === 'misfield';

        // Pick the fielder closest to the shot's zone angle for catch / runout / boundary drama
        const targetDist = isDropSix ? 52 : isMisfield ? 45 : isCaught ? 30 : isRunout ? 24 : isDropCatch ? 26 : 30;
        const actX = Math.sin(zone) * targetDist;
        const actZ = 8.7 - Math.cos(zone) * targetDist * 0.88;
        let actIdx = 0;
        let bestD = Infinity;
        fielders.forEach((f, i) => {
          const dx = f.grp.position.x - actX;
          const dz = f.grp.position.z - actZ;
          const d2 = dx * dx + dz * dz;
          if (d2 < bestD) { bestD = d2; actIdx = i; }
        });

        /* fielders idle sway + active fielder positioning for catch / runout / boundary drama */
        fielders.forEach((f, i) => {
          if (i === actIdx && (isCaught || isRunout || isDropSix || isDropCatch || isMisfield)) {
            if (b?.fielder) setName(f, b.fielder);
            // Smoothly position active fielder right at the action spot
            const moveK = 1 - Math.exp(-dt * 7);
            f.grp.position.x += (actX - f.grp.position.x) * moveK;
            f.grp.position.z += (actZ - f.grp.position.z) * moveK;
            f.grp.lookAt(0, f.grp.position.y, 8.7);
            if (isCaught) {
              const catchPhase = seg(at, 2.35, 2.85);
              const celeb = seg(at, 2.85, 3.6);
              f.grp.position.y = Math.sin(catchPhase * Math.PI) * 0.55 + Math.abs(Math.sin(celeb * Math.PI * 3)) * 0.35;
              f.armL.rotation.x = -2.4 * smooth(seg(at, 2.1, 2.65)) - celeb * 0.4;
              f.armR.rotation.x = -2.4 * smooth(seg(at, 2.1, 2.65)) - celeb * 0.4;
            } else if (isDropSix) {
              // Dramatic leap at the boundary rope, arms stretched overhead, just misses!
              const leap = seg(at, 2.35, 2.95);
              f.grp.position.y = Math.sin(leap * Math.PI) * 1.45;
              f.armL.rotation.x = -2.85 * Math.sin(leap * Math.PI);
              f.armR.rotation.x = -2.85 * Math.sin(leap * Math.PI);
            } else if (isDropCatch || isMisfield) {
              const fumble = seg(at, 2.3, 2.8);
              f.grp.position.y = Math.sin(fumble * Math.PI) * 0.25;
              f.armL.rotation.x = -1.7 * smooth(fumble);
              f.armR.rotation.x = -1.7 * smooth(fumble);
            } else if (isRunout) {
              const thr = seg(at, 2.35, 2.75);
              f.grp.position.y = 0;
              f.armR.rotation.x = -2.2 * Math.sin(thr * Math.PI);
              f.armL.rotation.x = -0.6;
            }
          } else {
            // Subtle living fielder idle movement (small ready-stance steps & sway)
            const [bx, bz] = fieldSpots[i];
            f.grp.position.x = bx + Math.sin(t * 0.9 + i * 1.3) * 0.28;
            f.grp.position.z = bz + Math.cos(t * 0.8 + i * 1.7) * 0.22;
            f.grp.position.y = Math.abs(Math.sin(t * 2.2 + i * 1.7)) * 0.04;
            f.armL.rotation.x = -0.25 + Math.sin(t * 1.8 + i) * 0.14;
            f.armR.rotation.x = -0.25 - Math.sin(t * 1.8 + i) * 0.14;
          }
        });

        /* ball path — synced with dismissal type & commentary drama */
        let focusTarget: [number, number, number] | null = null;
        if (!b || at < 1.15) {
          ballMesh.position.copy(bowler.grp.position).add(new THREE.Vector3(0.3, 1.5, 0.2));
          stumpGroups[0].rotation.x = 0;
        } else if (at < 1.85) {
          const k = seg(at, 1.15, 1.85);
          ballMesh.position.set(0.5 - k * 0.1, 2.1 - k * 1.5 + Math.sin(k * Math.PI) * 0.25, -9.4 + k * 18.1);
          stumpGroups[0].rotation.x = 0;
        } else if (isCaught) {
          // High catch arc right into the fielder's cupped hands!
          stumpGroups[0].rotation.x = 0;
          const k = smooth(seg(at, 1.85, 2.75));
          const fx = fielders[actIdx].grp.position.x;
          const fz = fielders[actIdx].grp.position.z;
          const fy = fielders[actIdx].grp.position.y + 1.55;
          if (at < 2.75) {
            ballMesh.position.set(0.4 + (fx - 0.4) * k, 0.9 + Math.sin(k * Math.PI) * 8.5 + (fy - 0.9) * k, 8.7 + (fz - 8.7) * k);
          } else {
            // Held safely in fielder's hands during zoom-in celebration
            ballMesh.position.set(fx, fy + 0.15, fz);
          }
          if (at >= 1.95 && at <= 4.1) {
            focusTarget = [fx, fy, fz];
          }
        } else if (isCB) {
          // Caught & Bowled: popped straight back to the bowler
          stumpGroups[0].rotation.x = 0;
          const k = smooth(seg(at, 1.85, 2.5));
          const bx = bowler.grp.position.x;
          const bz = bowler.grp.position.z;
          ballMesh.position.set(0.4 + (bx - 0.4) * k, 0.9 + Math.sin(k * Math.PI) * 3.8 + 0.7 * k, 8.7 + (bz - 8.7) * k);
          if (at >= 2.0 && at <= 3.7) focusTarget = [bx, 1.5, bz];
        } else if (isRunout) {
          // Ball goes to fielder -> fielder throws bullet back to stumps -> stumps fly!
          const fx = fielders[actIdx].grp.position.x;
          const fz = fielders[actIdx].grp.position.z;
          if (at < 2.45) {
            const k = smooth(seg(at, 1.85, 2.45));
            ballMesh.position.set(0.4 + (fx - 0.4) * k, 0.6 + Math.sin(k * Math.PI) * 0.9, 8.7 + (fz - 8.7) * k);
            stumpGroups[0].rotation.x = 0;
          } else {
            const k = smooth(seg(at, 2.45, 2.9));
            ballMesh.position.set(fx + (0 - fx) * k, 1.4 - k * 0.75 + Math.sin(k * Math.PI) * 1.1, fz + (9.9 - fz) * k);
            stumpGroups[0].rotation.x = smooth(seg(at, 2.82, 3.15)) * 0.65;
          }
        } else if (wicket) {
          // Bowled / LBW / Stumped
          const k = seg(at, 1.85, 2.15);
          ballMesh.position.set(0.4 - k * 0.4, 0.85 - k * 0.35, 8.7 + k * 1.35);
          stumpGroups[0].rotation.x = smooth(seg(at, 2.05, 2.4)) * 0.55;
        } else if (isDropSix) {
          // Boundary rope drama: ball flies to boundary fielder, fielder leaps & misses, ball sails over for SIX!
          stumpGroups[0].rotation.x = 0;
          const fx = fielders[actIdx].grp.position.x;
          const fz = fielders[actIdx].grp.position.z;
          const overX = Math.sin(zone) * 65;
          const overZ = 8.7 - Math.cos(zone) * 65 * 0.88;
          if (at < 2.65) {
            const k = smooth(seg(at, 1.85, 2.65));
            ballMesh.position.set(0.4 + (fx - 0.4) * k, 0.9 + Math.sin(k * Math.PI) * 11.5 + k * 2.1, 8.7 + (fz - 8.7) * k);
          } else {
            const k = smooth(seg(at, 2.65, 3.25));
            ballMesh.position.set(fx + (overX - fx) * k, 3.0 + Math.sin(k * Math.PI) * 2.2 - k * 1.6, fz + (overZ - fz) * k);
          }
          if (at >= 2.05 && at <= 3.7) {
            focusTarget = [fx, 2.0, fz];
          }
        } else if (isMisfield) {
          // Misfield at boundary: slips past fielder for FOUR
          stumpGroups[0].rotation.x = 0;
          const fx = fielders[actIdx].grp.position.x;
          const fz = fielders[actIdx].grp.position.z;
          const overX = Math.sin(zone) * 55;
          const overZ = 8.7 - Math.cos(zone) * 55 * 0.88;
          if (at < 2.55) {
            const k = smooth(seg(at, 1.85, 2.55));
            ballMesh.position.set(0.4 + (fx - 0.4) * k, 0.45 + Math.sin(k * Math.PI) * 1.1, 8.7 + (fz - 8.7) * k);
          } else {
            const k = smooth(seg(at, 2.55, 3.05));
            ballMesh.position.set(fx + (overX - fx) * k, 0.35, fz + (overZ - fz) * k);
          }
          if (at >= 2.1 && at <= 3.4) focusTarget = [fx, 1.2, fz];
        } else {
          stumpGroups[0].rotation.x = 0;
          const k = smooth(seg(at, 1.85, runs >= 6 ? 3.1 : 2.9));
          const reach = runs >= 6 ? 62 : runs === 4 ? 50 : runs >= 2 ? 30 : runs === 1 ? 20 : 11;
          const tx = Math.sin(zone) * reach;
          const tz = 8.7 - Math.cos(zone) * reach * 0.88;
          const arc = runs >= 6 ? Math.sin(k * Math.PI) * 13 : runs === 4 ? Math.sin(k * Math.PI) * 1.6 : Math.sin(k * Math.PI) * (runs > 0 ? 2.4 : 0.7);
          ballMesh.position.set(0.4 + (tx - 0.4) * k, 0.85 + arc - k * 0.6, 8.7 + (tz - 8.7) * k);
        }

        /* crowd: gentle wave, jump on celebration */
        const celebrating = t < celebrateUntil;
        const step = lite ? 2 : 1;
        for (let i = 0; i < crowdCount; i += step) {
          const c = crowdBase[i];
          const jump = celebrating ? Math.abs(Math.sin(t * 7 + c.ph)) * 0.55 : Math.sin(t * 1.6 + c.ph) * 0.05;
          dummy.position.set(c.x, c.y + jump, c.z);
          dummy.scale.set(c.s, c.s, c.s);
          dummy.rotation.set(0, Math.atan2(-c.x, -c.z), 0);
          dummy.updateMatrix();
          crowd.setMatrixAt(i, dummy.matrix);
        }
        crowd.instanceMatrix.needsUpdate = true;
        placardGroups.forEach(({ grp, baseY, ph }) => {
          grp.position.y = baseY + Math.sin(t * 1.7 + ph) * 0.14 + (celebrating ? Math.abs(Math.sin(t * 6 + ph)) * 0.35 : 0);
        });

        /* day <-> night floodlights, eased so the toggle feels like a
           broadcast lighting change rather than a hard cut */
        const { preset: activePreset, night: wantNight, turf: activeTurf } = controlRef.current;
        if (outfieldMat.map !== turfMaps[activeTurf]) {
          outfieldMat.map = turfMaps[activeTurf];
          outfieldMat.needsUpdate = true;
        }
        nightMix += ((wantNight ? 1 : 0) - nightMix) * (1 - Math.exp(-dt * 2.4));
        const nm = nightMix;
        (skyMat.uniforms.top.value as import('three').Color).lerpColors(daySky.top, nightSky.top, nm);
        (skyMat.uniforms.mid.value as import('three').Color).lerpColors(daySky.mid, nightSky.mid, nm);
        (skyMat.uniforms.bot.value as import('three').Color).lerpColors(daySky.bot, nightSky.bot, nm);
        (scene.fog as import('three').Fog).color.lerpColors(daySky.fog, nightSky.fog, nm);
        hemi.intensity = 0.85 - nm * 0.42;
        sun.intensity = 2.8 - nm * 2.45;
        fill.intensity = 0.35 + nm * 0.15;
        renderer.toneMappingExposure = 1.06 - nm * 0.08;
        // Calibrated for SpotLight decay=0.6 so night floodlights illuminate the green turf cleanly without whiteout
        floodBeams.forEach((beam) => { beam.intensity = nm * 24; });
        glowMats.forEach(({ mat, day }) => { mat.emissiveIntensity = day + nm * 0.75; });
        floodHeads.forEach((h, i) => {
          (h.material as import('three').MeshStandardMaterial).emissiveIntensity =
            0.32 + nm * 2.1 + Math.sin(t * 2 + i * 1.4) * 0.06;
        });

        // Animate Cricket 07 commentators (nodding & gesturing while talking)
        commHeadA.rotation.y = Math.sin(t * 2.4) * 0.28;
        commHeadA.rotation.x = Math.sin(t * 4.2) * 0.08;
        commArmA.rotation.x = -0.75 + Math.sin(t * 3.8) * 0.35;
        commHeadB.rotation.y = Math.sin(t * 2.1 + 1.4) * 0.25;
        commArmB.rotation.x = -0.7 + Math.cos(t * 3.2) * 0.3;

        // Clear placard zoom hint once 3.6s hold expires
        if (placardZoomUntil > 0 && t > placardZoomUntil) {
          placardZoomUntil = 0;
          setPlacardZooming(false);
        }

        const isPlacardZoom = placardZoomUntil > t;
        const wantCommBox =
          !lite &&
          activePreset === 'auto' &&
          !dragging &&
          !focusTarget &&
          (stateRef.current.atBreak ||
            (stateRef.current.ballInOver === 6 &&
              (stateRef.current.overIndex + 1) % 3 === 0 &&
              at > 3.1 &&
              at < 5.8));
        const wantCrowdCutaway =
          !lite &&
          activePreset === 'auto' &&
          !dragging &&
          !focusTarget &&
          !wantCommBox &&
          celebrating &&
          at > 2.95 &&
          at < 4.35;

        /* camera: Placard Zoom -> Catch/Drama Zoom -> Commentary Box -> Crowd Cutaway -> Auto TV Director / Presets */
        if (isPlacardZoom && !dragging) {
          const pk = 1 - Math.exp(-dt * 5.2);
          camera.position.lerp(placardCamPos, pk);
          lookAt.x += (placardLookPos.x - lookAt.x) * pk;
          lookAt.y += (placardLookPos.y - lookAt.y) * pk;
          lookAt.z += (placardLookPos.z - lookAt.z) * pk;
          camera.lookAt(lookAt.x, lookAt.y, lookAt.z);
        } else if (wantCommBox) {
          const ck = 1 - Math.exp(-dt * 4.2);
          tmpVec.set(Math.sin(t * 0.35) * 1.4, 15.2, -46.8);
          camera.position.lerp(tmpVec, ck);
          lookAt.x += (0 - lookAt.x) * ck;
          lookAt.y += (14.7 - lookAt.y) * ck;
          lookAt.z += (-52.4 - lookAt.z) * ck;
          camera.lookAt(lookAt.x, lookAt.y, lookAt.z);
        } else if (wantCrowdCutaway) {
          const wk = 1 - Math.exp(-dt * 3.8);
          const ca = zone + 0.35;
          tmpVec.set(Math.sin(ca) * 44, 12.5, Math.cos(ca) * 38);
          camera.position.lerp(tmpVec, wk);
          lookAt.x += (Math.sin(ca) * 64 - lookAt.x) * wk;
          lookAt.y += (8.5 - lookAt.y) * wk;
          lookAt.z += (Math.cos(ca) * 55 - lookAt.z) * wk;
          camera.lookAt(lookAt.x, lookAt.y, lookAt.z);
        } else if (focusTarget && !dragging) {
          const zk = 1 - Math.exp(-dt * 4.5);
          const [fx, fy, fz] = focusTarget;
          lookAt.x += (fx - lookAt.x) * zk;
          lookAt.y += (fy - lookAt.y) * zk;
          lookAt.z += (fz - lookAt.z) * zk;
          const desiredCamX = fx * 0.68;
          const desiredCamY = fy + 4.8;
          const desiredCamZ = fz * 0.68 + 6.5;
          camera.position.x += (desiredCamX - camera.position.x) * zk;
          camera.position.y += (desiredCamY - camera.position.y) * zk;
          camera.position.z += (desiredCamZ - camera.position.z) * zk;
          camera.lookAt(lookAt.x, lookAt.y, lookAt.z);
        } else {
          if (activePreset === 'auto' && !dragging) {
            let target = CAM_PRESETS.broadcast;
            if (b && at < 1.15) {
              // Bowler run-up: behind bowler's arm
              target = CAM_PRESETS.bowler;
            } else if (b && at < 1.95) {
              // Delivery & Batter shot: dynamic 3D batter angle
              target = CAM_PRESETS.batter;
            } else if (b && at < 3.6) {
              if (runs >= 6) {
                // Big SIX: sweep up to dramatic Aerial view tracking the ball
                target = { label: 'Auto', yaw: zone * 0.55, pitch: 0.72, dist: 62, look: [ballMesh.position.x * 0.45, Math.max(1.2, ballMesh.position.y * 0.4), ballMesh.position.z * 0.45] };
              } else if (runs === 4) {
                // Crisp FOUR: side/outfield sweep following ball to the rope
                target = { label: 'Auto', yaw: zone * 0.65, pitch: 0.34, dist: 44, look: [ballMesh.position.x * 0.5, 1.0, ballMesh.position.z * 0.5] };
              } else if (wicket) {
                // Bowled / LBW / Runout: tight zoom on stumps
                target = { label: 'Auto', yaw: 0.25, pitch: 0.22, dist: 22, look: [0, 1.0, 8.8] };
              } else {
                target = CAM_PRESETS.broadcast;
              }
            }
            const k = 1 - Math.exp(-dt * 3.4);
            let dyaw = target.yaw - yaw;
            dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
            yaw += dyaw * k;
            pitchA += (target.pitch - pitchA) * k;
            dist += (target.dist - dist) * k;
            lookAt.x += (target.look[0] - lookAt.x) * k;
            lookAt.y += (target.look[1] - lookAt.y) * k;
            lookAt.z += (target.look[2] - lookAt.z) * k;
          } else if (activePreset !== 'custom' && activePreset !== 'auto' && !dragging) {
            const target = CAM_PRESETS[activePreset];
            const k = 1 - Math.exp(-dt * 2.8);
            let dyaw = target.yaw - yaw;
            dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
            yaw += dyaw * k;
            pitchA += (target.pitch - pitchA) * k;
            dist += (target.dist - dist) * k;
            lookAt.x += (target.look[0] - lookAt.x) * k;
            lookAt.y += (target.look[1] - lookAt.y) * k;
            lookAt.z += (target.look[2] - lookAt.z) * k;
          }
          const sway = dragging || (activePreset !== 'broadcast' && activePreset !== 'auto') ? 0 : Math.sin(t * 0.12) * 0.04;
          const cy = yaw + sway;
          camera.position.set(Math.sin(cy) * Math.cos(pitchA) * dist, Math.sin(pitchA) * dist + 4, Math.cos(cy) * Math.cos(pitchA) * dist);
          camera.lookAt(lookAt.x, lookAt.y, lookAt.z);
        }
        renderer.render(scene, camera);
        void isPlaying;
      };
      animate();

      cleanup = () => {
        cancelAnimationFrame(raf);
        ro.disconnect();
        el.removeEventListener('pointerdown', onDown);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        if (glbStadium) { scene.remove(glbStadium); glbStadium = null; }
        scene.traverse((o) => {
          const mesh = o as import('three').Mesh;
          if (mesh.geometry) mesh.geometry.dispose();
          const mat = mesh.material as import('three').Material | import('three').Material[] | undefined;
          if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
          else if (mat) mat.dispose();
        });
        Object.values(turfMaps).forEach((tx) => tx.dispose());
        renderer.dispose();
        el.remove();
      };
      if (disposed) cleanup();
    })();
    return () => { disposed = true; cleanup(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lite, batColor, bowlColor, teamKey, captainKey, squadKey]);

  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 1, overflow: 'hidden' }}>
      <div ref={hostRef} style={{ position: 'absolute', inset: 0, overflow: 'hidden' }} aria-label="3D Stadium view" role="img" />
      {portalTarget&&stageVisible&&createPortal(<>
      <button type="button" className={styles.controlsToggle} aria-expanded={controlsOpen} aria-label="3D camera, field design and lights settings" title="🎥 Camera · Field Design · Lights" onPointerDown={(e)=>e.stopPropagation()} onClick={(e) => {e.stopPropagation();setControlsOpen(v => !v);}}>🎥</button>
      {controlsOpen && (
      <div className={styles.controls} onPointerDown={(e)=>e.stopPropagation()} onClick={(e)=>e.stopPropagation()} role="group" aria-label="3D Stadium camera and lights">
        <div className={styles.controlsHead}><b>🎥 Camera · Field Design · Lights</b><button type="button" aria-label="Close 3D settings" onClick={() => setControlsOpen(false)}>✕</button></div>
        <small>📷 Camera View</small>
        <div className={styles.controlsRow}>
        <button type="button" aria-pressed={preset === 'auto'} title="Auto TV Director" onClick={() => {controlRef.current.preset='auto';setPreset('auto');}}>🎬 Auto</button>
        {(Object.keys(CAM_PRESETS) as Exclude<CamPreset, 'custom' | 'auto'>[]).map((key) => (
          <button key={key} type="button" aria-pressed={preset === key} title={`${CAM_PRESETS[key].label} camera`} onClick={() => {controlRef.current.preset=key;setPreset(key);}}>{CAM_PRESETS[key].label}</button>
        ))}
        </div>
        <small>🏟 Field Design · মাঠের ডিজাইন</small>
        <div className={styles.controlsRow}>
        {(['checker', 'stripes', 'emerald', 'nightPro'] as const).map((tm) => (
          <button key={tm} type="button" aria-pressed={turf === tm} title={`Field design: ${tm}`} onClick={() => {controlRef.current.turf=tm;setTurf(tm);}}>{tm === 'checker' ? '🏁 Checker' : tm === 'stripes' ? '〰 Stripes' : tm === 'emerald' ? '💚 Emerald' : '🌙 Night Pro'}</button>
        ))}
        </div>
        <div className={styles.controlsRow}>
        <button type="button" className={styles.lights} aria-pressed={night} title={night ? 'Floodlights off — back to day' : 'Floodlights on — night match'} onClick={() => {const v=!controlRef.current.night;controlRef.current.night=v;setNight(v);}}>💡 Lights {night ? 'ON' : 'OFF'}</button>
        </div>
      </div>
      )}
      </>,portalTarget)}
      {placardZooming && (
        <div className={styles.placardHint} role="status">
          📸 Placard Zoom · Tap anywhere to return
        </div>
      )}
    </div>
  );
}
