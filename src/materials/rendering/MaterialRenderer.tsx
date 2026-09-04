import React, { useRef, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { SurfaceContactMapper } from '../surface/SurfaceContactMapper';
import * as THREE from 'three';
import { MaterialRuntime } from '../core/MaterialRuntime';

export const MaterialRenderer: React.FC = () => {
  const runtime = MaterialRuntime.getInstance();
  const { scene } = useThree();
  
  React.useEffect(() => {
    SurfaceContactMapper.getInstance().setSceneRoot(scene);
  }, [scene]);
  
  const dropletMeshRef = useRef<THREE.InstancedMesh>(null);
  const wetnessMeshRef = useRef<THREE.InstancedMesh>(null);
  
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame((state, delta) => {
    // Cap delta to prevent huge jumps if tab inactive
    const dt = Math.min(delta, 0.1);
    runtime.update(dt);
    
    // Update droplet instances
    if (dropletMeshRef.current) {
      const droplets = runtime.waterDropletSystem.getDroplets();
      dropletMeshRef.current.count = droplets.length;
      droplets.forEach((droplet, i) => {
        dummy.position.copy(droplet.position);
        
        // Stretch droplet along velocity if airborne
        if (droplet.state === 'AIRBORNE') {
           const speed = droplet.velocity.length();
           if (speed > 0.1) {
              dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0), droplet.velocity.clone().normalize());
              dummy.scale.set(droplet.size, droplet.size * (1 + speed * 0.2), droplet.size);
           } else {
              dummy.quaternion.identity();
              dummy.scale.set(droplet.size, droplet.size, droplet.size);
           }
        } else {
           // Flatten onto surface
           if (droplet.surfaceNormal) {
             dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0), droplet.surfaceNormal);
             dummy.scale.set(droplet.size, droplet.size * 0.2, droplet.size);
           } else {
             dummy.quaternion.identity();
             dummy.scale.set(droplet.size, droplet.size, droplet.size);
           }
        }
        
        dummy.updateMatrix();
        dropletMeshRef.current!.setMatrixAt(i, dummy.matrix);
      });
      dropletMeshRef.current.instanceMatrix.needsUpdate = true;
    }
    
    // Update wetness instances (as simple decals/spots for now)
    if (wetnessMeshRef.current) {
      const nodes = runtime.surfaceWetnessSystem.getNodes();
      wetnessMeshRef.current.count = nodes.length;
      nodes.forEach((node, i) => {
        dummy.position.copy(node.position);
        dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1), node.normal); // Decals usually point Z out
        
        // Offset slightly along normal to prevent z-fighting
        dummy.position.addScaledVector(node.normal, 0.005);
        
        const scale = node.radius * (0.5 + node.intensity * 0.5);
        dummy.scale.set(scale, scale, 1);
        
        dummy.updateMatrix();
        wetnessMeshRef.current!.setMatrixAt(i, dummy.matrix);
        wetnessMeshRef.current!.setColorAt(i, new THREE.Color().setHSL(0.6, 0.8, 0.4).multiplyScalar(node.intensity));
      });
      wetnessMeshRef.current.instanceMatrix.needsUpdate = true;
      if (wetnessMeshRef.current.instanceColor) {
        wetnessMeshRef.current.instanceColor.needsUpdate = true;
      }
    }
  });

  return (
    <>
      {/* Water Droplets */}
      <instancedMesh ref={dropletMeshRef} args={[undefined, undefined, 1000]} frustumCulled={false}>
        <sphereGeometry args={[1, 8, 8]} />
        <meshPhysicalMaterial 
          color="#3b82f6" 
          transparent 
          opacity={0.8}
          transmission={0.9}
          ior={1.33}
          roughness={0}
        />
      </instancedMesh>
      
      {/* Wetness Patches */}
      <instancedMesh ref={wetnessMeshRef} args={[undefined, undefined, 2000]} frustumCulled={false}>
        <circleGeometry args={[1, 16]} />
        <meshPhysicalMaterial 
          color="#3b82f6"
          transparent
          opacity={0.5}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-1}
          roughness={0}
          clearcoat={1.0}
        />
      </instancedMesh>
    </>
  );
};
