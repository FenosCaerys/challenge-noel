// Le sapin de Ganvié : tressé en paille, posé sur pilotis au milieu du lac Nokoué, avec ses lanternes,
// les cases au loin et les pirogues chargées de cadeaux. Il a la silhouette du premier : les vœux y restent.
import * as THREE from 'three';
import { U, TREE, clamp, radiusAt, mergeGeos, GLSL_NOISE } from './common.js';
import * as T from './textures.js';
import { createPirogue } from './sites.js';

export const WATER = -0.7;
const DECK = 0.8, FRONT = 0.5; // FRONT : azimut de la caméra au dernier chapitre

let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = V(0, 1, 0);
const rod = (a, b, r, n = 7) => { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), n).translate(0, d.length() / 2, 0); g.applyQuaternion(Q.setFromUnitVectors(UP, d.normalize())); return g.translate(a.x, a.y, a.z); };
const around = (a, r, y) => V(Math.sin(a) * r, y, Math.cos(a) * r);

function weave() { // natte : brins qui passent dessus puis dessous
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#3a2410'; x.fillRect(0, 0, 256, 256);
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
    const flat = (i + j) % 2, X = i * 32, Y = j * 32;
    for (let k = 0; k < 4; k++) { x.fillStyle = ['#c9973f', '#b07f30', '#dcae55', '#9a6a26'][(i * 3 + j + k) % 4]; flat ? x.fillRect(X - 3, Y + 3 + k * 7, 38, 5.5) : x.fillRect(X + 3 + k * 7, Y - 3, 5.5, 38); }
    const g = x.createLinearGradient(X, Y, flat ? X + 32 : X, flat ? Y : Y + 32); g.addColorStop(0, 'rgba(30,15,4,.65)'); g.addColorStop(0.3, 'rgba(30,15,4,0)'); g.addColorStop(0.7, 'rgba(30,15,4,0)'); g.addColorStop(1, 'rgba(30,15,4,.65)'); x.fillStyle = g; x.fillRect(X, Y, 32, 32);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(30, 24); t.anisotropy = 4; return t;
}

function strawTree(q) {
  const g = new THREE.Group(), lite = q.name === 'low';
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.8, ...o });
  // la natte du fond, éclairée de l'intérieur
  const map = weave(), prof = []; for (let i = 0; i <= 150; i++) { const y = TREE.base + (i / 150) * (TREE.top - TREE.base); prof.push(new THREE.Vector2(Math.max(0.02, radiusAt(y) * 0.9), y)); }
  g.add(new THREE.Mesh(new THREE.LatheGeometry(prof, lite ? 56 : 80), std({ map, emissiveMap: map, emissive: '#ff9a3c', emissiveIntensity: 0.22, side: THREE.DoubleSide })));
  // les tresses : deux nappes de brins en spirale, qui se croisent dessus, dessous
  const braids = [], N = lite ? 12 : 16, seg = lite ? 110 : 170;
  for (const dir of [1, -1]) for (let k = 0; k < N; k++) {
    const pts = []; for (let i = 0; i <= 60; i++) { const u = i / 60, y = TREE.base + 0.05 + u * (TREE.top - TREE.base - 0.1), a = (k / N) * Math.PI * 2 + dir * u * 3.6, r = radiusAt(y) * 0.95 + 0.045 * dir * Math.sin(u * 62 + k * Math.PI); pts.push(around(a, r, y)); }
    braids.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, 0.032, 5));
  }
  g.add(new THREE.Mesh(mergeGeos(braids), std({ color: '#e2b65c', emissive: '#7a4c16', emissiveIntensity: 0.45 })));
  // une corde à trois torons au bord de chaque étage, et sa frange
  const tiers = Array.from({ length: 6 }, (_, k) => TREE.base + (k / 6.2) * (TREE.top - TREE.base) + 0.02);
  const ropes = [];
  for (const y of tiers) { const R = radiusAt(y) + 0.04, turns = Math.round(R * 16); for (let s = 0; s < 3; s++) { const pts = []; const n = turns * 6; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, w = a * turns + s * 2.094; pts.push(around(a, R + Math.cos(w) * 0.045, y + Math.sin(w) * 0.045)); } ropes.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), n, 0.036, 5, true)); } }
  g.add(new THREE.Mesh(mergeGeos(ropes), std({ color: '#c4883a', emissive: '#5a3410', emissiveIntensity: 0.4 })));
  const total = lite ? 1500 : 2800, sum = tiers.reduce((a, y) => a + radiusAt(y), 0);
  const fringe = new THREE.InstancedMesh(new THREE.ConeGeometry(0.022, 1, 4).translate(0, -0.5, 0).rotateX(Math.PI), std({ side: THREE.DoubleSide, emissive: '#3a2208', emissiveIntensity: 0.6 }), total);
  const E = new THREE.Euler(), S = V(1, 1, 1), col = new THREE.Color(); let n = 0;
  tiers.forEach((y, k) => { const R = radiusAt(y) + 0.05, count = Math.min(total - n, Math.floor(total * radiusAt(y) / sum)); for (let i = 0; i < count; i++, n++) { const a = (i / count) * Math.PI * 2 + rnd() * 0.03, len = 0.26 + rnd() * 0.3 + (i % 9 < 2 ? 0.16 : 0); E.set(Math.PI - 0.3 - rnd() * 0.45, a, 0, 'YXZ'); fringe.setMatrixAt(n, M.compose(around(a, R, y), Q.setFromEuler(E), S.set(1, len, 1))); const dyed = k % 2 && Math.floor(i / 11) % 3 === 0; fringe.setColorAt(n, col.set(dyed ? ['#2b3f8a', '#b3261e'][Math.floor(i / 33) % 2] : ['#e9c272', '#cf9c46', '#f3d896', '#b88436'][(rnd() * 4) | 0])); } });
  fringe.count = n; fringe.frustumCulled = false; g.add(fringe);
  // l'étoile : huit rayons de paille liés autour d'un cauri
  const rays = [], top = 10.5;
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 2, L = i % 2 ? 0.48 : 0.88; for (const d of [-0.16, 0, 0.16]) rays.push(rod(V(Math.cos(a + d * 3) * 0.16, top + Math.sin(a + d * 3) * 0.16, 0), V(Math.cos(a) * L, top + Math.sin(a) * L, 0), 0.02, 5)); }
  rays.push(new THREE.TorusGeometry(0.2, 0.05, 8, 28).translate(0, top, 0), new THREE.TorusGeometry(0.42, 0.015, 6, 40).translate(0, top, 0), rod(V(0, 9.7, 0), V(0, top - 0.2, 0), 0.05));
  g.add(new THREE.Mesh(mergeGeos(rays), std({ color: '#ffd68a', emissive: '#e08a20', emissiveIntensity: 0.9 })));
  const heart = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 14).scale(0.75, 1, 0.55), std({ color: '#fbe9c9', emissive: '#ffcf80', emissiveIntensity: 0.7 })); heart.position.y = top; g.add(heart);
  return { g, tiers };
}

function platform(q) {
  const g = new THREE.Group(), wood = new THREE.MeshStandardMaterial({ map: T.wood(), roughness: 0.9 }), dark = new THREE.MeshStandardMaterial({ map: T.wood('#4a2c18'), roughness: 1 }), rope = new THREE.MeshStandardMaterial({ color: '#d9b98a', roughness: 1 });
  const planks = [], R = 3.05;
  for (let x = -R; x <= R; x += 0.27) { const h = Math.sqrt(Math.max(0, R * R - x * x)); planks.push(new THREE.BoxGeometry(0.25, 0.1 + rnd() * 0.02, h * 2 + rnd() * 0.25).translate(x, DECK - 0.05, (rnd() - 0.5) * 0.1)); }
  g.add(new THREE.Mesh(mergeGeos(planks), wood));
  const posts = [], lash = [];
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, p = around(a, R - 0.12, 0), n = around(((i + 1) / 10) * Math.PI * 2, R - 0.12, 0); posts.push(rod(p.clone().setY(WATER - 0.5), p.clone().setY(DECK + 0.55), 0.09), rod(p.clone().setY(WATER + 0.15), n.clone().setY(DECK - 0.2), 0.04), rod(p.clone().setY(DECK + 0.42), n.clone().setY(DECK + 0.42), 0.035)); for (const y of [DECK + 0.4, DECK - 0.12, WATER + 0.2]) lash.push(new THREE.TorusGeometry(0.105, 0.022, 6, 14).rotateX(Math.PI / 2).translate(p.x, y, p.z)); }
  for (const [x, z] of [[0, 0], [1.3, 1.1], [-1.3, -1.1], [-1.2, 1.3], [1.2, -1.3]]) posts.push(rod(V(x, WATER - 0.5, z), V(x, DECK - 0.1, z), 0.11));
  posts.push(rod(V(0, DECK, 0), V(0, TREE.base + 0.4, 0), 0.22, 12));
  // une échelle face au visiteur
  const out = around(FRONT, R + 0.05, 0), side = V(Math.cos(FRONT), 0, -Math.sin(FRONT)).multiplyScalar(0.34), foot = around(FRONT, R + 0.55, WATER - 0.2);
  for (const s of [-1, 1]) posts.push(rod(foot.clone().addScaledVector(side, s), out.clone().setY(DECK).addScaledVector(side, s), 0.045));
  for (let i = 1; i < 6; i++) { const p = foot.clone().lerp(out.clone().setY(DECK), i / 6); posts.push(rod(p.clone().addScaledVector(side, -1), p.clone().addScaledVector(side, 1), 0.03)); }
  g.add(new THREE.Mesh(mergeGeos(posts), dark), new THREE.Mesh(mergeGeos(lash), rope));
  return g;
}

function huts() { // les cases de Ganvié, tout autour, au loin
  const g = new THREE.Group(), walls = [], roofs = [], stilts = [], lit = [];
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2 + 0.2, r = 15 + rnd() * 12, p = around(a, r, 0), w = 1.6 + rnd() * 1.1, h = 0.9 + rnd() * 0.4, turn = a + (rnd() - 0.5) * 0.8;
    const put = (geo, y, list, dx = 0, dz = 0) => list.push(geo.translate(dx, y, dz).rotateY(turn).translate(p.x, 0, p.z));
    put(new THREE.BoxGeometry(w, h, w * 0.8), DECK + h / 2, walls); put(new THREE.ConeGeometry(w * 0.82, 1.1, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 0.82), DECK + h + 0.52, roofs); put(new THREE.BoxGeometry(w * 1.2, 0.09, w), DECK, walls);
    for (const x of [-1, 1]) for (const z of [-1, 1]) put(new THREE.CylinderGeometry(0.06, 0.06, DECK - WATER + 0.4, 6), (DECK + WATER) / 2 - 0.2, stilts, x * w * 0.45, z * w * 0.34);
    put(new THREE.PlaneGeometry(0.32, 0.45).rotateY(Math.PI), DECK + 0.45, lit, (rnd() - 0.5) * w * 0.5, -w * 0.4 - 0.01);
  }
  g.add(new THREE.Mesh(mergeGeos(walls), new THREE.MeshStandardMaterial({ map: T.wood('#8a5a34'), roughness: 1 })), new THREE.Mesh(mergeGeos(roofs), new THREE.MeshStandardMaterial({ map: T.thatch(), roughness: 1 })), new THREE.Mesh(mergeGeos(stilts), new THREE.MeshStandardMaterial({ color: '#3b2314', roughness: 1 })), new THREE.Mesh(mergeGeos(lit), new THREE.MeshBasicMaterial({ color: '#ffb457', toneMapped: false, side: THREE.DoubleSide })));
  return g;
}

function lanterns(tiers, glowMap) {
  const at = [];
  tiers.forEach((y, k) => { const n = [8, 7, 6, 5, 4, 3][k]; for (let i = 0; i < n; i++) at.push(around((i / n) * Math.PI * 2 + k * 0.7, radiusAt(y) + 0.2, y - 0.62)); });
  for (let i = 0; i < 10; i++) at.push(around((i / 10) * Math.PI * 2, 2.93, DECK + 0.78));
  const g = new THREE.Group(), n = at.length;
  const core = new THREE.InstancedMesh(new THREE.SphereGeometry(0.14, 14, 10).scale(1, 1.3, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), n);
  const ribs = []; for (let i = 0; i < 4; i++) ribs.push(new THREE.TorusGeometry(0.17, 0.01, 5, 22).scale(1, 1.3, 1).rotateY((i / 4) * Math.PI));
  ribs.push(new THREE.CylinderGeometry(0.05, 0.085, 0.05, 12).translate(0, 0.23, 0), new THREE.CylinderGeometry(0.085, 0.05, 0.05, 12).translate(0, -0.23, 0), new THREE.CylinderGeometry(0.006, 0.006, 0.3, 4).translate(0, 0.35, 0));
  const cage = new THREE.InstancedMesh(mergeGeos(ribs), new THREE.MeshStandardMaterial({ color: '#3a2010', roughness: 0.7 }), n), col = new THREE.Color(), tint = ['#ffc25c', '#ff9a3c', '#ffd98a', '#ff7a45'];
  at.forEach((p, i) => { M.makeTranslation(p.x, p.y, p.z); core.setMatrixAt(i, M); cage.setMatrixAt(i, M); core.setColorAt(i, col.set(tint[i % 4]).multiplyScalar(1.7)); });
  core.frustumCulled = cage.frustumCulled = false;
  const pg = new THREE.BufferGeometry().setFromPoints(at);
  const halo = new THREE.Points(pg, new THREE.PointsMaterial({ map: glowMap, color: '#ff9d45', size: 1.25, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false })); halo.frustumCulled = false;
  g.add(core, cage, halo);
  return { g, at, halo };
}

function water(at) {
  const g = new THREE.Group();
  const lake = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2).translate(0, WATER, 0), new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 vW;varying float vD;void main(){vW=position;vec4 m=viewMatrix*vec4(position,1.);vD=-m.z;gl_Position=projectionMatrix*m;}',
    fragmentShader: /* glsl */ `varying vec3 vW;varying float vD;uniform vec3 uFog,uSkyCol,uMoonCol,uMoonDir;uniform float uTime,uFogD;${GLSL_NOISE}
      void main(){vec2 p=vW.xz;float a=n3(vec3(p.x*.7,p.y*.7+uTime*.35,uTime*.2)),b=n3(vec3(p.x*2.6-uTime*.3,p.y*2.6,uTime*.5));
      float rip=smoothstep(.62,.86,a*.55+b*.5);
      vec3 col=mix(vec3(.012,.016,.028),uSkyCol*.55,rip*.6);
      vec2 md=normalize(uMoonDir.xz),d=normalize(p-cameraPosition.xz);float az=1.-dot(md,d);
      col+=uMoonCol*(exp(-az*120.)*.32+exp(-az*16.)*.05)*smoothstep(.5,.85,b*.6+a*.4);
      float hz=1.-exp(-pow(vD*uFogD*1.5,1.5));col=mix(col,uFog,hz);
      gl_FragColor=vec4(col,mix(.52+rip*.28,1.,hz));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>}`,
  })); lake.renderOrder = 1; g.add(lake);
  // les lanternes s'étirent sur le lac, vers celui qui regarde
  const quad = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), streaks = new THREE.InstancedMesh(quad, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `uniform float uTime;varying vec2 vU;varying float vS;void main(){vU=uv;vec3 o=instanceMatrix[3].xyz;vec2 d=normalize(cameraPosition.xz-o.xz),s=vec2(d.y,-d.x);vS=o.x*7.+o.z*3.;
      float len=1.3+fract(vS)*1.4;vec3 w=vec3(o.x,${(WATER + 0.015).toFixed(3)},o.z);w.xz+=s*position.x*(.2+.12*uv.y)+d*position.y*len+s*sin(uv.y*17.+uTime*2.2+vS)*.07*uv.y;
      gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: `uniform float uTime;varying vec2 vU;varying float vS;void main(){float side=1.-abs(vU.x-.5)*2.;float cut=smoothstep(.15,.75,.5+.5*sin(vU.y*34.-uTime*3.+vS));
      gl_FragColor=vec4(vec3(1.,.55,.18)*side*cut*(1.-vU.y)*.85,1.);
      #include <colorspace_fragment>
      }`,
  }), at.length);
  at.forEach((p, i) => streaks.setMatrixAt(i, M.makeTranslation(p.x, 0, p.z))); streaks.frustumCulled = false; streaks.renderOrder = 2; g.add(streaks);
  return g;
}

export function createGanvie(q, glowMap) {
  const group = new THREE.Group(), scene = new THREE.Group();
  const { g: tree, tiers } = strawTree(q), lamps = lanterns(tiers, glowMap);
  scene.add(tree, platform(q), huts(), lamps.g);

  // trois pirogues chargées, au premier plan
  const cloth = [0, 1, 2].map((k) => new THREE.MeshStandardMaterial({ map: T.pagne(k), roughness: 0.85 })), calabash = new THREE.MeshStandardMaterial({ map: T.gourd(), roughness: 0.5 });
  const boats = [[-0.86, 4.55, ['#1f5d8c', '#f4c430', '#c8321f']], [0.04, 4.95, ['#c8321f', '#f3e3bd', '#1c7a4f']], [0.92, 4.5, ['#1c7a4f', '#f4c430', '#c8321f']]].map(([da, r, cols], k) => {
    const b = new THREE.Group(), hull = createPirogue(cols, 6); hull.scale.set(0.56, 0.62, 0.82); b.add(hull);
    for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.2 + rnd() * 0.07, 14, 10).scale(1, 0.85, 1), i === 2 ? calabash : cloth[(i + k) % 3]); m.position.set([-1.05, -0.72, 0.78, 1.08][i], 0.36 + rnd() * 0.08, (rnd() - 0.5) * 0.18); const knot = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 5), m.material); knot.position.y = 0.21; knot.rotation.z = rnd() - 0.5; m.add(knot); b.add(m); }
    const home = around(FRONT + da, r, WATER - 0.1); b.position.copy(home); b.rotation.y = FRONT + da * 1.25; scene.add(b); return { b, home, phase: k * 2.1 };
  });
  // le reflet : la même scène, la tête en bas sous l'eau
  const mirror = scene.clone(); mirror.scale.y = -1; mirror.position.y = 2 * WATER;
  group.add(mirror, scene, water(lamps.at));

  const P = V(0, 0, 0);
  return {
    group,
    // les six baluchons voyagent à bord, deux par pirogue
    seat(i) { const { b } = boats[i >> 1]; P.set(i % 2 ? 0.3 : -0.32, 0.22, 0).applyMatrix4(b.matrix); return { x: P.x, y: P.y, z: P.z, s: 0.5 }; },
    update(time, still) {
      for (const it of boats) { const t = still ? 0 : time; it.b.position.y = it.home.y + Math.sin(t * 1.1 + it.phase) * 0.05; it.b.rotation.z = Math.sin(t * 0.8 + it.phase) * 0.025; it.b.updateMatrix(); }
      lamps.halo.material.opacity = 0.55 + (still ? 0 : 0.08 * Math.sin(time * 3.1) * Math.sin(time * 1.3));
    },
  };
}
