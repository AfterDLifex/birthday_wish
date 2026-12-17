import * as THREE from 'three';
import type { Creature } from './world.models';
import { getWorldTextures } from './world-textures';

/* --------------------------------- sky bits ---------------------------------- */

export function makeCloud(rand: () => number): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.96,
    metalness: 0,
    transparent: true,
    opacity: 0.84,
    depthWrite: false,
  });
  const n = 5 + Math.floor(rand() * 4);
  for (let i = 0; i < n; i++) {
    const r = 2.2 + rand() * 3.8;
    const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 2), mat);
    const t = i / (n - 1) - 0.5;
    puff.position.set(t * 14 + (rand() - 0.5) * 2.5, (1 - Math.abs(t) * 1.4) * 1.6 + rand() * 0.9, (rand() - 0.5) * 4.5);
    puff.scale.set(1.3 + rand() * 0.4, 0.48 + rand() * 0.2, 1.0 + rand() * 0.3);
    g.add(puff);
  }
  return g;
}

export function makeSunGlow(): THREE.Sprite {
  const tex = getWorldTextures().softGlow;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: tex,
      color: '#fff1c8',
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  sprite.scale.setScalar(110);
  return sprite;
}

/* --------------------------------- princess ---------------------------------- */

/**
 * Builds a realistic articulated princess (or explorer) character with sculpted face,
 * multi-layered pleated silk gown, flowing hair, golden filigree tiara, and animated limbs.
 */
export function makeWanderer(opts?: { princess?: boolean }): THREE.Group {
  const princess = opts?.princess ?? false;
  const tex = getWorldTextures();
  const g = new THREE.Group();

  const skinMat = new THREE.MeshPhysicalMaterial({
    color: '#f4c7a8',
    roughness: 0.58,
    metalness: 0,
    sheen: 0.35,
    sheenRoughness: 0.7,
    sheenColor: new THREE.Color('#ff9d82'),
  });

  const gownMat = new THREE.MeshPhysicalMaterial({
    color: princess ? '#e66c9c' : '#d95e87',
    roughness: 0.46,
    metalness: 0.04,
    normalMap: tex.silk.normalMap,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughnessMap: tex.silk.roughnessMap,
    sheen: 1.0,
    sheenRoughness: 0.38,
    sheenColor: new THREE.Color('#ffd9e8'),
  });

  const bodiceMat = new THREE.MeshPhysicalMaterial({
    color: princess ? '#c94b7d' : '#b8426b',
    roughness: 0.42,
    metalness: 0.06,
    normalMap: tex.silk.normalMap,
    normalScale: new THREE.Vector2(0.3, 0.3),
    sheen: 0.9,
    sheenRoughness: 0.35,
    sheenColor: new THREE.Color('#ffc4dc'),
  });

  const organzaMat = new THREE.MeshPhysicalMaterial({
    color: '#ffe6f1',
    roughness: 0.32,
    metalness: 0,
    transparent: true,
    opacity: 0.36,
    iridescence: 0.55,
    iridescenceIOR: 1.3,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const goldMat = new THREE.MeshStandardMaterial({
    color: '#eab85a',
    roughness: 0.22,
    metalness: 0.88,
  });

  const hairMat = new THREE.MeshPhysicalMaterial({
    color: '#4c2c1a',
    roughness: 0.46,
    metalness: 0.05,
    sheen: 0.45,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color('#8f5a38'),
  });

  // 1. Pleated bell-gown skirt (LatheGeometry with vertical pleat undulations)
  const skirtProfile: THREE.Vector2[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const y = 0.05 + t * 0.84;
    const r = 0.49 * (1 - t * 0.66) + Math.sin(t * Math.PI) * 0.08;
    skirtProfile.push(new THREE.Vector2(r, y));
  }
  const skirtGeo = new THREE.LatheGeometry(skirtProfile, 36);
  const sp = skirtGeo.attributes['position'] as THREE.BufferAttribute;
  for (let i = 0; i < sp.count; i++) {
    const x = sp.getX(i);
    const y = sp.getY(i);
    const z = sp.getZ(i);
    const ang = Math.atan2(z, x);
    const drop = Math.max(0, 1 - (y - 0.05) / 0.84);
    const pleat = Math.sin(ang * 12) * 0.028 * drop + Math.sin(ang * 6 + 0.5) * 0.014 * drop;
    const rad = Math.hypot(x, z) || 1;
    sp.setX(i, x + (x / rad) * pleat);
    sp.setZ(i, z + (z / rad) * pleat);
  }
  skirtGeo.computeVertexNormals();
  const skirt = new THREE.Mesh(skirtGeo, gownMat);
  skirt.castShadow = true;
  skirt.receiveShadow = true;

  // sheer shimmering organza overskirt
  const overGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.51, 0.14),
      new THREE.Vector2(0.46, 0.36),
      new THREE.Vector2(0.35, 0.64),
      new THREE.Vector2(0.18, 0.89),
    ],
    28,
  );
  const overskirt = new THREE.Mesh(overGeo, organzaMat);

  // embroidered lace & gold hem trim
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.49, 0.024, 8, 32), goldMat);
  hem.rotation.x = Math.PI / 2;
  hem.position.y = 0.065;

  // 2. Subtle slippers peeking out when walking
  const legs: THREE.Group[] = [];
  const shoeMat = new THREE.MeshStandardMaterial({ color: '#ffd9e8', roughness: 0.35, metalness: 0.15 });
  for (const side of [-1, 1]) {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.1, 0.45, 0);
    const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.32, 4, 8), skinMat);
    calf.position.y = -0.22;
    const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), shoeMat);
    shoe.scale.set(0.85, 0.55, 1.45);
    shoe.position.set(0, -0.41, 0.03);
    legPivot.add(calf, shoe);
    g.add(legPivot);
    legs.push(legPivot);
  }

  // 3. Sculpted corset bodice + waist sash + back bow
  const bodiceGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.175, 0.86),
      new THREE.Vector2(0.16, 0.94),
      new THREE.Vector2(0.205, 1.07),
      new THREE.Vector2(0.185, 1.17),
      new THREE.Vector2(0.09, 1.22),
    ],
    20,
  );
  bodiceGeo.scale(1.08, 1, 0.82);
  const bodice = new THREE.Mesh(bodiceGeo, bodiceMat);
  bodice.castShadow = true;

  const sash = new THREE.Mesh(
    new THREE.TorusGeometry(0.178, 0.025, 8, 22),
    new THREE.MeshPhysicalMaterial({ color: '#ffd166', roughness: 0.32, metalness: 0.25, sheen: 0.8 }),
  );
  sash.rotation.x = Math.PI / 2;
  sash.scale.set(1.05, 0.84, 1);
  sash.position.y = 0.89;

  // back satin bow
  const bowGroup = new THREE.Group();
  bowGroup.position.set(0, 0.88, -0.17);
  const bowMat = new THREE.MeshPhysicalMaterial({ color: '#ffbfd8', roughness: 0.35, sheen: 1 });
  for (const side of [-1, 1]) {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.018, 6, 12), bowMat);
    loop.position.set(side * 0.055, 0.01, 0);
    loop.rotation.y = side * 0.35;
    bowGroup.add(loop);
  }

  // puff sleeves
  for (const side of [-1, 1]) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), bodiceMat);
    puff.scale.set(1.0, 0.88, 0.95);
    puff.position.set(side * 0.23, 1.14, 0);
    puff.castShadow = true;
    g.add(puff);
  }

  // neck & head group (allows subtle head turn / nod)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.22, 0);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 0.12, 10), skinMat);
  neck.position.y = 0.04;
  headGroup.add(neck);

  // sculpted head with gentle jawline taper
  const headGeo = new THREE.SphereGeometry(0.175, 18, 16);
  const hp = headGeo.attributes['position'] as THREE.BufferAttribute;
  for (let i = 0; i < hp.count; i++) {
    const x = hp.getX(i);
    const y = hp.getY(i);
    const z = hp.getZ(i);
    const lower = y < 0 ? Math.abs(y) / 0.175 : 0;
    hp.setX(i, x * (1 - lower * 0.2));
    hp.setZ(i, z * (1 - lower * 0.12) + (y < -0.05 && z > 0 ? 0.012 : 0));
  }
  headGeo.computeVertexNormals();
  const head = new THREE.Mesh(headGeo, skinMat);
  head.position.y = 0.21;
  head.scale.set(0.95, 1.07, 0.98);
  head.castShadow = true;
  headGroup.add(head);

  // subtle nose, rosy cheeks, soft lips
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.045, 6), skinMat);
  nose.rotation.x = Math.PI * 0.35;
  nose.position.set(0, 0.2, 0.172);
  const lipMat = new THREE.MeshStandardMaterial({ color: '#d87082', roughness: 0.45 });
  const lips = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), lipMat);
  lips.scale.set(1.3, 0.45, 0.65);
  lips.position.set(0, 0.135, 0.155);
  const blushMat = new THREE.MeshBasicMaterial({ color: '#f28ca0', transparent: true, opacity: 0.34, depthWrite: false });
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.CircleGeometry(0.032, 10), blushMat);
    cheek.position.set(side * 0.088, 0.175, 0.145);
    cheek.rotation.y = side * 0.52;
    headGroup.add(cheek);
  }
  headGroup.add(nose, lips);

  // expressive multi-layered eyes (sclera, iris, pupil, catchlight, brow)
  const scleraMat = new THREE.MeshStandardMaterial({ color: '#fbf9f6', roughness: 0.2 });
  const irisMat = new THREE.MeshStandardMaterial({ color: '#5c3c24', roughness: 0.25 });
  const pupilMat = new THREE.MeshBasicMaterial({ color: '#141010' });
  const glintMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  for (const side of [-1, 1]) {
    const eyeGrp = new THREE.Group();
    eyeGrp.position.set(side * 0.064, 0.225, 0.152);
    eyeGrp.rotation.y = side * 0.22;
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), scleraMat);
    sclera.scale.set(1.15, 0.85, 0.55);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.017, 10, 8), irisMat);
    iris.scale.set(1, 1, 0.4);
    iris.position.z = 0.008;
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 6), pupilMat);
    pupil.scale.set(1, 1, 0.4);
    pupil.position.z = 0.012;
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.004, 6, 4), glintMat);
    glint.position.set(0.006, 0.006, 0.015);
    eyeGrp.add(sclera, iris, pupil, glint);
    headGroup.add(eyeGrp);

    const brow = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.005, 5, 10, Math.PI * 0.65), hairMat);
    brow.position.set(side * 0.064, 0.258, 0.152);
    brow.rotation.z = Math.PI * 0.18;
    brow.rotation.y = side * 0.22;
    headGroup.add(brow);
  }

  let hairTailPivot: THREE.Group | undefined;
  if (princess) {
    // full hair crown + parted bangs + flowing layered waves down the back
    const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.188, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.66), hairMat);
    hairCap.position.set(0, 0.23, -0.022);
    hairCap.rotation.x = -0.24;
    hairCap.castShadow = true;
    headGroup.add(hairCap);

    // face-framing side waves
    for (const side of [-1, 1]) {
      const bang = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), hairMat);
      bang.scale.set(0.85, 0.65, 0.9);
      bang.position.set(side * 0.09, 0.34, 0.08);
      bang.rotation.z = -side * 0.45;
      headGroup.add(bang);

      const lock = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.2, 4, 8), hairMat);
      lock.position.set(side * 0.15, 0.16, 0.02);
      lock.rotation.z = side * 0.14;
      headGroup.add(lock);
    }

    // flowing wavy hair curtain attached to head/shoulder pivot so it sways while running
    hairTailPivot = new THREE.Group();
    hairTailPivot.position.set(0, 1.38, -0.15);
    const waveMain = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.56, 12), hairMat);
    waveMain.rotation.x = Math.PI;
    waveMain.scale.set(1.05, 1, 0.55);
    waveMain.position.set(0, -0.22, -0.03);
    waveMain.castShadow = true;
    hairTailPivot.add(waveMain);
    for (const side of [-1, 1]) {
      const curl = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.34, 5, 8), hairMat);
      curl.position.set(side * 0.085, -0.22, -0.02);
      curl.rotation.z = -side * 0.12;
      hairTailPivot.add(curl);
    }
    g.add(hairTailPivot);

    // golden filigree tiara + rose-diamond centerpiece
    const tiaraGroup = new THREE.Group();
    tiaraGroup.position.set(0, 0.39, 0.02);
    tiaraGroup.rotation.x = -0.18;
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.138, 0.012, 8, 20, Math.PI * 1.25), goldMat);
    band.rotation.x = Math.PI / 2;
    band.rotation.z = -Math.PI * 0.125;
    tiaraGroup.add(band);

    for (let i = -2; i <= 2; i++) {
      const h = 0.055 - Math.abs(i) * 0.012;
      const peak = new THREE.Mesh(new THREE.ConeGeometry(0.014, h, 5), goldMat);
      const a = i * 0.36;
      peak.position.set(Math.sin(a) * 0.135, h * 0.5 + 0.005, Math.cos(a) * 0.135);
      tiaraGroup.add(peak);
    }

    const gemMat = new THREE.MeshPhysicalMaterial({
      color: '#ff85b3',
      emissive: '#ff5c9c',
      emissiveIntensity: 0.9,
      roughness: 0.08,
      metalness: 0.1,
      clearcoat: 1,
    });
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), gemMat);
    gem.position.set(0, 0.055, 0.138);
    tiaraGroup.add(gem);
    headGroup.add(tiaraGroup);
  } else {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.39, 0.04, 18), goldMat);
    brim.position.y = 0.36;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), goldMat);
    dome.position.y = 0.37;
    headGroup.add(brim, dome);
  }

  // 4. Articulated arms (shoulder -> upper arm -> forearm -> delicate hand)
  const arms: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.24, 1.13, 0);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.18, 4, 8), skinMat);
    upper.position.y = -0.11;
    upper.castShadow = true;
    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.18, 4, 8), skinMat);
    forearm.position.set(0, -0.3, 0.025);
    forearm.rotation.x = -0.22;
    forearm.castShadow = true;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 6), skinMat);
    hand.scale.set(0.85, 1.15, 0.75);
    hand.position.set(0, -0.41, 0.05);
    pivot.add(upper, forearm, hand);
    g.add(pivot);
    arms.push(pivot);
  }

  // soft ground contact shadow
  const blob = new THREE.Mesh(
    new THREE.CircleGeometry(0.48, 24),
    new THREE.MeshBasicMaterial({
      map: tex.softGlow,
      color: '#102210',
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    }),
  );
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.025;

  g.add(blob, skirt, overskirt, hem, bodice, sash, bowGroup, headGroup);
  g.userData['height'] = 1.62;
  g.userData['arms'] = arms;
  g.userData['legs'] = legs;
  g.userData['bob'] = skirt;
  g.userData['head'] = headGroup;
  if (hairTailPivot) g.userData['hair'] = hairTailPivot;
  return g;
}

/* -------------------------------- grand castle ------------------------------- */

/**
 * A grand realistic fairytale castle with ashlar stone masonry PBR textures,
 * scalloped slate/terracotta shingle roofs, stone terrace, grand staircase,
 * lanterns, gothic glowing windows, and animated fluttering banners.
 */
export function makeCastle(): THREE.Group {
  const g = new THREE.Group();
  const tex = getWorldTextures();

  const stoneMat = new THREE.MeshStandardMaterial({
    color: '#efe5d5',
    map: tex.castleStone.map,
    normalMap: tex.castleStone.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: tex.castleStone.roughnessMap,
    roughness: 0.88,
  });

  const stoneTrimMat = new THREE.MeshStandardMaterial({
    color: '#c9bba4',
    map: tex.castleStone.map,
    normalMap: tex.castleStone.normalMap,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughness: 0.9,
  });

  const roofCrimson = new THREE.MeshStandardMaterial({
    color: '#9b3f44',
    map: tex.castleRoof.map,
    normalMap: tex.castleRoof.normalMap,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughnessMap: tex.castleRoof.roughnessMap,
    roughness: 0.65,
  });

  const roofSlate = new THREE.MeshStandardMaterial({
    color: '#4e5b7d',
    map: tex.castleRoof.map,
    normalMap: tex.castleRoof.normalMap,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughnessMap: tex.castleRoof.roughnessMap,
    roughness: 0.6,
  });

  const woodMat = new THREE.MeshStandardMaterial({
    color: '#7a5233',
    map: tex.wood.map,
    normalMap: tex.wood.normalMap,
    roughnessMap: tex.wood.roughnessMap,
    roughness: 0.85,
  });

  const ironMat = new THREE.MeshStandardMaterial({
    color: '#2d3038',
    roughness: 0.45,
    metalness: 0.8,
  });

  const goldMat = new THREE.MeshStandardMaterial({
    color: '#eab85a',
    roughness: 0.25,
    metalness: 0.88,
  });

  const winGlowMat = new THREE.MeshStandardMaterial({
    color: '#ffe29a',
    emissive: '#ffb84d',
    emissiveIntensity: 1.85,
    roughness: 0.2,
  });

  // 1. Grand two-tier stone foundation terrace & retaining wall
  const terrace = new THREE.Mesh(new THREE.BoxGeometry(34, 2.2, 25), stoneTrimMat);
  terrace.position.set(0, 0.6, 0);
  terrace.receiveShadow = true;
  terrace.castShadow = true;
  g.add(terrace);

  // carved stone front balustrade railings (leaving grand staircase opening in center)
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.2, 0.45), stoneTrimMat);
    rail.position.set(side * 9.6, 2.45, 11.8);
    rail.castShadow = true;
    g.add(rail);
    for (let b = 0; b < 7; b++) {
      const baluster = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.72, 8), stoneMat);
      baluster.position.set(side * (4.3 + b * 1.75), 2.02, 11.8);
      baluster.castShadow = true;
      g.add(baluster);
    }
  }

  // 2. Main Great Hall Keep (two tiers + pitched gable roof + rose window)
  const keep = new THREE.Mesh(new THREE.BoxGeometry(14, 11.2, 11), stoneMat);
  keep.position.set(0, 7.1, -0.5);
  keep.castShadow = true;
  keep.receiveShadow = true;
  g.add(keep);

  // stone corner buttresses
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const but = new THREE.Mesh(new THREE.BoxGeometry(1.2, 11.5, 1.2), stoneTrimMat);
      but.position.set(sx * 7.0, 7.1, -0.5 + sz * 5.4);
      but.castShadow = true;
      but.receiveShadow = true;
      g.add(but);
    }
  }

  // Upper palace sanctuary tier + stained-glass rose window
  const upper = new THREE.Mesh(new THREE.BoxGeometry(9.2, 5.8, 8.2), stoneMat);
  upper.position.set(0, 15.2, -0.8);
  upper.castShadow = true;
  upper.receiveShadow = true;
  g.add(upper);

  const upperRoof = new THREE.Mesh(new THREE.ConeGeometry(7.0, 5.2, 4), roofCrimson);
  upperRoof.rotation.y = Math.PI / 4;
  upperRoof.position.set(0, 20.6, -0.8);
  upperRoof.castShadow = true;
  g.add(upperRoof);

  const spireFinial = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), goldMat);
  spireFinial.position.set(0, 23.4, -0.8);
  g.add(spireFinial);

  const roseRing = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.14, 8, 24), stoneTrimMat);
  roseRing.position.set(0, 15.8, 3.35);
  const roseGlass = new THREE.Mesh(
    new THREE.CircleGeometry(1.1, 24),
    new THREE.MeshStandardMaterial({
      color: '#ffd996',
      emissive: '#ff9e66',
      emissiveIntensity: 1.9,
      roughness: 0.2,
    }),
  );
  roseGlass.position.set(0, 15.8, 3.33);
  g.add(roseRing, roseGlass);

  // Battlements (crenellations) along keep parapet
  for (let i = -5; i <= 5; i++) {
    for (const zOff of [-6.0, 5.0]) {
      const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.95, 0.58), stoneTrimMat);
      merlon.position.set(i * 1.24, 13.1, zOff);
      merlon.castShadow = true;
      g.add(merlon);
    }
  }

  // 3. Flanking Palatial Cloister Wings + Curtain Walls
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(7.2, 7.6, 8.2), stoneMat);
    wing.position.set(side * 10.6, 5.3, -1.2);
    wing.castShadow = true;
    wing.receiveShadow = true;
    g.add(wing);

    const wingRoof = new THREE.Mesh(new THREE.ConeGeometry(5.6, 3.4, 4), roofSlate);
    wingRoof.rotation.y = Math.PI / 4;
    wingRoof.position.set(side * 10.6, 10.7, -1.2);
    wingRoof.castShadow = true;
    g.add(wingRoof);

    // arched colonnade windows on each wing
    for (const wx of [-1.8, 1.8]) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.45), winGlowMat);
      win.position.set(side * 10.6 + wx, 6.4, 2.95);
      g.add(win);
    }

    const wall = new THREE.Mesh(new THREE.BoxGeometry(6.8, 6.8, 2.0), stoneMat);
    wall.position.set(side * 10.2, 4.9, 5.6);
    wall.castShadow = true;
    wall.receiveShadow = true;
    g.add(wall);
    for (let m = -2; m <= 2; m++) {
      const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.85, 0.55), stoneTrimMat);
      merlon.position.set(side * 10.2 + m * 1.35, 8.7, 6.3);
      g.add(merlon);
    }
  }

  // 4. Nine Grand Towers (4 outer bastions, 2 gatehouse turrets, 2 wing spires, 1 soaring central cathedral spire)
  const towerSpecs: { x: number; z: number; r: number; h: number; roofH: number; slate: boolean; flagColor: string }[] = [
    { x: -15.0, z: 7.4, r: 2.4, h: 12.8, roofH: 5.0, slate: false, flagColor: '#ff8fb8' },
    { x: 15.0, z: 7.4, r: 2.4, h: 12.8, roofH: 5.0, slate: false, flagColor: '#ffd166' },
    { x: -14.2, z: -7.8, r: 2.6, h: 16.5, roofH: 5.8, slate: true, flagColor: '#8b95f0' },
    { x: 14.2, z: -7.8, r: 2.6, h: 16.5, roofH: 5.8, slate: true, flagColor: '#5fe0c0' },
    { x: -8.2, z: -6.4, r: 1.9, h: 19.0, roofH: 6.0, slate: false, flagColor: '#ff8fb8' },
    { x: 8.2, z: -6.4, r: 1.9, h: 19.0, roofH: 6.0, slate: false, flagColor: '#ffd166' },
    { x: -3.5, z: 5.6, r: 1.55, h: 14.2, roofH: 4.4, slate: true, flagColor: '#ff8fb8' },
    { x: 3.5, z: 5.6, r: 1.55, h: 14.2, roofH: 4.4, slate: true, flagColor: '#ffd166' },
    { x: 0, z: -9.6, r: 3.1, h: 22.0, roofH: 7.6, slate: false, flagColor: '#ffd166' },
  ];

  const flags: THREE.Mesh[] = [];
  towerSpecs.forEach((t, idx) => {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(t.r * 0.92, t.r, t.h, 16), stoneMat);
    shaft.position.set(t.x, 1.5 + t.h / 2, t.z);
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    g.add(shaft);

    // corbelled parapet ring
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(t.r * 1.12, t.r * 0.94, 1.1, 16), stoneTrimMat);
    crown.position.set(t.x, 1.5 + t.h + 0.4, t.z);
    crown.castShadow = true;
    g.add(crown);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(t.r * 1.24, t.roofH, 16), t.slate ? roofSlate : roofCrimson);
    roof.position.set(t.x, 1.5 + t.h + 0.9 + t.roofH / 2, t.z);
    roof.castShadow = true;
    g.add(roof);

    const finialY = 1.5 + t.h + 0.9 + t.roofH;
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), goldMat);
    finial.position.set(t.x, finialY + 0.2, t.z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 2.8, 6), woodMat);
    pole.position.set(t.x, finialY + 1.5, t.z);
    g.add(finial, pole);

    // segmented flag cloth for real-time wind ripple
    const flagGeo = new THREE.PlaneGeometry(1.7, 0.85, 8, 2);
    flagGeo.translate(0.85, 0, 0);
    const flag = new THREE.Mesh(
      flagGeo,
      new THREE.MeshPhysicalMaterial({ color: t.flagColor, roughness: 0.55, sheen: 0.7, side: THREE.DoubleSide }),
    );
    flag.position.set(t.x, finialY + 2.3, t.z);
    flag.userData['basePos'] = new Float32Array((flagGeo.attributes['position'] as THREE.BufferAttribute).array as Float32Array);
    flag.userData['phase'] = idx * 1.3;
    flags.push(flag);
    g.add(flag);

    // glowing tower window
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 1.05), winGlowMat);
    const fz = t.z >= 0 ? t.r + 0.04 : -(t.r + 0.04);
    win.position.set(t.x, 1.5 + t.h * 0.65, t.z + fz);
    if (t.z < 0) win.rotation.y = Math.PI;
    g.add(win);
  });

  // 5. Recessed Arched Grand Door & Portcullis
  const portalArch = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.34, 10, 20, Math.PI), stoneTrimMat);
  portalArch.position.set(0, 5.1, 4.82);
  g.add(portalArch);

  const door = new THREE.Mesh(new THREE.BoxGeometry(2.8, 4.5, 0.35), woodMat);
  door.position.set(0, 3.8, 4.72);
  g.add(door);

  // iron door straps & golden handles
  for (const hy of [2.6, 4.1, 5.3]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.12, 0.38), ironMat);
    strap.position.set(0, hy, 4.73);
    g.add(strap);
  }
  for (const side of [-1, 1]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.03, 6, 12), goldMat);
    ring.position.set(side * 0.35, 3.5, 4.92);
    g.add(ring);
  }

  // glowing gothic windows on Keep facade
  const keepWinCoords: [number, number, number][] = [
    [-4.3, 8.8, 4.78],
    [4.3, 8.8, 4.78],
    [-4.3, 5.2, 4.78],
    [4.3, 5.2, 4.78],
    [-2.0, 9.6, 4.78],
    [2.0, 9.6, 4.78],
    [-2.1, 15.0, 3.04],
    [2.1, 15.0, 3.04],
    [0, 15.3, 3.04],
  ];
  for (const [wx, wy, wz] of keepWinCoords) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.5, 0.18), stoneTrimMat);
    frame.position.set(wx, wy, wz);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 1.2), winGlowMat);
    pane.position.set(wx, wy, wz + 0.1);
    g.add(frame, pane);
  }

  // banners along keep front
  const bannerColors = ['#ff8fb8', '#ffd166', '#8b95f0', '#5fe0c0'];
  bannerColors.forEach((col, i) => {
    const bx = -3.1 + i * 2.06;
    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 2.7),
      new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.55, sheen: 0.6, side: THREE.DoubleSide }),
    );
    banner.position.set(bx, 7.6, 4.86);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.2, 6), goldMat);
    rod.rotation.z = Math.PI / 2;
    rod.position.set(bx, 9.0, 4.86);
    g.add(banner, rod);
  });

  // 6. Grand Staircase with Royal Crimson Runner & Courtyard Lanterns
  const carpetMat = new THREE.MeshPhysicalMaterial({ color: '#9e2b44', roughness: 0.72, sheen: 0.8 });
  for (let i = 0; i < 6; i++) {
    const w = 4.6 + i * 0.65;
    const step = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, 1.05), stoneTrimMat);
    step.position.set(0, 1.55 - i * 0.28, 12.0 + i * 0.92);
    step.receiveShadow = true;
    step.castShadow = true;
    g.add(step);
    const runner = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.04, 1.06), carpetMat);
    runner.position.set(0, 1.71 - i * 0.28, 12.0 + i * 0.92);
    runner.receiveShadow = true;
    g.add(runner);
  }
  const plazaCarpet = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.04, 7.2), carpetMat);
  plazaCarpet.position.set(0, 1.72, 8.4);
  plazaCarpet.receiveShadow = true;
  g.add(plazaCarpet);

  // Twin Marble Courtyard Fountains with shimmering water & plumes
  const fountainWaterMat = new THREE.MeshPhysicalMaterial({
    color: '#5ec3e6',
    roughness: 0.08,
    metalness: 0.1,
    transmission: 0.35,
    transparent: true,
    opacity: 0.88,
  });
  const plumes: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const fx = side * 7.6;
    const fz = 8.4;
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.95, 0.55, 18), stoneMat);
    basin.position.set(fx, 1.95, fz);
    basin.castShadow = true;
    basin.receiveShadow = true;
    const pool = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 0.14, 18), fountainWaterMat);
    pool.position.set(fx, 2.2, fz);
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 1.3, 12), stoneTrimMat);
    pedestal.position.set(fx, 2.6, fz);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.35, 0.32, 14), stoneMat);
    bowl.position.set(fx, 3.25, fz);
    const plume = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 1.15, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: '#ddf6ff', transparent: true, opacity: 0.58, side: THREE.DoubleSide }),
    );
    plume.rotation.x = Math.PI;
    plume.position.set(fx, 3.85, fz);
    plumes.push(plume);
    g.add(basin, pool, pedestal, bowl, plume);
  }

  // wrought-iron glowing lanterns on stone posts flanking the steps & terrace
  for (const side of [-1, 1]) {
    for (const zPos of [11.4, 16.4]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.4, 0.65), stoneTrimMat);
      post.position.set(side * (zPos > 13 ? 4.3 : 3.0), zPos > 13 ? 0.7 : 1.9, zPos);
      const ironStand = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.9, 6), ironMat);
      ironStand.position.set(post.position.x, post.position.y + 1.1, zPos);
      const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), winGlowMat);
      lantern.position.set(post.position.x, post.position.y + 1.6, zPos);
      g.add(post, ironStand, lantern);
    }
  }

  g.userData['flags'] = flags;
  g.userData['plumes'] = plumes;
  return g;
}

/** Animates the castle flags waving and courtyard fountain spray. */
export function tickCastle(castle: THREE.Group, t: number): void {
  const flags = castle.userData['flags'] as THREE.Mesh[] | undefined;
  if (flags) {
    for (const flag of flags) {
      const base = flag.userData['basePos'] as Float32Array;
      const phase = (flag.userData['phase'] as number) || 0;
      const pos = flag.geometry.attributes['position'] as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const x = base[i * 3];
        const y = base[i * 3 + 1];
        const amp = (x / 1.7) * 0.24;
        pos.setZ(i, Math.sin(t * 4.5 - x * 3.2 + phase) * amp);
        pos.setY(i, y + Math.cos(t * 3.1 - x * 2.4 + phase) * amp * 0.35);
      }
      pos.needsUpdate = true;
    }
  }
  const plumes = castle.userData['plumes'] as THREE.Mesh[] | undefined;
  if (plumes) {
    plumes.forEach((p, i) => {
      const pulse = 1 + Math.sin(t * 7.5 + i * 2) * 0.08;
      p.scale.set(pulse, 0.94 + Math.cos(t * 9 + i) * 0.1, pulse);
      p.rotation.y = t * 1.6;
    });
  }
}

/* ---------------------------- stone arch bridge ------------------------------ */

/** A weathered limestone arch bridge spanning the brook. */
export function makeStoneBridge(span = 11, width = 4.2): THREE.Group {
  const g = new THREE.Group();
  const tex = getWorldTextures();
  const stoneMat = new THREE.MeshStandardMaterial({
    color: '#d8cbb8',
    map: tex.castleStone.map,
    normalMap: tex.castleStone.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: tex.castleStone.roughnessMap,
    roughness: 0.9,
  });

  const deckSegs = 12;
  for (let i = 0; i < deckSegs; i++) {
    const u0 = i / deckSegs - 0.5;
    const u1 = (i + 1) / deckSegs - 0.5;
    const um = (u0 + u1) * 0.5;
    const x = um * span;
    const y0 = Math.cos(u0 * Math.PI) * 1.15;
    const y1 = Math.cos(u1 * Math.PI) * 1.15;
    const ym = (y0 + y1) * 0.5;
    const segLen = Math.hypot((u1 - u0) * span, y1 - y0) + 0.08;
    const slope = Math.atan2(y1 - y0, (u1 - u0) * span);

    const plank = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.42, width), stoneMat);
    plank.position.set(x, ym, 0);
    plank.rotation.z = slope;
    plank.castShadow = true;
    plank.receiveShadow = true;
    g.add(plank);

    // stone side parapets
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.72, 0.34), stoneMat);
      wall.position.set(x, ym + 0.52, side * (width * 0.5 - 0.17));
      wall.rotation.z = slope;
      wall.castShadow = true;
      wall.receiveShadow = true;
      g.add(wall);
    }
  }

  // four end stone bollards with warm mini-lanterns
  const glowMat = new THREE.MeshStandardMaterial({
    color: '#ffe39c',
    emissive: '#ffb84d',
    emissiveIntensity: 1.7,
    roughness: 0.25,
  });
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.35, 0.55), stoneMat);
      post.position.set(sx * (span * 0.5), 0.5, sz * (width * 0.5 - 0.12));
      post.castShadow = true;
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), glowMat);
      orb.position.set(post.position.x, 1.32, post.position.z);
      g.add(post, orb);
    }
  }
  return g;
}

/* ------------------------------- fairy portal -------------------------------- */

/** A stone-carved fairy archway portal with shimmering energy & subtle bloom. */
export function makePortal(accent = '#ffd166'): Creature {
  const tex = getWorldTextures();
  const g = new THREE.Group();
  const ringMat = new THREE.MeshStandardMaterial({
    color: accent,
    emissive: accent,
    emissiveIntensity: 1.8,
    roughness: 0.25,
    metalness: 0.7,
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.12, 12, 36), ringMat);
  const ring2 = new THREE.Mesh(
    new THREE.TorusGeometry(1.48, 0.045, 8, 32),
    new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: accent, emissiveIntensity: 1.3 }),
  );
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(1.6, 32),
    new THREE.MeshBasicMaterial({
      color: accent,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const glow = makeSunGlow();
  glow.scale.setScalar(8.5);
  glow.material.color = new THREE.Color(accent);
  glow.material.opacity = 0.48;

  const footMat = new THREE.MeshStandardMaterial({
    color: '#b5aa99',
    map: tex.castleStone.map,
    normalMap: tex.castleStone.normalMap,
    roughness: 0.92,
  });
  const f1 = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.6, 10), footMat);
  f1.position.set(-1.9, -1.55, 0);
  f1.castShadow = true;
  const f2 = f1.clone();
  f2.position.x = 1.9;
  g.add(ring, ring2, disc, glow, f1, f2);

  const phase = Math.random() * Math.PI * 2;
  return {
    object: g,
    tick: (t) => {
      ring.rotation.z = t * 0.65 + phase;
      ring2.rotation.z = -t * 0.95 + phase;
      const pulse = 1 + Math.sin(t * 2.4 + phase) * 0.045;
      disc.scale.setScalar(pulse);
      glow.material.opacity = 0.36 + Math.sin(t * 2.4 + phase) * 0.12;
    },
  };
}
