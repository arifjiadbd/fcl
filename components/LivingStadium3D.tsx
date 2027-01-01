'use client';

/* FCL Living Stadium — code-built 3D view (second Highlights option).
   Pure visual layer: reads the current ball, never touches replay logic.
   Lazy: three.js is imported only when this view is opened. */

import { useEffect, useRef, useState } from 'react';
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
  onFail: (reason?: string) => void;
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

export default function LivingStadium3D({ ball, playing, lite, batColor, bowlColor, teams, captains, onFail }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef({ ball, playing });
  stateRef.current = { ball, playing };
  const failRef = useRef(onFail);
  failRef.current = onFail;
  const [preset, setPreset] = useState<CamPreset>('auto');
  const [night, setNight] = useState(false);
  const teamKey = (teams ?? []).join('|');
  const captainKey = (captains ?? []).join('|');
  const controlRef = useRef({ preset, night });
  controlRef.current = { preset, night };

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

      /* outfield with crisp checkerboard mowing pattern (TV stadium style) */
      const outTex = canvasTex(1024, 1024, (g, w, h) => {
        const cells = 8;
        const cw = w / cells;
        const ch = h / cells;
        for (let r = 0; r < cells; r++) {
          for (let c = 0; c < cells; c++) {
            g.fillStyle = (r + c) % 2 === 0 ? '#3f9138' : '#2f762b';
            g.fillRect(c * cw, r * ch, cw, ch);
          }
        }
        for (let n = 0; n < 20000; n++) {
          g.fillStyle = Math.random() < 0.5 ? 'rgba(14,58,14,0.14)' : 'rgba(165,230,130,0.10)';
          g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
        }
      });
      outTex.wrapS = outTex.wrapT = THREE.RepeatWrapping;
      outTex.repeat.set(3, 3);
      const outfield = new THREE.Mesh(
        new THREE.CircleGeometry(62, 72),
        new THREE.MeshStandardMaterial({ map: outTex, roughness: 0.96 }),
      );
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
        scene.add(bowl);

        // Crisp white concrete tier balcony / fascia
        const fascia = new THREE.Mesh(new THREE.CylinderGeometry(rBot + 0.18, rBot - 0.15, 0.82, 72, 1, true), fasciaMat);
        fascia.position.y = yBase + 0.4;
        fascia.scale.z = 0.86;
        scene.add(fascia);
      }

      // Scalloped green-and-white canopy roof
      const roof = new THREE.Mesh(new THREE.CylinderGeometry(91, 80, 3.6, 72, 1, true), roofMat);
      roof.position.y = 22.8;
      roof.scale.z = 0.86;
      scene.add(roof);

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

        // 3 levels of dark media/VIP glass balconies with white floor slabs
        for (let lv = 0; lv < 3; lv++) {
          const glassBand = new THREE.Mesh(new THREE.BoxGeometry(32, 2.1, 0.6), darkGlass);
          glassBand.position.set(0, 7.2 + lv * 3.1, -53.8);
          pavGrp.add(glassBand);
          const slab = new THREE.Mesh(new THREE.BoxGeometry(34, 0.55, 1.4), whiteConcrete);
          slab.position.set(0, 5.9 + lv * 3.1, -53.6);
          pavGrp.add(slab);
        }
        scene.add(pavGrp);
      }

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
          [0x2563eb, 0x3b82f6, 0x1d4ed8], // Lower tier: crisp stadium blue
          [0xdc2626, 0xe05246, 0xb91c1c], // Middle tier: vibrant red / coral
          [0xdc2626, 0x2563eb, 0xe05246], // Upper tier: red & blue blocks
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
        scene.add(seatMesh);
      }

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
      const glowMats: { mat: import('three').MeshStandardMaterial; day: number }[] = [];

      /* fan placards in the stands: both teams, both captains and the
         gallery's own hand-painted boards. Canvas boards, slight tilt,
         gentle bobbing like fans holding them up. */
      const placardGroups: { grp: import('three').Group; baseY: number; ph: number }[] = [];
      {
        const [teamAName, teamBName] = (teamKey ? teamKey.split('|') : []) as string[];
        const [captainA, captainB] = (captainKey ? captainKey.split('|') : []) as string[];
        const boards: { main: string; sub?: string; bg: string; fg: string; accent: string }[] = [
          ...(teamAName ? [{ main: teamAName.toUpperCase(), sub: '★ OUR TEAM ★', bg: '#fdf6e3', fg: '#8f0d24', accent: '#c8102e' }] : []),
          ...(teamBName ? [{ main: teamBName.toUpperCase(), sub: '★ OUR TEAM ★', bg: '#eef6ff', fg: '#0b3a6e', accent: '#1d6fb8' }] : []),
          ...(captainA ? [{ main: captainA.toUpperCase(), sub: 'আমাদের ক্যাপ্টেন (C)', bg: '#fff8e6', fg: '#7a4a00', accent: '#f2b705' }] : []),
          ...(captainB ? [{ main: captainB.toUpperCase(), sub: 'আমাদের ক্যাপ্টেন (C)', bg: '#fff8e6', fg: '#7a4a00', accent: '#f2b705' }] : []),
          { main: 'মারোওওও!', sub: 'ছক্কা চাইইই', bg: '#ffffff', fg: '#c8102e', accent: '#c8102e' },
          { main: '২০ টাকার পেপসি,', sub: 'আরিফ ভাই সেক্সি', bg: '#eaf6ff', fg: '#073578', accent: '#37bbeb' },
          { main: 'ডন জাহিন', sub: '★ DON ★', bg: '#16181d', fg: '#ffd75e', accent: '#ffd75e' },
          { main: 'মারোওওও!', sub: 'FCL POWER', bg: '#fdf6e3', fg: '#0c4a2a', accent: '#2e9e5b' },
          ...(teamAName ? [{ main: teamAName.toUpperCase(), sub: 'জিতবোই ইনশাআল্লাহ', bg: '#ffffff', fg: '#8f0d24', accent: '#c8102e' }] : []),
          ...(teamBName ? [{ main: teamBName.toUpperCase(), sub: 'জিতবোই ইনশাআল্লাহ', bg: '#ffffff', fg: '#0b3a6e', accent: '#1d6fb8' }] : []),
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
          /* spread around the front tiers, clear of the big screen (z<0 centre) */
          const a = (i / boards.length) * Math.PI * 2 + 0.35;
          const rr = 63.5;
          const x = Math.cos(a) * rr;
          const z = Math.sin(a) * rr * 0.86;
          const y = 7.6 + (i % 2) * 2.4;
          grp.position.set(x, y, z);
          grp.lookAt(0, y - 0.6, 0);
          grp.rotateZ(rand(-0.035, 0.035));
          scene.add(grp);
          placardGroups.push({ grp, baseY: y, ph: Math.random() * Math.PI * 2 });
        });
      }

      /* ad boards + big screen + floodlights */
      const boardTex = (text: string, bg: string, fg: string) => canvasTex(512, 64, (g, w, h) => {
        g.fillStyle = bg; g.fillRect(0, 0, w, h);
        g.fillStyle = fg; g.font = '900 38px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(text, w / 2, h / 2 + 2);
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
        g.fillStyle = '#c8102e'; g.fillRect(0, 0, w, 54);
        g.fillStyle = '#fff'; g.font = '900 34px Arial'; g.textAlign = 'center';
        g.fillText('FCL SPORTS HD', w / 2, 40);
        g.fillStyle = '#ffd75e'; g.font = '900 64px Arial';
        g.fillText('LIVE', w / 2, 150);
        g.fillStyle = '#9fc3e8'; g.font = '700 26px Arial';
        g.fillText('MATCH HIGHLIGHTS · 3D STADIUM', w / 2, 205);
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
      type Player = { grp: import('three').Group; armR: import('three').Group; armL: import('three').Group; legR: import('three').Group; legL: import('three').Group; bat?: import('three').Group; namePlane: import('three').Mesh };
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
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.155, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2.4), jm);
        cap.position.y = 1.71;
        grp.add(cap);
        const limb = (mat: import('three').Material, len: number, r: number) => {
          const pivot = new THREE.Group();
          const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 3, 8), mat);
          m.position.y = -len / 2;
          m.castShadow = true;
          pivot.add(m);
          return pivot;
        };
        const armL = limb(jm, 0.52, 0.065); armL.position.set(-0.27, 1.38, 0);
        const armR = limb(jm, 0.52, 0.065); armR.position.set(0.27, 1.38, 0);
        const legL = limb(tm, 0.78, 0.085); legL.position.set(-0.12, 0.86, 0);
        const legR = limb(tm, 0.78, 0.085); legR.position.set(0.12, 0.86, 0);
        grp.add(armL, armR, legL, legR);
        const namePlane = new THREE.Mesh(
          new THREE.PlaneGeometry(0.4, 0.16),
          new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide }),
        );
        namePlane.position.set(0, 1.24, -0.225);
        namePlane.rotation.y = Math.PI;
        grp.add(namePlane);
        let bat: import('three').Group | undefined;
        if (withBat) {
          bat = new THREE.Group();
          const blade = new THREE.Mesh(
            new THREE.BoxGeometry(0.11, 0.62, 0.045),
            new THREE.MeshStandardMaterial({ color: 0xd9b878, roughness: 0.6 }),
          );
          blade.position.y = -0.42; blade.castShadow = true;
          const handle = new THREE.Mesh(
            new THREE.CylinderGeometry(0.02, 0.02, 0.3, 8),
            new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.8 }),
          );
          handle.position.y = -0.02;
          bat.add(blade, handle);
          bat.position.set(0.05, -0.55, 0.05);
          armR.add(bat);
        }
        scene.add(grp);
        return { grp, armR, armL, legR, legL, bat, namePlane };
      };
      const setName = (p: Player, name: string) => {
        const tex = canvasTex(256, 96, (g, w, h) => {
          g.clearRect(0, 0, w, h);
          g.fillStyle = 'rgba(255,255,255,0.95)';
          g.font = '900 44px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
          const label = (name || '').replace(/\*$/, '').split(' ').slice(-1)[0].toUpperCase().slice(0, 12);
          g.fillText(label, w / 2, h / 2);
        });
        (p.namePlane.material as import('three').MeshBasicMaterial).map = tex;
        (p.namePlane.material as import('three').MeshBasicMaterial).needsUpdate = true;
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

      const ballMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 16, 12),
        new THREE.MeshStandardMaterial({ color: 0xf5f2ea, roughness: 0.35 }),
      );
      ballMesh.castShadow = true;
      scene.add(ballMesh);

      /* camera: broadcast + drag orbit */
      let yaw = CAM_PRESETS.broadcast.yaw, pitchA = CAM_PRESETS.broadcast.pitch, dist = CAM_PRESETS.broadcast.dist;
      const lookAt = { x: 0, y: 1.2, z: 1 };
      let dragging = false, lastX = 0, lastY = 0;
      const el = renderer.domElement;
      el.style.touchAction = 'none';
      const onDown = (e: PointerEvent) => { dragging = true; lastX = e.clientX; lastY = e.clientY; setPreset('custom'); };
      const onMove = (e: PointerEvent) => {
        if (!dragging) return;
        yaw -= (e.clientX - lastX) * 0.005;
        pitchA = clamp(pitchA + (e.clientY - lastY) * 0.004, 0.16, 1.05);
        lastX = e.clientX; lastY = e.clientY;
      };
      const onUp = () => { dragging = false; };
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
          setName(bowler, b.bowler);
          setName(batter, b.batter);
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
            f.grp.position.y = Math.abs(Math.sin(t * 2.2 + i * 1.7)) * 0.03;
            f.armL.rotation.x = Math.sin(t * 1.8 + i) * 0.12;
            f.armR.rotation.x = -Math.sin(t * 1.8 + i) * 0.12;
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
        const { preset: activePreset, night: wantNight } = controlRef.current;
        nightMix += ((wantNight ? 1 : 0) - nightMix) * (1 - Math.exp(-dt * 2.4));
        const nm = nightMix;
        (skyMat.uniforms.top.value as import('three').Color).lerpColors(daySky.top, nightSky.top, nm);
        (skyMat.uniforms.mid.value as import('three').Color).lerpColors(daySky.mid, nightSky.mid, nm);
        (skyMat.uniforms.bot.value as import('three').Color).lerpColors(daySky.bot, nightSky.bot, nm);
        (scene.fog as import('three').Fog).color.lerpColors(daySky.fog, nightSky.fog, nm);
        hemi.intensity = 0.85 - nm * 0.5;
        sun.intensity = 2.9 - nm * 2.45;
        fill.intensity = 0.35 + nm * 0.25;
        renderer.toneMappingExposure = 1.07 + nm * 0.1;
        floodBeams.forEach((beam) => { beam.intensity = nm * 9000; });
        glowMats.forEach(({ mat, day }) => { mat.emissiveIntensity = day + nm * 0.75; });
        floodHeads.forEach((h, i) => {
          (h.material as import('three').MeshStandardMaterial).emissiveIntensity =
            0.32 + nm * 2.1 + Math.sin(t * 2 + i * 1.4) * 0.06;
        });

        /* camera: Auto TV Director (switches Bowler -> Batter -> Ball/Fielder/Aerial like live TV),
           plus auto zoom-in on catch / boundary drama, and manual presets */
        if (focusTarget && !dragging) {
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
          } else if (activePreset !== 'custom' && !dragging) {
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
        scene.traverse((o) => {
          const mesh = o as import('three').Mesh;
          if (mesh.geometry) mesh.geometry.dispose();
          const mat = mesh.material as import('three').Material | import('three').Material[] | undefined;
          if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
          else if (mat) mat.dispose();
        });
        renderer.dispose();
        el.remove();
      };
      if (disposed) cleanup();
    })();
    return () => { disposed = true; cleanup(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lite, batColor, bowlColor, teamKey, captainKey]);

  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 1, overflow: 'hidden' }}>
      <div ref={hostRef} style={{ position: 'absolute', inset: 0, overflow: 'hidden' }} aria-label="3D Stadium view" role="img" />
      <div className={styles.controls} role="group" aria-label="3D Stadium camera and lights">
        <button
          type="button"
          aria-pressed={preset === 'auto'}
          title="Auto TV Director — switches Bowler, Batter, Aerial & Catch Zoom automatically"
          onClick={() => setPreset('auto')}
        >
          🎬 Auto
        </button>
        {(Object.keys(CAM_PRESETS) as Exclude<CamPreset, 'custom' | 'auto'>[]).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={preset === key}
            title={`${CAM_PRESETS[key].label} camera`}
            onClick={() => setPreset(key)}
          >
            {CAM_PRESETS[key].label}
          </button>
        ))}
        <span className={styles.divider} aria-hidden="true" />
        <button
          type="button"
          className={styles.lights}
          aria-pressed={night}
          title={night ? 'Floodlights off — back to day' : 'Floodlights on — night match'}
          onClick={() => setNight((v) => !v)}
        >
          💡 Lights {night ? 'ON' : 'OFF'}
        </button>
      </div>
    </div>
  );
}
