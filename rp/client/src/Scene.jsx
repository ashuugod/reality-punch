import {Canvas, useFrame} from '@react-three/fiber'; import {useRef} from 'react';
export const bus = {me:{l:[0,-.6],r:[0,-.6],ext:{l:0,r:0}}, op:{l:[0,-.6],r:[0,-.6],ext:{l:0,r:0}}, shake:0};
const EXT = {jab:['l'], cross:['r'], lhook:['l'], rhook:['r'], upper:['r']};
export const animPunch = (who, type) => (EXT[type]||[]).forEach(h => bus[who].ext[h] = 1);
function Glove({side, mine}) { const m = useRef();
  useFrame((_, d) => { const s = mine ? bus.me : bus.op, [x, y] = s[side]; s.ext[side] = Math.max(0, s.ext[side]-d*3.5); const e = s.ext[side];
    const t = mine ? [x*.5, 1.35+y*.3, -.5-e*1.3] : [-x*.5, 1.3+y*.3, -1.8+e*1.0];
    m.current.position.lerp({x:t[0], y:t[1], z:t[2]}, Math.min(1, d*18)); });
  return <mesh ref={m} castShadow scale={[1,1,1.25]}><sphereGeometry args={[.13,24,24]}/><meshStandardMaterial color={mine?'#c11':'#16c'} roughness={.35} metalness={.1}/></mesh>; }
function Rig() { useFrame(({camera}) => { const s = bus.shake; bus.shake *= .9; camera.position.set((Math.random()-.5)*s, 1.7+(Math.random()-.5)*s, 0); }); return null; }
export default function Scene() {
  return <Canvas shadows camera={{position:[0,1.7,0], fov:70}} dpr={[1,1.5]}>
    <color attach="background" args={['#07070c']}/><fog attach="fog" args={['#07070c', 6, 18]}/>
    <ambientLight intensity={.3}/><spotLight position={[0,7,0]} intensity={90} angle={.8} penumbra={.5} castShadow/>
    <mesh rotation-x={-Math.PI/2} receiveShadow><planeGeometry args={[7,7]}/><meshStandardMaterial color="#2b3a55" roughness={.9}/></mesh>
    {[.7,1.1,1.5].map(y => [[0,y,-3.5,0],[0,y,3.5,0],[-3.5,y,0,1],[3.5,y,0,1]].map(([x,yy,z,r],k) => <mesh key={y+'-'+k} position={[x,yy,z]} rotation-z={Math.PI/2} rotation-y={r?Math.PI/2:0}><cylinderGeometry args={[.025,.025,7]}/><meshStandardMaterial color="#d33"/></mesh>))}
    <group position={[0,0,-2.2]}>
      <mesh position={[0,1.15,0]} castShadow><boxGeometry args={[.6,.8,.3]}/><meshStandardMaterial color="#c9956b"/></mesh>
      <mesh position={[0,.55,0]} castShadow><boxGeometry args={[.55,.5,.3]}/><meshStandardMaterial color="#222"/></mesh>
      <mesh position={[0,1.8,0]} castShadow><sphereGeometry args={[.17,24,24]}/><meshStandardMaterial color="#c9956b"/></mesh>
      <mesh position={[-.15,.1,0]}><boxGeometry args={[.2,.9,.2]}/><meshStandardMaterial color="#c9956b"/></mesh>
      <mesh position={[.15,.1,0]}><boxGeometry args={[.2,.9,.2]}/><meshStandardMaterial color="#c9956b"/></mesh>
    </group>
    <Glove side="l" mine/><Glove side="r" mine/>
    <group position={[0,0,-.4]}><Glove side="l"/><Glove side="r"/></group>
    <Rig/></Canvas>; }
