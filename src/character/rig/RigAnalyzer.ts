import * as THREE from 'three';

export interface RigNode {
  uuid: string;
  name: string;
  parentUuid?: string;
  children: string[];
  semanticType: 'root' | 'spine' | 'head' | 'arm' | 'leg' | 'hand' | 'foot' | 'tail' | 'wing' | 'appendage' | 'accessory' | 'unknown';
  side: 'left' | 'right' | 'center';
  physicsEnabled: boolean;
  restWorldPosition: THREE.Vector3;
  restWorldRotation: THREE.Quaternion;
  isBone: boolean;
}

export class RigAnalyzer {
  public findNodeBySemantic(semanticType: string, isLeft?: boolean): RigNode | undefined {
    for (const node of this.nodes.values()) {
      if (node.semanticType === semanticType && (isLeft === undefined || (isLeft ? node.side === 'left' : node.side === 'right'))) {
        return node;
      }
    }
    return undefined;
  }

  public getNodesBySemantic(semanticType: string): RigNode[] {
    const results: RigNode[] = [];
    for (const node of this.nodes.values()) {
      if (node.semanticType === semanticType) {
        results.push(node);
      }
    }
    return results;
  }
  public nodes: Map<string, RigNode> = new Map();

  public analyze(scene: THREE.Object3D) {
    this.nodes.clear();
    
    // 1. Discover actual skinned bones
    const discoveredBones = new Set<string>();
    scene.traverse((child: any) => {
      if (child.isSkinnedMesh && child.skeleton && child.skeleton.bones) {
        child.skeleton.bones.forEach((b: any) => {
          discoveredBones.add(b.uuid);
        });
      }
    });

    // 2. Build graph and semantic mapping
    scene.traverse((child: any) => {
      const isActualBone = child.isBone || child.type === 'Bone' || discoveredBones.has(child.uuid);
      const isStructural = child.type === 'Object3D' || child.type === 'Group' || child.isMesh;
      
      // Exclude root scene
      if (child.parent && child.parent.type === 'Scene') return;

      const n = child.name.toLowerCase();
      let semanticType: RigNode['semanticType'] = 'unknown';
      let side: RigNode['side'] = 'center';

      if (n.includes('l_') || n.includes('left')) side = 'left';
      else if (n.includes('r_') || n.includes('right')) side = 'right';

      if (n.includes('spine') || n.includes('torso') || n.includes('chest') || n.includes('abdomen') || n.includes('pelvis') || n.includes('root') || n.includes('hip')) semanticType = 'spine';
      else if (n.includes('head') || n.includes('neck')) semanticType = 'head';
      else if (n.includes('arm') || n.includes('shoulder') || n.includes('elbow') || n.includes('forearm')) semanticType = 'arm';
      else if (n.includes('hand') || n.includes('finger') || n.includes('thumb')) semanticType = 'hand';
      else if (n.includes('leg') || n.includes('thigh') || n.includes('calf') || n.includes('knee')) semanticType = 'leg';
      else if (n.includes('foot') || n.includes('toe') || n.includes('heel')) semanticType = 'foot';
      else if (n.includes('tail')) semanticType = 'tail';
      else if (n.includes('wing')) semanticType = 'wing';
      else if (n.includes('hair') || n.includes('ear') || n.includes('breast') || n.includes('boob') || n.includes('glute') || n.includes('butt')) semanticType = 'accessory';

      let looksLikeBone = isActualBone;
      if (!looksLikeBone && semanticType !== 'unknown') looksLikeBone = true;
      if (!looksLikeBone && isStructural) looksLikeBone = true;

      if (looksLikeBone) {
        const worldPos = new THREE.Vector3();
        const worldQuat = new THREE.Quaternion();
        child.getWorldPosition(worldPos);
        child.getWorldQuaternion(worldQuat);

        this.nodes.set(child.uuid, {
          uuid: child.uuid,
          name: child.name,
          parentUuid: child.parent?.uuid,
          children: [],
          semanticType,
          side,
          physicsEnabled: ['head', 'spine', 'arm', 'leg', 'tail', 'accessory'].includes(semanticType),
          restWorldPosition: worldPos,
          restWorldRotation: worldQuat,
          isBone: true,
        });
      }
    });

    // 3. Link children
    for (const [uuid, node] of this.nodes) {
      if (node.parentUuid && this.nodes.has(node.parentUuid)) {
        this.nodes.get(node.parentUuid)!.children.push(uuid);
      }
    }
  }

  public getPhysicsChains() {
     // Here we could extract continuous chains for secondary motion/ragdoll
     return [];
  }
}
