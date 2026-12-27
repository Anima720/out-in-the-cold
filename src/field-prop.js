// Small weapons built procedurally in the same space as the field batches.
// The Y axis follows the bore. X is left and -Z is up.
import {THREE,V3} from './core.js';
import {mat4,colorize,triUV,rbox} from './geom.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const axis = new THREE.Matrix4().makeBasis(V3(0,1,0), V3(0,0,1), V3(1,0,0));
const black=0x171c20,poly=0x333936;
export class Prop {
  constructor() { this.parts = []; }
  add(g, color, transform) {
    g.applyMatrix4(transform);
    const type = color===black || color===poly ? 1 : 0;
    triUV(g, 3); colorize(g,new THREE.Color(color).convertLinearToSRGB());
    const n = g.attributes.position.count;
    g.setAttribute('part', new THREE.Uint8BufferAttribute(new Uint8Array(n).fill(type), 1));
    if (!g.index) {
      const idx = new Uint16Array(n);
      for (let i = 0; i < n; i++) idx[i] = i;
      g.setIndex(new THREE.BufferAttribute(idx, 1));
    }
    this.parts.push(g);
  }
  box(x, y, z, w, l, d, color, pitch = 0, bevel = 0) {
    this.add(rbox(w,l,d,Math.min(bevel,.235 * Math.min(w,l,d))), color, mat4(x,y,z,pitch));
  }
  rod(y, z, r, len, color, x = 0, r2 = r, seg = 8) {
    this.add(new THREE.CylinderGeometry(r,r2,len,seg), color, mat4(x,y,z));
  }
  // Extrude flat side profiles. The control points are in YZ millimetres.
  panel(profile, w, color, x = 0) {
    const path = new THREE.Shape(profile.map(([y,z]) => new THREE.Vector2(y/1000,z/1000)));
    const g = new THREE.ExtrudeGeometry(path, { depth: w, bevelEnabled: false });
    g.translate(0, 0, x - w/2);
    this.add(g, color, axis);
  }
  done() {
    const g = mergeGeometries(this.parts, false);
    g.computeBoundingSphere();
    return g;
  }
}
