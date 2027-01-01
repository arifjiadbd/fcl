'use client';

/* FCL Living Stadium — code-built 3D view (second Highlights option).
   Pure visual layer: reads the current ball, never touches replay logic.
   Lazy: three.js is imported only when this view is opened. */

import { useEffect, useRef } from 'react';

export type StadiumBall = {
  key: number;          // position — changes every ball
  zone: number;         // 0 FineLeg 1 SquareLeg 2 MidWkt/LongOn 3 LongOff/Straight 4 Cover/Point 5 ThirdMan
  runs: number;
  wicket: boolean;
  legal: boolean;
  bowler: string;
  batter: string;
};

type Props = {
  ball: StadiumBall | null;
  playing: boolean;
  lite: boolean;
  batColor: string;
  bowlColor: string;
  onFail: (reason?: string) => void;
};

const ZONE_ANGLE = [2.55, 1.85, 1.05, 0.35, -0.75, -2.35]; // radians around pitch, leg side positive x

export default function LivingStadium3D({ ball, playing, lite, batColor, bowlColor, onFail }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef({ ball, playing });
  stateRef.current = { ball, playing };
  const failRef = useRef(onFail);
  failRef.current = onFail;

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
      const sky = new THREE.Mesh(
        new THREE.SphereGeometry(430, 24, 16),
        new THREE.ShaderMaterial({
          side: THREE.BackSide, depthWrite: false, fog: false,
          uniforms: { top: { value: new THREE.Color(0x4f93d4) }, mid: { value: new THREE.Color(0xa9cdea) }, bot: { value: new THREE.Color(0xf2d9ae) } },
          vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
          fragmentShader: 'uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying vec3 vP;' +
            'void main(){ float h = normalize(vP).y; vec3 c = h > 0.16 ? mix(mid, top, smoothstep(0.16,0.62,h)) : mix(bot, mid, smoothstep(-0.06,0.16,h)); gl_FragColor = vec4(c,1.0); }',
        }),
      );
      scene.add(sky);
      scene.add(new THREE.HemisphereLight(0xcfe4f7, 0x47663a, 0.85));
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

      /* outfield with mowing stripes */
      const outTex = canvasTex(1024, 1024, (g, w, h) => {
        for (let i = 0; i < 10; i++) { g.fillStyle = i % 2 ? '#3e8f39' : '#357f32'; g.fillRect((i * w) / 10, 0, w / 10, h); }
        for (let n = 0; n < 22000; n++) {
          g.fillStyle = Math.random() < 0.5 ? 'rgba(18,66,16,0.16)' : 'rgba(155,222,122,0.11)';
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

      /* stands + crowd */
      const standMat = new THREE.MeshStandardMaterial({ color: 0x27435f, roughness: 0.85 });
      const roofMat = new THREE.MeshStandardMaterial({ color: 0x16293f, roughness: 0.6, metalness: 0.35 });
      for (let tier = 0; tier < 3; tier++) {
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(66 + tier * 7, 64 + tier * 7, 5.5, 64, 1, true), standMat);
        ring.position.y = 3 + tier * 5.2;
        ring.scale.z = 0.86;
        scene.add(ring);
      }
      const roof = new THREE.Mesh(new THREE.CylinderGeometry(88, 84, 1.2, 64, 1, true), roofMat);
      roof.position.y = 21.5; roof.scale.z = 0.86;
      scene.add(roof);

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
          const rr = 65 + tier * 7 + rand(-1.6, 1.6);
          const x = Math.cos(a) * rr; const z = Math.sin(a) * rr * 0.86;
          const y = 4.6 + tier * 5.2 + rand(0, 2.6);
          const s = rand(0.85, 1.15);
          crowdBase.push({ x, y, z, s, ph: Math.random() * Math.PI * 2 });
          d.position.set(x, y, z); d.scale.set(s, s, s); d.rotation.y = -a;
          d.updateMatrix();
          crowd.setMatrixAt(i, d.matrix);
          crowd.setColorAt(i, col.set(palette[Math.floor(Math.random() * palette.length)]));
        }
      }
      scene.add(crowd);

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
      let yaw = 0.32, pitchA = 0.42, dist = 46;
      let dragging = false, lastX = 0, lastY = 0;
      const el = renderer.domElement;
      el.style.touchAction = 'none';
      const onDown = (e: PointerEvent) => { dragging = true; lastX = e.clientX; lastY = e.clientY; };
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
      const dummy = new THREE.Object3D();

      const animate = () => {
        raf = requestAnimationFrame(animate);
        const t = clock.getElapsedTime();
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

        /* fielders idle sway + chase nearest */
        fielders.forEach((f, i) => {
          f.grp.position.y = Math.abs(Math.sin(t * 2.2 + i * 1.7)) * 0.03;
          f.armL.rotation.x = Math.sin(t * 1.8 + i) * 0.12;
          f.armR.rotation.x = -Math.sin(t * 1.8 + i) * 0.12;
        });

        /* ball path */
        if (!b || at < 1.15) {
          ballMesh.position.copy(bowler.grp.position).add(new THREE.Vector3(0.3, 1.5, 0.2));
        } else if (at < 1.85) {
          const k = seg(at, 1.15, 1.85);
          ballMesh.position.set(0.5 - k * 0.1, 2.1 - k * 1.5 + Math.sin(k * Math.PI) * 0.25, -9.4 + k * 18.1);
        } else if (wicket) {
          const k = seg(at, 1.85, 2.15);
          ballMesh.position.set(0.4 - k * 0.4, 0.85 - k * 0.35, 8.7 + k * 1.35);
          stumpGroups[0].rotation.x = smooth(seg(at, 2.05, 2.4)) * 0.5;
        } else {
          stumpGroups[0].rotation.x = 0;
          const k = smooth(seg(at, 1.85, runs >= 6 ? 3.1 : 2.9));
          const reach = runs >= 6 ? 62 : runs === 4 ? 50 : runs >= 2 ? 30 : runs === 1 ? 20 : 11;
          const tx = Math.sin(zone) * reach;
          const tz = 8.7 - Math.cos(zone) * reach * 0.88;
          const arc = runs >= 6 ? Math.sin(k * Math.PI) * 13 : runs === 4 ? Math.sin(k * Math.PI) * 1.6 : Math.sin(k * Math.PI) * (runs > 0 ? 2.4 : 0.7);
          ballMesh.position.set(0.4 + (tx - 0.4) * k, 0.85 + arc - k * 0.6, 8.7 + (tz - 8.7) * k);
        }
        if (!wicket) stumpGroups[0].rotation.x = 0;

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

        /* floodlight shimmer */
        floodHeads.forEach((h, i) => {
          (h.material as import('three').MeshStandardMaterial).emissiveIntensity = 0.32 + Math.sin(t * 2 + i * 1.4) * 0.06;
        });

        const sway = dragging ? 0 : Math.sin(t * 0.12) * 0.05;
        const cy = yaw + sway;
        camera.position.set(Math.sin(cy) * Math.cos(pitchA) * dist, Math.sin(pitchA) * dist + 4, Math.cos(cy) * Math.cos(pitchA) * dist);
        camera.lookAt(0, 1.2, 1);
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
  }, [lite, batColor, bowlColor]);

  return <div ref={hostRef} style={{ position: 'absolute', inset: 0, zIndex: 1, overflow: 'hidden' }} aria-label="3D Stadium view" role="img" />;
}
