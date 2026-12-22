import * as THREE from 'three';
import { U, rand, GLSL_NOISE, GLSL_FOG } from './common.js';

const END = `
#include <tonemapping_fragment>
#include <colorspace_fragment>`;
export const SHORE = -19;

export function createEnvironment(q) {
  const group = new THREE.Group();

  // --- ciel voilé, étoiles et lune pleine ---
  const sky = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 24), new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: /* glsl */ `varying vec3 vD;uniform vec3 uFog,uMoonDir,uMoonCol;uniform float uNight,uTime,uGust;${GLSL_NOISE}
      void main(){vec3 d=normalize(vD);float h=max(d.y,0.);
      vec3 top=mix(vec3(.022,.011,.024),vec3(.005,.004,.012),uNight),mid=mix(vec3(.105,.036,.030),vec3(.026,.012,.020),uNight);
      vec3 c=mix(uFog,mid,smoothstep(0.,.26,h));c=mix(c,top,smoothstep(.12,.62,h));
      // nappes de poussière
      float n=fbm(vec3(d.x*3.+uTime*.012,d.y*9.,d.z*3.));
      float az=dot(normalize(d.xz),normalize(uMoonDir.xz))*.5+.5;c*=mix(.42,1.25,pow(az,5.));c*=.78+.44*n;c+=uFog*.35*smoothstep(.52,.85,n)*exp(-h*5.);
      float a=acos(clamp(dot(d,uMoonDir),-1.,1.));
      float R=.1;float disc=smoothstep(R,R-.0035,a);
      vec2 mu=vec2(dot(d,normalize(cross(uMoonDir,vec3(0,1,0)))),d.y-uMoonDir.y)/R;
      float seas=smoothstep(.36,.7,fbm(vec3(mu*1.5+3.,1.)))*.38;
      float limb=mix(.72,1.,sqrt(max(0.,1.-dot(mu,mu))));
      c+=uMoonCol*vec3(1.,.72,.5)*(exp(-a*a*60.)*.20+exp(-a*a*9.)*.075);
      vec3 mc=uMoonCol*mix(vec3(1.,.60,.36),vec3(1.),smoothstep(-1.1,.7,mu.y+n*.5-.2))*(.92-seas)*limb*mix(.62,1.,smoothstep(.75,.35,n));c=mix(c,mc,disc*.93);
      vec3 g=d*190.;vec3 id=floor(g);float s=h31(id);float st=step(.9972,s)*smoothstep(.45,.0,length(fract(g)-.5));
      c+=vec3(1.,.86,.7)*st*smoothstep(.16,.6,h)*uNight*(.45+.4*sin(uTime*1.5+s*900.))*(1.-disc);
      gl_FragColor=vec4(c,1.);${END}}`,
  }));
  sky.renderOrder = -10; sky.frustumCulled = false; group.add(sky);

  // --- sable ---
  const sg = new THREE.PlaneGeometry(260, 120, q.sand, Math.round(q.sand * 0.6)).rotateX(-Math.PI / 2).translate(0, 0, 40 + SHORE), sp = sg.attributes.position;
  for (let i = 0; i < sp.count; i++) { const x = sp.getX(i), z = sp.getZ(i), r = Math.min(Math.hypot(x, z), Math.hypot((x + 38) * 0.8, (z + 2) * 0.7) + 1), away = Math.min(1, Math.max(0, (r - 6) / 14)), sea = Math.min(1, Math.max(0, (z - SHORE) / 8)); sp.setY(i, (Math.sin(x * 0.21 + z * 0.13) * 0.35 + Math.sin(x * 0.07 - z * 0.24) * 0.4) * away * sea - (1 - sea) * 0.5 - 0.02); }
  sg.computeVertexNormals();
  const sand = new THREE.Mesh(sg, new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: 'varying vec3 vW,vN;varying float vD;void main(){vW=position;vN=normal;vec4 m=viewMatrix*vec4(position,1.);vD=-m.z;gl_Position=projectionMatrix*m;}',
    fragmentShader: /* glsl */ `varying vec3 vW,vN;varying float vD;uniform vec3 uMoonDir,uMoonCol,uSkyCol,uGroundCol;uniform float uLights,uGrow,uNight,uTime,uGust;${GLSL_NOISE}${GLSL_FOG}
      void main(){vec2 p=vW.xz;float w=fbm(vec3(p*.35,2.));
      float r1=sin((p.x*.55+p.y*2.6+w*5.)*2.2),fade=exp(-vD*.045);
      vec3 n=normalize(vN+vec3(.10,0.,.22)*cos((p.x*.55+p.y*2.6+w*5.)*2.2)*fade*.8+vec3(n3(vec3(p*9.,1.))-.5,0.,n3(vec3(p*9.,5.))-.5)*.35*fade);
      vec3 c=mix(vec3(.36,.175,.085),vec3(.50,.27,.14),w)*(.92+.08*r1*fade);
      c*=.9+.2*h31(vec3(floor(p*46.),3.))*fade;
      float wet=smoothstep(${(SHORE + 4.5).toFixed(1)},${(SHORE + 0.5).toFixed(1)},vW.z+sin(p.x*.35+uTime*.35)*.8);c*=mix(1.,.42,wet);
      float L=length(p);
      vec3 l=mix(uGroundCol,uSkyCol,n.y*.5+.5)*.95+uMoonCol*max(0.,dot(n,normalize(uMoonDir+vec3(0,.35,0))))*.55;
      float pool=uLights*smoothstep(.6,5.,uGrow);
      l+=vec3(1.,.56,.24)*pool*(1.5*exp(-L*L*.045)+.35*exp(-L*.17))*max(.2,dot(n,normalize(vec3(-p.x,3.2,-p.y))));
      l*=1.-.62*exp(-L*L*.32)-.25*exp(-L*L*.07);
      vec3 v=normalize(cameraPosition-vW);float sp=pow(max(0.,dot(reflect(-v,vec3(0,1,0)),uMoonDir)),28.)*wet;
      vec3 col=c*l+uMoonCol*sp*.55;
      // la poussière court au ras du sol
      float run=smoothstep(.52,.8,fbm(vec3(p.x*.22-uTime*(.5+uGust*3.),p.y*.7,uTime*.15)));col+=uFog*run*(.10+.55*uGust);
      gl_FragColor=vec4(haze(col,vD),1.);${END}}`,
  })); group.add(sand);

  // --- mer ---
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(900, 400, 1, 1).rotateX(-Math.PI / 2).translate(0, -0.16, SHORE - 200), new THREE.ShaderMaterial({
    uniforms: U, transparent: true,
    vertexShader: 'varying vec3 vW;varying float vD;void main(){vW=position;vec4 m=viewMatrix*vec4(position,1.);vD=-m.z;gl_Position=projectionMatrix*m;}',
    fragmentShader: /* glsl */ `varying vec3 vW;varying float vD;uniform vec3 uMoonDir,uMoonCol,uSkyCol;uniform float uTime,uNight;${GLSL_NOISE}${GLSL_FOG}
      void main(){vec2 p=vW.xz;float t=uTime;float k=exp(-vD*.012);
      float a=n3(vec3(p.x*.35,p.y*1.1+t*.55,t*.25)),b=n3(vec3(p.x*1.3-t*.2,p.y*3.4+t*.7,t*.4));
      vec3 n=normalize(vec3((a-.5)*.5+(b-.5)*.35,1.,(a-.5)*.9+(b-.5)*.8)*vec3(.8,1.,.8));
      vec3 v=normalize(cameraPosition-vW),r=reflect(-v,n);
      float f=.05+.95*pow(1.-max(0.,dot(n,v)),4.);
      vec3 deep=mix(vec3(.05,.05,.052),vec3(.008,.014,.022),uNight);
      vec3 col=mix(deep,mix(uFog,uSkyCol,.35)*.62,clamp(f,0.,1.)*.75);
      vec2 md=normalize(uMoonDir.xz),d=normalize(p-cameraPosition.xz);float az=1.-dot(md,d);
      float path=exp(-az*190.)*.9+exp(-az*24.)*.16;
      float gl=smoothstep(.55,.86,b*.62+a*.42);
      col+=uMoonCol*path*(gl*1.25+.05);
      float edge=${SHORE.toFixed(1)}-vW.z;
      float wave=sin(p.x*.33+t*.35)*.8+(n3(vec3(p.x*.5,t*.3,1.))-.5)*1.6;
      float foam=0.;for(int i=0;i<3;i++){float fi=float(i);float ph=fract(t*.055+fi*.333);float z=mix(13.,-1.,ph)+wave*(.6+fi*.2);
        foam+=smoothstep(.55,.0,abs(edge-z))*smoothstep(0.,.25,ph)*(.4+.8*n3(vec3(p.x*3.2,edge*3.,fi+t*.3)));}
      col+=vec3(.75,.6,.48)*foam*.42*(1.-.45*uNight);
      float al=smoothstep(-.3+wave*.5,1.6+wave*.5,edge);
      float maz=dot(d,md)*.5+.5;float hz=1.-exp(-pow(vD*uFogD*1.7,1.5));float a2=2.*(1.-dot(d,md))+uMoonDir.y*uMoonDir.y;
      vec3 hc=uFog*mix(.42,1.25,pow(maz,5.))*.98+uMoonCol*vec3(1.,.72,.5)*(exp(-a2*60.)*.20+exp(-a2*9.)*.075);col=mix(col,hc,hz);
      gl_FragColor=vec4(col,max(al,clamp(foam,0.,1.)*step(-1.5,edge)));${END}}`,
  })); group.add(sea);

  // --- harmattan : grains et voiles ---
  const N = q.dust, dp = new Float32Array(N * 3), ds = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) { dp[i * 3] = rand(); dp[i * 3 + 1] = Math.pow(rand(), 1.5); dp[i * 3 + 2] = rand(); ds[i * 2] = rand(); ds[i * 2 + 1] = rand(); }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); dg.setAttribute('aS', new THREE.BufferAttribute(ds, 2));
  const dust = new THREE.Points(dg, new THREE.ShaderMaterial({
    uniforms: { ...U, uPx: { value: 1 }, uDrift: { value: 0 }, uC: { value: new THREE.Vector3() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `attribute vec2 aS;uniform float uTime,uPx,uGust,uDrift,uLights,uGrow;uniform vec3 uC;varying float vA;varying vec3 vC;
      void main(){vec3 B=vec3(34.,15.,30.);vec3 p=position*B;
      p.x+=uDrift*(1.+aS.x*1.6);p.z+=uDrift*.22;p.y+=sin(uTime*.5+aS.x*40.+p.x*.3)*.5+sin(uDrift*.6+aS.y*20.)*.4;
      p.x=mod(p.x-uC.x+B.x*.5,B.x)-B.x*.5+uC.x;p.z=mod(p.z-uC.z+B.z*.5,B.z)-B.z*.5+uC.z;p.y=mod(p.y,B.y);
      vec4 m=viewMatrix*vec4(p,1.);float d=-m.z;gl_Position=projectionMatrix*m;
      float s=mix(.012,.040,aS.y*aS.y*aS.y*aS.y)*(1.+uGust*.7);gl_PointSize=min(uPx*s/max(d,.1),uPx*.012);
      float edge=smoothstep(.5,.4,abs(p.x-uC.x)/B.x)*smoothstep(.5,.4,abs(p.z-uC.z)/B.z);
      float near=exp(-dot(p.xz,p.xz)*.03)*uLights*smoothstep(-.5,2.,uGrow-p.y+3.);
      vA=edge*smoothstep(.6,2.5,d)*(.30+.7*near+.6*uGust)*(.55+.45*sin(uTime*(1.+aS.x*2.)+aS.x*50.));
      vC=mix(vec3(1.,.50,.17),vec3(1.,.70,.34),aS.x);}`,
    fragmentShader: `varying float vA;varying vec3 vC;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vC*vA*pow(max(0.,1.-d),1.6),1.);
      #include <colorspace_fragment>
      }`,
  })); dust.frustumCulled = false; group.add(dust);

  const veils = [];
  const vm = (o) => new THREE.ShaderMaterial({
    uniforms: { ...U, uO: { value: o }, uK: { value: 0.2 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vU;varying float vD;void main(){vU=uv;vec4 m=modelViewMatrix*vec4(position,1.);vD=-m.z;gl_Position=projectionMatrix*m;}',
    fragmentShader: /* glsl */ `varying vec2 vU;varying float vD;uniform float uTime,uGust,uO,uK,uNight;uniform vec3 uFog;${GLSL_NOISE}
      void main(){vec2 u=vU;float n=fbm(vec3(u.x*7.-uTime*(.06+uGust*.5)+uO,u.y*3.4+uO,uTime*.05+uO));
      float a=smoothstep(.38,.85,n)*smoothstep(0.,.2,u.y)*smoothstep(1.,.35,u.y)*smoothstep(0.,.18,u.x)*smoothstep(1.,.82,u.x);
      gl_FragColor=vec4(uFog*1.25+vec3(.10,.045,.01),a*(uK+uGust*.55)*smoothstep(1.,6.,vD));${END}}`,
  });
  for (const [z, w, h, k, y] of [[-12, 90, 13, 0.42, 5], [-5.5, 60, 9, 0.3, 3.8], [6, 40, 6, 0.14, 2.2]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), vm(z)); m.material.uniforms.uK.value = k; m.position.set(0, y, z); m.renderOrder = 5; veils.push(m); group.add(m); }

  return { group, sky, dust, sea, sand, veils };
}
