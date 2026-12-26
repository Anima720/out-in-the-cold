import * as THREE from 'three';

// Three updates descendants before visibility testing. In these two
// containers an invisible direct Group is a parked chapter or a stowed
// model. Light targets, cameras, meshes and custom update hooks still run.
// Use the stock traversal inside each active branch, including hidden
// children that an LOD or the train batch may reveal during this frame.
function updateBranches(parent) {
  parent.updateWorldMatrix(false,false);
  parent.matrixWorldNeedsUpdate=false;
  const children=parent.children;
  for(let i=0,n=children.length;i<n;i++){
    const child=children[i];
    if(!child.visible && child.isGroup &&
       child.updateMatrixWorld===THREE.Object3D.prototype.updateMatrixWorld)continue;
    child.updateMatrixWorld(true);
  }
}

export class WorldScene extends THREE.Scene {
  updateMatrixWorld(force) {
    // Preserve explicit whole-tree refreshes for tools and simulation.
    if(force!==undefined || !this.matrixAutoUpdate || !this.matrixWorldAutoUpdate)
      return super.updateMatrixWorld(force);
    updateBranches(this);
  }
}

export class LoadoutGroup extends THREE.Group {
  updateMatrixWorld(force) {
    if(!this.matrixAutoUpdate || !this.matrixWorldAutoUpdate)
      return super.updateMatrixWorld(force);
    updateBranches(this);
  }
}
