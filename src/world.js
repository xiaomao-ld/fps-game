import * as THREE from 'three';

// 世界：地板、四周墙体、内部掩体、灯光，并维护碰撞矩形与敌人出生点。
export class World {
  constructor(scene) {
    this.scene = scene;
    this.colliders = [];      // {minX,minZ,maxX,maxZ} 用于玩家/敌人碰撞
    this.blockerMeshes = [];  // 可被子弹命中的障碍物网格
    this.spawnPoints = [];    // 敌人出生点
    this.build();
  }

  addCollider(minX, minZ, maxX, maxZ) {
    this.colliders.push({ minX, minZ, maxX, maxZ });
  }

  build() {
    const scene = this.scene;
    scene.background = new THREE.Color(0x0a0e17);
    scene.fog = new THREE.Fog(0x0a0e17, 25, 95);

    // —— 灯光 ——
    const hemi = new THREE.HemisphereLight(0x8899cc, 0x1a2233, 0.85);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff1de, 1.7);
    sun.position.set(35, 45, 25);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -55;
    sun.shadow.camera.right = 55;
    sun.shadow.camera.top = 55;
    sun.shadow.camera.bottom = -55;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 140;
    sun.shadow.bias = -0.0004;
    scene.add(sun);

    // —— 地板 ——
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(220, 220),
      new THREE.MeshStandardMaterial({ color: 0x171e2c, roughness: 0.92, metalness: 0.05 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const grid = new THREE.GridHelper(220, 110, 0x2c3a52, 0x1b2434);
    grid.position.y = 0.02;
    scene.add(grid);

    // —— 四周墙体 ——
    const WALL_H = 6, WALL_T = 1, HALF = 40;
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x202a3c, roughness: 0.7, metalness: 0.2 });
    const walls = [
      { x: 0, z: -HALF, w: HALF * 2 + WALL_T, d: WALL_T }, // 北
      { x: 0, z: HALF, w: HALF * 2 + WALL_T, d: WALL_T },  // 南
      { x: -HALF, z: 0, w: WALL_T, d: HALF * 2 + WALL_T }, // 西
      { x: HALF, z: 0, w: WALL_T, d: HALF * 2 + WALL_T },  // 东
    ];
    for (const w of walls) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w.w, WALL_H, w.d), wallMat);
      mesh.position.set(w.x, WALL_H / 2, w.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.isWall = true;
      scene.add(mesh);
      this.blockerMeshes.push(mesh);
      this.addCollider(w.x - w.w / 2, w.z - w.d / 2, w.x + w.w / 2, w.z + w.d / 2);
    }

    // —— 内部掩体：柱子 + 箱子 ——
    const obstacles = [
      { x: 12, z: 12, w: 2, d: 2, h: 4, color: 0x2b3a55, pillar: true },
      { x: 12, z: -12, w: 2, d: 2, h: 4, color: 0x2b3a55, pillar: true },
      { x: -12, z: 12, w: 2, d: 2, h: 4, color: 0x2b3a55, pillar: true },
      { x: -12, z: -12, w: 2, d: 2, h: 4, color: 0x2b3a55, pillar: true },
      { x: 0, z: 20, w: 3, d: 3, h: 2.2, color: 0x3d4d6b, pillar: false },
      { x: 0, z: -20, w: 3, d: 3, h: 2.2, color: 0x3d4d6b, pillar: false },
      { x: 24, z: 0, w: 3, d: 3, h: 2.2, color: 0x3d4d6b, pillar: false },
      { x: -24, z: 0, w: 3, d: 3, h: 2.2, color: 0x3d4d6b, pillar: false },
      { x: 20, z: 18, w: 2.5, d: 2.5, h: 2.2, color: 0x465a80, pillar: false },
      { x: 20, z: -18, w: 2.5, d: 2.5, h: 2.2, color: 0x465a80, pillar: false },
      { x: -20, z: 18, w: 2.5, d: 2.5, h: 2.2, color: 0x465a80, pillar: false },
      { x: -20, z: -18, w: 2.5, d: 2.5, h: 2.2, color: 0x465a80, pillar: false },
    ];

    for (const o of obstacles) {
      const mat = new THREE.MeshStandardMaterial({ color: o.color, roughness: 0.6, metalness: 0.35 });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(o.w, o.h, o.d), mat);
      mesh.position.set(o.x, o.h / 2, o.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.isWall = true;
      scene.add(mesh);
      this.blockerMeshes.push(mesh);
      this.addCollider(o.x - o.w / 2, o.z - o.d / 2, o.x + o.w / 2, o.z + o.d / 2);

      // 顶部霓虹发光条，增强氛围
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(o.w + 0.06, 0.08, o.d + 0.06),
        new THREE.MeshBasicMaterial({ color: 0x35e0c0 })
      );
      strip.position.set(o.x, o.h + 0.04, o.z);
      scene.add(strip);
    }

    // —— 敌人出生点（靠近墙边、离中心较远）——
    const s = 34;
    this.spawnPoints = [
      new THREE.Vector3(0, 0, -s), new THREE.Vector3(0, 0, s),
      new THREE.Vector3(-s, 0, 0), new THREE.Vector3(s, 0, 0),
      new THREE.Vector3(-s, 0, -s), new THREE.Vector3(s, 0, -s),
      new THREE.Vector3(-s, 0, s), new THREE.Vector3(s, 0, s),
    ];
  }
}
