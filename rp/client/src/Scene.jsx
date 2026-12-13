import {Canvas, useFrame, useThree} from '@react-three/fiber'; import {useRef, useMemo, useEffect, memo} from 'react'; import * as THREE from 'three'; import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
const mk = () => ({l:[0,-.6], r:[0,-.6], ph:{l:0, r:0}, kind:{l:'', r:''}, hit:0, dodge:0, sd:0});
export const bus = {me:mk(), op:mk(), shake:0, flash:0, spark:null, ko:null}
export const ARENAS = [{n:'Championship Arena',bg:'#05050a',floor:'#1c3a7a',lamp:'#ffe9c4',rim:'#4aa8ff',crowd:700},{n:'Underground Club',bg:'#0a0604',floor:'#3a2a20',lamp:'#ff9a4a',rim:'#c04020',crowd:150},{n:'Night Fight Arena',bg:'#02030a',floor:'#10204a',lamp:'#9ab8ff',rim:'#a040ff',crowd:700},{n:'Modern Stadium',bg:'#0c1018',floor:'#2a2f3a',lamp:'#ffffff',rim:'#40ffa0',crowd:1100}];;
const SIDE = {jab:'l', cross:'r', lhook:'l', rhook:'r', lupper:'l', rupper:'r'};
export const animPunch = (who, type) => { const h = SIDE[type]; if (!h) return; const S = bus[who];
  if (S.ph[h] > 0 && S.ph[h] < .7) return; S.ph[h] = .0001; S.kind[h] = type; };
const SK = '#c68a5e', prof = p => p < .35 ? Math.sin(p/.35*Math.PI/2) : Math.cos((p-.35)/.65*Math.PI/2);
const M = (c, r=.6, m=0) => <meshStandardMaterial color={c} roughness={r} metalness={m} envMapIntensity={.6}/>;
const HANDS = ['l','r'];
const seg = (a, x1, y1, z1, x2, y2, z2) => { a.position.set((x1+x2)/2, (y1+y2)/2, (z1+z2)/2); a.lookAt(x2, y2, z2); a.scale.z = Math.hypot(x2-x1, y2-y1, z2-z1); };

function Glove({g, mine, ws}) { const c = mine ? '#b01418' : '#1b4fd0', z = mine ? 1 : -1;
  return <group ref={g}>
    <mesh castShadow scale={[1.05,1,1.2]}><sphereGeometry args={[.17,28,20]}/>{M(c,.25,.08)}</mesh>
    <mesh position={[-ws*.03,.1,-.04]} scale={[.9,.7,1]}><sphereGeometry args={[.12,20,14]}/>{M(c,.25,.08)}</mesh>
    <mesh position={[-ws*.15,0,.06]} scale={[.55,.8,1]}><sphereGeometry args={[.075,8,6]}/>{M(c,.25,.08)}</mesh>
    <mesh position={[0,0,z*.21]} rotation-x={Math.PI/2}><cylinderGeometry args={[.105,.115,.17,12]}/>{M('#e9e9e9',.7)}</mesh>
    <mesh position={[0,0,z*.31]} rotation-x={Math.PI/2}><cylinderGeometry args={[.1,.1,.06,12]}/>{M(c,.5)}</mesh></group>; }

function Boxer({mine}) {
  const S = mine ? bus.me : bus.op, G = [useRef(), useRef()], A = [useRef(), useRef(), useRef(), useRef()], body = useRef(), pk = useRef({l:0, r:0}), t = useRef(0), lean = useRef(0);
  useFrame((_, dt) => { const d = Math.min(dt, .05); t.current += d; const bob = Math.sin(t.current*3)*.015, bz = mine ? .1 : -1.9 + lean.current*.35; let mx = 0;
    HANDS.forEach((h, i) => { const sg = h === 'l' ? -1 : 1, ws = mine ? sg : -sg; let ph = S.ph[h];
      if (ph > 0) { ph += d/.4; if (ph >= 1) { ph = 0; pk.current[h] = 0; } S.ph[h] = ph; }
      const e = ph > 0 ? prof(ph) : 0; mx = Math.max(mx, e);
      const sm = S.sm || (S.sm = {l:[0,-.6], r:[0,-.6]}), tg = S[h], rate = Math.min(1, d*(mine ? 22 : 14)); sm[h][0] += (tg[0]-sm[h][0])*rate; sm[h][1] += (tg[1]-sm[h][1])*rate; const px = sm[h][0], py = sm[h][1], k = S.kind[h], dir = mine ? -1 : 1; let dx = 0, dy = 0, dz = 0;
      if (k === 'lhook' || k === 'rhook') { dx = -ws*.5*e; dz = dir*.6*e; } else if (k === 'lupper' || k === 'rupper') { dy = .4*e; dz = dir*.6*e; } else { dx = -ws*.12*e; dz = dir*1.05*e; }
      const gx = (mine ? 0 : -S.sd*.35) + ws*.2 + (mine?1:-1)*px*.45 + dx, gy = (mine ? 1.38 : 1.6) + py*.3 + dy + (mine?0:bob), gz = (mine ? -.55 : -1.5) + dz;
      const g = G[i].current; g.position.set(gx, gy, gz); g.scale.setScalar(1 + e*.35);
      const sx = ws*.3 + (mine ? 0 : -S.sd*.35), sy = mine ? 1.4 : 1.5 + bob;
      const dd = Math.hypot(gx-sx, gy-sy, gz-bz), hh = Math.sqrt(Math.max(0, .36*.36 - dd*dd/4)), ex = (sx+gx)/2 + ws*.35*hh, ey = (sy+gy)/2 - hh, ez = (bz+gz)/2;
      seg(A[i*2].current, sx, sy, bz, ex, ey, ez); seg(A[i*2+1].current, ex, ey, ez, gx, gy, gz); });
    lean.current = mx; S.hit *= .9; S.sd += (S.dodge - S.sd)*Math.min(1, d*8);
    if (body.current) { const ko = bus.ko === 'op'; body.current.position.set(-S.sd*.35, bob + (ko ? -.6 : 0), -1.9 + mx*.35 - S.hit*.3); body.current.rotation.x = ko ? -1.3 : mx*.25 - S.hit*.35; body.current.rotation.z = S.sd*.2; } });
  return <>
    {[0,1,2,3].map(i => <group key={i} ref={A[i]}><mesh rotation-x={Math.PI/2} castShadow><cylinderGeometry args={i%2 ? [.045,.058,1,14] : [.058,.075,1,14]}/>{M(SK)}</mesh></group>)}
    {[0,1].map(i => <Glove key={i} g={G[i]} mine={mine} ws={(i ? 1 : -1) * (mine ? 1 : -1)}/>)}
    {!mine && <group ref={body}>
      <mesh position={[0,1.32,0]} scale={[1.25,1,.72]} castShadow><capsuleGeometry args={[.2,.28,8,20]}/>{M(SK)}</mesh>
      <mesh position={[0,1.05,0]} scale={[1.05,1,.7]}><capsuleGeometry args={[.19,.16,8,20]}/>{M(SK)}</mesh>
      <mesh position={[0,.92,0]} castShadow><cylinderGeometry args={[.21,.25,.32,20]}/>{M('#1b4fd0',.4)}</mesh>
      <mesh position={[0,1.09,0]}><cylinderGeometry args={[.215,.215,.06,12]}/>{M('#fff')}</mesh>
      {[-1,1].map(s => <group key={s}>
        <mesh position={[s*.12,.5,0]} castShadow><capsuleGeometry args={[.09,.5,8,16]}/>{M(SK)}</mesh>
        <mesh position={[s*.12,.08,.06]} castShadow><boxGeometry args={[.15,.14,.3]}/>{M('#f2f2f2')}</mesh>
        <mesh position={[s*.3,1.5,0]}><sphereGeometry args={[.12,18,14]}/>{M(SK)}</mesh>
        <mesh position={[s*.155,1.78,0]}><sphereGeometry args={[.035,6,6]}/>{M(SK)}</mesh>
        <mesh position={[s*.058,1.8,.14]}><sphereGeometry args={[.024,8,6]}/>{M('#f4f4f4',.3)}</mesh>
        <mesh position={[s*.058,1.8,.158]}><sphereGeometry args={[.011,6,6]}/>{M('#111')}</mesh>
        <mesh position={[s*.058,1.845,.145]} rotation-z={-s*.15}><boxGeometry args={[.07,.014,.02]}/>{M('#2a1a10')}</mesh></group>)}
      <mesh position={[0,1.63,0]}><cylinderGeometry args={[.075,.09,.12,10]}/>{M(SK)}</mesh>
      <mesh position={[0,1.78,0]} scale={[1,1.1,1.05]} castShadow><sphereGeometry args={[.15,28,22]}/>{M(SK)}</mesh>
      <mesh position={[0,1.7,.05]} scale={[1,.8,1]}><sphereGeometry args={[.1,10,8]}/>{M(SK)}</mesh>
      <mesh position={[0,1.8,-.012]} scale={[1,1.1,1.05]}><sphereGeometry args={[.158,28,12,0,Math.PI*2,0,Math.PI*.46]}/>{M('#3a2216')}</mesh>
      <mesh position={[0,1.775,.165]} rotation-x={Math.PI/2}><coneGeometry args={[.026,.06,6]}/>{M('#b87a54')}</mesh>
      <mesh position={[0,1.715,.15]}><boxGeometry args={[.06,.012,.02]}/>{M('#7a3a30')}</mesh></group>}</>; }

function Ring({floor}) {
  const tex = useMemo(() => { const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d');
    x.fillStyle = floor; x.fillRect(0,0,512,512); x.strokeStyle = '#c01818'; x.lineWidth = 14; x.strokeRect(20,20,472,472);
    for (let i = 0; i < 4000; i++) { x.fillStyle = `rgba(255,255,255,${Math.random()*.04})`; x.fillRect(Math.random()*512, Math.random()*512, 2, 2); }
    x.fillStyle = 'rgba(255,255,255,.85)'; x.font = 'bold 54px sans-serif'; x.textAlign = 'center'; x.fillText('REALITY PUNCH', 256, 270);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }, [floor]);
  return <group>
    <mesh rotation-x={-Math.PI/2} receiveShadow><planeGeometry args={[7,7]}/><meshStandardMaterial map={tex} roughness={.85} envMapIntensity={.3}/></mesh>
    <mesh position={[0,-.18,0]}>{<boxGeometry args={[7.4,.36,7.4]}/>}{M('#0d1530')}</mesh>
    {[[-3.4,-3.4,'#c01818'],[3.4,-3.4,'#1b4fd0'],[-3.4,3.4,'#eee'],[3.4,3.4,'#eee']].map(([x,z,c],i) => <group key={i} position={[x,0,z]}>
      <mesh position={[0,.85,0]} castShadow><cylinderGeometry args={[.07,.07,1.7,12]}/>{M('#888',.3,.8)}</mesh>
      {[.7,1.1,1.5].map(y => <mesh key={y} position={[0,y,0]}><boxGeometry args={[.2,.22,.2]}/>{M(c)}</mesh>)}</group>)}
    {[[.7,'#c01818'],[1.1,'#eee'],[1.5,'#1b4fd0']].map(([y,c]) => <group key={y}>
      {[-3.4,3.4].map(z => <mesh key={z} position={[0,y,z]} rotation-z={Math.PI/2}><cylinderGeometry args={[.025,.025,6.8,8]}/>{M(c,.4)}</mesh>)}
      {[-3.4,3.4].map(x => <mesh key={x} position={[x,y,0]} rotation-x={Math.PI/2}><cylinderGeometry args={[.025,.025,6.8,8]}/>{M(c,.4)}</mesh>)}</group>)}</group>; }

function Crowd({N}) { const a = useRef(), b = useRef();
  useEffect(() => { const m = new THREE.Object3D(), c = new THREE.Color();
    for (let i = 0; i < N; i++) { const row = Math.floor(Math.random()*5), ang = Math.random()*Math.PI*2, d = 5.8 + row*.9, y = .5 + row*.45;
      m.position.set(Math.cos(ang)*d, y, Math.sin(ang)*d); m.rotation.y = -ang - Math.PI/2; m.scale.setScalar(.9 + Math.random()*.2); m.updateMatrix();
      a.current.setMatrixAt(i, m.matrix); a.current.setColorAt(i, c.setHSL(Math.random(), .35, .25 + Math.random()*.15));
      m.position.y = y + .5; m.updateMatrix(); b.current.setMatrixAt(i, m.matrix); b.current.setColorAt(i, c.setHSL(.07, .4, .3 + Math.random()*.3)); }
    [a, b].forEach(r => { r.current.instanceMatrix.needsUpdate = true; r.current.instanceColor.needsUpdate = true; }); }, []);
  return <><instancedMesh ref={a} args={[null, null, N]}><capsuleGeometry args={[.2,.4,3,8]}/><meshStandardMaterial roughness={.9} envMapIntensity={.3} flatShading/></instancedMesh>
    <instancedMesh ref={b} args={[null, null, N]}><sphereGeometry args={[.14,8,6]}/><meshStandardMaterial roughness={.8} envMapIntensity={.3} flatShading/></instancedMesh></>; }

function Sparks() { const g = useRef(), P = useRef(Array.from({length:30}, () => ({v:new THREE.Vector3(), life:0})));
  useFrame((_, d) => { const s = bus.spark;
    if (s) { bus.spark = null; P.current.forEach((p, i) => { g.current.children[i].position.set(...s.p); p.v.set((Math.random()-.5)*3, Math.random()*2.5, (Math.random()-.5)*3); p.life = .5; }); }
    P.current.forEach((p, i) => { const m = g.current.children[i]; if (p.life > 0) { p.life -= d; p.v.y -= 6*d; m.position.addScaledVector(p.v, d); m.visible = true; m.scale.setScalar(Math.max(p.life, 0)*.16 + .001); } else m.visible = false; }); });
  return <group ref={g}>{P.current.map((_, i) => <mesh key={i} visible={false}><sphereGeometry args={[1,6,6]}/><meshBasicMaterial color="#ffb347"/></mesh>)}</group>; }

function Env() { const {gl, scene} = useThree();
  useEffect(() => { const pm = new THREE.PMREMGenerator(gl), env = new RoomEnvironment(), tex = pm.fromScene(env, .04).texture; scene.environment = tex;
    return () => { scene.environment = null; tex.dispose(); pm.dispose(); }; }, []); return null; }
function Adapt({max, el}) { const {setDpr} = useThree(), f = useRef({n:0, t:performance.now(), d:max});
  useFrame(() => { const x = f.current; x.n++; const now = performance.now();
    if (now - x.t > 1500) { const fps = x.n*1000/(now - x.t); x.n = 0; x.t = now; if (el.current) el.current.textContent = Math.round(fps) + ' FPS';
      if (fps < 42 && x.d > .6) { x.d = Math.max(.6, x.d - .2); setDpr(x.d); } else if (fps > 57 && x.d < max) { x.d = Math.min(max, x.d + .1); setDpr(x.d); } } }); return null; }
function Fx({el}) { useFrame(({camera}) => { const s = bus.shake; bus.shake *= .88;
  camera.rotation.x = bus.ko === 'me' ? Math.max(-.9, camera.rotation.x - .02) : 0; camera.position.set((Math.random()-.5)*s + bus.me.sd*.3, 1.7 + (Math.random()-.5)*s + Math.sin(performance.now()/900)*.01, 0);
  bus.flash *= .93; if (el.current) el.current.style.opacity = Math.min(1, bus.flash); }); return null; }

function Scene({arena = 0, quality = 1}) { const el = useRef(), fps = useRef(), a = ARENAS[arena] || ARENAS[0];
  return <div style={{position:'relative', width:'100%', height:'100%'}}>
    <Canvas shadows={!!quality} dpr={quality ? 1.5 : 1} gl={{powerPreference:'high-performance'}} camera={{position:[0,1.7,0], fov:70, near:.05}}>
      <color attach="background" args={[a.bg]}/><fog attach="fog" args={[a.bg, 9, 30]}/>
      <hemisphereLight args={['#bcc8ff', '#2a2230', .8]}/>
      <directionalLight position={[2,6,3]} intensity={1.8} castShadow shadow-mapSize={[1024,1024]} shadow-camera-left={-5} shadow-camera-right={5} shadow-camera-top={5} shadow-camera-bottom={-5}/>
      <pointLight position={[0,2.5,-5]} color={a.rim} intensity={20} distance={12}/>
      {[[-2.5,-2.5],[2.5,-2.5],[-2.5,2.5],[2.5,2.5]].map(([x,z],i) => <group key={i} position={[x,6.5,z]}>
        <mesh><boxGeometry args={[1.6,.1,1.6]}/><meshBasicMaterial color="#fff6dd"/></mesh></group>)}
      <pointLight position={[0,5.5,0]} intensity={90} distance={16} color={a.lamp}/><Env/><Adapt max={quality ? 1.5 : 1} el={fps}/><Ring floor={a.floor}/><Crowd key={a.crowd} N={a.crowd}/><Boxer mine/><Boxer/><Sparks/><Fx el={el}/></Canvas>
    <div ref={el} style={{position:'absolute', inset:0, pointerEvents:'none', opacity:0, background:'radial-gradient(ellipse at center, rgba(0,0,0,0) 35%, rgba(220,0,0,.75) 100%)'}}/><div ref={fps} style={{position:'absolute', left:8, bottom:8, fontSize:11, opacity:.6, pointerEvents:'none'}}/></div>; }
export default memo(Scene);
