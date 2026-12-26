import * as THREE from './three.module.min.js';

// Kage's chapter tracking, camera splines and damping, recomposed for Dashak.
const canvas = document.querySelector('#gl');
const control = document.querySelector('#motion');
const vista = document.querySelector('#vista');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const vpH = () => canvas.clientHeight;
const vpW = () => canvas.clientWidth;
const clamp  = (v, a, b) => v < a ? a : (v > b ? b : v);
const sat    = v => clamp(v, 0, 1);
const lerp   = (a, b, t) => a + (b - a) * t;
const smooth = (e0, e1, x) => { const t = sat((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };
const easeOut= t => 1 - Math.pow(1 - t, 3);
const easeIO = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const TAU    = Math.PI * 2;
/* frame-rate independent damping */
const damp   = (cur, to, rate, dt) => lerp(cur, to, 1 - Math.exp(-rate * dt));

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const CAM = [
  {p:[0,0,14],t:[0,0,0],fov:37},
  {p:[-2,1,13],t:[0,0,0],fov:39},
  {p:[2,-1,9],t:[0,0,0],fov:45},
  {p:[2,0,13],t:[0,0,0],fov:40},
  {p:[0,1,17],t:[0,0,0],fov:42}
];
const RIG = { prog: 0, smooth: 0, mx: 0, my: 0, tmx: 0, tmy: 0, intro: 0, focus: -1, focusAmt: 0 };
let curveP, curveT;

function buildRig() {
  curveP = new THREE.CatmullRomCurve3(CAM.map(c => new THREE.Vector3(c.p[0], c.p[1], c.p[2])), false, 'catmullrom', .42);
  curveT = new THREE.CatmullRomCurve3(CAM.map(c => new THREE.Vector3(c.t[0], c.t[1], c.t[2])), false, 'catmullrom', .42);
}
const _p = new THREE.Vector3(), _t = new THREE.Vector3();
function applyCamera() {
  const N = CAM.length - 1;
  const u = clamp(RIG.smooth / N, 0, 1);
  curveP.getPoint(u, _p); curveT.getPoint(u, _t);
  const i = clamp(Math.floor(RIG.smooth), 0, N - 1), f = clamp(RIG.smooth - i, 0, 1);
  let fov = lerp(CAM[i].fov, CAM[i + 1].fov, f);
  const io = 1 - RIG.intro;
  _p.z += io * 6; _p.y += io * .85; fov += io * 6;
  _p.x += RIG.mx*.68; _p.y += RIG.my*.35;
  _t.x -= RIG.mx*.14; _t.y -= RIG.my*.1;
  camera.position.copy(_p);
  camera.lookAt(_t);
  if (Math.abs(camera.fov - fov) > 1e-4) { camera.fov = fov; camera.updateProjectionMatrix(); }
}
/* ============================================== 9 · scroll ↔ chapters */
const SECS = [].slice.call(document.querySelectorAll('[data-cam]'));
let anchors = [], maxScroll = 1;
function measure() {
  maxScroll = Math.max(1, document.documentElement.scrollHeight - vpH());
  anchors = SECS.map((el, i) => {
    if (i === 0) return 0;
    if (i === SECS.length - 1) return maxScroll;
    return clamp(el.offsetTop + el.offsetHeight * .5 - vpH() * .5, 0, maxScroll);
  });
  for (let i = 1; i < anchors.length; i++) anchors[i] = Math.max(anchors[i], anchors[i - 1] + 1);
}
function progressFor(y) {
  if (y <= anchors[0]) return 0;
  for (let i = 0; i < anchors.length - 1; i++)
    if (y <= anchors[i + 1]) return i + (y - anchors[i]) / (anchors[i + 1] - anchors[i]);
  return anchors.length - 1;
}


const random = mulberry32(907), vec = (x,y,z) => new THREE.Vector3(x,y,z);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(37, 1, .15, 120);
const pill = new THREE.Group();
scene.add(pill);
const shellVertex = `
  varying vec3 n,v,p;
  void main(){
    p = position;
    vec4 mv = modelViewMatrix*vec4(position,1.);
    n = normalMatrix*normal;
    v = -mv.xyz;
    gl_Position = projectionMatrix*mv;
  }`;
// Analytic studio lights on the curved shells. Surface and print share UVs
// so the logo follows the cap through the entire opening motion.
const shellFragment = `
  varying vec3 n,v,p;
  uniform sampler2D stamp;
  float band(float q, float center, float width, float feather){
    return 1.-smoothstep(width,width+feather,abs(q-center));
  }
  void main(){
    vec3 N=normalize(n), V=normalize(v);
    vec3 R=reflect(-V,N);
    float rim=pow(1.-clamp(abs(dot(N,V)),0.,1.),2.5);
    vec3 light=normalize(vec3(-.48,.81,.5));
    float sky=clamp(.5 + .5*dot(N,light),0.,1.);
    float sparkle=pow(max(0.,dot(R,light)),18.);
    float stripe=band(R.x+.08*R.y,-.80,.024,.07)*smoothstep(-.2,.28,R.z);
    float top=band(R.y,.89,.02,.08)*smoothstep(-.1,.3,R.z);
    float edge=band(R.x,.73,.017,.055)*smoothstep(.02,.32,-R.z);
    float bounce=band(R.y,-.62,.045,.24)*smoothstep(.0,.5,R.x);
    float window=band(R.x,-.46,.13,.42)*smoothstep(-.25,.8,R.z);
    vec3 white=vec3(.93,.99,1.), ice=vec3(.36,.87,1.);
    vec3 reflection = white*(stripe*.65 + top*.65 + sparkle*.57 + window*.22) + ice*(edge*.63 + bounce*.27);
    #ifdef GLASS
      vec3 base = mix(vec3(.015,.12,.32),vec3(.3,.83,1.),sky);
      float dark = band(abs(dot(N,V)),.38,.046,.15);
      float body = .055+.26*rim+dark*.56;
      vec3 shade=mix(base,vec3(.005,.08,.26),dark);
      float luminance = max(reflection.r,reflection.b*.82);
      float alpha=clamp(body + rim*1.9 + luminance*.85,0.,1.);
      vec3 color=mix(shade,white,clamp(rim*1.3+luminance,0.,1.));
      color+=reflection*.38;
      if(!gl_FrontFacing){color=base;alpha=.14+.54*rim;}
      gl_FragColor=vec4(color,alpha);
    #else
      vec3 paint=mix(vec3(.003,.035,.255),vec3(.018,.33,.95),pow(sky,1.5));
      paint+=vec3(.00,.11,.34)*max(0.,-N.y);
      paint+=ice*rim*1.18 + vec3(.15,.71,1.)*pow(max(0.,-R.z),5.)*.58;
      vec2 uv=vec2((p.y-.88)/1.94+.5,.5-p.x/.52);
      if(p.z>.5 && abs(uv.x-.5)<.5 && abs(uv.y-.5)<.5)
        paint=mix(paint,white,texture2D(stamp,uv).a*.96);
      paint*=smoothstep(-.05,.075,p.y)*.25+.75;
      if(!gl_FrontFacing)paint*=.48;
      gl_FragColor=vec4(paint+reflection,1.);
    #endif
  }`;
function shell(radius,length,glass) {
  const path=[new THREE.Vector2(radius-.04,0),new THREE.Vector2(radius-.005,.014),
    new THREE.Vector2(radius,.045),new THREE.Vector2(radius,.12)];
  for(let j=0;j<=40;j++){
    const theta=j/40*Math.PI/2;
    path.push(new THREE.Vector2(radius*Math.cos(theta),length+radius*Math.sin(theta)));
  }
  const material=new THREE.ShaderMaterial({
    transparent:glass,depthWrite:!glass,side:THREE.DoubleSide,defines:glass?{GLASS:1}:{},
    uniforms:{stamp:{value:logo}},vertexShader:shellVertex,fragmentShader:shellFragment
  });
  const body=new THREE.Mesh(new THREE.LatheGeometry(path,96),material);
  body.renderOrder=2;
  const group=new THREE.Group();
  group.add(body);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(radius-.02,.022,10,96),
    new THREE.MeshBasicMaterial({color:glass?0x98daff:0xbdefff}));
  rim.rotation.x=Math.PI/2;
  group.add(rim);
  if(glass) group.rotation.x=Math.PI;
  pill.add(group);
  return group;
}

// A seeded three-dimensional packing leaves a little headspace at the join.
const pellets=[];
const palette=[0xfafcff,0xabcfff,0x4ecbff,0x1373e6,0xfafcff,0xf3f6ff,0xffd696];
function createPellets(){
  for(let i=0;i<10000 && pellets.length<335;i++){
    const r=.052+.068*random(), x=(random()-.5)*1.6,z=(random()-.5)*1.6,y=-random()*2.37;
    const point=vec(x,y,z);
    if(x*x+z*z+Math.min(0,y+1.52)**2 > (.797-r)**2 || y>-.16-.14*x)continue;
    if(pellets.some(a=>point.distanceToSquared(a.point)<(r+a.r)**2*.95))continue;
    pellets.push({point,r,phase:random()*TAU,speed:random(),color:palette[Math.floor(random()*palette.length)]});
  }
  pellets.sort((a,b)=>b.point.y-a.point.y);
  const mat=new THREE.MeshPhongMaterial({shininess:44,specular:0x8dd4ff});
  const mesh=new THREE.InstancedMesh(new THREE.SphereGeometry(1,14,10),mat,pellets.length);
  mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  pellets.forEach((a,i)=>mesh.setColorAt(i,new THREE.Color(a.color)));
  pill.add(mesh);
  return mesh;
}
const dummy=new THREE.Object3D();
const axis=vec(0,1,0), along=vec(1,0,0);
const bonds=new THREE.InstancedMesh(
  new THREE.CylinderGeometry(.019,.019,2.24,8),
  new THREE.MeshBasicMaterial({color:0x7bcfff,transparent:true,opacity:.56}),29
);
bonds.frustumCulled=false;
pill.add(bonds);
function alignPellets(open,helix,time){
  bonds.visible=helix>.01;
  if(bonds.visible){
    bonds.material.opacity=.56*helix;
    for(let i=0;i<bonds.count;i++){
      const u=(i+.5)/bonds.count;
      along.set(Math.cos(u*15+time*.29),0,Math.sin(u*15+time*.29));
      dummy.position.set(0,(.5-u)*8,0);
      dummy.quaternion.setFromUnitVectors(axis,along);
      dummy.scale.set(1,helix,1);
      dummy.updateMatrix();
      bonds.setMatrixAt(i,dummy.matrix);
    }
    bonds.instanceMatrix.needsUpdate=true;
    dummy.quaternion.identity();
  }
  const count=pellets.length;
  for(let i=0;i<count;i++){
    const {point,r,phase,speed}=pellets[i];
    const t=i/count, h=helix, theta=time*.55+phase;
    const f=smooth(.035+t*.38,.68+t*.3,open);
    const a=(Math.floor(i/2)*2/count)*15+Math.PI*(i%2)+time*.29;
    const radius=(.45+.34*speed)*Math.sin(Math.PI*t);
    const wave=(1-h)*Math.sin(t*9+time*.6);
    const turbulence=2.4*Math.sin(Math.PI*f);
    const x=lerp(Math.cos(theta)*radius+wave*.34,Math.cos(a)*1.12,h);
    const y=lerp((.5-t)*2.65+.08*Math.sin(theta),(.5-t)*8,h);
    const z=lerp(Math.sin(theta)*radius+wave*.23,Math.sin(a)*1.12,h);
    dummy.position.set(lerp(point.x,x,f)+Math.sin(phase)*turbulence,
      lerp(point.y-open*1.55,y,f),lerp(point.z,z,f)+turbulence*Math.cos(phase));
    dummy.scale.setScalar(lerp(r, .056+.043*speed,h));
    dummy.updateMatrix();
    beads.setMatrixAt(i,dummy.matrix);
  }
  beads.instanceMatrix.needsUpdate=true;
}

// Luminous pollen through the depth of the scene and a localised caustic
// on the surface. Both passes are transparent outside their light footprints.
const time={value:0}, hover={value:0}, strength={value:1};
// Release short-lived sparks along the pointer path in clip space.
const trailCount=55, sparks=new Float32Array(trailCount*3);
let cursor=0;
function release(x,y){
  if(paused||RIG.prog>1.45)return;
  const i=3*(cursor++%trailCount);
  sparks[i]=x; sparks[i+1]=y; sparks[i+2]=time.value+1;
  trail.geometry.attributes.position.needsUpdate=true;
}
const trail=new THREE.Points(new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(sparks,3)),
  new THREE.ShaderMaterial({
    uniforms:{time,strength},transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,depthTest:false,
    vertexShader:`
      uniform float time,strength;
      varying float glow;
      void main(){
        float age=clamp(1.+time-position.z,0.,1.);
        float seed=fract(sin(position.x*136.7+position.z*397.)*381.4);
        vec2 xy=position.xy+vec2((seed-.5)*.11*age,seed*age*age*.14);
        glow=(1.-age)*(1.-age)*strength;
        gl_PointSize=2.+seed*12.*glow;
        gl_Position=vec4(xy,0.,1.);
      }`,
    fragmentShader:`
      varying float glow;
      void main(){
        float d=distance(gl_PointCoord,vec2(.5));
        gl_FragColor=vec4(.61,.91,1.,glow*(.32*exp(-d*d*22.)+exp(-d*d*125.)));
      }`
  }));
trail.frustumCulled=false;
scene.add(trail);

function atmosphere(){
  const geo=new THREE.BufferGeometry(), positions=[],seeds=[];
  for(let j=0;j<490;j++){
    positions.push((random()-.5)*22,random()*10-5,random()*10-6);
    seeds.push(random(),random(),random());
  }
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('seed',new THREE.Float32BufferAttribute(seeds,3));
  const light=new THREE.ShaderMaterial({
    uniforms:{time,hover,strength,dpi:{value:1}},transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,
    vertexShader:`
    uniform float time,hover,dpi,strength;
    attribute vec3 seed;
    varying vec3 color;
    void main(){
      float a=seed.z*6.28+time*(.21+seed.x*.3);
      vec3 p=position+vec3(sin(a)*.32,cos(a)*.36,0.);
      p.y=mod(p.y+5.+time*seed.z*.08,10.)-5.;
      vec4 mv=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*mv;
      gl_PointSize=clamp(dpi*(2.+pow(seed.y,4.)*16.)*12./max(2.,-mv.z),1.,40.);
      color=mix(vec3(.42,.78,1.),vec3(.98,.91,.6),step(.82,seed.x));
      color*=(.54+.46*sin(a*3.))*(.32+.62*strength+.52*hover);
    }`,
    fragmentShader:`
    varying vec3 color;
    void main(){
      float r=distance(gl_PointCoord,vec2(.5))*2.;
      gl_FragColor=vec4(color,exp(-r*r*6.)*.42+exp(-r*r*60.));
    }`
  });
  scene.add(new THREE.Points(geo,light));
  const surface=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
    transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,depthTest:false,
    uniforms:{time,strength,hover},
    vertexShader:`varying vec2 coord;
      void main(){
        coord=vec2(.5,.155)+position.xy*vec2(.32,.11);
        gl_Position=vec4(coord*2.-1.,0.,1.);
      }`,
    fragmentShader:`
    varying vec2 coord;
    uniform float time,strength,hover;
    void main(){
      vec2 p=(coord-vec2(.5,.155))*vec2(4.,15.);
      float d=length(p);
      float noise=.5+.5*sin(67.*p.y+.7*sin(25.*p.x+time)+cos(12.*p.x+time));
      float t=time*1.52;
      float wave=pow(.5+.5*cos(35.*d-t),8.)*noise;
      float halo=exp(-d*d*6.5);
      float lum=(halo*noise*.45+wave*.45*exp(-d*d*1.9))*(1.+hover);
      gl_FragColor=vec4(.24,.75,1.,lum*strength);
    }`
  }));
  surface.frustumCulled=false;
  surface.renderOrder=-3;
  scene.add(surface);
  return light.uniforms.dpi;
}

let renderer, logo, cap, vial, beads, dpi, started, last=0, raf=0, lost=false, paused=reduce.matches;
function resize(){
  const w=vpW(),h=vpH();
  const ratio=Math.min(devicePixelRatio,1.5,Math.sqrt(2360000/(w*h)));
  dpi.value=ratio;
  renderer.setPixelRatio(ratio);
  renderer.setSize(w,h,false);
  camera.aspect=w/h;
  camera.updateProjectionMatrix();
  measure();
  invalidate();
}
function draw(now){
  raf=0;
  if(lost || document.hidden)return;
  const elapsed=clamp((now-last)/1000,0,.25);
  const dt=paused?0:Math.min(elapsed,.06);
  last=now;
  time.value+=dt;
  const t=time.value, mobile=vpW()<=760;
  RIG.prog=progressFor(scrollY);
  RIG.smooth=paused?Math.round(RIG.prog):damp(RIG.smooth,RIG.prog,9,elapsed);
  RIG.mx=paused?0:damp(RIG.mx,RIG.tmx,4,dt);
  RIG.my=paused?0:damp(RIG.my,RIG.tmy,4,dt);
  RIG.intro=paused?1:easeOut(sat((now-started)/1750));
  hover.value=paused?0:damp(hover.value,RIG.focus,4,dt);
  applyCamera();
  const s=RIG.smooth, about=smooth(.05,.93,s)*(1-smooth(1.08,1.92,s));
  const quality=smooth(2.13,2.87,s)*(1-smooth(3.12,3.93,s));
  const open=smooth(.11,.94,s), helix=smooth(1.1,2.0,s);
  const shrink=smooth(1.06,1.8,s), close=smooth(3.25,4,s);
  const aspect=camera.aspect, lean=1-RIG.intro;
  const homeScale=Math.min(mobile?1:.92,aspect*1.62);
  const splitScale=mobile?Math.min(.38,aspect*.83):Math.min(.91,aspect*.61);
  const scale=lerp(homeScale,splitScale,open)*(1+.06*hover.value);
  const offset=mobile?0:aspect*(about*2.22-quality*2.34);
  const lift=mobile?2.12*(about+quality):0;
  const vertical=lerp(mobile?.12:lerp(-.23,-.93,smooth(.78,1.54,aspect)),lift,open);
  pill.position.set(offset,vertical+.078*Math.sin(t*1.17)+lean*.7,0);
  pill.rotation.set(.195+.085*Math.sin(.83*t)+RIG.my*.18,.12*Math.sin(.73*t)+RIG.mx*.28+Math.PI*2*shrink,
    -.69+.057*Math.sin(t*.66)+RIG.mx*.11-lean*1.42+about*.28+quality*1.06+close*1.5,'ZXY');
  pill.scale.setScalar(scale);
  cap.position.y=1.55*open+shrink*12;
  vial.position.y=-1.55*open-shrink*12;
  cap.visible=vial.visible=shrink<.95;
  const visible=1-smooth(1.28,1.87,s)+smooth(2.05,2.85,s)-close;
  pill.visible=visible>.005;
  pill.scale.multiplyScalar(.65+.35*visible);
  canvas.style.opacity=String(.19+visible*.81);
  if(pill.visible)alignPellets(open,helix,t);
  strength.value=1-smooth(.02,.68,s);
  vista.style.transform='translate3d('+(-RIG.mx*.69)+'%,'+(-RIG.my*.7)+'%,0) scale('+
    (1.018+smooth(0,1.85,s)*.3-close*.3+.035*RIG.intro)+')';
  vista.style.setProperty('--close',close);
  renderer.render(scene,camera);
  if(!paused)invalidate();
}
function invalidate(){
  if(!raf&&!document.hidden&&!lost)raf=requestAnimationFrame(draw);
}
function motionState(){
  document.body.classList.toggle('paused',paused);
  const hi=document.documentElement.lang==='hi';
  control.setAttribute('aria-label',paused?(hi?'एनीमेशन चलाएँ':'Play animation'):(hi?'एनीमेशन रोकें':'Pause animation'));
  control.querySelector('path').setAttribute('d',paused?'M8 5v14l11-7Z':'M8 6v12M16 6v12');
  invalidate();
}

function boot(){
  renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
  logo=new THREE.TextureLoader().load('assets/logo.webp',invalidate);
  logo.anisotropy=4;
  cap=shell(.864,1.5,false);
  vial=shell(.825,1.52,true);
  beads=createPellets();
  const sky=new THREE.HemisphereLight(0xe5f9ff,0x3e75cb,1.58);
  const sun=new THREE.DirectionalLight(0xfff7e6,2.3);
  sun.position.set(-4,7,4);
  const rim=new THREE.DirectionalLight(0x84ccff,2.65);
  rim.position.set(4,-1,-2);
  scene.add(sky,sun,rim);
  dpi=atmosphere();
  RIG.focus=0;
  buildRig();
  started=performance.now();
  resize();
  RIG.smooth=progressFor(scrollY);
  new ResizeObserver(resize).observe(document.querySelector('main'));
  addEventListener('resize',resize);
  addEventListener('scroll',invalidate,{passive:true});
  addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse')return;
    RIG.tmx=e.clientX/vpW()*2-1; RIG.tmy=1-e.clientY/vpH()*2;
    release(RIG.tmx,RIG.tmy);
    RIG.focus=Math.max(0,1-Math.hypot(RIG.tmx,RIG.tmy)*1.8);
  },{passive:true});
  document.addEventListener('pointerleave',()=>{RIG.focus=RIG.tmx=RIG.tmy=0});
  control.onclick=()=>{paused=!paused;motionState()};
  reduce.addEventListener('change',()=>{paused=reduce.matches;motionState()});
  document.addEventListener('languagechange',motionState);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){cancelAnimationFrame(raf);raf=0}
    else invalidate();
  });
  const status=ok=>{
    lost=!ok;
    document.body.classList.toggle('live',ok);
    control.hidden=!ok;
    canvas.hidden=!ok;
    if(ok)resize();
  };
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();status(false)});
  canvas.addEventListener('webglcontextrestored',()=>status(true));
  status(true);
  motionState();
}
try { boot(); } catch(error) { console.warn('Using the still landscape.',error); }
