// Sculpte les statues du site à partir de formes mathématiques (SDF), puis les
// convertit en maillages compacts dans public/models. Aucun modèle externe.
//   node tools/sculpt.mjs
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createNoise3D } from 'simplex-noise';
import { MeshoptSimplifier } from 'meshoptimizer';
let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
const noise = createNoise3D(rnd);
const { sqrt, min, max, abs, hypot } = Math;
const clamp = (x, a, b) => min(b, max(a, x));

// --- primitives -------------------------------------------------------------
const cone = (a, b, r1, r2 = r1) => { // capsule effilée
  const ba = [b[0]-a[0], b[1]-a[1], b[2]-a[2]], l = ba[0]**2 + ba[1]**2 + ba[2]**2;
  return (x, y, z) => {
    const px = x-a[0], py = y-a[1], pz = z-a[2];
    const h = clamp((px*ba[0] + py*ba[1] + pz*ba[2]) / l, 0, 1);
    return hypot(px-ba[0]*h, py-ba[1]*h, pz-ba[2]*h) - (r1 + (r2-r1)*h);
  };
};
const ell = (c, r, rotZ = 0, rotY = 0) => {
  const cz = Math.cos(rotZ), sz = Math.sin(rotZ), cy = Math.cos(rotY), sy = Math.sin(rotY);
  return (x, y, z) => {
    let px = x-c[0], py = y-c[1], pz = z-c[2];
    [px, pz] = [px*cy - pz*sy, px*sy + pz*cy];
    [px, py] = [px*cz + py*sz, -px*sz + py*cz];
    const k0 = hypot(px/r[0], py/r[1], pz/r[2]), k1 = hypot(px/r[0]**2, py/r[1]**2, pz/r[2]**2);
    return k1 < 1e-6 ? -min(...r) : k0*(k0-1)/k1;
  };
};
const slab = (a, b, w, t, up = [0, 0, 1]) => { // lame plate de a à b
  const d = [b[0]-a[0], b[1]-a[1], b[2]-a[2]], L = hypot(...d); const u = d.map(v => v/L);
  const n = [u[1]*up[2]-u[2]*up[1], u[2]*up[0]-u[0]*up[2], u[0]*up[1]-u[1]*up[0]]; const nl = hypot(...n); n.forEach((_, i) => n[i] /= nl);
  const m = [n[1]*u[2]-n[2]*u[1], n[2]*u[0]-n[0]*u[2], n[0]*u[1]-n[1]*u[0]];
  return (x, y, z) => {
    const p = [x-a[0], y-a[1], z-a[2]], dt = (v) => p[0]*v[0]+p[1]*v[1]+p[2]*v[2];
    const l = dt(u), taper = w * (1 - .55*clamp((l/L-.7)/.3, 0, 1));
    const q = [abs(l-L/2)-L/2, abs(dt(n))-taper, abs(dt(m))-t];
    return hypot(max(q[0],0), max(q[1],0), max(q[2],0)) + min(max(...q), 0) - .03;
  };
};
const smin = (a, b, k) => { const h = max(k-abs(a-b), 0)/k; return min(a, b) - h*h*k*.25; };
const blend = (k, ...f) => (x, y, z) => { let d = f[0](x, y, z); for (let i = 1; i < f.length; i++) d = smin(d, f[i](x, y, z), k); return d; };
const rock = (f, amp, fr) => (x, y, z) => { // facettes de rocher
  const q = (v) => Math.floor(v*1.6)/1.6;
  return f(x, y, z) + amp*noise(x*fr, y*fr, z*fr) + amp*.6*noise(q(x), q(y+x*.4), q(z));
};
const folds = (f, amp, n, dir) => (x, y, z) => f(x, y, z) + amp*Math.sin((x*dir[0]+y*dir[1]+z*dir[2])*n);
const chain = (k, pts) => blend(k, ...pts.slice(1).map((p, i) => cone(pts[i].slice(0, 3), p.slice(0, 3), pts[i][3], p[3])));

// --- outils de détail ---------------------------------------------------------
const smax = (a, b, k) => -smin(-a, -b, k);
const cut = (f, g, k = .05) => (x, y, z) => smax(f(x, y, z), -g(x, y, z), k); // creuse g dans f
const mir = (f) => (x, y, z) => f(abs(x), y, z), mirZ = (f) => (x, y, z) => f(x, y, abs(z)); // symétries
const place = (f, c, ry = 0, rz = 0, k = 1) => { const a = Math.cos(ry), b = Math.sin(ry), e = Math.cos(rz), g = Math.sin(rz); return (x, y, z) => { let p = (x-c[0])/k, q = (y-c[1])/k, r = (z-c[2])/k; [p, r] = [p*a - r*b, p*b + r*a]; [p, q] = [p*e + q*g, -p*g + q*e]; return f(p, q, r)*k; }; };
const obb = (a, b, w, t, round = .06) => { // dalle de a à b, demi-largeur w en z, demi-épaisseur t
  const d = [b[0]-a[0], b[1]-a[1], b[2]-a[2]], L = hypot(...d), u = d.map(v => v/L), m = abs(u[2]) > .99 ? [0, 1, 0] : [-u[1], u[0], 0], l = hypot(...m); m.forEach((_, i) => m[i] /= l); const n = [m[1]*u[2]-m[2]*u[1], m[2]*u[0]-m[0]*u[2], m[0]*u[1]-m[1]*u[0]];
  return (x, y, z) => { const p = [x-a[0], y-a[1], z-a[2]], dt = v => p[0]*v[0]+p[1]*v[1]+p[2]*v[2], q = [abs(dt(u)-L/2)-L/2+round, abs(dt(m))-t+round, abs(dt(n))-w+round]; return hypot(max(q[0], 0), max(q[1], 0), max(q[2], 0)) + min(max(...q), 0) - round; };
};
const courbe = (P, n = 4) => { // Catmull-Rom : adoucit une ligne brisée
  const R = []; for (let i = 0; i < P.length-1; i++) { const a = P[max(0, i-1)], b = P[i], c = P[i+1], d = P[min(P.length-1, i+2)]; for (let j = 0; j < n; j++) { const t = j/n; R.push(b.map((_, q) => .5*(2*b[q] + (c[q]-a[q])*t + (2*a[q]-5*b[q]+4*c[q]-d[q])*t*t + (3*b[q]-a[q]-3*c[q]+d[q])*t*t*t))); } }
  R.push(P.at(-1)); return R;
};
const borne = (f, lo = [-7, -1, -3], hi = [7, 10.5, 3], pas = .3) => { // boîte englobante : évite de calculer une pièce loin d'elle
  const A = [9, 9, 9], B = [-9, -9, -9]; for (let x = lo[0]; x <= hi[0]; x += pas) for (let y = lo[1]; y <= hi[1]; y += pas) for (let z = lo[2]; z <= hi[2]; z += pas) if (f(x, y, z) < .42) [x, y, z].forEach((v, i) => { A[i] = min(A[i], v); B[i] = max(B[i], v); });
  return (x, y, z) => { const d = hypot(max(A[0]-x, 0, x-B[0]), max(A[1]-y, 0, y-B[1]), max(A[2]-z, 0, z-B[2])); return d > .4 ? d + .1 : f(x, y, z); };
};
const reunir = (k, ...f) => blend(k, ...f.map(g => borne(g)));
const strand = (pts0, amp = 0, turns = 0, lobes = 2) => { const pts = pts0.length > 2 ? courbe(pts0, 3) : pts0; // brin le long d'une ligne brisée, torsadé si besoin : [x, y, z, rayon]
  const S = []; let acc = 0; for (let i = 1; i < pts.length; i++) { const a = pts[i-1], b = pts[i], d = [b[0]-a[0], b[1]-a[1], b[2]-a[2]], L = hypot(...d), u = d.map(v => v/L), h = abs(u[1]) > .8 ? [1, 0, 0] : [0, 1, 0]; const s = [u[1]*h[2]-u[2]*h[1], u[2]*h[0]-u[0]*h[2], u[0]*h[1]-u[1]*h[0]], l = hypot(...s); s.forEach((_, j) => s[j] /= l); const t = [u[1]*s[2]-u[2]*s[1], u[2]*s[0]-u[0]*s[2], u[0]*s[1]-u[1]*s[0]]; S.push({ a, u, L, s, t, acc, r0: a[3], r1: b[3] }); acc += L; }
  return (x, y, z) => { let best = 1e9; for (const { a, u, L, s, t, acc, r0, r1 } of S) { const p = x-a[0], q = y-a[1], r = z-a[2], h = clamp(p*u[0]+q*u[1]+r*u[2], 0, L), e = p-u[0]*h, f = q-u[1]*h, g = r-u[2]*h, R = r0+(r1-r0)*h/L; let d = hypot(e, f, g) - R; if (amp && d < R) d -= amp*Math.cos(lobes*Math.atan2(e*t[0]+f*t[1]+g*t[2], e*s[0]+f*s[1]+g*s[2]) - turns*(acc+h)); best = min(best, d); } return best; };
};
const groove = (v, n, w) => { const f = v*n - Math.round(v*n); return Math.exp(-((f/n/w)**2)); }; // sillon fin tous les 1/n
const ring = (a, b, t, R, r) => { const p = [0, 1, 2].map(i => a[i]+(b[i]-a[i])*t), L = hypot(b[0]-a[0], b[1]-a[1], b[2]-a[2]), u = [0, 1, 2].map(i => (b[i]-a[i])/L); return (x, y, z) => { const e = [x-p[0], y-p[1], z-p[2]], h = e[0]*u[0]+e[1]*u[1]+e[2]*u[2], q = hypot(e[0]-u[0]*h, e[1]-u[1]*h, e[2]-u[2]*h); return hypot(q-R, h) - r; }; };
const cuff = (a, b, t0, t1, R0, R1) => { // manchette de perles
  const P = t => [0, 1, 2].map(i => a[i]+(b[i]-a[i])*t), A = P(t0), B = P(t1), L = hypot(...A.map((v, i) => B[i]-v)), u = A.map((v, i) => (B[i]-v)/L);
  return (x, y, z) => { const e = [x-A[0], y-A[1], z-A[2]], h = e[0]*u[0]+e[1]*u[1]+e[2]*u[2], q = hypot(e[0]-u[0]*h, e[1]-u[1]*h, e[2]-u[2]*h), R = R0+(R1-R0)*h/L; const edge = min(abs(h), abs(h-L)), pat = edge < .07 ? .03 : .018*Math.sin(h*44)*Math.sin(Math.atan2(e[2], e[0])*11); return max(q-R-pat, abs(h-L/2)-L/2)*.8; };
};

// Un visage en repère local (z vers l'avant, hauteur ~1.3)
const visage = ({ homme = false } = {}) => {
  const J = homme ? 1.1 : 1, crane = ell([0, .13, -.06], [.435, .515, .53]), masque = ell([0, -.1, .1], [.355*J, .5, .375]);
  let f = blend(.14, crane, masque, ell([0, -.475, .275], [homme ? .15 : .115, .09, .115]), mir(cone([homme ? .31 : .27, -.22, .0], [homme ? .14 : .1, -.46, .25], .1, homme ? .09 : .075)), mir(ell([.215, -.085, .31], [.12, .085, .1])), ell([0, .3, .24], [.3, .2, .22]));
  f = cut(f, mir(ell([.17, .045, .52], [.125, .07, .09])), .1); // orbites
  f = cut(f, mir(ell([.27, -.29, .4], [.07, .1, .06])), .1); // creux des joues
  f = blend(.055, f, mir(strand([[.055, .115, .462, .022], [.16, .15, .435, .03], [.29, .1, .335, .02]]))); // arcades
  const oeil = (x, y, z, R) => hypot(x-.168, y-.028, z-.368) - R, fente = (x, y) => { const u = (x-.17)/.102, c = .03 + .012*u + .012*(1-u*u); return .038*(1-u*u) - abs(y-c); };
  f = blend(.018, f, mir((x, y, z) => smax(oeil(x, y, z, .094), fente(x, y)*.9, .012))); // paupières ouvertes en amande
  f = blend(.004, f, mir((x, y, z) => smax(oeil(x, y, z, .079), -(hypot(x-.165, y-.036, z-.462) - .024), .008))); // globe et pupille
  f = blend(.012, f, mir(strand([[.085, .058, .425, .006], [.16, .1, .45, .012], [.265, .062, .375, .006]])));
  f = blend(.075, f, strand([[0, .12, .455, .04], [0, .0, .5, .042], [0, -.115, .553, .05]]));
  f = blend(.035, f, ell([0, -.135, .555], [.062, .05, .05]), mir(ell([.075, -.15, .505], [.045, .04, .055]))); f = cut(f, mir(ell([.045, -.187, .535], [.022, .016, .028])), .02);
  f = blend(.05, f, ell([0, -.31, .415], [.13, .1, .085])); // museau
  f = blend(.022, f, mir(strand([[0, -.275, .5, .021], [.05, -.266, .494, .026], [.128, -.3, .435, .011]])), strand([[-.125, -.31, .435, .012], [-.05, -.338, .487, .029], [0, -.345, .494, .03], [.05, -.338, .487, .029], [.125, -.31, .435, .012]]));
  f = cut(f, strand([[-.135, -.303, .45, .008], [-.05, -.3, .53, .009], [0, -.306, .528, .009], [.05, -.3, .53, .009], [.135, -.303, .45, .008]]), .018);
  f = blend(.03, f, mir(cut(cut(ell([.43, -.01, -.06], [.05, .135, .09], .1, -.35), ell([.475, .0, -.035], [.035, .085, .05]), .03), ell([.47, -.03, .0], [.03, .04, .03]), .02)));
  if (homme) { const g = f; f = (x, y, z) => { const d = g(x, y, z); if (d > .15) return d; const m = clamp((-.2 - y + .9*max(0, .22-z))/.1, 0, 1)*clamp((z+.1)/.12, 0, 1), lev = hypot(x*1.05, (y+.31)*1.9) < .15 && z > .3; return d - (lev ? 0 : m*(.02 + .008*noise(x*30, y*24, z*30))); }; }
  return f;
};
const doigts = (c, dir, axis, r, n = 4) => blend(.03, ...Array.from({ length: n }, (_, i) => { const o = (i-(n-1)/2)*r*2.1, p = c.map((v, j) => v+axis[j]*o); return cone(p.map((v, j) => v-dir[j]*r*1.9), p.map((v, j) => v+dir[j]*r*1.9), r); }));

// --- L'Amazone, d'après les photos du monument de Cotonou (relevé de profil, de face et de dos) ---
// Cheveux ras, buste bandé, étoffe nouée à l'épaule droite, corde à la taille, culotte bouffante,
// sabre courbe dans la main droite, fusil dans la gauche, pied gauche en avant sur le rocher.
const amazone = (() => {
  const local = visage(), tete = (x, y, z) => { const h = y - (.06 + .58*z), m = clamp(h/.05, 0, 1); return blend(.03, local, (a, b, c) => ell([0, .12, -.05], [.452, .532, .532])(a, b, c) + (1-m)*.09 - .026*abs(noise(a*13, b*13, c*13)))(x, y, z); };
  const head = place(tete, [0, 9.14, .03], -.2, 0, .95);
  const neck = blend(.2, cone([0, 7.95, -.26], [0, 8.75, -.06], .31, .27), mir(cone([.1, 8.02, .02], [.24, 8.62, -.12], .07, .08)));
  const nu = blend(.3, ell([0, 7.52, -.2], [.86, .85, .62]), ell([0, 6.75, -.1], [.7, .75, .53]), mir(ell([.36, 7.4, .3], [.37, .37, .4])), mir(cone([.12, 8.1, -.3], [.98, 7.85, -.28], .26, .3)), mir(ell([.45, 7.6, -.62], [.38, .5, .22])));
  const buste = (x, y, z) => nu(x, y, z) + .022*groove(x, .001, .05)*(z < -.4 ? 1 : 0);
  const lim = (x, y) => (y - (8.17 - (x+.3)*1.08))*.68; // bord de l'étoffe, de l'épaule droite au flanc gauche
  const bande = (x, y, z) => max(nu(x, y, z) - .05 + .036*groove(y + .3*x + .05*Math.sin(x*3), 3.1, .034), lim(x, y));
  const plis = (...o) => o.map(([d, r]) => strand([[-.5-d*.5, 8.2-d*.3, -.1, r], [-.36-d*.6, 8.12-d*.55, .22, r], [.02-d*.7, 7.72-d*.75, .58, r], [.4-d*.5, 7.27-d*.7, .72, r], [.74-d*.2, 6.92-d*.5, .4, r*.9], [.86, 6.8-d*.4, -.05, r*.7]]));
  const dos = [[0, .09], [.17, .08], [.32, .06]].map(([d, r]) => strand([[-.5-d*.5, 8.2-d*.3, -.1, r], [-.35-d*.5, 8.1-d*.5, -.62, r], [.05-d*.7, 7.66-d*.7, -.84, r], [.5-d*.4, 7.12-d*.6, -.76, r], [.82, 6.8-d*.4, -.3, r*.8]]));
  const drape = blend(.07, ...plis([0, .1], [.17, .085], [.33, .065], [.46, .045]), ...dos);
  const epaule = (() => { const a = [-.8, 8.08, -.28], b = [-1.24, 7.36, -.33], f = cone(a, [-1.42, 7.05, -.35], .33, .47), L = hypot(b[0]-a[0], b[1]-a[1], b[2]-a[2]), u = b.map((v, i) => (v-a[i])/L); return (x, y, z) => { const h = (x-a[0])*u[0]+(y-a[1])*u[1]+(z-a[2])*u[2], n = .02*Math.sin(Math.atan2(z+.3, x+1)*26)*clamp((h-L+.22)/.05, 0, 1); return smax(f(x, y, z) - n - (h > L-.24 && h < L-.18 ? -.03 : 0), h-L, .03); }; })();
  const eR = [-1.32, 6.3, -.52], pR = [-1.28, 5.18, -.16], sR = [-1.06, 7.75, -.26];
  const armR = blend(.14, cone(sR, eR, .29, .215), ell([-1.19, 7.08, -.3], [.265, .46, .285], -.15), cone(eR, pR, .22, .145), ell([-1.32, 5.98, -.4], [.22, .36, .23]), ring(sR, eR, .66, .245, .045));
  const mainR = blend(.05, ell([-1.27, 4.88, -.06], [.17, .23, .2]), doigts([-1.14, 4.76, -.02], [.25, -.9, -.1], [0, .1, 1], .072), cone([-1.2, 5.02, .06], [-1.12, 4.84, .22], .08, .06));
  const eL = [1.38, 6.32, -.86], pL = [1.2, 5.62, .1], sL = [1.02, 7.8, -.3];
  const armL = blend(.14, cone(sL, eL, .29, .215), ell([1.16, 7.15, -.5], [.265, .44, .29], .2), cone(eL, pL, .22, .145), ell([1.35, 6.12, -.6], [.21, .24, .32]), ring(sL, eL, .66, .245, .045));
  const mainL = blend(.05, ell([1.14, 5.47, .34], [.18, .2, .22]), doigts([1.02, 5.4, .5], [.75, 0, .5], [0, 1, .2], .072), cone([1.05, 5.66, .3], [.98, 5.62, .52], .08, .06));
  const corde = strand([[.74, 6.22, -.12, .13], [.66, 6.22, .3, .13], [.3, 6.2, .56, .13], [-.1, 6.18, .6, .13], [-.5, 6.2, .46, .13], [-.76, 6.24, .1, .13], [-.72, 6.26, -.35, .13], [-.35, 6.24, -.68, .13], [.1, 6.22, -.72, .13], [.55, 6.22, -.52, .13], [.74, 6.22, -.12, .13]], .045, 13);
  const noeud = blend(.06, ell([.05, 6.2, -.85], [.2, .17, .14]), strand([[.1, 6.15, -.88, .1], [.2, 5.6, -1.12, .1], [.22, 5.0, -1.12, .07]]), strand([[0, 6.15, -.88, .09], [-.06, 5.7, -1.1, .09], [-.04, 5.3, -1.12, .06]]));
  // culotte bouffante, serrée sous le genou
  const etoffe = blend(.42, ell([0, 5.75, -.12], [.88, .62, .72]), mir(ell([.4, 5.35, -.5], [.52, .52, .48])), cone([-.46, 5.2, -.28], [-.55, 3.62, -.54], .68, .52), cone([.42, 5.15, .05], [.55, 4.02, 1.15], .64, .52), cone([.3, 4.55, .25], [.5, 3.8, 1.1], .66, .5), ell([0, 4.65, .05], [.6, .9, .62]));
  const culotte = (x, y, z) => { // plis tirés du genou gauche vers la taille, et de la taille vers la jambe d'appui
    const a = Math.atan2(y-6.3, (z-.15)*.8 + (x-.1)*.55), t = clamp((x+.25)/.5, 0, 1), w = .8*noise(x*.9, y*.7, z*.9);
    const p = (1-t)*Math.sin(x*8 + z*7 + y*.8 + 2*w) + t*Math.sin(a*17 + 2*w), q = clamp((6.25-y)/.5, 0, 1);
    return max(etoffe(x, y, z) - .062*q*p - .035*q*Math.sin(y*5+z*4+3*w), (x < 0 ? 3.28 : 3.42 + .1*Math.sin(z*5)) - y);
  };
  const pan = blend(.12, strand([[-.3, 6.12, .5, .1], [-.2, 5.5, .66, .13], [.02, 4.85, .74, .11], [.3, 4.35, .8, .05]]), strand([[-.08, 6.14, .54, .1], [.08, 5.55, .72, .14], [.38, 4.95, .98, .12], [.75, 4.55, 1.15, .05]]), strand([[.16, 6.14, .54, .1], [.38, 5.68, .7, .13], [.72, 5.2, .86, .11], [1.02, 4.8, .8, .05]]), strand([[-.45, 6.1, .42, .09], [-.42, 5.4, .5, .11], [-.36, 4.7, .42, .1], [-.3, 4.1, .2, .05]]), strand([[.42, 6.14, .42, .09], [.72, 5.75, .5, .11], [1.0, 5.3, .45, .06]]));
  const lien = blend(.05, ring([-.55, 3.6, -.58], [-.56, 2.8, -.8], .1, .46, .06), ring([-.55, 3.6, -.58], [-.56, 2.8, -.8], .62, .4, .075));
  const jambeR = blend(.16, cone([-.55, 3.55, -.6], [-.56, 2.9, -.74], .42, .37), ell([-.56, 2.45, -.93], [.36, .68, .38]), cone([-.56, 2.9, -.76], [-.55, 1.12, -.98], .36, .215), ell([-.55, 3.3, -.36], [.25, .28, .18]));
  const jambeL = blend(.16, cone([.55, 3.75, 1.36], [.55, 3.2, 1.28], .4, .38), ell([.55, 2.75, 1.0], [.36, .66, .38], 0, 0), cone([.55, 3.3, 1.2], [.52, 1.78, .72], .37, .215), ell([.55, 3.62, 1.56], [.25, .3, .2]));
  const pied = blend(.07, ell([0, .2, -.14], [.2, .22, .24]), cone([0, .32, .05], [.03, .13, .62], .17, .12), cone([.08, .1, .1], [.1, .09, .6], .12, .1), ell([-.14, .24, -.05], [.06, .07, .07]), ...[0, 1, 2, 3, 4].map(i => ell([-.15+i*.085, .08, .86-abs(i-1)*.045-(i > 2 ? .05 : 0)], [i ? .046 : .066, .062, .13])));
  const pieds = blend(.05, place(pied, [-.56, .5, -.98], -.14, 0, .98), place((x, y, z) => pied(-x, y, z), [.54, 1.32, .66], .12, 0, .98));
  // sabre : lame courbe extrudée, poignée, garde
  const plat = (pts, x0, t) => { const f = chain(.04, pts.map(([z, y, r]) => [0, y, z, r])); return (x, y, z) => { const d = f(0, y, z), e = abs(x-x0-.06*z) - t; return smax(d, e, .07); }; };
  const sabre = blend(.03, plat([[.22, 4.72, .15], [.7, 4.6, .165], [1.2, 4.42, .175], [1.65, 4.27, .16], [1.95, 4.22, .1], [2.18, 4.25, .03]], -1.3, .05), cone([-1.27, 4.98, -.52], [-1.27, 4.74, .2], .085, .08), ell([-1.27, 5.0, -.56], [.12, .13, .1]), strand([[-1.27, 4.72, .24, .05], [-1.27, 4.42, .05, .04], [-1.27, 4.42, -.3, .04], [-1.27, 4.72, -.6, .04], [-1.27, 5.0, -.58, .045]]));
  const fA = [-.6, 6.32, .6], fB = [-.95, 4.05, .2];
  const fourreau = (x, y, z) => { const d = cone(fA, fB, .155, .11)(x, y, z); return d < .2 ? d - .02*Math.sin(y*19)*Math.sin(Math.atan2(z-.4, x+.7)*5) : d; };
  const bagues = blend(.02, ring(fA, fB, .08, .15, .035), ring(fA, fB, .3, .15, .03), ring(fA, fB, .55, .14, .03), ring(fA, fB, .8, .13, .03));
  const gA = [1.2, 7.85, 1.24], gB = [1.02, 4.6, .15];
  const fusil = blend(.03, cone(gA, [1.08, 5.7, .52], .062, .075), cone([1.17, 7.2, 1.02], gB, .085, .115), ring(gA, gB, .2, .085, .035), ring(gA, gB, .27, .085, .035), ring(gA, gB, .5, .09, .03), ring(gA, gB, .015, .06, .025), slab(gB, [.95, 3.2, -.32], .2, .075, [1, 0, 0]), cone([1.1, 7.86, 1.3], [1.17, 7.76, 1.3], .02));
  const roc = rock(blend(.35, obb([-.1, .1, -2.25], [-.1, .1, 2.05], 1.55, .36, .2), obb([.62, .72, .05], [.62, .72, 1.95], .85, .56, .16), ell([.55, 1.3, -1.25], [1.0, 1.55, .85]), ell([.35, 2.35, -.35], [.62, 1.35, .7]), ell([-.35, .9, -1.95], [.9, 1.1, .5]), ell([.3, 1.6, .2], [.6, 1.0, .5])), .085, 1.7);
  const terre = (x, y, z) => { const u = min(cone([-.56, .98, -1.3], [-.56, .96, -.05], .46)(x, min(y, .97), z), cone([.54, 1.76, .4], [.54, 1.76, 1.6], .42)(x, min(y, 1.76), z)); return smax(roc(x, y, z), -u, .12); };
  return reunir(.03, blend(.09, head, neck, buste), bande, drape, blend(.06, epaule, armR), armL, cuff(eR, pR, .42, .92, .215, .175), cuff(eL, pL, .42, .92, .215, .175), mainR, mainL, corde, noeud, blend(.24, culotte, pan), lien, blend(.08, jambeR, jambeL, pieds), sabre, fourreau, bagues, fusil, terre);
})();

// --- Bio Guéra, d'après les photos du monument de Cotonou -----------------------
// Cheval lancé au galop, queue à l'horizontale, cavalier penché en avant, turban et chèche,
// lance tenue basse dans la main droite, tapis de selle frangé, rocher en strates obliques.
const guera = (() => {
  const corps = blend(.5, ell([-1.3, 4.2, 0], [1.22, 1.0, .88], .12), mirZ(ell([-1.0, 4.0, .45], [.85, .85, .45], .2)), ell([.55, 4.62, 0], [1.75, .98, .88], .1), ell([2.5, 4.98, 0], [1.15, 1.16, .84], .3), mirZ(ell([2.75, 4.75, .42], [.72, .8, .44], .5)), mirZ(ell([3.25, 4.75, .28], [.42, .5, .34], .4)));
  const cou = blend(.45, cone([2.6, 5.7, 0], [3.55, 6.75, 0], .92, .6), cone([3.55, 6.75, 0], [4.25, 7.55, 0], .6, .4), cone([2.2, 6.2, 0], [4.05, 7.75, 0], .22, .16));
  const tete = (() => { // repère local : x vers le museau
    const f = blend(.16, ell([.1, 0, 0], [.5, .46, .3]), cone([.25, .12, 0], [1.18, .02, 0], .29, .17), cone([.2, -.14, 0], [.95, -.13, 0], .34, .17), ell([1.24, -.02, 0], [.25, .21, .19]), ell([1.36, -.1, 0], [.13, .1, .16]), mirZ(cone([.45, .0, .24], [1.0, -.05, .16], .07, .04)), mirZ(ell([.02, -.1, .2], [.36, .36, .14])));
    const bas = blend(.1, cone([.35, -.26, 0], [1.08, -.4, 0], .22, .12), ell([1.14, -.4, 0], [.17, .1, .13]));
    const oeil = blend(.03, mirZ(ell([.42, .17, .27], [.1, .085, .06])), mirZ(cone([.3, .27, .25], [.56, .27, .23], .04)));
    const naseau = mirZ(ell([1.4, .06, .165], [.075, .06, .05])), bouche = obb([.86, -.245, 0], [1.6, -.265, 0], .4, .045, .03);
    const oreille = mirZ(cut(cone([-.12, .42, .17], [.02, .92, .2], .12, .025), cone([.04, .5, .24], [.1, .85, .24], .07, .02), .03));
    return blend(.04, cut(cut(blend(.08, f, bas), naseau, .05), bouche, .04), oeil, oreille);
  })();
  const head = place(tete, [4.42, 7.62, 0], 0, -.36, 1.02);
  const criniere = blend(.05, ...Array.from({ length: 17 }, (_, i) => { const t = i/16, x = 4.35-2.0*t, y = 8.08-1.5*t-.12*Math.sin(t*3), s = (i%3-1), l = .75+.45*Math.sin(i*2.3)**2; return strand([[x+.08, y-.12, s*.06, .15], [x-.35*l, y+.05+.1*Math.sin(i*1.7), s*.14, .12], [x-.8*l, y-.02+.12*Math.sin(i*2.9), s*.2, .075], [x-1.2*l, y-.14+.1*Math.sin(i), s*.2, .02]]); }), strand([[4.4, 8.0, 0, .14], [4.72, 8.0, .05, .09], [4.95, 7.8, .06, .03]]));
  const queue = blend(.06, ...Array.from({ length: 9 }, (_, i) => { const a = i*2.4, r = Math.sqrt(i/9), dy = Math.sin(a)*r, dz = Math.cos(a)*r; return strand([[-2.15, 4.55, 0, .2], [-2.75, 4.42+dy*.06, dz*.06, .15], [-3.5, 4.12+dy*.18, dz*.16, .15], [-4.4, 3.68+dy*.26, dz*.24, .14], [-5.2, 3.68+dy*.32, dz*.28, .1], [-5.8-.35*Math.sin(i*1.9), 3.92+dy*.42, dz*.32, .055], [-6.15-.3*Math.sin(i*1.9), 4.2+dy*.55, dz*.34, .015]]); }));
  const sabot = (a, b, r) => (x, y, z) => cone(a, b, r*.8, r*1.12)(x, y, z);
  const arr = (z, dx, dy) => blend(.13, cone([-1.25, 3.95, z*.6], [-.2+dx, 3.4+dy, z*.86], .72, .42), cone([-.2+dx, 3.4+dy, z*.86], [-.85+dx, 2.5+dy, z], .38, .2), ell([-.95+dx, 2.52+dy, z], [.23, .22, .17], .5), cone([-.85+dx, 2.45+dy, z], [.35+dx, 1.86+dy, z], .17, .14), ell([.42+dx, 1.82+dy, z], [.2, .19, .17]), cone([.42+dx, 1.8+dy, z], [.6+dx, 1.4+dy, z], .14, .15), sabot([.62+dx, 1.36+dy, z], [.72+dx, 1.08+dy, z], .22));
  const av = (P, z) => blend(.13, cone([2.95, 4.5, z*.75], P[0], .58, .27), ell(P[0], [.25, .26, .21]), cone(P[0], P[1], .19, .135), ell(P[1], [.18, .18, .16]), cone(P[1], P[2], .13, .15), sabot(P[2], P[3], .22));
  const avant = blend(.05, av([[4.42, 4.2, .5], [4.18, 3.12, .5], [3.88, 2.9, .5], [3.58, 2.72, .5]], .55), av([[3.95, 3.62, -.5], [3.78, 2.56, -.5], [3.5, 2.36, -.5], [3.18, 2.2, -.5]], -.55));
  const cheval = blend(.12, blend(.3, corps, cou, arr(.74, 0, 0), arr(-.74, .32, .12), avant), head);
  const muscles = (x, y, z) => { const d = cheval(x, y, z); if (d > .4) return d; const w = abs(z), sil = (a, b, l, p) => { const q = [b[0]-a[0], b[1]-a[1]], h = clamp(((x-a[0])*q[0]+(y-a[1])*q[1])/(q[0]**2+q[1]**2), 0, 1); return p*Math.exp(-((hypot(x-a[0]-q[0]*h, y-a[1]-q[1]*h)/l)**2)); };
    const flanc = clamp((w-.12)/.2, 0, 1);
    return d + flanc*(sil([2.0, 5.9], [3.1, 4.3], .13, .075) + sil([2.6, 5.5], [3.75, 4.75], .1, .05) + sil([3.0, 6.0], [4.0, 7.0], .1, .05) + sil([1.55, 4.8], [2.2, 3.9], .16, .05) + sil([-.75, 4.6], [.05, 3.75], .15, .07) + sil([-1.7, 4.4], [-1.1, 3.3], .13, .045) + sil([3.4, 4.4], [4.1, 4.25], .06, .03)) + .06*Math.exp(-((z/.07)**2))*clamp((x-2.9)/.3, 0, 1)*clamp((5.6-y)/.3, 0, 1) - .025*sil([2.4, 5.2], [2.9, 4.6], .25, 1)*flanc; };
  const base = blend(.5, corps);
  const tapis = (lo, hi, bas, e) => (x, y, z) => { const d = base(x, y, z); if (d > .5) return d; const ourlet = bas + .1*Math.sin(x*3.1) + .07*Math.sin(x*11+z*3), f = clamp((ourlet+.42-y)/.1, 0, 1); return max(d - e - f*.045*Math.sin(x*26+1.5*Math.sin(y*6)) - (1-f)*(.02*Math.sin(x*9+y*5)+.028*noise(x*3, y*3, z*3)), ourlet-y, lo+.12*Math.sin(y*6)-x, x-hi)*.8; };
  const selle = blend(.04, tapis(-2.35, .9, 3.72, .1), tapis(-1.75, 1.25, 4.5, .19), blend(.15, ell([.35, 5.62, 0], [1.0, .28, .66], .08), ell([-.6, 5.75, 0], [.24, .4, .55]), ell([1.35, 5.95, 0], [.18, .32, .3])));
  const sangle = (x, y, z) => { const d = base(x, y, z); return d > .4 ? d : max(d-.05, abs(abs(x-1.95-.1*(y-4))-.13)-.09); };
  // cavalier
  const buste = blend(.3, ell([.4, 6.05, 0], [.72, .55, .62]), cone([.45, 6.1, 0], [1.02, 7.35, 0], .62, .66), cone([.95, 7.5, -.42], [.95, 7.5, .42], .5), ell([.45, 7.35, 0], [.6, .62, .7], .6));
  const pan = blend(.34, ...[[-.95, 5.8, .5, .2], [-1.12, 5.98, .0, .2], [-.95, 5.8, -.5, .2], [-.4, 5.6, .84, .2], [-.4, 5.6, -.84, .2], [.25, 5.55, .95, .2], [.25, 5.55, -.95, .2]].map(([x, y, z, q]) => cone([.45, 6.25, z*.45], [x, y, z], .46, q)));
  const robe = (x, y, z) => { const w = noise(x*1.1, y*1.1, z*1.1), k = clamp((y-5.5)/.4, 0, 1); return blend(.2, buste, pan)(x, y, z) - .05*k*(1-2*abs(Math.sin((5.5*x - 7*y + 3*abs(z) + 2.4*w)*.5))) - .024*Math.sin(12*x + 9*y + 6*z + 3*w) - .016*groove(z, 5, .02)*(y > 6.4 && x > .8 ? 1 : 0); };
  const sleeve = (s) => { const a = s > 0 ? blend(.25, cone([.95, 7.6, .55], [.02, 7.15, 1.02], .5, .52), cone([.02, 7.15, 1.02], [.12, 6.72, 1.08], .5, .42)) : blend(.25, cone([1.0, 7.6, -.55], [1.15, 6.85, -.95], .5, .42), cone([1.15, 6.85, -.95], [1.65, 6.72, -.62], .4, .34)); const c = s > 0 ? cone([.2, 6.6, 1.1], [.3, 6.2, 1.12], .33, .36) : cone([1.85, 6.66, -.5], [2.2, 6.6, -.3], .27, .3); return cut((x, y, z) => a(x, y, z) - .06*(1-2*abs(Math.sin((7*x+9*y-5*z+2*noise(x, y, z))*.5))), c, .05); };
  const bras = blend(.08, cone([.05, 7.05, 1.03], [.42, 6.66, 1.13], .2, .15), ell([.5, 6.52, 1.15], [.19, .17, .16]), doigts([.54, 6.5, 1.2], [.1, -.9, .3], [1, -.2, 0], .065), cone([1.55, 6.75, -.7], [2.1, 6.72, -.32], .19, .14), ell([2.2, 6.72, -.24], [.18, .17, .17]));
  const jambe = (s) => blend(.1, cone([.4, 5.9, s*.5], [1.6, 5.62, s*.98], .5, .38), (x, y, z) => cone([1.6, 5.62, s*.98], [.75, 4.5, s*1.14], .36, .23)(x, y, z) - .02*Math.sin(y*11+x*5), cone([1.15, 5.05, s*1.06], [.85, 4.62, s*1.12], .33, .3), ell([.72, 4.32, s*1.14], [.22, .24, .19]), cone([.58, 4.2, s*1.14], [1.12, 3.98, s*1.2], .19, .14), ell([1.2, 3.96, s*1.21], [.17, .11, .13], -.3), ell([.5, 4.2, s*1.14], [.15, .16, .14]), ring([1.15, 5.05, s*1.06], [.75, 4.5, s*1.14], .25, .33, .045), strand([[.98, 5.4, s*1.0, .04], [.9, 4.5, s*1.38, .035], [.8, 4.0, s*1.32, .06], [.8, 4.0, s*.98, .06], [.98, 4.9, s*.92, .035]]));
  const frange = blend(.05, ...[0, 1, 2, 3, 4, 5].map(i => strand([[1.72-i*.08, 5.7-i*.13, 1.28, .1], [1.95-i*.07, 5.5-i*.13, 1.3, .08], [1.86-i*.05, 5.24-i*.12, 1.27, .05]])));
  const crane = place(visage({ homme: true }), [2.22, 8.32, 0], Math.PI/2 - .06, .05, .78);
  const turban = (x, y, z) => blend(.07, ell([2.16, 8.62, 0], [.46, .27, .42], -.12), ell([2.1, 8.76, 0], [.36, .22, .34], -.1))(x, y, z) - .024*Math.sin(16*y - 7*x + 4*Math.sin(z*4));
  const cheche = blend(.09, strand([[2.35, 7.92, .22, .15], [1.95, 7.95, .42, .17], [1.6, 8.12, .3, .19], [1.55, 8.15, -.3, .19], [1.95, 7.95, -.42, .17], [2.35, 7.92, -.22, .15], [2.42, 7.88, 0, .15], [2.35, 7.92, .22, .15]], .035, 9, 3), strand([[1.85, 8.55, .3, .13], [1.72, 8.2, .36, .15], [1.9, 7.9, .4, .14]]), strand([[1.85, 8.55, -.3, .13], [1.72, 8.2, -.36, .15], [1.9, 7.9, -.4, .14]]), ell([1.42, 8.3, 0], [.38, .24, .42], .5), strand([[1.5, 8.35, 0, .2], [1.1, 8.15, .1, .16], [.75, 7.98, .05, .06]]));
  const gorge = cone([1.35, 7.75, 0], [2.05, 8.15, 0], .34, .24);
  const lance = blend(.03, cone([-2.85, 7.14, 1.12], [4.45, 5.72, 1.34], .06), (x, y, z) => { const u = (x-4.4)*.982-(y-5.73)*.19, v = (x-4.4)*.19+(y-5.73)*.982, w = .21*clamp(1-abs(u-.28)/(u < .28 ? .3 : .85), 0, 1); return max(max(abs(v)*.8+abs(z-1.35)*1.2-w, -u-.05), u-1.15)*.6; }, cone([4.2, 5.77, 1.34], [4.5, 5.71, 1.34], .09));
  const cuir = blend(.03, ...[1, -1].map(s => blend(.03, strand([[2.2, 6.72, s*.22-.1, .05], [3.6, 7.0, s*.56, .05], [5.15, 7.15, s*.26, .05]]), strand([[4.42, 8.0, s*.2, .045], [4.65, 7.55, s*.34, .045], [5.2, 7.12, s*.27, .045]]), strand([[5.15, 7.62, 0, .045], [5.25, 7.45, s*.25, .045], [5.2, 7.12, s*.27, .045]]), strand([[4.25, 7.95, s*.18, .045], [4.4, 7.35, s*.36, .045], [4.5, 7.15, 0, .045]]), ring([5.2, 7.12, s*.2], [5.2, 7.12, s*.3], .5, .09, .03))));
  const tour = (y0, k) => strand([[2.2, 6.75-y0, .0, k], [2.35, 6.45-y0, .62, k], [2.95, 5.9-y0, .84, k], [3.6, 5.72-y0, .6, k], [3.85, 5.7-y0, 0, k], [3.6, 5.72-y0, -.6, k], [2.95, 5.9-y0, -.84, k], [2.35, 6.45-y0, -.62, k], [2.2, 6.75-y0, 0, k]], .03, 14);
  const cordes = blend(.03, tour(0, .085), tour(.16, .08), strand([[3.62, 5.75, .55, .1], [3.86, 5.45, .5, .1], [3.8, 5.1, .52, .07]], .03, 14), strand([[3.95, 7.2, .38, .05], [3.8, 6.5, .66, .05], [3.5, 5.8, .72, .05]], .02, 20), strand([[3.7, 5.7, .2, .1], [4.02, 5.4, .1, .09], [3.92, 4.95, .1, .06]], .03, 14));
  // rocher en strates obliques
  const st = [[-4.0, .1, -1.0, 2.1, .8, .2, 0], [-3.8, -.1, -.1, 2.5, .6, .24, .1], [-3.1, -.1, .9, 2.85, .52, .2, -.12], [-2.5, -.2, 1.3, 2.62, .62, .2, .06], [-1.9, -.2, 1.42, 2.25, .5, .22, -.08], [-1.2, -.2, 1.4, 1.75, .6, .2, .05], [-.5, -.2, 1.25, 1.2, .52, .22, 0], [-1.7, 1.75, .9, 3.4, .42, .17, .04], [-1.1, 1.8, 1.4, 3.6, .36, .2, -.05], [-.6, 1.6, 1.5, 3.15, .46, .16, .08], [-3.3, .75, -1.2, 2.1, .5, .14, -.15], [-2.6, .5, .2, 2.35, .58, .12, .22]];
  const roc = (x, y, z) => rock(blend(.05, ...st.map(([a, b, c, d, w, t, dz]) => obb([a, b, dz], [c, d, dz], w, t, .05))), .05, 2.1)(x, y, z);
  const bloc = rock(blend(.1, obb([.35, -.1, .35], [.95, .92, .35], .62, .6, .1), obb([.45, -.1, -.45], [1.0, 1.1, -.45], .5, .5, .1), obb([-3.9, -.05, 0], [1.6, -.05, 0], .98, .2, .08)), .05, 1.3);
  return reunir(.03, muscles, criniere, queue, selle, sangle, blend(.05, robe, sleeve(1), sleeve(-1)), bras, jambe(1), jambe(-1), frange, blend(.04, crane, gorge), turban, cheche, lance, cuir, cordes, roc, bloc);
})();

// --- Silhouettes de la Porte du Non-Retour : drapées, tête baissée, mains jointes --
const captif = (() => {
  const head = blend(.15, ell([.0, 8.75, .35], [.52, .62, .56]), cone([0, 7.7, 0], [0, 8.4, .2], .32, .28));
  const torso = blend(.6, ell([0, 6.9, 0], [1.0, .95, .62]), ell([0, 5.6, .05], [.78, 1.0, .58]), ell([.85, 7.35, 0], [.4, .36, .38]), ell([-.85, 7.35, 0], [.4, .36, .38]));
  const cloth = folds(blend(.7, ell([0, 4.8, .05], [.95, .9, .75]), cone([0, 4.6, .05], [0, 2.2, .1], .85, 1.0)), .07, 6, [1, .08, .4]);
  const hem = (x, y, z) => max(cloth(x, y, z), 2.1 - y);
  const legs = blend(.1, cone([.42, 2.6, .1], [.45, .5, .0], .38, .22), cone([-.42, 2.6, .1], [-.45, .5, .35], .38, .22), cone([.45, .3, 0], [.5, .22, .7], .24, .16), cone([-.45, .3, .35], [-.5, .22, 1.05], .24, .16));
  const arms = blend(.2, cone([1.0, 7.3, 0], [1.2, 5.9, .25], .32, .26), cone([1.2, 5.9, .25], [.16, 5.1, .95], .26, .18), cone([-1.0, 7.3, 0], [-1.2, 5.9, .25], .32, .26), cone([-1.2, 5.9, .25], [-.16, 5.1, .95], .26, .18), ell([0, 5.05, 1.0], [.3, .22, .24]));
  return blend(.08, blend(.25, head, torso), hem, legs, arms);
})();

// --- Pêcheur qui tire le filet : jambes ancrées, buste rejeté en arrière, corde vers +x --
const pecheur = (() => {
  const head = blend(.14, ell([-1.75, 8.1, 0], [.5, .6, .52]), cone([-1.35, 7.2, 0], [-1.65, 7.8, 0], .3, .27));
  const torso = blend(.55, ell([-1.15, 6.6, 0], [.68, .9, 1.0], -.25), ell([-.7, 5.4, 0], [.62, .9, .82], -.25));
  const short = folds(blend(.4, ell([-.45, 4.75, 0], [.75, .7, .85]), cone([-.4, 4.6, .42], [.35, 3.0, .6], .6, .52), cone([-.4, 4.6, -.42], [-.9, 2.95, -.62], .6, .52)), .05, 7, [.5, .2, 1]);
  const legs = blend(.14, cone([.35, 3.1, .6], [1.15, 1.6, .65], .36, .27), cone([1.15, 1.6, .65], [1.35, .4, .68], .3, .18), cone([1.35, .28, .68], [1.95, .22, .72], .2, .14), cone([-.9, 3.0, -.62], [-.65, 1.6, -.66], .36, .27), cone([-.65, 1.6, -.66], [-1.35, .45, -.7], .3, .18), cone([-1.35, .28, -.7], [-.75, .22, -.72], .2, .14));
  const arms = blend(.14, cone([-1.1, 7.1, .85], [-.05, 6.2, .75], .3, .24), cone([-.05, 6.2, .75], [1.25, 6.1, .18], .24, .16), cone([-1.1, 7.1, -.85], [-.35, 6.0, -.7], .3, .24), cone([-.35, 6.0, -.7], [.55, 6.2, -.1], .24, .16), ell([1.3, 6.1, .1], [.24, .22, .22]), ell([.6, 6.2, 0], [.24, .22, .22]));
  return blend(.08, blend(.2, head, torso), short, legs, arms);
})();

// --- maillage (surface nets), puis simplification ------------------------------
function mesh(f, lo, hi, h, floor, cible, forme = f) {
  const n = lo.map((a, i) => Math.ceil((hi[i]-a)/h)+1), [nx, ny, nz] = n, V = new Float32Array(nx*ny*nz), B = 5;
  const id = (i, j, k) => i + nx*(j + ny*k), g = (x, y, z) => max(f(x, y, z), floor-y);
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) { // on saute les blocs loin de la surface
    const c = g(lo[0]+(i+B/2)*h, lo[1]+(j+B/2)*h, lo[2]+(k+B/2)*h), loin = abs(c) > B*h*1.9;
    for (let c2 = k; c2 < min(nz, k+B); c2++) for (let b = j; b < min(ny, j+B); b++) for (let a = i; a < min(nx, i+B); a++) V[id(a, b, c2)] = loin ? c : g(lo[0]+a*h, lo[1]+b*h, lo[2]+c2*h);
  }
  const at = new Int32Array(nx*ny*nz).fill(-1), P = [], I = [];
  for (let k = 0; k < nz-1; k++) for (let j = 0; j < ny-1; j++) for (let i = 0; i < nx-1; i++) {
    const s0 = V[id(i, j, k)] < 0; if (s0 === V[id(i+1, j, k)] < 0 && s0 === V[id(i, j+1, k)] < 0 && s0 === V[id(i, j, k+1)] < 0 && s0 === V[id(i+1, j+1, k)] < 0 && s0 === V[id(i+1, j, k+1)] < 0 && s0 === V[id(i, j+1, k+1)] < 0 && s0 === V[id(i+1, j+1, k+1)] < 0) continue;
    let c = 0, x = 0, y = 0, z = 0; const v = (a, b, d) => V[id(i+a, j+b, k+d)];
    const e = (a, b) => { const p = v(...a), q = v(...b); if ((p < 0) !== (q < 0)) { const t = p/(p-q); x += a[0]+(b[0]-a[0])*t; y += a[1]+(b[1]-a[1])*t; z += a[2]+(b[2]-a[2])*t; c++; } };
    for (const a of [0, 1]) for (const b of [0, 1]) { e([0, a, b], [1, a, b]); e([a, 0, b], [a, 1, b]); e([a, b, 0], [a, b, 1]); }
    if (c) { at[id(i, j, k)] = P.length/3; P.push(lo[0]+(i+x/c)*h, lo[1]+(j+y/c)*h, lo[2]+(k+z/c)*h); }
  }
  const quad = (a, b, c, d, flip) => flip ? I.push(a, c, b, a, d, c) : I.push(a, b, c, a, c, d);
  for (let k = 1; k < nz-1; k++) for (let j = 1; j < ny-1; j++) for (let i = 1; i < nx-1; i++) {
    const o = V[id(i, j, k)] < 0;
    if (o !== V[id(i+1, j, k)] < 0) quad(at[id(i, j-1, k-1)], at[id(i, j, k-1)], at[id(i, j, k)], at[id(i, j-1, k)], !o);
    if (o !== V[id(i, j+1, k)] < 0) quad(at[id(i-1, j, k-1)], at[id(i-1, j, k)], at[id(i, j, k)], at[id(i, j, k-1)], !o);
    if (o !== V[id(i, j, k+1)] < 0) quad(at[id(i-1, j-1, k)], at[id(i, j-1, k)], at[id(i, j, k)], at[id(i-1, j, k)], !o);
  }
  for (let t = 0; t < 2; t++) for (let i = 0; i < P.length; i += 3) { // recale chaque sommet sur la surface exacte : supprime les marches d'escalier
    const [x, y, z] = [P[i], P[i+1], P[i+2]], e = h*.4, d = f(x, y, z), v = [f(x+e, y, z)-f(x-e, y, z), f(x, y+e, z)-f(x, y-e, z), f(x, y, z+e)-f(x, y, z-e)], l = hypot(...v) || 1, m = clamp(d*2*e/l, -h*.45, h*.45); if (y > floor+h) v.forEach((q, j) => P[i+j] -= m*q/l);
  }
  const N = new Float32Array(P.length); // normales lues dans la forme : le détail survit à la simplification
  for (let i = 0; i < P.length; i += 3) { const [x, y, z] = [P[i], P[i+1], P[i+2]], e = h*.6, v = [forme(x+e, y, z)-forme(x-e, y, z), forme(x, y+e, z)-forme(x, y-e, z), forme(x, y, z+e)-forme(x, y, z-e)], l = hypot(...v) || 1; v.forEach((q, j) => N[i+j] = q/l); }
  let idx = new Uint32Array(I), pos = new Float32Array(P), nor = N;
  if (cible && idx.length > cible*3) [idx] = MeshoptSimplifier.simplifyWithAttributes(idx, pos, 3, nor, 3, [.35, .35, .35], null, cible*3, .02, []);
  const [remap, nv] = MeshoptSimplifier.compactMesh(idx), p2 = new Float32Array(nv*3), n2 = new Float32Array(nv*3);
  for (let i = 0; i < remap.length; i++) if (remap[i] !== 0xffffffff) for (let j = 0; j < 3; j++) { p2[remap[i]*3+j] = pos[i*3+j]; n2[remap[i]*3+j] = nor[i*3+j]; }
  const A = new Uint8Array(nv); // occlusion ambiante lue dans la forme elle-même
  for (let i = 0; i < nv; i++) {
    const [x, y, z] = p2.subarray(i*3, i*3+3), q = n2.subarray(i*3, i*3+3);
    let o = 0; for (let s = 1; s <= 6; s++) { const d = s*.13; o += max(0, d - forme(x+q[0]*d, y+q[1]*d, z+q[2]*d)) / 2**(s*.5); }
    A[i] = Math.round(255*clamp(1 - 1.1*o, .05, 1));
  }
  return { P: p2, I: idx, N: n2, A };
}
// Format : nv, ni, positions int16, normales octaédriques int8, occlusion uint8, indices uint16
function save(name, { P, I, N, A }) {
  const nv = P.length/3; if (nv > 65535) throw new Error('trop de sommets : ' + nv);
  const buf = Buffer.alloc(8 + nv*9 + (nv&1) + I.length*2); buf.writeUInt32LE(nv, 0); buf.writeUInt32LE(I.length, 4);
  P.forEach((v, i) => buf.writeInt16LE(Math.round(v*2500), 8+i*2));
  for (let i = 0; i < nv; i++) { let [x, y, z] = N.subarray(i*3, i*3+3); const l = abs(x)+abs(y)+abs(z) || 1; x /= l; y /= l; if (z < 0) [x, y] = [(1-abs(y))*(x < 0 ? -1 : 1), (1-abs(x))*(y < 0 ? -1 : 1)]; buf.writeInt8(Math.round(x*127), 8+nv*6+i*2); buf.writeInt8(Math.round(y*127), 9+nv*6+i*2); buf.writeUInt8(A[i], 8+nv*8+i); }
  I.forEach((v, i) => buf.writeUInt16LE(v, 8+nv*9+(nv&1)+i*2));
  fs.writeFileSync(new URL(`../public/models/${name}.json`, import.meta.url), JSON.stringify({ forme: buf.toString('base64') })); console.log(name, nv, 'sommets', I.length/3, 'triangles', (buf.length/1024|0)+' Ko');
}
await MeshoptSimplifier.ready;
// node tools/sculpt.mjs [finesse] [nom] : .045 pour le site, .09 pour un essai rapide.
// Les visages et la tête du cheval sont maillés plus finement que le reste.
const dans = ([lo, hi]) => (x, y, z) => max(lo[0]-x, x-hi[0], lo[1]-y, y-hi[1], lo[2]-z, z-hi[2]);
const H = +(process.argv[2] || .045), seul = process.argv[3], K = [
  ['amazone', amazone, [-2.1, -.4, -2.8], [2.1, 9.95, 2.5], H, 44000, [[[-.75, 8.28, -.8], [.75, 9.95, .95], H*.5, 13000]]],
  ['guera', guera, [-6.7, -.4, -1.9], [6.4, 9.2, 1.9], H, 48000, [[[1.3, 7.98, -.75], [3.0, 9.2, .75], H*.52, 9000], [[3.95, 6.45, -.75], [6.4, 9.1, .75], H*.8, 6500]]],
  ['pecheur', pecheur, [-2.8, -.3, -1.6], [2.5, 9.1, 1.6], .16, 0, []],
  ['captif', captif, [-1.9, -.3, -1.4], [1.9, 9.8, 1.8], .16, 0, []],
];
const joindre = (M) => { const nv = M.reduce((a, m) => a+m.P.length/3, 0), P = new Float32Array(nv*3), N = new Float32Array(nv*3), A = new Uint8Array(nv), I = []; let o = 0; for (const m of M) { P.set(m.P, o*3); N.set(m.N, o*3); A.set(m.A, o); for (const i of m.I) I.push(i+o); o += m.P.length/3; } return { P, N, A, I }; };
if (process.argv[1] === fileURLToPath(import.meta.url)) for (const [n, f, lo, hi, h, c, fins] of K) if (!seul || seul === n) {
  const B = fins.map(dans), gros = B.length ? (x, y, z) => { let d = f(x, y, z); for (const b of B) d = max(d, -b(x, y, z)-.05); return d; } : f;
  save(n, joindre([mesh(gros, lo, hi, h, 0, c, f), ...fins.map(([a, b, k, q], i) => mesh((x, y, z) => max(f(x, y, z), B[i](x, y, z)-.004), a.map(v => v-.05), b.map(v => v+.05), k, 0, q, f))]));
}
export { mesh, visage, K };
