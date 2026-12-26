// A föld színe és a fű: egy kis adatkép (út, víz, foglalt hely távolsága, magasság) mondja meg, hol mi van; a fűcsomók távolabb ritkulnak és szélesednek.
import * as THREE from 'three';
import { U, NOISE, reseed, rnd } from './craft.js';

export const MAP = { x0: -27, z0: -14, w: 217, h: 113, s: 4 };
export const mapTex = () => { const t = new THREE.DataTexture(new Uint16Array(MAP.w * MAP.h * 4), MAP.w, MAP.h, THREE.RGBAFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
export const X = { uEye: { value: new THREE.Vector3() }, uG: { value: new THREE.Vector4(4.6, 1.35, 0.45, 1) }, uMap: { value: null } };
export const LAND_GLSL = `uniform sampler2D uMap; uniform vec3 uGrassA,uGrassB;
float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
vec4 land(vec2 p){ return textureLod(uMap,((p-vec2(${MAP.x0}.,${MAP.z0}.))*${MAP.s}.+.5)/vec2(${MAP.w}.,${MAP.h}.),0.); }
vec3 turf(vec2 p){ p+=40.; float a=vn(p*.9)*.6+vn(p*2.1+5.)*.4, b=vn(p*1.3+20.)*.65+vn(p*3.1+9.)*.35; return mix(mix(uGrassB,uGrassA,.62),uGrassA,smoothstep(.25,.75,a))*mix(1.,.94,smoothstep(.45,.8,b)); }
float dirtOf(vec2 p, vec4 l){ return smoothstep(.13,-.10,l.r+(vn(p*2.3+40.)-.5)*.22+(vn(p*9.+70.)-.5)*.10); }
float wornOf(vec2 p, vec4 l){ return smoothstep(.05,-.22,l.b+(vn(p*3.+90.)-.5)*.34+(vn(p*11.+30.)-.5)*.12); }
`;
export function groundMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95 }); m.customProgramCacheKey = () => 'fold';
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U, X); s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW=position;');
    s.fragmentShader = 'uniform float uSnow,uWet,uTime,uBloom; varying vec3 vW; float glint;\n' + NOISE + LAND_GLSL + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec4 L=land(vW.xz); float px=length(fwidth(vW)), nr=smoothstep(.03,.004,px), g1=n3(vW*38.), g2=n3(vW*110.), big=vn(vW.xz*1.7+60.), slope=1.-normalize(cross(dFdx(vW),dFdy(vW))).y; slope=1.-abs(1.-slope);
      float road=dirtOf(vW.xz,L), worn=wornOf(vW.xz,L)*.8, wob=(vn(vW.xz*6.+15.)-.5)*.14, wet=smoothstep(.34,.12,L.g+wob), bed=smoothstep(.05,-.45,L.g), grassy=(1.-road)*(1.-worn)*(1.-wet);
      vec3 gr=turf(vW.xz)*mix(1.,mix(.62,.90,smoothstep(5.,26.,length(vViewPosition))),grassy);
      vec3 dirt=mix(vec3(.300,.190,.085),vec3(.470,.325,.160),big); float rut=smoothstep(.11,.0,abs(abs(vW.z-1.5+(vn(vW.xz*1.1)-.5)*.1)-.2)-.05)*step(1.8,vW.x)*step(vW.x,14.); dirt*=1.-.22*rut; dirt=mix(dirt,turf(vW.xz)*.8,smoothstep(.1,.0,abs(vW.z-1.5))*step(1.8,vW.x)*step(vW.x,14.)*smoothstep(.35,.6,big)*.6);
      float peb=smoothstep(.80,.86,vn(vW.xz*26.)*.75+vn(vW.xz*3.)*.25)*road; dirt=mix(dirt,vec3(.33,.28,.21),peb*.5);
      gr=mix(gr,vec3(.31,.28,.22)*(.8+.5*g1),smoothstep(.34,.52,slope+(g1-.5)*.2)*.75);
      gr=mix(gr,dirt*mix(vec3(.74,.80,.62),vec3(1.),big),worn); gr=mix(gr,dirt,road); gr=mix(gr,vec3(.205,.144,.069),wet); gr=mix(gr,mix(vec3(.275,.223,.117),vec3(.12,.12,.07),smoothstep(-.4,-1.,L.g)),bed);
      diffuseColor.rgb=gr*mix(1.,.72+.34*g1+.26*g2,nr)*(1.-.26*uWet);
      float cov=clamp(1.-road*(.35+.45*big)-wet*.35+(vn(vW.xz*.6+9.)-.5)*.5,0.,1.); float sn=smoothstep(.12,.5,cov+(g1-.5)*.2)*uSnow; diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.60,.68,.82),vec3(.80,.83,.88),smoothstep(.25,.75,vn(vW.xz*.9)))*(.94+.1*g1),sn);
      vec2 gc=floor(vW.xz*80.); glint=step(.992,h2(gc+floor(uTime*1.3+h2(gc)*9.)))*smoothstep(.45,.2,length(fract(vW.xz*80.)-.5))*sn*smoothstep(.016,.006,px);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.95,.55,max(wet*(1.-uSnow),uWet*road*.6));')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n { float h=(g1*.6+g2*.4)*(1.+road*.6)+peb*.7; vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition),a=cross(dy,normal),b=cross(normal,dx); float d=dot(dx,a); normal=normalize((abs(d)+1e-9)*normal-.006*nr*(1.-.6*sn)*sign(d)*(dFdx(h)*a+dFdy(h)*b)); }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=vec3(.9,.95,1.)*glint*1.3;'); };
  return m;
}

const TT = 2.8, DENS = 2400, GN = Math.round(TT * TT * DENS), T2 = Math.PI * 2;
let shared; const tuft = () => {
  if (shared) return shared; const p = [], n = [], hg = [];
  for (let i = 0; i < 4; i++) { const a = i * 1.7 + 0.4, r = 0.013, x = Math.cos(a) * r, z = Math.sin(a) * r, w = 0.0062, lx = Math.cos(a * 2.1) * 0.028, lz = Math.sin(a * 2.1) * 0.028, h = 0.062 + (i % 3) * 0.014, sx = -Math.sin(a) * w, sz = Math.cos(a) * w; p.push(x - sx, 0, z - sz, x + sx, 0, z + sz, x + lx, h, z + lz); n.push(0, 1, 0, 0, 1, 0, lx * 5, 1, lz * 5); hg.push(0, 0, 1); }
  const I = new Float32Array(GN * 4); reseed(5); for (let i = 0; i < GN; i++) I.set([rnd() * TT, rnd() * TT, rnd() * T2, 0.55 + rnd() * 0.5], i * 4);
  const m = new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide }); m.customProgramCacheKey = () => 'fu'; m.onBeforeCompile = s => { Object.assign(s.uniforms, U, X);
    s.vertexShader = `#define NN ${GN.toFixed(1)}\nuniform float uTime,uWind,uSnow,uBloom; uniform vec3 uEye; uniform vec4 uG; attribute vec4 aI; attribute float aH; varying vec3 vC; varying float vS;\n` + LAND_GLSL + s.vertexShader.replace('#include <begin_vertex>', `
      vec2 wp=aI.xy+modelMatrix[3].xz; float dist=distance(uEye,vec3(wp.x,0.,wp.y)), k=min(uG.w,pow(uG.x/max(dist,.01),uG.y)), wide=min(6.,pow(uG.w/k,uG.z)), rank=(float(gl_InstanceID)+.5)/NN, keep=smoothstep(k,k*.78,rank);
      vec4 L=land(wp); float r1=h2(aI.xy*97.3), r2=fract(r1*57.3), r3=fract(r1*913.7), dirt=dirtOf(wp,L), den=(1.-smoothstep(.12,.62,dirt))*(1.-.96*smoothstep(.1,.7,wornOf(wp,L)))*smoothstep(-1.,-.3,L.b)*smoothstep(.20,.36,L.g+(vn(wp*6.+15.)-.5)*.1), on=step(r1,den*1.02-.01)*keep, lush=.75+.6*smoothstep(.45,.8,vn(wp*3.1+7.))+.35*smoothstep(.7,.32,L.g);
      float ca=cos(aI.z), sa=sin(aI.z), sc=aI.w*on*lush; vec3 transformed=vec3((position.x*ca-position.z*sa)*sc*wide, position.y*sc*(.85+.55*r2)*(1.+(wide-1.)*.10)*(1.-.5*uSnow), (position.x*sa+position.z*ca)*sc*wide);
      float fl=step(.9945,r3)*uBloom*step(wide,1.6)*step(.45,vn(wp*.7+3.))*(1.-uSnow); transformed.xz*=1.+fl*aH*.9; transformed.y*=1.+fl*.1;
      transformed.x+=aH*(sin(uTime*1.1+wp.x*1.1+wp.y*.7)+.5*sin(uTime*2.3+wp.x*2.9))*(.003+.006*uWind)*on; transformed.y+=L.a-.006; transformed.xz+=aI.xy;
      vC=turf(wp)*(.88+.3*r2); if(fract(r1*97.)<.08) vC=mix(vC,vec3(.46,.38,.11),.6); vC*=mix(.58+.22*smoothstep(8.,40.,dist),1.28-.16*smoothstep(8.,40.,dist),aH); vC=mix(vC,fract(r3*771.)>.45?vec3(.95,.92,.84):vec3(.92,.66,.08),fl*step(.5,aH)); vS=aH;`);
    s.fragmentShader = 'uniform float uSnow,uWet; varying vec3 vC; varying float vS;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb=mix(vC*(1.-.2*uWet),vec3(.74,.79,.87),uSnow*(.35+.6*vS));').replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;'); };
  return shared = { inst: new THREE.InstancedBufferAttribute(I, 4), a: { position: new THREE.Float32BufferAttribute(p, 3), normal: new THREE.Float32BufferAttribute(n, 3), aH: new THREE.Float32BufferAttribute(hg, 1) }, m };
};
export class Turf {
  constructor(scene) { this.scene = scene; this.t = []; this.ball = new THREE.Sphere(); }
  area(x0, x1, z0, z1, on = () => true) { const K = tuft(); for (let z = z0; z < z1 - 0.01; z += TT) for (let x = x0; x < x1 - 0.01; x += TT) { const g = new THREE.InstancedBufferGeometry(); for (const k in K.a) g.setAttribute(k, K.a[k]); g.setAttribute('aI', K.inst); g.instanceCount = 0; const m = new THREE.Mesh(g, K.m); m.position.set(x, 0, z); m.receiveShadow = true; m.frustumCulled = false; this.scene.add(m); this.t.push({ m, g, on, c: new THREE.Vector3(x + TT / 2, 0.4, z + TT / 2) }); } }
  update(eye, fr, q) { X.uEye.value.copy(eye); X.uG.value.fromArray(q); for (const t of this.t) { this.ball.center.copy(t.c); this.ball.radius = TT * 0.9; const on = t.m.visible = t.on() && fr.intersectsSphere(this.ball); if (on) { const d = Math.max(0.01, Math.hypot(eye.x - t.c.x, eye.y, eye.z - t.c.z) - TT * 0.76); t.g.instanceCount = Math.ceil(GN * Math.min(q[3], (q[0] / d) ** q[1])); } } }
}
// a makett vágott szélén látszó földrétegek; aY: mélység a felszínhez igazítva
export const earthMaterial = () => { const m = new THREE.MeshStandardMaterial({ roughness: 1 }); m.customProgramCacheKey = () => 'retegek'; m.onBeforeCompile = s => { s.vertexShader = 'attribute float aY; varying float vY; varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW=position; vY=aY;'); s.fragmentShader = 'varying float vY; varying vec3 vW;\n' + NOISE + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  vec3 q=vW; float u=q.x+q.z*1.3, y=vY+(n3(vec3(u*.6,0.,2.))-.5)*.34+(n3(vec3(u*4.,q.y*3.,5.))-.5)*.07, gr=n3(q*46.)*.55+n3(q*120.)*.45; vec3 c=mix(vec3(.085,.05,.028),vec3(.17,.095,.05),smoothstep(-.2,-.28,y)); c=mix(c,vec3(.40,.25,.12),smoothstep(-.62,-.68,y)); c=mix(c,vec3(.29,.235,.18),smoothstep(-1.02,-1.07,y)); c=mix(c,vec3(.44,.31,.165),smoothstep(-1.26,-1.31,y)); c=mix(c,vec3(.24,.205,.17),smoothstep(-1.75,-1.82,y)); c*=.9+.2*n3(vec3(u*2.,q.y*26.,1.));
  float st=smoothstep(.70,.78,n3(vec3(u*11.,q.y*14.,3.)))*step(y,-.35); c=mix(c,vec3(.38,.35,.30),st*.8); diffuseColor.rgb=c*(.62+.72*gr);`); }; return m; };
export const tableMaterial = bg => { const m = new THREE.MeshStandardMaterial({ color: '#b99b78', roughness: 0.62 }); m.onBeforeCompile = s => { s.uniforms.uBg = bg; s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW=position;'); s.fragmentShader = 'uniform vec3 uBg; varying vec3 vW;\n' + NOISE + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n float pk=floor(vW.y/4.6), fp=fract(vW.y/4.6), sm=smoothstep(.0,.012,fp)*smoothstep(1.,.988,fp); vec3 l=vec3(vW.x+pk*7.3,vW.y,pk*3.); diffuseColor.rgb*=(.80+.18*n3(vec3(l.x*.2,l.y*5.,l.z))+.14*n3(vec3(l.x*.45,l.y*19.,l.z))+.12*h31(vec3(pk,2.,3.)))*mix(.55,1.,sm);').replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.rgb=mix(gl_FragColor.rgb,uBg,smoothstep(36.,104.,length(vW.xy)));'); }; return m; };
