import { memo, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/** A small authored exploration craft. Collision remains lane-based and unchanged. */
export const AstralExplorerShip = memo(({ lane, hasShield }: { lane: number; hasShield: boolean }) => {
  const ship = useRef<THREE.Group>(null), engines = useRef<THREE.Group>(null);
  const geometry = useMemo(() => {
    const shape = (points: number[][], depth: number) => {
      const outline = new THREE.Shape(); points.forEach(([x, y], i) => i ? outline.lineTo(x, y) : outline.moveTo(x, y)); outline.closePath();
      return new THREE.ExtrudeGeometry(outline, { depth, bevelEnabled: true, bevelSegments: 1, steps: 1, bevelSize: .035, bevelThickness: .035 });
    };
    return {
      hull: shape([[0,1.25],[.27,.42],[.32,-.72],[.14,-.94],[-.14,-.94],[-.32,-.72],[-.27,.42]], .18),
      wings: shape([[-.18,.3],[-1.02,-.57],[-.97,-.92],[-.3,-.55],[.3,-.55],[.97,-.92],[1.02,-.57],[.18,.3]], .065),
    };
  }, []);
  useEffect(() => () => { geometry.hull.dispose(); geometry.wings.dispose(); }, [geometry]);
  useFrame(({ clock }, delta) => {
    if (!ship.current) return;
    const dx = [-2.5, 0, 2.5][lane] - ship.current.position.x;
    ship.current.position.x = THREE.MathUtils.damp(ship.current.position.x, [-2.5, 0, 2.5][lane], 12, delta);
    ship.current.rotation.z = THREE.MathUtils.damp(ship.current.rotation.z, -THREE.MathUtils.clamp(dx * .25, -.32, .32), 10, delta);
    if (engines.current) engines.current.scale.z = 1 + Math.sin(clock.elapsedTime * 14) * .07;
  });
  return <group ref={ship} position={[0, -1.5, 5]} scale={.8}>
    <mesh geometry={geometry.wings} rotation={[-Math.PI/2,0,0]}><meshStandardMaterial color="#647c99" metalness={.75} roughness={.3}/></mesh>
    <mesh geometry={geometry.hull} rotation={[-Math.PI/2,0,0]}><meshStandardMaterial color="#d4deed" metalness={.6} roughness={.3}/></mesh>
    <mesh position={[0,.25,-.22]} scale={[.21,.17,.49]}><sphereGeometry args={[1,16,12]}/><meshStandardMaterial color="#23456b" emissive="#29c9f0" emissiveIntensity={.3} metalness={.8} roughness={.12}/></mesh>
    <mesh position={[0,.2,.55]}><boxGeometry args={[.045,.035,.54]}/><meshBasicMaterial color="#f5d791"/></mesh>
    {[-1,1].map(side=><group key={side}>
      <mesh position={[side*.58,.03,.6]} rotation={[Math.PI/2,0,0]}><cylinderGeometry args={[.14,.18,.65,12]}/><meshStandardMaterial color="#24334b" metalness={.85} roughness={.28}/></mesh>
      <mesh position={[side*.58,.03,.94]}><torusGeometry args={[.115,.03,6,12]}/><meshBasicMaterial color="#a3eeff"/></mesh>
      <mesh position={[side*.88,.1,.65]}><boxGeometry args={[.035,.045,.24]}/><meshBasicMaterial color={side<0?'#fe938c':'#80e5d3'}/></mesh>
    </group>)}
    <group ref={engines}>
      {[-.58,.58].map(x=><group key={x} position={[x,.03,1.27]}>
        <mesh rotation={[Math.PI/2,0,0]}><coneGeometry args={[.115,.65,10]}/><meshBasicMaterial color="#7de4ff" transparent opacity={.8}/></mesh>
        <mesh rotation={[Math.PI/2,0,0]} scale={[.5,1,.5]}><coneGeometry args={[.115,.8,8]}/><meshBasicMaterial color="#ecfbff"/></mesh>
      </group>)}
    </group>
    {hasShield&&<mesh scale={[1.25,.7,1.6]}><sphereGeometry args={[1,20,12]}/><meshBasicMaterial color="#6de7ff" wireframe transparent opacity={.18}/></mesh>}
  </group>;
});
AstralExplorerShip.displayName = 'AstralExplorerShip';

export const AstralRuins = memo(() => <group>
  <mesh position={[23,17,-100]}><sphereGeometry args={[15,24,16]}/><meshStandardMaterial color="#857fa6" roughness={1}/></mesh>
  <mesh position={[23,17,-100]} rotation={[1.1,.2,.25]}><ringGeometry args={[18,25,48]}/><meshBasicMaterial color="#b8a4cf" side={THREE.DoubleSide} transparent opacity={.24}/></mesh>
  {Array.from({length:12},(_,i)=><group key={i} position={[(i%2?1:-1)*(9+i%3*2),-2,-12-i*9]} rotation={[0,i*.7,(i%3-1)*.12]}>
    <mesh position={[0,3,0]}><boxGeometry args={[1.1,9+i%4,1.4]}/><meshStandardMaterial color="#566c91" emissive="#182c4a" emissiveIntensity={.4} roughness={.95}/></mesh>
    <mesh position={[0,6,0]} rotation={[0,0,.15]}><boxGeometry args={[3.6,.65,1.8]}/><meshStandardMaterial color="#6d82a4" emissive="#182c4a" emissiveIntensity={.35} roughness={.9}/></mesh>
    <mesh position={[0,2,.72]}><boxGeometry args={[.08,5,.02]}/><meshBasicMaterial color="#65cdd6" transparent opacity={.65}/></mesh>
  </group>)}
</group>);
AstralRuins.displayName='AstralRuins';
