import * as THREE from 'three';
import { U, TREE, lerp, clamp, smooth, onTree, growPatch, pose, NICHES } from './common.js';
import { createCrane, createPlan } from './chantier.js';
import { createSigns } from './panneaux.js';
import { createTree } from './tree.js';
import { createOrnaments, cauriGeometry, cauriMaterial } from './ornaments.js';
import { createSites, createGate, createPirogue, createFishers } from './sites.js';
import { createEnvironment } from './environment.js';
import { createGifts } from './cadeaux.js';
import { createTurnCue } from './manege.js';
import { createGanvie } from './ganvie.js';
import { createFireworks } from './artifice.js';
import { createCotonou, RUE } from './cotonou.js';
import { creerBanc } from './banc.js';
import { storyAt, SHOTS } from './story.js';

export const QUALITY = {
  high: { name: 'high', bulbs: 270, twigStep: 0.135, whorl: 1, needles: 78, needleW: 0.0115, cauriStep: 0.155, cauriSeg: 16, round: 28, dust: 5200, ghost: 16000, sand: 150, dpr: 1.75, post: true },
  mid: { name: 'mid', bulbs: 230, twigStep: 0.165, whorl: 1.12, needles: 40, needleW: 0.0185, cauriStep: 0.17, cauriSeg: 10, round: 18, dust: 2200, ghost: 8000, sand: 90, dpr: 1.75, post: false },
  low: { name: 'low', bulbs: 170, twigStep: 0.2, whorl: 1.3, needles: 30, needleW: 0.025, cauriStep: 0.2, cauriSeg: 8, round: 14, dust: 1000, ghost: 4500, sand: 60, dpr: 1.25, post: false },
};
const MAX_WISHES = 160;
const mixC = (out, a, b, t) => out.setRGB(lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t));

function environmentMap(renderer) { // reflets chauds pour le laiton, les cauris et le bronze
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 v;void main(){float h=normalize(v).y;gl_FragColor=vec4(mix(mix(vec3(.34,.15,.06),vec3(.10,.045,.02),smoothstep(0.,-.5,h)),vec3(.05,.035,.06),smoothstep(0.,.7,h)),1.);}' })));
  const lamp = (x, y, z, w, h, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  lamp(7, 7, 9, 6, 5, '#ffd9a0', 9); lamp(-9, 3, 6, 3, 7, '#ff9f5a', 5); lamp(1, 4, -12, 8, 5, '#ffe9c8', 5); lamp(-3, 12, 1, 5, 5, '#b9a2ff', 1.6);
  const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(s, 0.03); pm.dispose(); return rt.texture;
}

export function createWorld({ renderer, quality, models, reduced = false, onBurst }) {
  const q = QUALITY[quality], scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, 0.1, 900);
  scene.fog = new THREE.FogExp2(0x000000, U.uFogD.value * 0.82);
  scene.environment = environmentMap(renderer); scene.environmentIntensity = 0.75;
  const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1.6), moon = new THREE.DirectionalLight(0xffffff, 1.4), key = new THREE.DirectionalLight('#ffbd7d', 1.15);
  moon.position.copy(U.uMoonDir.value).multiplyScalar(50); key.position.set(7, 9, 12); scene.add(hemi, moon, key);
  const fire = new THREE.PointLight('#ff9d4a', 0, 14, 1.5); fire.position.set(2.4, 2.4, 5.4); scene.add(fire);

  const env = createEnvironment(q), tree = createTree(q), orn = createOrnaments(q, NICHES), sites = createSites(q, models);
  const gate = createGate(models.captif); gate.position.set(-38, -0.2, -9.5); gate.rotation.y = 0.05;
  // Le nombre de lampes ne change jamais en route : sinon les shaders se recompilent et l'image saccade.
  const lamps = NICHES.slice(0, q.post ? 3 : 1).map(() => { const l = new THREE.PointLight('#ffc58a', 0, 26, 1.6); scene.add(l); return l; }), GATE = new THREE.Vector3(-35.5, 3.4, -4);
  const boats = [[['#1f5d8c', '#f4c430', '#c8321f'], 6.9, -4.4, 0.42, 6.4], [['#c8321f', '#f3e3bd', '#1c7a4f'], 13.5, -5.2, 0.7, 7.4], [['#1c7a4f', '#f4c430', '#c8321f'], -5.9, -9.6, 2.75, 6.6]].map(([c, x, z, r, l]) => { const b = createPirogue(c, l); b.position.set(x, 0.02, z); b.rotation.set(0.12, r, 0.03); return b; });
  const fishers = createFishers(models.pecheur, orn.flare.material.map);
  const crane = createCrane(orn.flare.material.map), plan = createPlan(q), signs = createSigns(q);
  scene.add(env.group, tree.group, orn.group, sites.niches, gate, fishers.group, ...boats, crane.group, plan.group, plan.paper, signs.group);
  const gifts = createGifts(orn.flare.material.map, { reduced }); scene.add(gifts.group, gifts.items);
  const cue = createTurnCue({ reduced }); scene.add(cue.group);
  const sky = createFireworks({ quality: q.name, onBurst }); scene.add(sky.points);
  const ville = createCotonou(q, models.noel, orn.flare.material.map, { reduced }); ville.group.visible = false; scene.add(ville.group); let street = false, streetFor = 0; const banc = creerBanc();
  // le deuxième sapin n'est construit que si on le demande
  let ganvie = null, onLake = false;
  const beach = () => [tree.group, orn.group, sites.niches, fishers.group, ...boats, env.sand, env.sea];
  const setTree = (name) => {
    onLake = name === 'ganvie';
    if (onLake && !ganvie) { ganvie = createGanvie(q, orn.flare.material.map); scene.add(ganvie.group); }
    if (ganvie) ganvie.group.visible = onLake;
    for (const o of beach()) o.visible = !onLake;
    gifts.seat(onLake ? ganvie.seat : null);
  };
  const homes = NICHES.map((k) => sites.items[k.key].group.position.clone());

  // --- vœux : de grands cauris suspendus à leur fil ---
  const slots = [];
  for (let i = 0; slots.length < MAX_WISHES && i < 4000; i++) {
    const y = lerp(1.7, 8.7, ((i * 0.618034 + 0.42) % 1) ** 1.25), az = 0.5 + (((i * 0.754877 + 0.5) % 1) - 0.5) * (slots.length < 56 ? 3 : 6.283); // les premiers vœux vont devant
    if (NICHES.some((k) => Math.abs(k.y - y) < k.r + 0.35 && Math.abs(((az - k.az + 9 * Math.PI) % (2 * Math.PI)) - Math.PI) * 2.4 < k.r + 0.7)) continue;
    const at = onTree(y, az, 0.2), gap = i < 1500 ? 0.44 : 0.3; if (slots.some((o) => o.p.distanceTo(at) < gap)) continue;
    slots.push({ y, az, p: at });
  }
  const wishMat = growPatch(cauriMaterial(orn.cauriMap, { emissiveIntensity: 0.55 }), { instanced: true, extra: 'transformed.xz+=vec2(sin(uTime*1.1+instanceMatrix[3].x*9.),cos(uTime*.9+instanceMatrix[3].z*7.))*.03;' });
  const wishMesh = new THREE.InstancedMesh(cauriGeometry(q.cauriSeg + 4, q.cauriSeg), wishMat, MAX_WISHES); wishMesh.count = 0; wishMesh.frustumCulled = false; scene.add(wishMesh);
  const threads = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#d8a866', transparent: true, opacity: 0.6 })); threads.frustumCulled = false; scene.add(threads);
  const flyer = new THREE.Mesh(cauriGeometry(26, 18), cauriMaterial(orn.cauriMap, { emissiveIntensity: 0.9 })); flyer.visible = false; scene.add(flyer);
  const flyGlow = new THREE.Sprite(orn.flare.material.clone()); flyGlow.visible = false; scene.add(flyGlow);
  const ring = new THREE.Sprite(orn.flare.material.clone()); ring.visible = false; scene.add(ring);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), V = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  const wishScale = (i) => (i === hover ? 0.25 : 0.165); let hover = -1, wishCount = 0;
  const place = (i) => { const s = slots[i]; Q.setFromAxisAngle(Y, s.az); const k = wishScale(i); wishMesh.setMatrixAt(i, M.compose(s.p, Q, S.set(k, k, k))); wishMesh.instanceMatrix.needsUpdate = true; };
  const setWishCount = (n) => {
    wishCount = Math.min(n, slots.length); wishMesh.count = wishCount; const t = [];
    for (let i = 0; i < wishCount; i++) { place(i); const s = slots[i]; t.push(s.p.x, s.p.y + 0.17, s.p.z, s.p.x * 0.96, s.p.y + 0.5, s.p.z * 0.96); }
    threads.geometry.setAttribute('position', new THREE.Float32BufferAttribute(t, 3)); wishMesh.boundingSphere = null;
  };

  if (!q.post) scene.traverse((o) => { const m = o.material; if (m?.isMeshPhysicalMaterial) { m.clearcoat = 0; m.sheen = 0; m.roughness = Math.max(0.3, m.roughness * 0.85); } });

  // --- cadrage ---
  let W = 1, H = 1, portrait = false, px = 1;
  const tg = new THREE.Vector3(), dirv = new THREE.Vector3(), par = { x: 0, y: 0, tx: 0, ty: 0 };
  const resize = (w, h, dpr) => { W = w; H = h; portrait = w / h < 0.86; px = h * dpr; camera.aspect = w / h; };
  const yaw = {}; let intro = reduced ? 2 : 0, trace = 0, live = 1, liveV = 0; const res = new THREE.Vector2(); // plan : 0 à 1 tracé, 1 à 2 il devient réel, au rythme du défilement
  let admire = false, admired = 0, zoom = 1, zoomTo = 1, held = false, palette = 0;
  let drift = 0, spin = 0, last = null, focus = 0, focusTo = 0, faceTo = null;

  let reach = 40;
  const update = (p, time, dt) => {
    const s = (last = storyAt(p, portrait)); U.uTime.value = time;
    trace = Math.min(6, trace + dt); // dès l'arrivée, le plan se trace tout seul, puis devient le vrai sapin
    intro = reduced || p >= 0.84 ? 2 : Math.max(clamp(trace / 2.8) + smooth(3.1, 5.6, trace), lerp(0, 1, smooth(0, 0.54, p)) + lerp(0, 1, smooth(0.54, 0.84, p)));
    admired += ((admire ? 1 : 0) - admired) * Math.min(1, dt * 2.6); zoom += (zoomTo - zoom) * Math.min(1, dt * 5); U.uPalK.value = clamp(U.uPalK.value + (palette === U.uPal.value && palette ? dt : -dt) * 2.2); if (U.uPalK.value <= 0) U.uPal.value = palette;
    if (admire && !banc.actif && !reduced && !held) spin += dt * 0.16;
    // mise en production : pendant le chantier les guirlandes veillent, à minuit tout s'allume d'un coup
    const want = s.build && s.stage < 5 ? 0.62 : s.build && s.star < 0.98 ? 0.5 : 1; liveV += ((want - live) * 60 - liveV * 9) * Math.min(dt, 0.033); live = clamp(live + liveV * Math.min(dt, 0.033), 0.3, 1.5);
    s.lights *= live; U.uBuild.value = s.build; U.uStage.value = s.stage;
    U.uGrow.value = s.grow; banc.update(dt); const souffle = banc.k * clamp(banc.souffle / 160); U.uGust.value = Math.max(reduced ? Math.min(s.gust, 0.25) : s.gust, souffle * (reduced ? 0.3 : 0.75)); U.uLights.value = s.lights; U.uNight.value = s.night; U.uStar.value = s.star;
    drift += dt * (reduced ? 0.25 : 1) * (0.85 + U.uGust.value * 11); env.dust.material.uniforms.uDrift.value = drift;
    const n = s.night, gh = smooth(0.25, 0.7, p) * (1 - smooth(1.75, 2.25, p)); tree.ghost.visible = gh > 0; tree.ghost.material.uniforms.uGhost.value = gh * (reduced ? 0.8 : 1);
    threads.visible = s.grow > 9.6 && s.stage >= 5 && !banc.k;
    mixC(U.uFog.value, [0.2, 0.074, 0.038], [0.06, 0.025, 0.025], n); mixC(U.uMoonCol.value, [1.35, 0.72, 0.34], [1.35, 1.08, 0.78], n);
    mixC(U.uSkyCol.value, [0.24, 0.13, 0.11], [0.11, 0.075, 0.1], n); mixC(U.uGroundCol.value, [0.11, 0.05, 0.026], [0.04, 0.02, 0.018], n);
    U.uFogD.value = lerp(0.0165, 0.0125, n) * (1 + U.uGust.value * 0.75);
    U.uMoonDir.value.set(lerp(-0.055, 0.02, n), lerp(0.128, 0.3, smooth(0.25, 1, n)), -1).normalize();
    moon.position.copy(U.uMoonDir.value).multiplyScalar(50);
    scene.fog.color.copy(U.uFog.value); scene.fog.density = U.uFogD.value * 0.9;
    hemi.color.copy(U.uSkyCol.value); hemi.groundColor.copy(U.uGroundCol.value); hemi.intensity = 3.4; moon.color.copy(U.uMoonCol.value); moon.intensity = 1.1; key.intensity = lerp(1.0, 0.55, n) * lerp(0.5, 1, s.lights);
    scene.environmentIntensity = lerp(0.42, 0.8, s.lights) * lerp(1.1, 0.85, n);
    fire.intensity = 34 * s.lights * smooth(0.6, 3, s.grow);
    orn.starMat.emissiveIntensity = 0.05 + 0.42 * s.star; orn.flare.material.opacity = s.star * (0.62 + 0.08 * Math.sin(time * 1.7));
    const sk = smooth(9.6, 10.8, s.grow); orn.star.scale.setScalar(Math.max(0.0001, sk)); orn.star.rotation.y = Math.sin(time * 0.25) * 0.35; orn.star.visible = sk > 0.01;
    if (s.build) { const e = 1 - smooth(0, 0.85, s.star); orn.star.scale.setScalar(s.star > 0.005 ? 1 : 0.0001); orn.star.position.y = 10.42 + e * 2.6; orn.star.visible = s.star > 0.005; } else orn.star.position.y = 10.42;
    tree.trunk.scale.y = clamp(((s.build ? [0.35, 2.6, 4.8, 6.7, 8.4, 9.6][Math.floor(s.stage + 0.04)] : s.grow) + 0.45) / 9.65, 0.1, 1);
    if (banc.k) { // l'étoile et la calebasse suivent la déformée
      const q0 = lerp(1, banc.essai.reglages.diametre / 60, banc.k); tree.trunk.scale.x = tree.trunk.scale.z = q0; orn.star.rotation.z = banc.plier(0, 10.42, V); orn.star.position.x = V.x; orn.star.position.y = V.y;
      orn.foot.rotation.z = -banc.chute;
    } else if (tree.trunk.scale.x !== 1) { tree.trunk.scale.x = tree.trunk.scale.z = 1; orn.star.rotation.z = orn.star.position.x = orn.foot.rotation.z = 0; }
    if (onLake) ganvie.update(time, reduced);
    const atGate = smooth(2.45, 2.95, p) * (1 - smooth(3.1, 3.7, p)); gate.visible = p < 4.2;
    const nearest = clamp(Math.round(p) - 4, 0, 2);

    // calebasses-lieux
    NICHES.forEach((k, i) => {
      const it = sites.items[k.key], g = clamp((s.grow - k.y + 0.2) / 1.1), ps = pose(k.y, s.stage, time), e = s.build ? ps[0] : g <= 0 ? 0 : 1 + 2.2 * (g - 1) ** 3 + 1.2 * (g - 1) ** 2;
      it.group.position.copy(homes[i]); if (s.build) { it.group.position.x += ps[1]; it.group.position.y += ps[2]; }
      it.group.visible = e > 0.01 && U.uXray.value < 0.97; it.group.scale.setScalar(Math.max(0.001, k.r * e * (1 - U.uXray.value)));
      const near = 1 - clamp(Math.abs(p - (4 + i)) * 1.3); const l = lamps[lamps.length > 1 ? i : i === nearest ? 0 : -1];
      if (l) { l.position.copy(it.group.userData.lamp); l.position.y += it.group.position.y - homes[i].y; l.color.set(it.light); l.distance = 2.8; l.decay = 1.6; l.intensity = lerp(1.0, 2.5, near) * clamp(s.lights + 0.1) * (e > 0.01 ? 1 : 0); }
      it.inMat.color.setScalar(lerp(0.42, 0.78, near) * lerp(0.25, 1, s.lights));
      it.group.rotation.z = Math.sin(time * 0.7 + i * 2) * 0.012; if (banc.k) { it.group.rotation.z += banc.plier(it.group.position.x, it.group.position.y, V); it.group.position.x = V.x; it.group.position.y = V.y; } if (k.key !== 'abomey') it.subject.rotation.y = Math.sin(time * 0.22 + i) * 0.1 * near + (par.x * 0.25) * near + (yaw[k.key] || 0);
    });

    if (onLake) { lamps.forEach((l) => { l.intensity = 0; }); const l = lamps[0]; l.position.set(2.2, 2.2, 4.6); l.color.set('#ffb267'); l.distance = 16; l.decay = 1.4; l.intensity = 16; }

    if (atGate > 0) { const l = lamps[0]; l.position.copy(GATE); l.color.set('#ffc58a'); l.distance = 26; l.decay = 1.3; l.intensity = 34 * atGate; }

    fishers.men.position.x = -0.05 + 0.05 * Math.sin(time * 1.1) * (reduced ? 0 : 1); fishers.halo.material.opacity = 0.42 + 0.06 * Math.sin(time * 5.3) * Math.sin(time * 1.9);

    ville.group.visible = street; if (street) { // la rue de Cotonou : les lampes du sapin viennent l'éclairer
      ville.update(time, dt); streetFor += dt; hemi.intensity = 3; key.intensity = 0.34; key.color.set('#ffc48c'); moon.color.set('#8fa8e8'); moon.intensity = 0.5; fire.position.set(RUE + ville.pos.x - 1.6, 3.6, ville.pos.z + 3.4); fire.intensity = 21;
      lamps.forEach((l) => { l.intensity = 0; }); const l = lamps[0]; l.position.set(RUE + ville.porte.x + 0.4, 2.4, 2.1); l.color.set('#ffb267'); l.distance = 12; l.decay = 1.5; l.intensity = 7;
    } else { fire.position.set(2.4, 2.4, 5.4); key.color.set('#ffbd7d'); }

    // caméra
    focus += (focusTo - focus) * Math.min(1, dt * 3.2); if (faceTo !== null) spin += (faceTo - spin) * Math.min(1, dt * 2.4);
    const cadre = [0, 1, 2, 3].map((j) => lerp((portrait ? [0.5, 0.46, 0.98, 0.76] : [0.5, 0.49, 0.9, 0.84])[j], (portrait ? [0.43, 0.27, 0.86, 0.44] : [0.29, 0.49, 0.56, 0.8])[j], banc.k));
    const full = portrait ? [0.5, 0.47, 0.98, 0.78] : s.region, [cx, cy, rw, rh] = s.region.map((v, j) => lerp(lerp(v, full[j], smooth(0, 1, focus)), cadre[j], smooth(0, 1, admired))), tan = Math.tan((camera.fov * Math.PI) / 360);
    const r = Math.max((onLake ? s.h + 3.4 : s.h) / (2 * tan * rh), (onLake && portrait ? s.w + 4.2 : s.w) / (2 * tan * camera.aspect * rw)) * lerp(1, zoom, admired);
    par.x += (par.tx - par.x) * Math.min(1, dt * 2.2); par.y += (par.ty - par.y) * Math.min(1, dt * 2.2);
    tg.fromArray(s.t); if (onLake) tg.y -= portrait ? 2.1 : 1.7; // on prend un peu de hauteur : le lac et ses reflets
    for (const sh of SHOTS) if (sh.niche !== undefined) { // vise le centre exact de la calebasse
      const wgt = clamp(1 - Math.abs(p - SHOTS.indexOf(sh)) / 0.8); if (wgt > 0) { const k = NICHES[sh.niche]; V.copy(homes[sh.niche]); V.y += 0.12; tg.lerp(V, smooth(0, 1, wgt) * (1 - (s.recul || 0))); }
    }
    const sway = reduced ? 0 : 1;
    const nudge = cue.update(time, dt, s.az, spin), az = s.az + (par.x * 0.09 + Math.sin(time * 0.13) * 0.025) * sway + spin + nudge, el = s.el + (onLake ? 0.14 : 0) + (par.y * 0.04 + Math.sin(time * 0.17) * 0.008) * sway;
    dirv.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    if (street) { const [x, y, w, h] = portrait ? [0.5, 0.36, 1, 0.5] : [0.68, 0.52, 0.56, 0.62], R = Math.max(2.55 / (2 * tan * h), 2.5 / (2 * tan * camera.aspect * w)); tg.set(RUE + ville.camX, 1.32, ville.pos.z * 0.5 + 1); dirv.set(0.16 + par.x * 0.06, 0.07 + par.y * 0.02, 1).normalize(); camera.position.copy(tg).addScaledVector(dirv, R + 0.8); camera.lookAt(tg); camera.setViewOffset(W, H, (0.5 - x) * W, (0.5 - y) * H, W, H); } else {
    camera.position.copy(tg).addScaledVector(dirv, r); camera.position.y = Math.max(0.75, camera.position.y); camera.lookAt(tg);
    camera.setViewOffset(W, H, (0.5 - cx) * W, (0.5 - cy) * H, W, H); }
    camera.updateMatrixWorld();
    crane.group.visible = p > 0.9 && p < 7.42 && !(p > 2.42 && p < 3.6); if (crane.group.visible) crane.update(s.stage, time, dt, s.build ? s.star : 0, n);
    const far = s.recul || 0; plan.update({ t: intro, ghost: s.build && s.stage < 5 && crane.group.visible ? (p < 2.45 ? 0.5 * smooth(1, 1.4, p) : 0.08 + 0.5 * far) : 0, fromY: [0.9, 2.75, 5, 6.9, 8.6, 12][clamp(Math.ceil(s.stage - 0.02), 0, 5)], res: renderer.getDrawingBufferSize(res), cam: camera });
    signs.update(p, camera, W, H, portrait, time, reduced);
    env.dust.material.uniforms.uC.value.set(tg.x, 0, tg.z + 2); env.dust.material.uniforms.uPx.value = tree.halo.material.uniforms.uPx.value = (px * 0.5) / tan;
    env.sky.position.copy(camera.position); env.sky.updateMatrixWorld();
    env.veils.forEach((v, i) => { v.position.x = tg.x * (i ? 1 : 0.6); v.position.z = [-12, -5.5, 6][i] + (tg.z < -4 ? -9 : 0); if (i === 2) v.visible = p < 3.4 || p > 7.4; if (i === 1) v.visible = p < 3.4 || p > 6.6; });
    if (flight) flight(dt);
    reach = street ? 44 : r + 15; sky.update(time, dt, !reduced && p > 6.95 && !banc.actif, admire, (px * 0.5) / tan, aim);
    gifts.update(p, time, dt, camera, W, H);
    return s;
  };

  // --- interactions ---
  const aim = (x, y) => { nd.set(x, onLake || street ? Math.max(y, 0.72 + y * 0.2) : y); // sur le lac, l'horizon est plus haut
    ray.setFromCamera(nd, camera); return ray.ray.at(reach, new THREE.Vector3()); };
  let flight = null;
  const ray = new THREE.Raycaster(), nd = new THREE.Vector2();
  const pick = (x, y) => { // cherche le vœu le plus proche du doigt, avec une marge confortable
    let best = -1, bd = Math.max(22, Math.min(W, H) * 0.035);
    for (let i = 0; i < wishCount; i++) {
      V.copy(slots[i].p); const facing = V.x * (camera.position.x - V.x) + V.z * (camera.position.z - V.z); if (facing < 0 || V.y > U.uGrow.value) continue;
      V.project(camera); const d = Math.hypot((V.x * 0.5 + 0.5) * W - x, (-V.y * 0.5 + 0.5) * H - y); if (d < bd) { bd = d; best = i; }
    }
    return best;
  };
  const setHover = (i) => { if (i === hover) return; const o = hover; hover = i; if (o >= 0 && o < wishCount) place(o); if (i >= 0) place(i); };
  const screenOf = (i) => { V.copy(slots[i].p).project(camera); return { x: (V.x * 0.5 + 0.5) * W, y: (-V.y * 0.5 + 0.5) * H }; };
  // Le cauri quitte le formulaire, vole jusqu'au sapin et s'accroche.
  const hang = (index, fromX, fromY, done) => {
    const i = index % slots.length, end = slots[i].p.clone();
    nd.set((fromX / W) * 2 - 1, -(fromY / H) * 2 + 1); ray.setFromCamera(nd, camera);
    const near = camera.worldToLocal(ray.ray.at(6, new THREE.Vector3())), a = new THREE.Vector3(), mid = new THREE.Vector3(), out = new THREE.Vector3(end.x, 0, end.z).normalize();
    const base = SHOTS[SHOTS.length - 1].az, turn = Math.PI * 2; faceTo = slots[i].az - base; faceTo += Math.round((spin - faceTo) / turn) * turn; // l'arbre présente la bonne branche
    const curve = new THREE.QuadraticBezierCurve3(a, mid, end); let t = 0; const dur = reduced ? 0.01 : 2.3;
    flyer.visible = flyGlow.visible = true; wishMesh.count = Math.min(wishMesh.count, i);
    flight = (dt) => {
      t += dt; a.copy(near); camera.localToWorld(a); mid.copy(a).lerp(end, 0.55).addScaledVector(out, 1.6); mid.y += 2.2; const k = clamp(t / dur), e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2; curve.getPoint(e, flyer.position); flyer.scale.setScalar(lerp(0.1, 0.165, e)); flyer.rotation.set(e * 9, slots[i].az + e * 12, 0);
      flyGlow.position.copy(flyer.position); flyGlow.scale.setScalar(1.5); flyGlow.material.opacity = 0.8;
      if (k >= 1) {
        if (flyer.visible) { flyer.visible = flyGlow.visible = false; setWishCount(Math.max(wishCount, i + 1)); done?.(i); ring.visible = true; ring.position.copy(end); }
        const f = (t - dur) / 1.2; ring.scale.setScalar(0.6 + f * 5); ring.material.opacity = Math.max(0, 0.9 * (1 - f)); if (f > 1) { ring.visible = false; flight = null; }
      }
    };
  };
  const essayer = (on) => { banc.activer(on); if (on) { const z = -SHOTS[SHOTS.length - 1].az; faceTo = z + Math.round((spin - z) / 6.28319) * 6.28319; } else faceTo = null; };
  return { banc, essayer, street: (on) => { street = on; }, admire: (on) => { admire = on; zoomTo = 1; if (on) cue.dismiss(); }, hold: (on) => { held = on; }, zoom: (k) => { zoomTo = clamp(zoomTo * k, 0.5, 1.15); }, palette: (i) => { palette = i; }, burst: (x, y) => sky.launch(aim((x / W) * 2 - 1, 1 - (y / H) * 2), U.uTime.value, 5), setTree, gifts, cue, cueAnchor: () => cue.anchor(camera, W, H), scene, camera, update, resize, pick, setHover, screenOf, setWishCount, hang, get slots() { return slots.length; }, get state() { return last; }, parallax: (x, y) => { par.tx = x; par.ty = y; }, focus: (on) => { focusTo = on ? 1 : 0; }, turn: (d) => { faceTo = null; spin += d; }, turnStatue: (k, d) => { yaw[k] = (yaw[k] || 0) + d; }, restStatues: (dt, keep) => { for (const k in yaw) if (k !== keep) yaw[k] += (Math.round(yaw[k] / 6.28319) * 6.28319 - yaw[k]) * Math.min(1, dt * 1.5); }, skipIntro: () => { intro = 2; }, get intro() { return intro; }, get spin() { return spin; }, relax: (dt, on) => { if (on) { faceTo = null; focusTo = 0; } if (on) spin += (Math.round(spin / 6.28319) * 6.28319 - spin) * Math.min(1, dt * 1.6); }, info: () => ({ twigs: tree.count, tris: renderer.info.render.triangles, calls: renderer.info.render.calls }) };
}
