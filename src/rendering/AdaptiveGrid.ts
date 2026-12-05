import * as THREE from 'three';

const HALF = 50; // lines from -HALF..HALF in local (cell) units

const vertexShader = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec2 vLocal;
void main() {
  vLocal = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  #include <logdepthbuf_vertex>
}
`;

const fragmentShader = /* glsl */ `
#include <logdepthbuf_pars_fragment>
uniform vec3 uColor;
uniform float uOpacity;
uniform float uExtent;
uniform vec2 uCenter;
varying vec2 vLocal;
void main() {
  #include <logdepthbuf_fragment>
  // fade with distance from the camera target (computed per fragment: lines only have end vertices)
  float d = length(vLocal - uCenter) / uExtent;
  float fade = 1.0 - smoothstep(0.2, 1.0, d);
  gl_FragColor = vec4(uColor, uOpacity * fade);
  #include <colorspace_fragment>
}
`;

function makeGridGeometry(): THREE.BufferGeometry {
  const pts: number[] = [];
  for (let i = -HALF; i <= HALF; i++) {
    pts.push(i, -HALF, 0, i, HALF, 0);
    pts.push(-HALF, i, 0, HALF, i, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  return g;
}

function makeMaterial(color: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: 0.5 },
      uExtent: { value: HALF },
      uCenter: { value: new THREE.Vector2() },
    },
    transparent: true,
    depthWrite: false,
  });
}

/**
 * A two-level grid on the XY plane (z = 0) whose cell size follows the camera distance in powers
 * of ten, so the grid is useful from metres to light-years. Lines always lie on exact multiples of
 * the cell size in world coordinates.
 */
export class AdaptiveGrid {
  readonly group = new THREE.Group();
  private minor: THREE.LineSegments;
  private major: THREE.LineSegments;
  private minorMat: THREE.ShaderMaterial;
  private majorMat: THREE.ShaderMaterial;
  /** Current minor cell size (m). */
  cellSize = 1;

  constructor() {
    const geom = makeGridGeometry();
    this.minorMat = makeMaterial(0x34507a);
    this.majorMat = makeMaterial(0x4a6ea3);
    this.minor = new THREE.LineSegments(geom, this.minorMat);
    this.major = new THREE.LineSegments(geom, this.majorMat);
    this.minor.frustumCulled = false;
    this.major.frustumCulled = false;
    this.minor.renderOrder = -2;
    this.major.renderOrder = -1;
    this.group.add(this.minor, this.major);
  }

  update(target: THREE.Vector3, distance: number): void {
    const l = Math.log10(Math.max(distance, 1e-12));
    const k = Math.floor(l);
    const frac = l - k;
    const c = Math.pow(10, k - 1);
    const C = c * 10;
    this.cellSize = c;
    const place = (obj: THREE.LineSegments, mat: THREE.ShaderMaterial, cell: number) => {
      const gx = Math.round(target.x / cell) * cell;
      const gy = Math.round(target.y / cell) * cell;
      obj.position.set(gx, gy, 0);
      obj.scale.setScalar(cell);
      (mat.uniforms.uCenter.value as THREE.Vector2).set((target.x - gx) / cell, (target.y - gy) / cell);
    };
    place(this.minor, this.minorMat, c);
    place(this.major, this.majorMat, C);
    this.minorMat.uniforms.uOpacity.value = 0.45 * (1 - frac);
    this.majorMat.uniforms.uOpacity.value = 0.45;
  }

  set visible(v: boolean) {
    this.group.visible = v;
  }
}
