// Utófeldolgozás: a makett-hatás lelke. Simított árnyalás a zugokban, tiszta mélységélesség, halvány ragyogás, keretezés.
import * as THREE from 'three';
const VS = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }';
const LIN = 'uniform sampler2D tD; uniform float uN,uF; float lin(vec2 u){ float d=texture2D(tD,u).x; return uN*uF/(uF-d*(uF-uN)); }';
const COC = 'uniform float uFocus,uAper; float coc(float z){ float d=z-uFocus, s=uFocus*.10; return clamp(sign(d)*max(0.,abs(d)-s)/z*uAper*.72,-1.,1.); }';
// a hibás (végtelen, nem szám) képpontokat a szomszédaiból pótolja
const SH = 'uniform sampler2D tC,tA; bool bad(vec3 c){ uvec3 b=floatBitsToUint(c)&uvec3(0x7f800000u); return any(equal(b,uvec3(0x7f800000u)))||c.x+c.y+c.z<1e-5; } vec3 clean(vec2 p){ vec3 c=texture2D(tC,p).rgb; if(!bad(c)) return min(c,vec3(9.)); vec2 e=1./vec2(textureSize(tC,0)); for(int i=0;i<8;i++){ float a=float(i)*2.3562; vec3 k=texture2D(tC,p+e*(i<4?1.5:3.)*vec2(cos(a),sin(a))).rgb; if(!bad(k)) return min(k,vec3(9.)); } return vec3(.02); } vec3 shade(vec2 p){ return clean(p)*mix(vec3(.20,.15,.13),vec3(1.),texture2D(tA,p).r); }';
const fl = v => v.toFixed(1);

export class Post {
  constructor(r, q) {
    this.r = r; this.q = q; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.quad);
    const u = this.u = { tC: { value: null }, tD: { value: null }, tA: { value: null }, tB: { value: null }, tG: { value: null }, uN: { value: 1 }, uF: { value: 400 }, uTan: { value: new THREE.Vector2() }, uPx: { value: new THREE.Vector2() }, uGx: { value: new THREE.Vector2() }, uDir: { value: new THREE.Vector2() }, uFocus: { value: 30 }, uAper: { value: 1.4 }, uR: { value: 8 }, uNight: { value: 0 }, uDusk: { value: 0 }, uSat: { value: 1.1 }, uWarm: { value: 0 }, uFade: { value: 0 }, uBars: { value: 0 }, uAsp: { value: 1 } };
    this.mk = (f, o = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 v;\n' + f, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, ...o });
    this.mBl = this.mk(LIN + `uniform sampler2D tA; uniform vec2 uPx,uDir; void main(){ float z=lin(v), s=0., w=0.; for(int i=-4;i<=4;i++){ vec2 p=v+uDir*uPx*float(i); float g=exp(-float(i*i)/9.)*max(.0001,1.-abs(lin(p)-z)/(z*.012)); s+=texture2D(tA,p).r*max(g,0.); w+=max(g,0.); } gl_FragColor=vec4(s/w); }`);
    this.mPre = this.mk(LIN + COC + SH + 'void main(){ gl_FragColor=vec4(min(shade(v),vec3(5.)),coc(lin(v))); }');
    this.mTent = this.mk('uniform sampler2D tB; uniform vec2 uPx; void main(){ vec4 c=texture2D(tB,v); vec4 s=c; float k=clamp(c.a*3.,0.,1.)*1.1; for(int i=0;i<8;i++){ float a=float(i)*.7854; s+=texture2D(tB,v+vec2(cos(a),sin(a))*uPx*k*1.2); } gl_FragColor=vec4(s.rgb/9.,c.a); }');
    this.mBri = this.mk('uniform sampler2D tB; void main(){ vec3 c=texture2D(tB,v).rgb; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(1.3,2.8,l),1.); }');
    const blur = d => this.mk(`uniform sampler2D tG; uniform vec2 uGx; void main(){ vec2 d=${d}*uGx*2.; vec3 c=texture2D(tG,v).rgb*.2; c+=(texture2D(tG,v+d*1.4).rgb+texture2D(tG,v-d*1.4).rgb)*.2; c+=(texture2D(tG,v+d*3.3).rgb+texture2D(tG,v-d*3.3).rgb)*.13; c+=(texture2D(tG,v+d*5.6).rgb+texture2D(tG,v-d*5.6).rgb)*.07; gl_FragColor=vec4(c,1.); }`); this.mH = blur('vec2(1.,0.)'); this.mV = blur('vec2(0.,1.)');
    this.mOut = this.mk(LIN + COC + SH + `uniform sampler2D tB,tG; uniform float uNight,uDusk,uFade,uBars,uAsp,uSat,uWarm; void main(){ vec3 c=shade(v);
        #ifdef DOF
          vec4 b=texture2D(tB,v); float k=max(abs(coc(lin(v))),b.a); c=mix(c,b.rgb,smoothstep(.04,.22,k)); c+=texture2D(tG,v).rgb*(.10+.45*uNight+.2*uDusk);
        #endif
        float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,uSat*1.1273); c*=mix(vec3(1.),vec3(1.14,1.,.76),uWarm); c*=mix(vec3(.97,1.,1.05),vec3(1.03,1.,.96),smoothstep(.02,.5,l)); vec2 q=(v-.5)*vec2(min(uAsp,1.6)/1.6,1.); c*=1.-.26*smoothstep(.3,.85,length(q)); gl_FragColor=vec4(max(c,0.)*1.12,1.);
        #include <tonemapping_fragment>
        gl_FragColor.rgb=mix(gl_FragColor.rgb,gl_FragColor.rgb*gl_FragColor.rgb*(3.-2.*gl_FragColor.rgb),.22);
        #include <colorspace_fragment>
        gl_FragColor.rgb+=(fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))-.5)/255.; gl_FragColor.rgb*=step(uBars*.09,v.y)*step(uBars*.09,1.-v.y)*(1.-uFade); }`, { toneMapped: true, defines: q.dof ? { DOF: 1 } : {} });
    this.white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); this.white.needsUpdate = true; this.taps();
  }
  // a mintavételek száma a minőségtől függ
  taps() {
    const { aoN = 10, taps = 56 } = this.q; if (this.k === aoN + '/' + taps) return; this.k = aoN + '/' + taps; this.mAo?.dispose(); this.mDof?.dispose();
    this.mAo = this.mk(LIN + `uniform vec2 uPx,uTan; vec3 at(vec2 p){ float z=lin(p); return vec3((p*2.-1.)*uTan*z,z); }
      void main(){ vec3 p=at(v), a=at(v+vec2(uPx.x,0.))-p, b=p-at(v-vec2(uPx.x,0.)), c=at(v+vec2(0.,uPx.y))-p, d=p-at(v-vec2(0.,uPx.y)); vec3 n=cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d); n=dot(n,n)>1e-24?normalize(n):vec3(0.,0.,-1.); if(n.z>0.) n=-n;
        float o=0., rot=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))*6.2832;
        for(int k=0;k<2;k++){ float R=k==0?.13:.55, sr=min(.12,R/(p.z*uTan.y*2.)), s=0.; for(int i=0;i<${aoN};i++){ float f=(float(i)+.5)/${fl(aoN)}, t=rot+float(i)*2.39996; vec3 w=at(v+vec2(cos(t)*uTan.y/uTan.x,sin(t))*sr*sqrt(f))-p; float q=dot(w,w); s+=max(0.,dot(w,n)/sqrt(q+1e-5)-.12)*max(0.,1.-q/(R*R)); } o+=s/${fl(aoN)}*(k==0?.85:1.1); }
        gl_FragColor=vec4(exp(-o*1.5)); }`);
    this.mDof = this.mk(`uniform sampler2D tB; uniform vec2 uPx; uniform float uR; void main(){ vec4 c=texture2D(tB,v); vec3 s=c.rgb; float t=1., cov=0.; for(int i=1;i<${taps};i++){ float f=sqrt(float(i)/${fl(taps)}), a=float(i)*2.39996; vec4 k=texture2D(tB,v+vec2(cos(a),sin(a))*uPx*uR*f); float z=abs(k.a); if(k.a>c.a) z=min(z,abs(c.a)*1.6); float m=smoothstep(f-.12,f+.06,z); s+=mix(s/t,k.rgb,m); t+=1.; cov+=m; } gl_FragColor=vec4(s/t,max(abs(c.a),cov/${fl(taps)})); }`);
  }
  size(w, h, pr) {
    for (const t of this.all || []) { t.depthTexture?.dispose(); t.dispose(); } const T = THREE.HalfFloatType, o = { type: T, depthBuffer: false }, W = Math.max(2, Math.round(w * pr)), H = Math.max(2, Math.round(h * pr)), a = W >> 1, b = H >> 1;
    this.rt = new THREE.WebGLRenderTarget(W, H, { type: T, samples: this.q.msaa }); this.rt.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
    const red = () => new THREE.WebGLRenderTarget(a, b, { depthBuffer: false, format: THREE.RedFormat }), rgb = (x, y) => new THREE.WebGLRenderTarget(x, y, o); this.a1 = red(); this.a2 = red(); this.b1 = rgb(a, b); this.b2 = rgb(a, b); this.g1 = rgb(W >> 3, H >> 3); this.g2 = rgb(W >> 3, H >> 3); this.all = [this.rt, this.a1, this.a2, this.b1, this.b2, this.g1, this.g2];
    this.u.uPx.value.set(1 / a, 1 / b); this.u.uGx.value.set(8 / W, 8 / H); this.u.uR.value = b / 34; this.u.uAsp.value = w / h; this.taps();
  }
  pass(m, to) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.sc, this.cam); }
  setDof(on) { this.q.dof = on; this.mOut.defines = on ? { DOF: 1 } : {}; this.mOut.needsUpdate = true; }
  render(scene, cam) {
    const u = this.u, e = cam.projectionMatrix.elements; u.uN.value = cam.near; u.uF.value = cam.far; u.uTan.value.set(1 / e[0], 1 / e[5]);
    this.r.setRenderTarget(this.rt); this.r.render(scene, cam); this.calls = this.r.info.render.calls; this.tris = this.r.info.render.triangles; u.tC.value = this.rt.texture; u.tD.value = this.rt.depthTexture;
    if (this.q.ao === 0) u.tA.value = this.white; else { this.pass(this.mAo, this.a1); u.tA.value = this.a1.texture; u.uDir.value.set(1, 0); this.pass(this.mBl, this.a2); u.tA.value = this.a2.texture; u.uDir.value.set(0, 1); this.pass(this.mBl, this.a1); u.tA.value = this.a1.texture; }
    if (this.q.dof) { this.pass(this.mPre, this.b1); u.tB.value = this.b1.texture; this.pass(this.mDof, this.b2); u.tB.value = this.b2.texture; this.pass(this.mTent, this.b1); u.tB.value = this.b1.texture; this.pass(this.mBri, this.g1); u.tG.value = this.g1.texture; this.pass(this.mH, this.g2); u.tG.value = this.g2.texture; this.pass(this.mV, this.g1); u.tG.value = this.g1.texture; }
    this.pass(this.mOut, null);
  }
}
