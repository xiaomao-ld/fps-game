import * as THREE from 'three';

// 武器：挂在相机上的枪模型、命中扫描（raycast）、弹药/换弹、后坐力与枪口闪光。
export class Weapon {
  constructor(camera, scene) {
    this.camera = camera;
    this.scene = scene;

    this.magSize = 30;
    this.ammo = this.magSize;
    this.fireRate = 0.11;      // 每秒射速间隔（自动）
    this.cooldown = 0;
    this.reloading = false;
    this.reloadTime = 1.5;
    this.reloadTimer = 0;
    this.damage = 25;

    this.recoil = 0;
    this.flashTimer = 0;
    this.swayT = 0;

    this.targets = [];   // 敌人网格（含 userData.enemy）
    this.blockers = [];  // 障碍物网格（userData.isWall）
    this.raycaster = new THREE.Raycaster();

    this.buildGun();
    this.basePos = new THREE.Vector3(0.3, -0.28, -0.55);
    this.group.position.copy(this.basePos);
  }

  buildGun() {
    this.group = new THREE.Group();
    const steel = new THREE.MeshStandardMaterial({ color: 0x1c2128, roughness: 0.35, metalness: 0.75 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x0b0d11, roughness: 0.5, metalness: 0.5 });
    const accent = new THREE.MeshStandardMaterial({
      color: 0x35e0c0, roughness: 0.4, metalness: 0.2,
      emissive: 0x0c3b30, emissiveIntensity: 0.8,
    });

    const box = (w, h, d, mat) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      this.group.add(m);
      return m;
    };

    box(0.06, 0.06, 0.6, steel).position.set(0, 0.03, -0.42);            // 枪管
    box(0.1, 0.13, 0.5, steel).position.set(0, 0, -0.2);                 // 机匣
    box(0.08, 0.2, 0.09, dark).position.set(0, -0.15, 0.06);             // 握把
    box(0.09, 0.11, 0.26, dark).position.set(0, 0.02, 0.16);             // 枪托
    box(0.035, 0.045, 0.03, accent).position.set(0, 0.1, -0.34);         // 准星
    box(0.06, 0.05, 0.22, steel).position.set(0, -0.02, -0.1);           // 护木
    const mag = box(0.07, 0.16, 0.11, dark); mag.position.set(0, -0.12, -0.1); mag.rotation.x = 0.15; // 弹匣

    // 枪口闪光（点光源 + 小球）
    this.muzzleLight = new THREE.PointLight(0xffcc66, 0, 8, 2);
    this.muzzleLight.position.set(0, 0.03, -0.75);
    this.group.add(this.muzzleLight);

    this.muzzleSprite = new THREE.Mesh(
      new THREE.SphereGeometry(0.05, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffe08a })
    );
    this.muzzleSprite.position.set(0, 0.03, -0.78);
    this.muzzleSprite.visible = false;
    this.group.add(this.muzzleSprite);

    // 让枪始终绘制在最上层，避免穿墙
    this.group.traverse((o) => {
      if (o.isMesh) {
        o.material.depthTest = false;
        o.renderOrder = 999;
        o.frustumCulled = false;
      }
    });

    this.camera.add(this.group);
  }

  setMuzzle(on) {
    this.muzzleLight.intensity = on ? 3.2 : 0;
    this.muzzleSprite.visible = on;
    if (on) this.muzzleSprite.scale.setScalar(0.7 + Math.random() * 0.9);
  }

  startReload() {
    if (this.reloading || this.ammo === this.magSize) return;
    this.reloading = true;
    this.reloadTimer = this.reloadTime;
  }

  // firing：左键是否按住；onHit：命中回调({type, enemy, point})
  update(dt, firing, moving, onHit) {
    if (this.cooldown > 0) this.cooldown -= dt;

    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.ammo = this.magSize;
        this.reloading = false;
      }
    }

    this.recoil = Math.max(0, this.recoil - dt * 7);
    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) this.setMuzzle(false);
    }

    this.swayT += dt;
    const bob = moving ? Math.sin(this.swayT * 9) * 0.012 : Math.sin(this.swayT * 2) * 0.004;
    this.group.position.copy(this.basePos);
    this.group.position.z += this.recoil * 0.09;   // 后坐力后移
    this.group.position.y += this.recoil * 0.05 + bob;
    this.group.rotation.x = this.recoil * 0.22;

    if (firing) this.tryFire(onHit);
  }

  tryFire(onHit) {
    if (this.reloading || this.cooldown > 0) return;
    if (this.ammo <= 0) {
      this.startReload();
      return;
    }

    this.ammo--;
    this.cooldown = this.fireRate;
    this.recoil = 1;
    this.setMuzzle(true);
    this.flashTimer = 0.05;

    this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
    const all = this.targets.concat(this.blockers);
    if (all.length === 0) return;
    const hits = this.raycaster.intersectObjects(all, true);
    if (hits.length === 0) return;

    const hit = hits[0];
    const obj = hit.object;
    if (obj.userData.isTarget && obj.userData.enemy) {
      onHit({ type: 'enemy', enemy: obj.userData.enemy, point: hit.point });
    } else {
      onHit({ type: 'world', point: hit.point });
    }
  }
}
