import * as THREE from 'three';
import { U, TREE, rand, lerp, clamp, radiusAt, onTree, inNiche, GLSL_FOG, GLSL_POSE, GLSL_PAL, GLSL_PLIE, growPatch } from './common.js';

const FLAG = ['#17a05d', '#ffd23f', '#ff4a36'];

// Un rameau : une tige et ses aiguilles, un triangle par aiguille.
function twigGeometry(n, width) {
  const pos = [], nor = [], tip = [], v = new THREE.Vector3(), d = new THREE.Vector3(), s = new THREE.Vector3(), q = new THREE.Vector3();
  const tri = (a, b, c, na, ta, tc) => { pos.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) nor.push(...na); tip.push(ta, ta, tc); };
  for (let i = 0; i < n; i++) {
    const t = Math.pow((i + 0.5) / n, 0.85), az = i * 2.39996 + rand() * 0.5;
    const open = lerp(1.02, 0.42, t) + rand() * 0.18, L = lerp(0.27, 0.17, t) * (0.85 + rand() * 0.3);
    v.set(0, t * 0.94, 0);
    d.set(Math.cos(az) * Math.sin(open), Math.cos(open), Math.sin(az) * Math.sin(open));
    s.set(-Math.sin(az), 0, Math.cos(az)).multiplyScalar(width * (0.8 + rand() * 0.4));
    q.copy(v).addScaledVector(d, L);
    const nn = new THREE.Vector3(Math.cos(az), 0.35, Math.sin(az)).normalize().toArray();
    tri(v.clone().add(s).toArray(), v.clone().sub(s).toArray(), q.toArray(), nn, t * 0.35, 0.65 + t * 0.35);
  }
  for (let k = 0; k < 2; k++) { const a = k * 1.57, w = 0.014; tri([Math.cos(a) * w, 0, Math.sin(a) * w], [-Math.cos(a) * w, 0, -Math.sin(a) * w], [0, 1, 0], [0, 0.4, 1], -1, -1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aTip', new THREE.Float32BufferAttribute(tip, 1));
  return g;
}

export function bulbLayout(count) {
  const list = [], strands = 3;
  for (let i = 0; i < count; i++) {
    const t = Math.pow((i + 0.5) / count, 1.25), y = lerp(1.05, 9.55, t);
    const az = (i % strands) * ((Math.PI * 2) / strands) + t * 21 + (rand() - 0.5) * 0.16;
    const p = onTree(y + (rand() - 0.5) * 0.12, az, 0.0);
    if (inNiche(p, 0.08)) continue;
    const k = rand(), c = new THREE.Color(k < 0.76 ? '#ff9a3d' : FLAG[(rand() * 3) | 0]);
    list.push({ p, c, phase: rand() * 6.28 });
  }
  return list;
}

export function createTree(q) {
  const group = new THREE.Group();
  const bulbs = bulbLayout(q.bulbs);

  // --- ossature : verticilles, branches, rameaux ---
  const twigs = [], up = new THREE.Vector3(0, 1, 0);
  const o = new THREE.Vector3(), tan = new THREE.Vector3(), side = new THREE.Vector3(), dir = new THREE.Vector3(), V = new THREE.Vector3();
  let y = TREE.base, w = 0;
  while (y < TREE.top - 0.12) {
    const t = (y - TREE.base) / (TREE.top - TREE.base), nb = Math.round(lerp(13, 5, Math.pow(t, 0.8)));
    for (let i = 0; i < nb; i++) {
      const az = (i / nb) * Math.PI * 2 + w * 2.4 + (rand() - 0.5) * 0.3, sa = Math.sin(az), ca = Math.cos(az);
      const len = radiusAt(y) * (0.92 + rand() * 0.16), e = lerp(-0.08, 0.7, t * t) + (rand() - 0.5) * 0.12, droop = lerp(0.24, 0.05, t), lift = lerp(0.2, 0.1, t);
      const at = (s, out) => out.set(sa * s * len, y + s * len * Math.sin(e) - droop * s * s * len + lift * s * s * s * len, ca * s * len);
      const steps = Math.max(2, Math.round((len * 0.86) / q.twigStep));
      for (let k = 0; k <= steps; k++) {
        const s = lerp(0.16, 0.97, k / steps); at(s, o); at(Math.min(1, s + 0.03), tan).sub(o).normalize();
        side.crossVectors(tan, up).normalize();
        const L = lerp(0.66, 0.4, s) * clamp(0.55 + len / 3.2, 0, 1), ang = lerp(1.0, 0.5, s);
        for (const d of k === steps ? [0] : [-1, 1]) {
          dir.copy(tan).multiplyScalar(Math.cos(d ? ang : 0)).addScaledVector(side, d * Math.sin(ang)).addScaledVector(up, 0.1 + rand() * 0.16 - 0.08 * Math.abs(d)).normalize();
          if (inNiche(o, 0) || inNiche(V.copy(o).addScaledVector(dir, L * 0.95), 0.02) || inNiche(V.copy(o).addScaledVector(dir, L * 0.5), 0.02)) continue;
          twigs.push({ p: o.clone(), d: dir.clone(), L: L * (0.85 + rand() * 0.3), ao: clamp((s * len) / Math.max(0.3, radiusAt(y))) });
        }
      }
    }
    y += lerp(0.3, 0.19, t) * q.whorl; w++;
  }
  twigs.push({ p: new THREE.Vector3(0, TREE.top - 0.55, 0), d: up.clone(), L: 0.8, ao: 1 });

  const geo = new THREE.InstancedBufferGeometry(); geo.copy(twigGeometry(q.needles, q.needleW));
  const mesh = new THREE.InstancedMesh(geo, null, twigs.length), glow = new Float32Array(twigs.length * 3), data = new Float32Array(twigs.length * 4);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), mid = new THREE.Vector3();
  twigs.forEach((b, i) => {
    Q.setFromUnitVectors(up, b.d); S.set(b.L * 0.95, b.L, b.L * 0.95); M.compose(b.p, Q, S); mesh.setMatrixAt(i, M);
    mid.copy(b.p).addScaledVector(b.d, b.L * 0.6);
    let r = 0, g = 0, bl = 0; // lumière de chaque ampoule, précalculée par rameau
    for (const l of bulbs) { const dy = l.p.y - mid.y; if (dy > 1 || dy < -1) continue; const d2 = l.p.distanceToSquared(mid); if (d2 < 1.2) { const a = Math.exp(-d2 * 7.5) + 0.06 * Math.exp(-d2 * 2); r += l.c.r * a; g += l.c.g * a; bl += l.c.b * a; } }
    const lim = 1 / (1 + 0.55 * Math.max(r, g, bl)); glow.set([r * lim, g * lim, bl * lim], i * 3); data.set([b.ao, rand(), rand(), Math.floor(rand() * 3)], i * 4);
  });
  geo.setAttribute('iGlow', new THREE.InstancedBufferAttribute(glow, 3));
  geo.setAttribute('iData', new THREE.InstancedBufferAttribute(data, 4));
  mesh.material = new THREE.ShaderMaterial({
    uniforms: { ...U }, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute float aTip;attribute vec3 iGlow;attribute vec4 iData;
      uniform float uTime,uGrow,uGust,uLights;
      varying vec3 vN,vG;varying vec4 vD;varying float vTip,vK,vDist;varying vec3 vW;${GLSL_POSE}${GLSL_PAL}${GLSL_PLIE}
      void main(){
        vec4 base=instanceMatrix*vec4(0.,0.,0.,1.);
        float k=clamp((uGrow-base.y+(iData.y-.5)*1.5)/.9,0.,1.);k=k*k*(3.-2.*k);vec4 ps=pose(base.y,uTime);k=mix(k,ps.w,uBuild);float ks=k*k;
        vec3 p=(modelMatrix*instanceMatrix*vec4(position*ks,1.)).xyz;
        // balancement léger, plus fort au bout des branches
        float sw=sin(uTime*1.3+base.x*.9+base.y*1.7+iData.y*2.)*.5+sin(uTime*2.7+base.z*1.3)*.25;
        p.x+=sw*iData.x*(.018+uGust*.16)+uGust*uGust*iData.x*.3;p.y+=sw*iData.x*.01;
        // la rafale emporte les rameaux et les change en poussière dorée
        float b=(1.-k)*(1.-uBuild);float s=iData.y;p+=ps.xyz*uBuild;
        p+=vec3(1.,.12+.5*s,.28)*b*b*(3.+11.*s)+vec3(sin(uTime*2.+s*40.),cos(uTime*1.7+s*31.),sin(uTime*1.3+s*17.))*b*.7;
        p=plie(p);
        vN=normalize(mat3(instanceMatrix)*normal);vG=ambiance(iGlow,base.xyz,uTime);vD=iData;vTip=aTip;vK=k;vW=p;
        vec4 mv=viewMatrix*vec4(p,1.);vDist=-mv.z;gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uSkyCol,uGroundCol,uMoonCol,uMoonDir;uniform float uLights,uTime,uNight,uXray;
      varying vec3 vN,vG,vW;varying vec4 vD;varying float vTip,vK,vDist;
      ${GLSL_FOG}
      void main(){
        if(vD.y<uXray*.93)discard;
        vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;
        float tip=clamp(vTip,0.,1.);
        vec3 deep=mix(vec3(.006,.045,.032),vec3(.012,.05,.02),vD.z),leaf=mix(vec3(.03,.17,.095),vec3(.06,.19,.06),vD.z);
        vec3 c=mix(deep,leaf,tip);if(vTip<0.)c=vec3(.09,.045,.02);
        float upn=clamp(vN.y*.6+.5,0.,1.);
        c=mix(c,vec3(.62,.38,.16),smoothstep(.6,1.,upn)*tip*tip*.3*(.3+.7*vD.x)); // voile de poussière
        float ao=mix(.08,1.,vD.x*vD.x)*mix(.55,1.,tip);
        vec3 l=mix(uGroundCol,uSkyCol,n.y*.5+.5)*ao;
        vec3 v=normalize(cameraPosition-vW);
        float back=pow(clamp(dot(-v,uMoonDir),0.,1.),3.);
        l+=uMoonCol*(clamp(dot(n,uMoonDir)*.6+.4,0.,1.)*.35+back*tip*1.1)*ao;
        l+=vec3(1.,.62,.36)*clamp(dot(n,normalize(vec3(.5,.45,.9)))*.5+.5,0.,1.)*.24*ao;
        float tw=.82+.18*sin(uTime*1.6+vD.w*2.1);
        vec3 col=c*l+(c*2.1+.014)*vG*uLights*tw*(.35+.9*tip);
        col=mix(col,vec3(1.1,.5,.15),smoothstep(1.,.45,vK));
        gl_FragColor=vec4(haze(col,vDist),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  mesh.frustumCulled = false; group.add(mesh);

  // --- tronc et cœur sombre ---
  const bark = new THREE.MeshStandardMaterial({ color: '#3b2216', roughness: 1 });
  bark.onBeforeCompile = (s) => { // au banc d'essai, le tronc plie et montre ses contraintes : bleu au repos, rouge à la rupture
    s.uniforms.uBend = U.uBend; s.uniforms.uXray = U.uXray;
    s.vertexShader = GLSL_PLIE + 'varying float vTaux;\n' + s.vertexShader.replace('#include <project_vertex>', 'vec4 wp=modelMatrix*vec4(transformed,1.);vTaux=taux(wp.y);wp.xyz=plie(wp.xyz);vec4 mvPosition=viewMatrix*wp;gl_Position=projectionMatrix*mvPosition;');
    s.fragmentShader = 'uniform float uXray;varying float vTaux;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>
      {float k=clamp(vTaux,0.,1.);vec3 c=k<.33?mix(vec3(.05,.25,1.),vec3(.05,.9,.55),k*3.):k<.66?mix(vec3(.05,.9,.55),vec3(1.,.75,.05),(k-.33)*3.):mix(vec3(1.,.75,.05),vec3(1.,.06,.03),(k-.66)*3.);
      gl_FragColor.rgb=mix(gl_FragColor.rgb,c*.62,uXray);}`);
  };
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.3, 9.6, 10, 12).translate(0, 4.85, 0), bark); group.add(trunk);
  const core = new THREE.ConeGeometry(1, 1, 18, 24, true), cp = core.attributes.position;
  for (let i = 0; i < cp.count; i++) { const Y = lerp(TREE.base + 0.35, TREE.top - 0.6, cp.getY(i) + 0.5), a = Math.atan2(cp.getX(i), cp.getZ(i)), r = radiusAt(Y) * 0.42; cp.setXYZ(i, Math.sin(a) * r, Y, Math.cos(a) * r); }
  const coreMat = new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide,
    vertexShader: GLSL_PLIE + 'varying vec3 vP;varying float vD;void main(){vP=position;vec4 m=modelViewMatrix*vec4(plie(position),1.);vD=-m.z;gl_Position=projectionMatrix*m;}',
    fragmentShader: `varying vec3 vP;varying float vD;uniform float uGrow,uXray;${GLSL_FOG}void main(){if(vP.y>uGrow-1.2||uXray>.4)discard;gl_FragColor=vec4(haze(vec3(.004,.014,.01),vD),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` });
  group.add(new THREE.Mesh(core, coreMat));

  // --- ampoules ---
  const bm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.036, 8, 6), growPatch(new THREE.MeshBasicMaterial({ toneMapped: false }), { instanced: true, extra: 'vColor.rgb=ambiance(vColor.rgb,instanceMatrix[3].xyz,uTime);' }), bulbs.length);
  const gp = new Float32Array(bulbs.length * 3), gc = new Float32Array(bulbs.length * 3), gs = new Float32Array(bulbs.length);
  bulbs.forEach((b, i) => {
    bm.setMatrixAt(i, M.makeTranslation(b.p.x, b.p.y, b.p.z)); bm.setColorAt(i, b.c.clone().multiplyScalar(2.2).addScalar(0.35));
    b.p.toArray(gp, i * 3); b.c.toArray(gc, i * 3); gs[i] = b.phase;
  });
  bm.frustumCulled = false; group.add(bm);
  const hg = new THREE.BufferGeometry();
  hg.setAttribute('position', new THREE.BufferAttribute(gp, 3)); hg.setAttribute('color', new THREE.BufferAttribute(gc, 3)); hg.setAttribute('aS', new THREE.BufferAttribute(gs, 1));
  const halo = new THREE.Points(hg, new THREE.ShaderMaterial({
    uniforms: { ...U, uPx: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `attribute vec3 color;attribute float aS;uniform float uTime,uGrow,uLights,uPx;varying vec3 vC;varying float vA;${GLSL_POSE}${GLSL_PAL}${GLSL_PLIE}
      void main(){vec4 ps=pose(position.y,uTime);float k=mix(smoothstep(0.,.7,uGrow-position.y),ps.w,uBuild);vec4 m=modelViewMatrix*vec4(plie(position+ps.xyz*uBuild),1.);
      float tw=.7+.3*sin(uTime*(1.1+fract(aS*7.)*1.4)+aS);vC=ambiance(color,position,uTime);vA=k*uLights*tw;
      m.xyz+=normalize(-m.xyz)*.12;gl_Position=projectionMatrix*m;gl_PointSize=k*uPx*.86*(.8+.4*fract(aS*3.))/-m.z;}`,
    fragmentShader: /* glsl */ `varying vec3 vC;varying float vA;void main(){float d=length(gl_PointCoord-.5)*2.;
      float g=exp(-d*d*7.)*.15+exp(-d*d*70.)*.8;g*=smoothstep(1.,.6,d);gl_FragColor=vec4(vC*g*vA,1.);
      #include <colorspace_fragment>
      }`,
  })); halo.frustumCulled = false; group.add(halo);

  // --- fantôme : quand la rafale passe, le sapin n'est plus qu'une forme de poussière qui s'effiloche ---
  const N = q.ghost, ap = new Float32Array(N * 3), as = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { const t = twigs[(rand() * twigs.length) | 0]; V.copy(t.p).addScaledVector(t.d, t.L * rand()); if (rand() < 0.045) { const a = rand() * 6.28, r = (0.25 + 0.7 * rand() ** 2) * (Math.floor(a / 0.785) % 2 ? 0.7 : 1); V.set(Math.sin(a) * r * 0.9, 10.42 + Math.cos(a) * r * 0.9, 0); } V.toArray(ap, i * 3); as.set([rand(), rand(), rand()], i * 3); }
  const ag = new THREE.BufferGeometry(); ag.setAttribute('position', new THREE.BufferAttribute(ap, 3)); ag.setAttribute('aS', new THREE.BufferAttribute(as, 3));
  const ghost = new THREE.Points(ag, new THREE.ShaderMaterial({
    uniforms: { ...U, uPx: halo.material.uniforms.uPx, uGhost: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `attribute vec3 aS;uniform float uTime,uGrow,uPx,uGhost;varying float vA;varying vec3 vC;
      void main(){float gone=smoothstep(-.3,.9,position.y-uGrow);float a=fract(uTime*(.10+.10*aS.x)+aS.y);float stay=step(aS.z,.52);a*=mix(1.,.06,stay);
      vec3 p=position;float e=a*a;p+=vec3(9.,1.4,2.4)*e*(.7+aS.x)+vec3(sin(p.y*1.7+uTime*1.6+a*7.),sin(p.x*1.3+uTime*1.3+a*9.),cos(p.y*1.1+uTime+a*8.))*(.05+a*.9)*.6;
      vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=uPx*mix(.030,.062,aS.x*aS.x)*(1.-a*.35)/-m.z;
      vA=gone*uGhost*(1.-a)*smoothstep(0.,.04,a+stay)*(.45+.55*sin(uTime*3.+aS.y*60.)*.5+.3);vC=mix(vec3(1.,.44,.12),vec3(1.,.78,.42),aS.x);}`,
    fragmentShader: `varying float vA;varying vec3 vC;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vC*vA*pow(max(0.,1.-d),1.3)*1.15,1.);
      #include <colorspace_fragment>
      }`,
  })); ghost.frustumCulled = false; group.add(ghost);

  return { group, bulbs, ghost, halo, bulbMesh: bm, trunk, count: twigs.length };
}
