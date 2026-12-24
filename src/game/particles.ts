import * as THREE from 'three';

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  gravity: number;
}

export class RacingParticlePool {
  readonly mesh: THREE.InstancedMesh;
  private slots: ParticleSlot[] = [];
  private cursor = 0;
  private readonly capacity: number;
  private readonly dummy = new THREE.Object3D();
  private readonly color = new THREE.Color();

  constructor(capacity = 260) {
    this.capacity = capacity;
    const geo = new THREE.DodecahedronGeometry(0.24, 0);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.9,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, capacity);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;

    for (let i = 0; i < capacity; i++) {
      this.slots.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.5,
        size: 0.5,
        gravity: 0,
      });
      this.dummy.position.set(0, -100, 0);
      this.dummy.scale.set(0, 0, 0);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, this.color.setHex(0xffffff));
    }
  }

  emit(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    hexColor: number,
    size = 0.7,
    maxLife = 0.45,
    gravity = -6
  ): void {
    const idx = this.cursor;
    this.cursor = (this.cursor + 1) % this.capacity;
    const s = this.slots[idx];
    s.active = true;
    s.x = x;
    s.y = y;
    s.z = z;
    s.vx = vx;
    s.vy = vy;
    s.vz = vz;
    s.life = 0;
    s.maxLife = maxLife;
    s.size = size;
    s.gravity = gravity;
    this.mesh.setColorAt(idx, this.color.setHex(hexColor));
    if (this.mesh.instanceColor) {
      this.mesh.instanceColor.needsUpdate = true;
    }
  }

  emitConfettiBurst(x: number, y: number, z: number): void {
    const palette = [0xfacc15, 0x38bdf8, 0xf43f5e, 0x84cc16, 0xf97316, 0xffffff];
    for (let i = 0; i < 42; i++) {
      const a = (i / 42) * Math.PI * 2;
      const spd = 4 + (i % 6) * 2.2;
      this.emit(
        x + (Math.random() - 0.5) * 4,
        y + 1.5,
        z + (Math.random() - 0.5) * 4,
        Math.cos(a) * spd,
        7 + Math.random() * 8,
        Math.sin(a) * spd,
        palette[i % palette.length],
        0.9,
        1.6,
        -9.5
      );
    }
  }

  update(dt: number): void {
    let anyChange = false;
    for (let i = 0; i < this.capacity; i++) {
      const s = this.slots[i];
      if (!s.active) continue;
      anyChange = true;
      s.life += dt;
      if (s.life >= s.maxLife) {
        s.active = false;
        this.dummy.position.set(0, -100, 0);
        this.dummy.scale.set(0, 0, 0);
        this.dummy.updateMatrix();
        this.mesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      s.vy += s.gravity * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      const remain = 1 - s.life / s.maxLife;
      const sc = s.size * (0.25 + remain * 0.85);
      this.dummy.position.set(s.x, s.y, s.z);
      this.dummy.rotation.set(s.life * 6, s.life * 4, 0);
      this.dummy.scale.set(sc, sc, sc);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    if (anyChange) {
      this.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
