import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import type { Vec3 } from '../physics/vector';
import type { CameraController } from './CameraController';

export type PlacementPlane = 'XY' | 'XZ' | 'YZ';

const NORMALS: Record<PlacementPlane, THREE.Vector3> = {
  XY: new THREE.Vector3(0, 0, 1),
  XZ: new THREE.Vector3(0, 1, 0),
  YZ: new THREE.Vector3(1, 0, 0),
};

function fmt(n: number): string {
  if (n === 0) return '0';
  const a = Math.abs(n);
  return a >= 1e5 || a < 1e-2 ? n.toExponential(3) : n.toPrecision(5);
}

/**
 * Interactive placement on a coordinate plane: shows the chosen plane, a hover marker under the
 * pointer, and a preview sphere at the exact coordinates entered in the creation panel, with
 * guide lines down to the plane.
 */
export class PlacementController {
  readonly group = new THREE.Group();
  plane: PlacementPlane = 'XY';
  /** Value of the third coordinate defining the plane (e.g. z for the XY plane). */
  offset = 0;
  picking = false;
  previewVisible = false;
  private previewPos: Vec3 = { x: 0, y: 0, z: 0 };
  private previewRadius = 1;
  private preview: THREE.Mesh;
  private previewWire: THREE.Mesh;
  private planeMesh: THREE.Mesh;
  private hover: THREE.Mesh;
  private guide: THREE.LineSegments;
  private label: CSS2DObject;
  private hoverPoint: Vec3 | null = null;

  constructor(scene: THREE.Scene) {
    scene.add(this.group);
    this.preview = new THREE.Mesh(
      new THREE.SphereGeometry(1, 32, 20),
      new THREE.MeshBasicMaterial({ color: 0x7cc4ff, transparent: true, opacity: 0.35, depthWrite: false }),
    );
    this.previewWire = new THREE.Mesh(
      new THREE.SphereGeometry(1, 16, 10),
      new THREE.MeshBasicMaterial({ color: 0xbfe2ff, wireframe: true, transparent: true, opacity: 0.6 }),
    );
    this.planeMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ color: 0x3b82f6, transparent: true, opacity: 0.07, side: THREE.DoubleSide, depthWrite: false }),
    );
    this.hover = new THREE.Mesh(
      new THREE.RingGeometry(0.7, 1, 32),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthTest: false }),
    );
    this.guide = new THREE.LineSegments(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(18), 3)),
      new THREE.LineDashedMaterial({ color: 0x9fd0ff, dashSize: 1, gapSize: 0.6, transparent: true, opacity: 0.8 }),
    );
    this.guide.frustumCulled = false;
    const div = document.createElement('div');
    div.className = 'placement-label';
    this.label = new CSS2DObject(div);
    this.label.center.set(-0.1, 1.4);
    this.preview.add(this.label);
    this.group.add(this.preview, this.previewWire, this.planeMesh, this.hover, this.guide);
    this.group.visible = false;
  }

  setPreview(pos: Vec3 | null, radius = 1, color = '#7cc4ff'): void {
    this.previewVisible = pos !== null;
    if (pos) {
      this.previewPos = { ...pos };
      this.previewRadius = radius;
      (this.preview.material as THREE.MeshBasicMaterial).color.set(color);
      this.label.element.textContent = `(${fmt(pos.x)}, ${fmt(pos.y)}, ${fmt(pos.z)}) m`;
    }
  }

  /** Intersects a pointer ray with the placement plane. Returns null if parallel/behind. */
  intersect(ndc: THREE.Vector2, cam: CameraController): Vec3 | null {
    const rc = new THREE.Raycaster();
    rc.setFromCamera(ndc, cam.camera);
    const n = NORMALS[this.plane];
    const plane = new THREE.Plane(n.clone(), -this.offset);
    const out = new THREE.Vector3();
    const hit = rc.ray.intersectPlane(plane, out);
    if (!hit) return null;
    // remove rounding noise in the fixed coordinate
    const p = { x: out.x, y: out.y, z: out.z };
    if (this.plane === 'XY') p.z = this.offset;
    if (this.plane === 'XZ') p.y = this.offset;
    if (this.plane === 'YZ') p.x = this.offset;
    return p;
  }

  setHover(p: Vec3 | null): void {
    this.hoverPoint = p;
  }

  update(cam: CameraController, viewportHeight: number, minPixels: number): void {
    this.group.visible = this.previewVisible || this.picking;
    if (!this.group.visible) {
      this.label.visible = false;
      return;
    }
    const target = cam.target;
    const dist = cam.distance;
    // Plane highlight, centred on the camera target projected onto the plane
    this.planeMesh.visible = this.picking;
    if (this.picking) {
      const s = dist * 4;
      this.planeMesh.scale.set(s, s, 1);
      const c = target.clone();
      if (this.plane === 'XY') {
        c.z = this.offset;
        this.planeMesh.rotation.set(0, 0, 0);
      } else if (this.plane === 'XZ') {
        c.y = this.offset;
        this.planeMesh.rotation.set(Math.PI / 2, 0, 0);
      } else {
        c.x = this.offset;
        this.planeMesh.rotation.set(0, Math.PI / 2, 0);
      }
      this.planeMesh.position.copy(c);
    }
    this.hover.visible = this.picking && this.hoverPoint !== null;
    if (this.hoverPoint) {
      const hp = new THREE.Vector3(this.hoverPoint.x, this.hoverPoint.y, this.hoverPoint.z);
      this.hover.position.copy(hp);
      this.hover.scale.setScalar(8 * cam.worldPerPixel(hp, viewportHeight));
      this.hover.quaternion.copy(cam.camera.quaternion);
    }
    this.preview.visible = this.previewVisible;
    this.previewWire.visible = this.previewVisible;
    this.label.visible = this.previewVisible;
    this.guide.visible = this.previewVisible;
    if (this.previewVisible) {
      const p = new THREE.Vector3(this.previewPos.x, this.previewPos.y, this.previewPos.z);
      const r = Math.max(this.previewRadius, 0.5 * Math.max(minPixels, 8) * cam.worldPerPixel(p, viewportHeight));
      this.preview.position.copy(p);
      this.preview.scale.setScalar(r);
      this.previewWire.position.copy(p);
      this.previewWire.scale.setScalar(r * 1.02);
      // guide lines: drop to the XY plane (z=0), then to the X and Y axes
      const g = this.guide.geometry.getAttribute('position') as THREE.BufferAttribute;
      const a = g.array as Float32Array;
      this.guide.position.copy(p);
      const rel = (x: number, y: number, z: number, i: number) => {
        a[i] = x - p.x;
        a[i + 1] = y - p.y;
        a[i + 2] = z - p.z;
      };
      rel(p.x, p.y, p.z, 0);
      rel(p.x, p.y, 0, 3);
      rel(p.x, p.y, 0, 6);
      rel(p.x, 0, 0, 9);
      rel(p.x, p.y, 0, 12);
      rel(0, p.y, 0, 15);
      g.needsUpdate = true;
      const m = this.guide.material as THREE.LineDashedMaterial;
      const unit = 6 * cam.worldPerPixel(p, viewportHeight);
      m.dashSize = unit;
      m.gapSize = unit * 0.7;
      this.guide.computeLineDistances();
    }
  }
}
