import * as THREE from 'three';

function labelSprite(text: string, color: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = color;
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 32, 34);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
  sprite.scale.setScalar(0.55);
  return sprite;
}

/** Small XYZ orientation indicator rendered in a corner of the viewport. */
export class OrientationGizmo {
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1.5, 1.5, 1.5, -1.5, 0.1, 10);

  constructor() {
    const axes: [THREE.Vector3, number, string, string][] = [
      [new THREE.Vector3(1, 0, 0), 0xff5a5a, 'X', '#ff7a7a'],
      [new THREE.Vector3(0, 1, 0), 0x5ad17a, 'Y', '#7fe39a'],
      [new THREE.Vector3(0, 0, 1), 0x5a9bff, 'Z', '#86b6ff'],
    ];
    for (const [dir, color, text, css] of axes) {
      const arrow = new THREE.ArrowHelper(dir, new THREE.Vector3(), 1, color, 0.28, 0.14);
      this.scene.add(arrow);
      const neg = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), dir.clone().multiplyScalar(-0.8)]),
        new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.35 }),
      );
      this.scene.add(neg);
      const s = labelSprite(text, css);
      s.position.copy(dir).multiplyScalar(1.28);
      this.scene.add(s);
    }
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    this.scene.add(dot);
  }

  /** Renders into the given rectangle (CSS pixels, relative to the canvas). */
  render(renderer: THREE.WebGLRenderer, mainCamera: THREE.Camera, rect: { left: number; bottom: number; size: number }): void {
    const dir = new THREE.Vector3(0, 0, 1).applyQuaternion(mainCamera.quaternion);
    this.camera.position.copy(dir.multiplyScalar(4));
    this.camera.quaternion.copy(mainCamera.quaternion);
    this.camera.updateMatrixWorld();
    renderer.setScissorTest(true);
    renderer.setScissor(rect.left, rect.bottom, rect.size, rect.size);
    renderer.setViewport(rect.left, rect.bottom, rect.size, rect.size);
    renderer.clearDepth();
    renderer.render(this.scene, this.camera);
    renderer.setScissorTest(false);
  }
}
