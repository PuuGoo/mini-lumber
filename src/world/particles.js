import * as THREE from 'three';

export class ParticleSystem {
  constructor(scene, worldLabelsContainer) {
    this.scene = scene;
    this.labelsEl = worldLabelsContainer;
    this.particles = [];
    this.floatingTexts = [];

    this.chipGeo = new THREE.BoxGeometry(0.16, 0.08, 0.16);
    this.smokeGeo = new THREE.SphereGeometry(0.14, 6, 6);
    this.ringGeo = new THREE.RingGeometry(0.4, 0.68, 24);
    this.ringGeo.rotateX(-Math.PI / 2);

    this.chipMat = new THREE.MeshLambertMaterial({ color: 0xd99b52 });
    this.leafMat = new THREE.MeshLambertMaterial({ color: 0x45f256 });
    this.sparkMat = new THREE.MeshBasicMaterial({ color: 0xffd43b });
  }

  spawnWoodChips(pos, count = 8, includeLeaves = false) {
    for (let i = 0; i < count; i++) {
      const mat = includeLeaves && i % 2 === 0 ? this.leafMat : this.chipMat;
      const mesh = new THREE.Mesh(this.chipGeo, mat);
      mesh.position.set(
        pos.x + (Math.random() - 0.5) * 0.7,
        (pos.y || 0.5) + Math.random() * 0.5,
        pos.z + (Math.random() - 0.5) * 0.7
      );
      mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      this.scene.add(mesh);

      this.particles.push({
        mesh,
        vx: (Math.random() - 0.5) * 5.2,
        vy: 2.8 + Math.random() * 3.8,
        vz: (Math.random() - 0.5) * 5.2,
        rotSpeed: (Math.random() - 0.5) * 12,
        gravity: 13.5,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.3,
        type: 'chip',
      });
    }
  }

  spawnSmoke(pos) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xf8f9fa,
      transparent: true,
      opacity: 0.75,
    });
    const mesh = new THREE.Mesh(this.smokeGeo, mat);
    mesh.position.copy(pos);
    this.scene.add(mesh);

    this.particles.push({
      mesh,
      vx: (Math.random() - 0.5) * 0.5,
      vy: 1.5 + Math.random() * 0.9,
      vz: (Math.random() - 0.5) * 0.5,
      gravity: -0.4,
      life: 0,
      maxLife: 0.65,
      type: 'smoke',
      disposeMat: true,
    });
  }

  spawnUpgradeBurst(pos, color = 0xffd43b) {
    const ringMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(this.ringGeo, ringMat);
    ring.position.set(pos.x, 0.15, pos.z);
    this.scene.add(ring);

    this.particles.push({
      mesh: ring,
      vx: 0,
      vy: 0,
      vz: 0,
      gravity: 0,
      life: 0,
      maxLife: 0.65,
      type: 'ring',
      disposeMat: true,
    });

    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(this.chipGeo, this.sparkMat);
      m.position.set(pos.x, 0.8, pos.z);
      this.scene.add(m);
      const angle = (i / 10) * Math.PI * 2;
      this.particles.push({
        mesh: m,
        vx: Math.cos(angle) * 4.2,
        vy: 3.5 + Math.random() * 2.5,
        vz: Math.sin(angle) * 4.2,
        rotSpeed: 9,
        gravity: 9.5,
        life: 0,
        maxLife: 0.55,
        type: 'chip',
      });
    }
  }

  spawnFloatingText(worldPos, text, color = '#40c057', scale = 1) {
    if (!this.labelsEl) return;
    const el = document.createElement('div');
    el.className = 'floating-popup';
    el.style.color = color;
    el.style.fontSize = `${Math.round(15 * scale)}px`;
    el.textContent = text;
    this.labelsEl.appendChild(el);

    this.floatingTexts.push({
      el,
      worldPos: new THREE.Vector3(worldPos.x, (worldPos.y || 1.2) + 0.6, worldPos.z),
      life: 0,
      maxLife: 1.15,
    });
  }

  update(dt, camera, frameRect) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        if (p.disposeMat && p.mesh.material) p.mesh.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }

      const t = p.life / p.maxLife;
      if (p.type === 'ring') {
        const s = 1 + t * 5.2;
        p.mesh.scale.set(s, s, s);
        p.mesh.material.opacity = 0.9 * (1 - t);
      } else if (p.type === 'smoke') {
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        const s = 0.7 + t * 1.9;
        p.mesh.scale.setScalar(s);
        p.mesh.material.opacity = 0.7 * (1 - t);
      } else {
        p.vy -= p.gravity * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y = Math.max(0.05, p.mesh.position.y + p.vy * dt);
        p.mesh.position.z += p.vz * dt;
        if (p.rotSpeed) {
          p.mesh.rotation.x += p.rotSpeed * dt;
          p.mesh.rotation.z += p.rotSpeed * dt;
        }
        p.mesh.scale.setScalar(1 - t * 0.45);
      }
    }

    if (!camera || !frameRect || frameRect.width === 0) return;

    const proj = new THREE.Vector3();
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life += dt;
      if (ft.life >= ft.maxLife) {
        ft.el.remove();
        this.floatingTexts.splice(i, 1);
        continue;
      }

      const t = ft.life / ft.maxLife;
      proj.copy(ft.worldPos);
      proj.y += t * 2.1;
      proj.project(camera);

      if (proj.z > 1) {
        ft.el.style.display = 'none';
        continue;
      }
      const x = (proj.x * 0.5 + 0.5) * frameRect.width;
      const y = (-proj.y * 0.5 + 0.5) * frameRect.height;
      ft.el.style.display = 'block';
      ft.el.style.transform = `translate(-50%, -50%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      ft.el.style.opacity = (1 - Math.pow(t, 2)).toFixed(2);
    }
  }
}
