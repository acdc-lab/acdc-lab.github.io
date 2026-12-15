// Sakura Morning by greenwoodpro, MIT. See LICENSE.txt. Adapted for ACDC Lab.

// sakura-town/src/scene/architecture.ts
import * as THREE2 from "../three-0.174.0/three.module.min.js";

// sakura-town/src/scene/core.ts
import * as THREE from "../three-0.174.0/three.module.min.js";

// three/examples/jsm/utils/BufferGeometryUtils.js
import {
  BufferAttribute,
  BufferGeometry,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InterleavedBuffer,
  InterleavedBufferAttribute,
  TriangleFanDrawMode,
  TriangleStripDrawMode,
  TrianglesDrawMode,
  Vector3
} from "../three-0.174.0/three.module.min.js";
function mergeGeometries(geometries, useGroups = false) {
  const isIndexed = geometries[0].index !== null;
  const attributesUsed = new Set(Object.keys(geometries[0].attributes));
  const morphAttributesUsed = new Set(Object.keys(geometries[0].morphAttributes));
  const attributes = {};
  const morphAttributes = {};
  const morphTargetsRelative = geometries[0].morphTargetsRelative;
  const mergedGeometry = new BufferGeometry();
  let offset = 0;
  for (let i = 0; i < geometries.length; ++i) {
    const geometry = geometries[i];
    let attributesCount = 0;
    if (isIndexed !== (geometry.index !== null)) {
      console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " + i + ". All geometries must have compatible attributes; make sure index attribute exists among all geometries, or in none of them.");
      return null;
    }
    for (const name in geometry.attributes) {
      if (!attributesUsed.has(name)) {
        console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " + i + '. All geometries must have compatible attributes; make sure "' + name + '" attribute exists among all geometries, or in none of them.');
        return null;
      }
      if (attributes[name] === void 0) attributes[name] = [];
      attributes[name].push(geometry.attributes[name]);
      attributesCount++;
    }
    if (attributesCount !== attributesUsed.size) {
      console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " + i + ". Make sure all geometries have the same number of attributes.");
      return null;
    }
    if (morphTargetsRelative !== geometry.morphTargetsRelative) {
      console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " + i + ". .morphTargetsRelative must be consistent throughout all geometries.");
      return null;
    }
    for (const name in geometry.morphAttributes) {
      if (!morphAttributesUsed.has(name)) {
        console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " + i + ".  .morphAttributes must be consistent throughout all geometries.");
        return null;
      }
      if (morphAttributes[name] === void 0) morphAttributes[name] = [];
      morphAttributes[name].push(geometry.morphAttributes[name]);
    }
    if (useGroups) {
      let count;
      if (isIndexed) {
        count = geometry.index.count;
      } else if (geometry.attributes.position !== void 0) {
        count = geometry.attributes.position.count;
      } else {
        console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " + i + ". The geometry must have either an index or a position attribute");
        return null;
      }
      mergedGeometry.addGroup(offset, count, i);
      offset += count;
    }
  }
  if (isIndexed) {
    let indexOffset = 0;
    const mergedIndex = [];
    for (let i = 0; i < geometries.length; ++i) {
      const index = geometries[i].index;
      for (let j = 0; j < index.count; ++j) {
        mergedIndex.push(index.getX(j) + indexOffset);
      }
      indexOffset += geometries[i].attributes.position.count;
    }
    mergedGeometry.setIndex(mergedIndex);
  }
  for (const name in attributes) {
    const mergedAttribute = mergeAttributes(attributes[name]);
    if (!mergedAttribute) {
      console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the " + name + " attribute.");
      return null;
    }
    mergedGeometry.setAttribute(name, mergedAttribute);
  }
  for (const name in morphAttributes) {
    const numMorphTargets = morphAttributes[name][0].length;
    if (numMorphTargets === 0) break;
    mergedGeometry.morphAttributes = mergedGeometry.morphAttributes || {};
    mergedGeometry.morphAttributes[name] = [];
    for (let i = 0; i < numMorphTargets; ++i) {
      const morphAttributesToMerge = [];
      for (let j = 0; j < morphAttributes[name].length; ++j) {
        morphAttributesToMerge.push(morphAttributes[name][j][i]);
      }
      const mergedMorphAttribute = mergeAttributes(morphAttributesToMerge);
      if (!mergedMorphAttribute) {
        console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the " + name + " morphAttribute.");
        return null;
      }
      mergedGeometry.morphAttributes[name].push(mergedMorphAttribute);
    }
  }
  return mergedGeometry;
}
function mergeAttributes(attributes) {
  let TypedArray;
  let itemSize;
  let normalized;
  let gpuType = -1;
  let arrayLength = 0;
  for (let i = 0; i < attributes.length; ++i) {
    const attribute = attributes[i];
    if (TypedArray === void 0) TypedArray = attribute.array.constructor;
    if (TypedArray !== attribute.array.constructor) {
      console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.array must be of consistent array types across matching attributes.");
      return null;
    }
    if (itemSize === void 0) itemSize = attribute.itemSize;
    if (itemSize !== attribute.itemSize) {
      console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.itemSize must be consistent across matching attributes.");
      return null;
    }
    if (normalized === void 0) normalized = attribute.normalized;
    if (normalized !== attribute.normalized) {
      console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.normalized must be consistent across matching attributes.");
      return null;
    }
    if (gpuType === -1) gpuType = attribute.gpuType;
    if (gpuType !== attribute.gpuType) {
      console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.gpuType must be consistent across matching attributes.");
      return null;
    }
    arrayLength += attribute.count * itemSize;
  }
  const array = new TypedArray(arrayLength);
  const result = new BufferAttribute(array, itemSize, normalized);
  let offset = 0;
  for (let i = 0; i < attributes.length; ++i) {
    const attribute = attributes[i];
    if (attribute.isInterleavedBufferAttribute) {
      const tupleOffset = offset / itemSize;
      for (let j = 0, l = attribute.count; j < l; j++) {
        for (let c = 0; c < itemSize; c++) {
          const value = attribute.getComponent(j, c);
          result.setComponent(j + tupleOffset, c, value);
        }
      }
    } else {
      array.set(attribute.array, offset);
    }
    offset += attribute.count * itemSize;
  }
  if (gpuType !== void 0) {
    result.gpuType = gpuType;
  }
  return result;
}

// three/examples/jsm/geometries/RoundedBoxGeometry.js
import {
  BoxGeometry,
  Vector3 as Vector32
} from "../three-0.174.0/three.module.min.js";
var _tempNormal = new Vector32();
function getUv(faceDirVector, normal, uvAxis, projectionAxis, radius, sideLength) {
  const totArcLength = 2 * Math.PI * radius / 4;
  const centerLength = Math.max(sideLength - 2 * radius, 0);
  const halfArc = Math.PI / 4;
  _tempNormal.copy(normal);
  _tempNormal[projectionAxis] = 0;
  _tempNormal.normalize();
  const arcUvRatio = 0.5 * totArcLength / (totArcLength + centerLength);
  const arcAngleRatio = 1 - _tempNormal.angleTo(faceDirVector) / halfArc;
  if (Math.sign(_tempNormal[uvAxis]) === 1) {
    return arcAngleRatio * arcUvRatio;
  } else {
    const lenUv = centerLength / (totArcLength + centerLength);
    return lenUv + arcUvRatio + arcUvRatio * (1 - arcAngleRatio);
  }
}
var RoundedBoxGeometry = class extends BoxGeometry {
  constructor(width = 1, height = 1, depth = 1, segments = 2, radius = 0.1) {
    segments = segments * 2 + 1;
    radius = Math.min(width / 2, height / 2, depth / 2, radius);
    super(1, 1, 1, segments, segments, segments);
    if (segments === 1) return;
    const geometry2 = this.toNonIndexed();
    this.index = null;
    this.attributes.position = geometry2.attributes.position;
    this.attributes.normal = geometry2.attributes.normal;
    this.attributes.uv = geometry2.attributes.uv;
    const position = new Vector32();
    const normal = new Vector32();
    const box = new Vector32(width, height, depth).divideScalar(2).subScalar(radius);
    const positions = this.attributes.position.array;
    const normals = this.attributes.normal.array;
    const uvs = this.attributes.uv.array;
    const faceTris = positions.length / 6;
    const faceDirVector = new Vector32();
    const halfSegmentSize = 0.5 / segments;
    for (let i = 0, j = 0; i < positions.length; i += 3, j += 2) {
      position.fromArray(positions, i);
      normal.copy(position);
      normal.x -= Math.sign(normal.x) * halfSegmentSize;
      normal.y -= Math.sign(normal.y) * halfSegmentSize;
      normal.z -= Math.sign(normal.z) * halfSegmentSize;
      normal.normalize();
      positions[i + 0] = box.x * Math.sign(position.x) + normal.x * radius;
      positions[i + 1] = box.y * Math.sign(position.y) + normal.y * radius;
      positions[i + 2] = box.z * Math.sign(position.z) + normal.z * radius;
      normals[i + 0] = normal.x;
      normals[i + 1] = normal.y;
      normals[i + 2] = normal.z;
      const side = Math.floor(i / faceTris);
      switch (side) {
        case 0:
          faceDirVector.set(1, 0, 0);
          uvs[j + 0] = getUv(faceDirVector, normal, "z", "y", radius, depth);
          uvs[j + 1] = 1 - getUv(faceDirVector, normal, "y", "z", radius, height);
          break;
        case 1:
          faceDirVector.set(-1, 0, 0);
          uvs[j + 0] = 1 - getUv(faceDirVector, normal, "z", "y", radius, depth);
          uvs[j + 1] = 1 - getUv(faceDirVector, normal, "y", "z", radius, height);
          break;
        case 2:
          faceDirVector.set(0, 1, 0);
          uvs[j + 0] = 1 - getUv(faceDirVector, normal, "x", "z", radius, width);
          uvs[j + 1] = getUv(faceDirVector, normal, "z", "x", radius, depth);
          break;
        case 3:
          faceDirVector.set(0, -1, 0);
          uvs[j + 0] = 1 - getUv(faceDirVector, normal, "x", "z", radius, width);
          uvs[j + 1] = 1 - getUv(faceDirVector, normal, "z", "x", radius, depth);
          break;
        case 4:
          faceDirVector.set(0, 0, 1);
          uvs[j + 0] = 1 - getUv(faceDirVector, normal, "x", "y", radius, width);
          uvs[j + 1] = 1 - getUv(faceDirVector, normal, "y", "x", radius, height);
          break;
        case 5:
          faceDirVector.set(0, 0, -1);
          uvs[j + 0] = getUv(faceDirVector, normal, "x", "y", radius, width);
          uvs[j + 1] = 1 - getUv(faceDirVector, normal, "y", "x", radius, height);
          break;
      }
    }
  }
};

// sakura-town/src/scene/core.ts
var C = {
  grass: "#93bdac",
  grassLight: "#c2cb9d",
  grassDark: "#709c8f",
  earth: "#d1c5a7",
  base: "#cddfec",
  baseLight: "#eaf5fc",
  path: "#cddce6",
  road: "#bdbeb1",
  gravel: "#a5afa2",
  stone: "#a4aca0",
  stoneLight: "#c4c8b7",
  stoneDark: "#838f86",
  wood: "#785b47",
  woodLight: "#a58a65",
  woodDark: "#534c40",
  plaster: "#e6f2fc",
  plasterLight: "#f3f7fc",
  roof: "#3c6892",
  roofLight: "#82a4c3",
  roofDark: "#294966",
  metal: "#4b5e59",
  pink: "#efb2c6",
  pinkLight: "#f9d4dd",
  pinkDark: "#d993af",
  leaf: "#9eb477",
  leafLight: "#bfce8a",
  leafDark: "#789564",
  cream: "#f9efd1",
  teal: "#599cbf",
  tealDark: "#2b6289"
};
function random(seed = 1) {
  let state = seed;
  return () => {
    state |= 0;
    state = state + 1831565813 | 0;
    let n = Math.imul(state ^ state >>> 15, 1 | state);
    n = n + Math.imul(n ^ n >>> 7, 61 | n) ^ n;
    return ((n ^ n >>> 14) >>> 0) / 4294967296;
  };
}
var ModelKit = class {
  geometries = /* @__PURE__ */ new Set();
  materials = /* @__PURE__ */ new Set();
  textures = /* @__PURE__ */ new Set();
  colors = /* @__PURE__ */ new Map();
  cylinders = /* @__PURE__ */ new Map();
  boxGeometry;
  sphereGeometry;
  bloomGeometry;
  gradient;
  ink;
  constructor() {
    this.gradient = this.texture(new THREE.DataTexture(
      new Uint8Array([112, 168, 216, 255]),
      4,
      1,
      THREE.RedFormat
    ));
    this.gradient.minFilter = THREE.NearestFilter;
    this.gradient.magFilter = THREE.NearestFilter;
    this.gradient.needsUpdate = true;
    this.boxGeometry = this.geometry(new THREE.BoxGeometry(1, 1, 1));
    this.sphereGeometry = this.geometry(new THREE.SphereGeometry(1, 12, 8));
    this.bloomGeometry = this.geometry(new THREE.IcosahedronGeometry(1, 1));
    this.ink = this.material(new THREE.LineBasicMaterial({
      color: "#4d5146",
      transparent: true,
      opacity: 0.25
    }));
  }
  geometry(geometry) {
    this.geometries.add(geometry);
    return geometry;
  }
  material(material) {
    this.materials.add(material);
    return material;
  }
  texture(texture) {
    this.textures.add(texture);
    return texture;
  }
  paint(color) {
    if (typeof color !== "string") return color;
    if (!this.colors.has(color)) {
      this.colors.set(color, this.material(new THREE.MeshToonMaterial({
        color,
        gradientMap: this.gradient
      })));
    }
    return this.colors.get(color);
  }
  mesh(parent, geometry, color, at = [0, 0, 0]) {
    const mesh = new THREE.Mesh(geometry, this.paint(color));
    mesh.position.set(...at);
    mesh.castShadow = !mesh.material.transparent;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  box(parent, color, size, at, outline = false) {
    const mesh = this.mesh(parent, this.boxGeometry, color, at);
    mesh.scale.set(...size);
    if (outline) this.outline(mesh);
    return mesh;
  }
  roundedBox(parent, color, size, at, radius = 0.08) {
    return this.mesh(parent, this.geometry(new RoundedBoxGeometry(...size, 2, radius)), color, at);
  }
  ball(parent, color, size, at) {
    const mesh = this.mesh(parent, this.sphereGeometry, color, at);
    mesh.scale.set(...size);
    return mesh;
  }
  blob(parent, color, size, at) {
    const mesh = this.mesh(parent, this.bloomGeometry, color, at);
    mesh.scale.set(...size);
    return mesh;
  }
  cylinder(parent, color, top, bottom, height, at, segments = 8) {
    const ratio = bottom > 0 ? top / bottom : 1;
    const key = `${ratio.toFixed(3)}-${segments}`;
    if (!this.cylinders.has(key)) {
      this.cylinders.set(key, this.geometry(new THREE.CylinderGeometry(ratio, 1, 1, segments)));
    }
    const mesh = this.mesh(parent, this.cylinders.get(key), color, at);
    mesh.scale.set(bottom, height, bottom);
    return mesh;
  }
  rod(parent, color, from, to, radius = 0.04, taper = 1, segments = 6) {
    const start = new THREE.Vector3(...from);
    const end = new THREE.Vector3(...to);
    const direction = end.clone().sub(start);
    const midpoint = start.clone().add(end).multiplyScalar(0.5);
    const mesh = this.cylinder(parent, color, radius * taper, radius, direction.length(), midpoint.toArray(), segments);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    return mesh;
  }
  tube(parent, color, points, radius = 0.025, segments = 32) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    const geometry = this.geometry(new THREE.TubeGeometry(curve, segments, radius, 5, false));
    return this.mesh(parent, geometry, color);
  }
  outline(mesh) {
    const edges = this.geometry(new THREE.EdgesGeometry(mesh.geometry, 35));
    mesh.add(new THREE.LineSegments(edges, this.ink));
  }
  polygon(parent, points, color, bottom, height) {
    const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
    const geometry = this.geometry(new THREE.ExtrudeGeometry(shape, {
      depth: height,
      bevelEnabled: false,
      steps: 1
    }));
    const mesh = this.mesh(parent, geometry, color, [0, bottom, 0]);
    mesh.rotation.x = -Math.PI / 2;
    return mesh;
  }
  label(parent, options, at, rotation = 0) {
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = Math.max(128, Math.round(640 * options.height / options.width));
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = options.background ?? C.cream;
    ctx.fillRect(0, 0, w, h);
    if (options.border) {
      ctx.strokeStyle = options.border;
      ctx.lineWidth = 13;
      ctx.strokeRect(7, 7, w - 14, h - 14);
    }
    ctx.fillStyle = options.color ?? C.woodDark;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const fontSize = Math.min(h * (options.subtext ? 0.47 : 0.59), w / (options.text.length * 0.88));
    ctx.font = `600 ${fontSize}px "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif`;
    ctx.fillText(options.text, w / 2, h * (options.subtext ? 0.38 : 0.51));
    if (options.subtext) {
      ctx.font = `500 ${Math.min(h * 0.145, 35)}px sans-serif`;
      ctx.fillText(options.subtext, w / 2, h * 0.79);
    }
    const texture = this.texture(new THREE.CanvasTexture(canvas));
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    const material = this.material(new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide }));
    const mesh = this.mesh(parent, this.geometry(new THREE.PlaneGeometry(options.width, options.height)), material, at);
    mesh.rotation.y = rotation;
    mesh.castShadow = false;
    return mesh;
  }
  // Bake the tiny architectural pieces into material batches, retaining movable parents.
  batch(root) {
    root.updateWorldMatrix(true, true);
    const inverse = root.matrixWorld.clone().invert();
    const batches = /* @__PURE__ */ new Map();
    const objects = [];
    root.traverse((object) => {
      if (object instanceof THREE.Mesh && !(object instanceof THREE.InstancedMesh) || object instanceof THREE.LineSegments) {
        if (Array.isArray(object.material)) return;
        const line = object instanceof THREE.LineSegments;
        const key = `${object.material.uuid}-${object.castShadow}-${line}`;
        if (!batches.has(key)) batches.set(key, { geometries: [], material: object.material, shadow: object.castShadow, line });
        let geometry = object.geometry.clone();
        if (!line && geometry.index) {
          const unindexed = geometry.toNonIndexed();
          geometry.dispose();
          geometry = unindexed;
        }
        geometry.applyMatrix4(inverse.clone().multiply(object.matrixWorld));
        if (!line) {
          for (const attribute of Object.keys(geometry.attributes)) {
            if (!["position", "normal", "uv"].includes(attribute)) geometry.deleteAttribute(attribute);
          }
          if (!geometry.attributes.normal) geometry.computeVertexNormals();
          if (!geometry.attributes.uv) geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count * 2), 2));
        }
        geometry.clearGroups();
        batches.get(key).geometries.push(geometry);
        objects.push(object);
      }
    });
    objects.forEach((object) => object.removeFromParent());
    for (const batch of batches.values()) {
      const geometry = mergeGeometries(batch.geometries, false);
      batch.geometries.forEach((part) => part.dispose());
      if (!geometry) continue;
      this.geometry(geometry);
      const mesh = batch.line ? new THREE.LineSegments(geometry, batch.material) : new THREE.Mesh(geometry, batch.material);
      mesh.castShadow = batch.shadow;
      mesh.receiveShadow = true;
      root.add(mesh);
    }
  }
  dispose() {
    this.geometries.forEach((geometry) => geometry.dispose());
    this.materials.forEach((material) => material.dispose());
    this.textures.forEach((texture) => texture.dispose());
    this.geometries.clear();
    this.materials.clear();
    this.textures.clear();
  }
};
var TRACK_X = 0.75;
var STREAM_WIDTH = 2.3;
var streamCenter = (x) => 2.78 + Math.sin(x * 0.4) * 0.35 + Math.cos(x * 0.8) * 0.1;
var BRIDGE_Z = streamCenter(TRACK_X);
var BRIDGE_LENGTH = 4.35;
function trackHeight(z) {
  const t = (z - BRIDGE_Z + BRIDGE_LENGTH / 2) / BRIDGE_LENGTH;
  return t > 0 && t < 1 ? 0.115 + 0.42 * Math.sin(t * Math.PI) ** 2 : 0.115;
}

// sakura-town/src/scene/architecture.ts
var roofColors = ["#60777e", "#6b8085", "#5a727b", "#71858a", "#536c76"];
function tiledRoof(kit, parent, width, depth, y, rise, seed = 1) {
  const rng = random(seed);
  const half = depth / 2;
  const length = Math.hypot(half, rise);
  const angle = Math.atan2(rise, half);
  const columns = Math.ceil(width / 0.29);
  const rows = Math.ceil(length / 0.34);
  for (const side of [-1, 1]) {
    kit.box(parent, C.roofDark, [width + 0.035, 0.13, length + 0.05], [0, y + rise / 2, side * half / 2]).rotation.x = side * angle;
    for (let col = 0; col < columns; col++) {
      const x = -width / 2 + (col + 0.5) * width / columns;
      for (let row = 0; row < rows; row++) {
        const t = (row + 0.5) / rows;
        const tile = kit.box(
          parent,
          roofColors[Math.floor(rng() * roofColors.length)],
          [width / columns - 9e-3, 0.052, length / rows - 0.013],
          [x, y + rise * (1 - t) + 0.07, side * half * t]
        );
        tile.rotation.x = side * angle;
      }
      kit.rod(
        parent,
        col % 3 ? "#7d8e90" : "#536973",
        [x - width / columns * 0.47, y + rise + 0.078, 0],
        [x - width / columns * 0.47, y + 0.08, side * half],
        0.026,
        1,
        5
      );
      kit.cylinder(
        parent,
        "#7f9090",
        0.063,
        0.063,
        0.08,
        [x, y + 0.02, side * (half + 0.035)],
        8
      ).rotation.x = Math.PI / 2;
    }
    kit.box(parent, C.roofDark, [width + 0.13, 0.15, 0.085], [0, y - 0.035, side * (half + 0.015)]);
    for (const edge of [-1, 1]) {
      kit.rod(parent, "#465e69", [edge * width / 2, y + rise + 0.04, 0], [edge * width / 2, y - 0.01, side * (half + 0.065)], 0.078, 1, 5);
    }
  }
  kit.box(parent, C.roofDark, [width + 0.12, 0.17, 0.2], [0, y + rise + 0.095, 0]);
  for (let i = 0; i < Math.ceil(width / 0.25); i++) {
    kit.cylinder(
      parent,
      i % 3 ? "#74888d" : "#637b81",
      0.125,
      0.125,
      0.247,
      [-width / 2 + 0.12 + i * 0.25, y + rise + 0.18, 0],
      8
    ).rotation.z = Math.PI / 2;
  }
  for (const side of [-1, 1]) {
    kit.ball(parent, "#71868b", [0.11, 0.17, 0.14], [side * (width / 2 + 0.08), y + rise + 0.22, 0]);
  }
}
function pottedPlant(kit, parent, at, size = 1, flower = false, seed = 1) {
  const rng = random(seed);
  const group = new THREE2.Group();
  group.position.set(...at);
  group.scale.setScalar(size);
  parent.add(group);
  kit.cylinder(group, "#b78062", 0.2, 0.145, 0.3, [0, 0.17, 0], 9);
  kit.cylinder(group, "#c3936b", 0.221, 0.215, 0.065, [0, 0.33, 0], 10);
  kit.cylinder(group, "#695e48", 0.182, 0.182, 0.017, [0, 0.368, 0], 9);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.399;
    const radius = 0.1 + rng() * 0.09;
    const x = Math.cos(a) * radius;
    const z = Math.sin(a) * radius;
    const height = 0.45 + rng() * 0.21;
    kit.rod(group, C.leafDark, [0, 0.35, 0], [x, height, z], 0.018, 0.5, 5);
    kit.blob(group, [C.leaf, C.leafDark, C.leafLight][i % 3], [0.115, 0.095, 0.09], [x, height, z]);
    if (flower && i % 2 === 0) {
      for (let j = 0; j < 5; j++) {
        const b = j * Math.PI * 2 / 5;
        kit.ball(group, "#f1c5cd", [0.045, 0.035, 0.045], [x + Math.cos(b) * 0.038, height + 0.09, z + Math.sin(b) * 0.038]);
      }
      kit.ball(group, "#eed29a", [0.023, 0.023, 0.023], [x, height + 0.12, z]);
    }
  }
  return group;
}
function bench(kit, parent, at, rotation = 0, width = 1.55) {
  const group = new THREE2.Group();
  group.position.set(...at);
  group.rotation.y = rotation;
  parent.add(group);
  for (const side of [-1, 1]) {
    for (const z of [-0.16, 0.16]) kit.box(group, C.metal, [0.065, 0.47, 0.065], [side * width * 0.37, 0.25, z]);
    kit.box(group, C.metal, [0.055, 0.83, 0.055], [side * width * 0.37, 0.46, -0.22]);
  }
  for (let i = 0; i < 4; i++) kit.box(group, i % 2 ? "#b59a70" : "#a88a62", [width, 0.065, 0.092], [0, 0.49, -0.145 + i * 0.095], true);
  for (let i = 0; i < 3; i++) kit.box(group, "#ad9067", [width, 0.115, 0.052], [0, 0.7 + i * 0.14, -0.225], true);
  return group;
}
function windowRecess(kit, parent, x, y, z, width, height, door = false, seed = 1) {
  const rng = random(seed);
  kit.box(parent, "#695b47", [width + 0.1, height + 0.1, 0.13], [x, y, z + 0.012]);
  const warm = kit.material(new THREE2.MeshToonMaterial({ color: "#d9bc82", emissive: "#c08c43", emissiveIntensity: 0.13 }));
  kit.box(parent, warm, [width - 0.045, height - 0.045, 0.02], [x, y, z + 0.081]);
  kit.box(parent, "#7b6a4e", [width - 0.08, 0.046, 0.13], [x, y - height * 0.31, z + 0.096]);
  for (let i = 0; i < 3; i++) {
    kit.box(
      parent,
      ["#9d8a61", "#b4a071", "#82937a"][i],
      [0.07 + rng() * 0.08, height * (0.13 + rng() * 0.08), 0.046],
      [x - width * 0.25 + i * width * 0.13, y - height * 0.21, z + 0.12]
    );
  }
  const lampX = x + width * 0.23;
  kit.rod(parent, "#7b6c51", [lampX, y + height * 0.46, z + 0.11], [lampX, y + height * 0.15, z + 0.11], 0.012, 1, 4);
  kit.cylinder(parent, "#f4dca5", 0.045, 0.14, 0.12, [lampX, y + height * 0.12, z + 0.13], 8);
  const glass = kit.material(new THREE2.MeshBasicMaterial({ color: "#dbe4cb", transparent: true, opacity: 0.15, depthWrite: false }));
  kit.box(parent, glass, [width - 0.03, height - 0.03, 6e-3], [x, y, z + 0.18]);
  for (const side of [-1, 1]) {
    kit.box(parent, C.woodDark, [0.075, height + 0.12, 0.09], [x + side * width / 2, y, z + 0.21], true);
    kit.box(parent, C.woodDark, [width + 0.13, 0.074, 0.09], [x, y + side * height / 2, z + 0.21], true);
  }
  const divisions = door ? 7 : 5;
  for (let i = 1; i < divisions; i++) kit.box(parent, "#806b50", [0.026, height, 0.035], [x - width / 2 + i / divisions * width, y, z + 0.24]);
  for (const offset of [-0.2, 0.22]) kit.box(parent, "#7b674e", [width, 0.029, 0.035], [x, y + height * offset, z + 0.24]);
  if (door) {
    kit.box(parent, "#937555", [width, height * 0.21, 0.04], [x, y - height * 0.395, z + 0.245], true);
    kit.box(parent, C.woodDark, [0.04, 0.19, 0.043], [x + width * 0.33, y - 0.03, z + 0.277]);
  }
}
function houseBody(kit, parent, width, depth, height, plaster, twoStory) {
  kit.box(parent, "#a4a995", [width + 0.16, 0.25, depth + 0.17], [0, 0.15, 0], true);
  kit.box(parent, plaster, [width, height - 0.18, depth], [0, height / 2 + 0.14, 0], true);
  for (const side of [-1, 1]) {
    kit.box(parent, "#9a7d5b", [width, 0.8, 0.06], [0, 0.68, side * (depth / 2 + 0.026)]);
    kit.box(parent, "#927658", [0.055, 0.8, depth], [side * (width / 2 + 0.026), 0.68, 0]);
    for (let i = 0; i < Math.ceil(width / 0.18); i++) {
      kit.box(parent, "#775f48", [0.015, 0.77, 0.02], [-width / 2 + i * 0.18, 0.67, side * (depth / 2 + 0.065)]);
    }
    for (let i = 0; i < Math.ceil(depth / 0.18); i++) {
      kit.box(parent, "#775f48", [0.02, 0.77, 0.015], [side * (width / 2 + 0.066), 0.67, -depth / 2 + i * 0.18]);
    }
    for (const end of [-1, 1]) {
      kit.box(parent, "#796148", [0.12, height, 0.12], [side * (width / 2 - 0.03), height / 2 + 0.2, end * (depth / 2 + 0.045)], true);
    }
    for (const y of [0.32, 1.89, height - 0.09]) {
      kit.box(parent, C.wood, [width + 0.08, 0.11, 0.095], [0, y, side * (depth / 2 + 0.04)], true);
      kit.box(parent, C.wood, [0.095, 0.11, depth + 0.09], [side * (width / 2 + 0.04), y, 0]);
    }
    kit.box(parent, C.wood, [0.09, height - 0.1, 0.1], [0, height / 2 + 0.17, side * (depth / 2 + 0.06)]);
    kit.box(parent, C.wood, [0.1, height - 0.1, 0.09], [side * (width / 2 + 0.06), height / 2 + 0.17, 0]);
  }
  const front = depth / 2 + 0.075;
  windowRecess(kit, parent, -width * 0.255, 1.11, front, width * 0.395, 1.5, true, 51);
  windowRecess(kit, parent, width * 0.255, 1.11, front, width * 0.39, 1.5, true, 26);
  if (twoStory) {
    windowRecess(kit, parent, -width * 0.245, 2.79, front, width * 0.38, 1.05, false, 14);
    windowRecess(kit, parent, width * 0.245, 2.79, front, width * 0.38, 1.05, false, 4);
    kit.box(parent, "#947553", [width * 0.96, 0.12, 0.61], [0, 2.13, depth / 2 + 0.32], true);
    for (let i = 0; i <= 23; i++) {
      kit.box(parent, C.wood, [0.043, 0.62, 0.047], [-width * 0.46 + i / 23 * width * 0.92, 2.51, depth / 2 + 0.59]);
    }
    for (const y of [2.22, 2.84]) kit.box(parent, C.woodDark, [width * 0.97, 0.075, 0.07], [0, y, depth / 2 + 0.59], true);
    for (const side of [-1, 1]) {
      kit.box(parent, C.wood, [0.075, 0.63, 0.53], [side * width * 0.46, 2.51, depth / 2 + 0.31]);
    }
  }
  for (const side of [-1, 1]) {
    const sideWindow = new THREE2.Group();
    sideWindow.position.set(side * (width / 2 + 0.035), 0, -0.38);
    sideWindow.rotation.y = side * Math.PI / 2;
    parent.add(sideWindow);
    windowRecess(kit, sideWindow, 0, 1.35, 0, depth * 0.52, 1.01, false, 30);
    if (twoStory) windowRecess(kit, sideWindow, 0, 2.83, 0, depth * 0.52, 0.91, false, 45);
  }
}
function gable(kit, parent, width, depth, y, rise) {
  for (const side of [-1, 1]) {
    const geometry = new THREE2.BufferGeometry();
    geometry.setAttribute("position", new THREE2.Float32BufferAttribute([
      side * width / 2,
      y,
      -depth / 2,
      side * width / 2,
      y + rise,
      0,
      side * width / 2,
      y,
      depth / 2
    ], 3));
    if (side < 0) geometry.setIndex([2, 1, 0]);
    geometry.computeVertexNormals();
    kit.mesh(parent, kit.geometry(geometry), C.plaster);
    kit.rod(parent, C.wood, [side * (width / 2 + 0.04), y, -depth / 2], [side * (width / 2 + 0.04), y + rise, 0], 0.053, 1, 4);
    kit.rod(parent, C.wood, [side * (width / 2 + 0.04), y, depth / 2], [side * (width / 2 + 0.04), y + rise, 0], 0.053, 1, 4);
    kit.box(parent, C.wood, [0.08, rise, 0.08], [side * (width / 2 + 0.04), y + rise / 2, 0]);
  }
}
function leanToRoof(kit, parent, width, z, y) {
  kit.box(parent, C.roofDark, [width, 0.12, 0.93], [0, y, z]).rotation.x = 0.18;
  for (let i = 0; i < Math.ceil(width / 0.25); i++) {
    const x = -width / 2 + 0.13 + i * 0.25;
    for (let j = 0; j < 3; j++) {
      kit.box(parent, roofColors[(i + j) % 5], [0.242, 0.045, 0.295], [x, y + 0.115 - j * 0.053, z - 0.29 + j * 0.295]).rotation.x = 0.18;
    }
    kit.rod(parent, "#7a8e90", [x, y + 0.19, z - 0.47], [x, y + 0.02, z + 0.47], 0.025, 1, 5);
  }
  kit.box(parent, C.woodDark, [width + 0.02, 0.1, 0.07], [0, y - 0.11, z + 0.46]);
}
function makeBuildings(kit, root, moving, animate) {
  const main = new THREE2.Group();
  main.position.set(-5.03, 0.05, -6.03);
  root.add(main);
  houseBody(kit, main, 4.22, 3.48, 3.58, C.plaster, true);
  gable(kit, main, 4.22, 3.48, 3.63, 1.17);
  tiledRoof(kit, main, 4.88, 4.25, 3.62, 1.22, 411);
  leanToRoof(kit, main, 4.56, 2.05, 2.025);
  kit.box(main, "#b1a58a", [4.43, 0.14, 0.54], [0, 0.23, 2], true);
  kit.label(main, { text: "ACDC LAB", subtext: "BUPT", width: 1.5, height: 0.34, background: "#e6d7b7", color: "#65583f" }, [0, 3.47, 1.84]);
  pottedPlant(kit, main, [-1.85, 0.29, 2], 0.9, false, 14);
  pottedPlant(kit, main, [1.85, 0.29, 2], 0.86, true, 30);
  kit.box(main, C.wood, [0.65, 0.31, 0.45], [1.96, 0.24, 2.25], true);
  for (let i = 0; i < 5; i++) kit.ball(main, "#d6a56d", [0.095, 0.1, 0.095], [1.73 + i % 3 * 0.16, 0.44, 2.14 + Math.floor(i / 3) * 0.16]);
  const shop = new THREE2.Group();
  shop.position.set(-6.83, 0.05, -0.1);
  shop.rotation.y = Math.PI / 2;
  root.add(shop);
  houseBody(kit, shop, 3.12, 2.87, 2.58, "#ecdcbf", false);
  gable(kit, shop, 3.12, 2.87, 2.64, 0.95);
  tiledRoof(kit, shop, 3.65, 3.48, 2.65, 0.98, 741);
  leanToRoof(kit, shop, 3.37, 1.69, 2.13);
  kit.box(shop, "#c1b79b", [3.35, 0.13, 0.67], [0, 0.23, 1.62], true);
  kit.label(shop, { text: "Campus Cafe", width: 1.7, height: 0.37, background: "#d8c5a1", color: "#665843", border: "#997957" }, [0, 2.48, 1.485]);
  for (let i = 0; i < 4; i++) {
    kit.box(shop, i % 2 ? "#c99188" : "#ca9b8d", [0.345, 0.54, 0.018], [-0.54 + i * 0.36, 1.73, 1.79]);
  }
  kit.label(shop, { text: "Coffee", width: 1.05, height: 0.3, background: "#ca978c", color: "#f8e9d1" }, [0, 1.8, 1.805]);
  pottedPlant(kit, shop, [-1.4, 0.3, 1.8], 0.83, true, 31);
  pottedPlant(kit, shop, [1.43, 0.3, 1.72], 1.02, false, 88);
  bench(kit, shop, [0.93, 0.3, 1.94], 0, 0.66);
  const home = new THREE2.Group();
  home.position.set(5.83, 0.05, -5.94);
  root.add(home);
  houseBody(kit, home, 3.86, 3.46, 3.07, "#eddbbd", false);
  gable(kit, home, 3.86, 3.46, 3.14, 1.11);
  tiledRoof(kit, home, 4.49, 4.1, 3.12, 1.14, 742);
  leanToRoof(kit, home, 4.04, 2.01, 2.34);
  kit.box(home, C.woodDark, [3.91, 0.11, 0.07], [0, 2.87, 1.79]);
  for (let i = 0; i < 15; i++) kit.box(home, "#917454", [0.048, 0.37, 0.075], [-1.75 + i * 0.25, 2.68, 1.81]);
  kit.box(home, "#b9ae90", [4.1, 0.17, 0.69], [0, 0.22, 1.98], true);
  pottedPlant(kit, home, [-1.75, 0.33, 2.04], 1, true, 101);
  pottedPlant(kit, home, [1.68, 0.33, 2.1], 1.02, false, 84);
  pottedPlant(kit, home, [2.1, 0.06, 1.88], 0.73, false, 44);
  kit.box(home, "#f0e4c8", [0.53, 0.34, 0.32], [1.69, 2.55, -0.5], true);
  kit.box(home, "#c3bba5", [0.56, 0.03, 0.34], [1.69, 2.73, -0.5]);
  for (let i = 0; i < 5; i++) kit.box(home, "#939d8d", [0.04, 0.22, 0.02], [1.47 + i * 0.1, 2.54, -0.325]);
  makeLaundry(kit, root, moving, animate);
}
function makeLaundry(kit, root, moving, animate) {
  for (const z of [-6.45, -3.65]) {
    kit.cylinder(root, "#a7aa8c", 0.035, 0.04, 2.55, [8.38, 1.32, z], 7);
    kit.cylinder(root, "#a6ad96", 0.12, 0.16, 0.12, [8.38, 0.13, z], 8);
  }
  kit.tube(root, "#7c816d", [[8.38, 2.57, -6.45], [8.38, 2.5, -5.03], [8.38, 2.57, -3.65]], 0.014, 24);
  const colors = ["#eeebd3", "#91b4b4", "#d4b5bf", "#e6f2fc"];
  for (let i = 0; i < 4; i++) {
    const group = new THREE2.Group();
    group.position.set(8.38, 2.49, -6.12 + i * 0.66);
    group.rotation.y = Math.PI / 2;
    moving.add(group);
    const shape = new THREE2.Shape();
    if (i % 2 === 0) {
      shape.moveTo(-0.1, 0);
      shape.lineTo(-0.25, -0.055);
      shape.lineTo(-0.37, -0.25);
      shape.lineTo(-0.25, -0.33);
      shape.lineTo(-0.18, -0.23);
      shape.lineTo(-0.18, -0.68);
      shape.lineTo(0.18, -0.68);
      shape.lineTo(0.18, -0.23);
      shape.lineTo(0.25, -0.33);
      shape.lineTo(0.37, -0.25);
      shape.lineTo(0.25, -0.055);
      shape.lineTo(0.1, 0);
      shape.quadraticCurveTo(0, -0.1, -0.1, 0);
    } else {
      shape.moveTo(-0.22, 0);
      shape.lineTo(0.22, 0);
      shape.lineTo(0.24, -0.76);
      shape.quadraticCurveTo(0, -0.71, -0.23, -0.77);
      shape.closePath();
    }
    const material = kit.material(new THREE2.MeshToonMaterial({ color: colors[i], side: THREE2.DoubleSide }));
    kit.mesh(group, kit.geometry(new THREE2.ShapeGeometry(shape, 8)), material);
    if (i === 1) {
      for (let j = 0; j < 6; j++) kit.box(group, "#c9dad1", [0.43, 0.023, 7e-3], [0, -0.23 - j * 0.072, 6e-3]);
    }
    for (const x of [-0.14, 0.14]) kit.box(group, "#bba778", [0.035, 0.07, 0.04], [x, 0.015, 0]);
    kit.batch(group);
    animate.push((time) => {
      group.rotation.x = Math.sin(time * 0.83 + i * 0.65) * 0.07;
      group.rotation.z = Math.cos(time * 0.59 + i * 0.62) * 0.035;
    });
  }
}
function makePlatform(kit, root, animate) {
  const x = -1.1;
  kit.box(root, "#929e8f", [1.67, 0.26, 5.02], [x, 0.18, -2.8], true);
  kit.box(root, "#d9d4bd", [1.72, 0.055, 5.07], [x, 0.335, -2.8], true);
  kit.box(root, "#d8bf7c", [0.2, 0.012, 4.91], [-0.385, 0.37, -2.8]);
  for (let i = 0; i < 40; i++) {
    for (let j = 0; j < 2; j++) kit.cylinder(root, "#ecdc9d", 0.019, 0.019, 8e-3, [-0.43 + j * 0.09, 0.38, -5.17 + i * 0.12], 5);
  }
  for (let i = 0; i < 12; i++) kit.box(root, "#aaaE99", [1.38, 6e-3, 0.015], [x - 0.09, 0.367, -5.19 + i * 0.43]);
  kit.box(root, "#b4b9a3", [1.58, 0.15, 0.27], [x, 0.13, -0.14], true);
  const canopy = new THREE2.Group();
  canopy.position.set(-1.15, 0, -3.48);
  root.add(canopy);
  for (const z of [-1.36, 1.36]) {
    for (const sx of [-0.54, 0.54]) {
      kit.box(canopy, "#677567", [0.09, 2.2, 0.09], [sx, 1.46, z], true);
      kit.rod(canopy, "#86907a", [sx, 2, z], [0, 2.55, z], 0.035, 1, 4);
    }
    kit.box(canopy, "#72806e", [1.31, 0.1, 0.1], [0, 2.56, z]);
  }
  tiledRoof(kit, canopy, 1.65, 3.57, 2.61, 0.35, 81);
  kit.box(canopy, "#e0d8bb", [0.055, 0.56, 2.62], [-0.54, 0.73, 0], true);
  for (let i = 0; i < 15; i++) kit.box(canopy, "#9b9d83", [0.025, 0.47, 0.024], [-0.58, 0.73, -1.2 + i * 0.17]);
  bench(kit, canopy, [-0.35, 0.38, -0.15], Math.PI / 2, 1.9);
  kit.box(canopy, "#7d8a76", [0.065, 0.85, 0.69], [-0.57, 1.65, 0.72]);
  kit.label(canopy, { text: "TIMETABLE", subtext: "07:15  07:40  08:10", width: 0.56, height: 0.65, background: "#eee9ce", color: "#657264", border: "#a8b099" }, [-0.522, 1.65, 0.72], Math.PI / 2);
  const lamp = kit.material(new THREE2.MeshToonMaterial({ color: "#fff0c8", emissive: "#edb961", emissiveIntensity: 0.35 }));
  kit.cylinder(canopy, "#74816f", 0.15, 0.07, 0.1, [0.1, 2.47, 0], 10);
  kit.ball(canopy, lamp, [0.085, 0.085, 0.085], [0.1, 2.38, 0]);
  const stationLight = new THREE2.PointLight("#ffe0a0", 0.46, 3.1, 2);
  stationLight.position.set(0.1, 2.32, 0);
  canopy.add(stationLight);
  animate.push((time) => {
    lamp.emissiveIntensity = 0.35 + Math.sin(time * 0.64) * 0.09;
    stationLight.intensity = 0.46 + Math.sin(time * 0.64) * 0.07;
  });
  kit.label(canopy, { text: "ACDC", subtext: "BUPT", width: 0.93, height: 0.37, background: "#eeebd4", color: "#296fa0", border: "#4487b1" }, [0, 2.37, 1.445]);
  kit.cylinder(root, "#738775", 0.045, 0.06, 1.72, [-1.24, 1.24, -0.44], 8);
  kit.box(root, "#718c75", [1.17, 0.69, 0.08], [-1.24, 2, -0.44], true);
  kit.label(root, { text: "ACDC", subtext: "B U P T", width: 1.06, height: 0.58, background: "#f0eed8", color: "#276595" }, [-1.24, 2, -0.391]);
  kit.box(root, "#719884", [1.06, 0.1, 8e-3], [-1.24, 1.88, -0.38]);
}

// sakura-town/src/scene/landscape.ts
import * as THREE3 from "../three-0.174.0/three.module.min.js";
var stoneColors = ["#b1b7a9", "#a4afa2", "#c5c8b7", "#bfc1af", "#95a496", "#b8bdae"];
var pinks = ["#f4c1d2", "#ec96b0", "#f8ccd8", "#efacc1", "#e9a4bf", "#edb8cd", "#f9d8df"];
var cherryLocations = [
  [-7.45, -6.5, 4.9, 1.72],
  [-2.25, -7.65, 5.4, 1.75],
  [6.45, -8.45, 5.05, 1.55],
  [8.45, -3.55, 5.45, 1.8],
  [-4.05, 0.77, 4.45, 1.65],
  [3.6, 8.2, 5.2, 1.92]
];
function makeTerrain(kit, root) {
  const rng = random(721);
  kit.roundedBox(root, C.base, [18.18, 0.86, 18.18], [0, -0.78, 0], 0.1);
  kit.roundedBox(root, C.baseLight, [18.23, 0.16, 18.23], [0, -1.14, 0], 0.06);
  kit.box(root, "#b4b499", [18.02, 0.065, 18.02], [0, -0.365, 0]);
  const north = [[-9, -9], [9, -9]];
  const south = [[9, 9], [-9, 9]];
  for (let i = 0; i <= 64; i++) {
    const x = 9 - i * 18 / 64;
    north.push([x, streamCenter(x) - STREAM_WIDTH / 2]);
    const sx = -x;
    south.push([sx, streamCenter(sx) + STREAM_WIDTH / 2]);
  }
  kit.polygon(root, north, C.grass, -0.365, 0.405);
  kit.polygon(root, south, C.grassLight, -0.365, 0.405);
  kit.box(root, C.road, [18, 0.04, 1.8], [0, 0.065, -2.53]);
  kit.box(root, C.path, [1.6, 0.055, 4.15], [3.3, 0.075, -0.58]);
  kit.box(root, C.path, [2.6, 0.025, 4.6], [-3.15, 0.065, -0.85]);
  kit.box(root, C.path, [5.3, 0.035, 0.83], [-5.45, 0.062, -3.63]);
  kit.box(root, C.path, [5.2, 0.035, 0.8], [6.05, 0.062, -3.58]);
  for (const z of [-3.45, -1.6]) {
    for (let x = -8.78; x < 9; x += 0.57) {
      if (x > -1.95 && x < 2) continue;
      kit.box(root, stoneColors[Math.floor(rng() * 4)], [0.54, 0.095, 0.16], [x, 0.1, z]);
    }
  }
  for (let i = 0; i < 9; i++) {
    kit.box(root, "#ebe2c8", [0.055, 7e-3, 0.45], [2.45 + i * 0.22, 0.097, -2.53]);
  }
  for (let x = -8.8; x < 9; x += 0.42) {
    for (const bank of [-1, 1]) {
      const z = streamCenter(x) + bank * (STREAM_WIDTH / 2 + 0.05);
      const slope = (streamCenter(x + 0.05) - streamCenter(x - 0.05)) / 0.1;
      for (let row = 0; row < 3; row++) {
        const stone = kit.box(
          root,
          stoneColors[Math.floor(rng() * stoneColors.length)],
          [0.395 + rng() * 0.015, 0.17, 0.27],
          [x + row % 2 * 0.06, -0.245 + row * 0.17, z + bank * row * 0.025],
          row === 2
        );
        stone.rotation.y = -Math.atan(slope);
      }
      const coping = kit.box(root, "#c6cbb5", [0.412, 0.075, 0.34], [x, 0.158, z + bank * 0.07]);
      coping.rotation.y = -Math.atan(slope);
      if (rng() > 0.7) kit.blob(root, "#92a485", [0.17, 0.018, 0.12], [x, 0.202, z + bank * 0.02]);
    }
  }
  for (const bank of [-1, 1]) {
    const points = [];
    for (let i = 0; i <= 48; i++) {
      const x = -9 + i * 18 / 48;
      points.push([x, streamCenter(x) + bank * (STREAM_WIDTH / 2 + 0.33)]);
    }
    for (let i = 48; i >= 0; i--) {
      const x = -9 + i * 18 / 48;
      points.push([x, streamCenter(x) + bank * (STREAM_WIDTH / 2 + 0.99)]);
    }
    kit.polygon(root, points, "#d3ceb3", 0.041, 0.012);
    for (let x = -8.55; x < 8.7; x += 0.93) {
      if (x > TRACK_X - 2.05 && x < TRACK_X + 2.02) continue;
      if (bank === 1 && x > -4.6 && x < -2.5) continue;
      const z = streamCenter(x) + bank * 1.48;
      kit.box(root, C.wood, [0.115, 0.75, 0.115], [x, 0.44, z], true);
      kit.box(root, C.woodLight, [0.155, 0.065, 0.155], [x, 0.845, z]);
      const nx = Math.min(x + 0.87, 8.93);
      if (nx > TRACK_X - 1.7 && nx < TRACK_X + 1.9) continue;
      for (const y of [0.41, 0.71]) {
        kit.rod(root, C.woodLight, [x, y, z], [nx, y, streamCenter(nx) + bank * 1.48], 0.043, 1, 4);
      }
    }
  }
  for (let i = 0; i < 4; i++) {
    kit.box(root, stoneColors[i], [1.13, 0.12, 0.29], [-3.65, -0.19 + i * 0.085, streamCenter(-3.65) + 0.95 + i * 0.25], true);
  }
  for (let i = 0; i < 7; i++) {
    const stone = kit.cylinder(
      root,
      "#b4b8a5",
      0.37 + rng() * 0.1,
      0.4,
      0.06,
      [-2.3 + Math.sin(i * 0.75) * 0.18, 0.08, 5.45 + i * 0.46],
      7
    );
    stone.scale.z *= 0.65;
    stone.rotation.y = rng() * 2;
  }
  for (let i = 0; i < 6; i++) {
    const stone = kit.cylinder(
      root,
      "#b9bda7",
      0.37,
      0.38,
      0.055,
      [5.15 + Math.sin(i * 0.6) * 0.18, 0.08, 5.65 + i * 0.5],
      6
    );
    stone.scale.z *= 0.65;
  }
  for (let i = 0; i < 36; i++) {
    const x = -8.8 + rng() * 17.6;
    if (Math.abs(x - TRACK_X) < 1.9) continue;
    const z = streamCenter(x) + (rng() > 0.5 ? 1 : -1) * (0.8 + rng() * 0.28);
    const rock = kit.blob(root, stoneColors[Math.floor(rng() * 6)], [0.15 + rng() * 0.15, 0.11, 0.11 + rng() * 0.14], [x, -0.21, z]);
    rock.rotation.y = rng() * 3;
  }
}
function makeBridgeAndTrack(kit, root) {
  const rng = random(18);
  const width = 3.38;
  const archBottom = (p) => -0.44 + Math.sin(Math.PI * p) * 0.73;
  const bridgeShape = new THREE3.Shape();
  for (let i = 0; i <= 32; i++) {
    const z = -BRIDGE_LENGTH / 2 + i / 32 * BRIDGE_LENGTH;
    const y = trackHeight(z + BRIDGE_Z) - 0.028;
    if (i === 0) bridgeShape.moveTo(z, y);
    else bridgeShape.lineTo(z, y);
  }
  for (let i = 32; i >= 0; i--) bridgeShape.lineTo(-BRIDGE_LENGTH / 2 + i / 32 * BRIDGE_LENGTH, archBottom(i / 32));
  bridgeShape.closePath();
  const geometry = kit.geometry(new THREE3.ExtrudeGeometry(bridgeShape, { depth: width, bevelEnabled: false, steps: 1 }));
  const bridge = kit.mesh(root, geometry, "#9fa99a", [TRACK_X - width / 2, 0, BRIDGE_Z]);
  bridge.rotation.y = Math.PI / 2;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 16; i++) {
      const p1 = i / 16 + 5e-3;
      const p2 = (i + 1) / 16 - 5e-3;
      const z1 = -BRIDGE_LENGTH / 2 + p1 * BRIDGE_LENGTH;
      const z2 = -BRIDGE_LENGTH / 2 + p2 * BRIDGE_LENGTH;
      const shape = new THREE3.Shape();
      shape.moveTo(z1, trackHeight(z1 + BRIDGE_Z) - 0.035);
      shape.lineTo(z2, trackHeight(z2 + BRIDGE_Z) - 0.035);
      shape.lineTo(z2, archBottom(p2) + 0.01);
      shape.lineTo(z1, archBottom(p1) + 0.01);
      shape.closePath();
      const stone = kit.mesh(
        root,
        kit.geometry(new THREE3.ExtrudeGeometry(shape, { depth: 0.038, bevelEnabled: false })),
        stoneColors[Math.floor(rng() * 4)],
        [TRACK_X + side * (width / 2 + 0.012), 0, BRIDGE_Z]
      );
      stone.rotation.y = side === 1 ? Math.PI / 2 : -Math.PI / 2;
      kit.outline(stone);
      const midZ = (z1 + z2) / 2 + BRIDGE_Z;
      const block = kit.box(
        root,
        i % 2 ? "#c9cdba" : "#bec5b1",
        [0.32, 0.25, BRIDGE_LENGTH / 16 - 0.014],
        [TRACK_X + side * 1.58, trackHeight(midZ) + 0.1, midZ],
        true
      );
      block.rotation.x = -Math.atan((trackHeight(midZ + 0.05) - trackHeight(midZ - 0.05)) / 0.1);
    }
    const rail = [];
    for (let i = 0; i <= 24; i++) {
      const z = BRIDGE_Z - BRIDGE_LENGTH / 2 + i / 24 * BRIDGE_LENGTH;
      rail.push([TRACK_X + side * 1.58, trackHeight(z) + 0.76, z]);
    }
    kit.tube(root, C.wood, rail, 0.054, 48);
    for (let i = 0; i <= 6; i++) {
      const z = BRIDGE_Z - BRIDGE_LENGTH / 2 + i / 6 * BRIDGE_LENGTH;
      kit.box(root, "#aeb9a3", [0.235, 0.72, 0.235], [TRACK_X + side * 1.58, trackHeight(z) + 0.37, z], true);
      kit.box(root, "#d4d5bf", [0.3, 0.09, 0.3], [TRACK_X + side * 1.58, trackHeight(z) + 0.77, z]);
    }
  }
  for (let z = -8.87; z < 9; z += 0.28) {
    const y = trackHeight(z);
    if (Math.abs(z - BRIDGE_Z) > BRIDGE_LENGTH / 2) {
      kit.box(root, C.gravel, [2.22, 0.035, 0.3], [TRACK_X, 0.07, z]);
      for (let i = 0; i < 5; i++) {
        kit.blob(
          root,
          i % 2 ? "#bdc4b1" : "#939f90",
          [0.07, 0.025, 0.05],
          [TRACK_X - 0.97 + rng() * 1.94, 0.103, z + rng() * 0.22]
        );
      }
    }
    const sleeper = kit.box(root, "#827c65", [1.7, 0.06, 0.135], [TRACK_X, y + 0.013, z]);
    sleeper.rotation.x = -Math.atan((trackHeight(z + 0.03) - trackHeight(z - 0.03)) / 0.06);
    for (const side of [-1, 1]) {
      kit.box(root, "#657368", [0.16, 0.027, 0.17], [TRACK_X + side * 0.54, y + 0.054, z]);
    }
  }
  for (const side of [-1, 1]) {
    const dark = [];
    const shine = [];
    for (let i = 0; i <= 144; i++) {
      const z = -9 + i / 144 * 18;
      dark.push([TRACK_X + side * 0.54, trackHeight(z) + 0.077, z]);
      shine.push([TRACK_X + side * 0.54, trackHeight(z) + 0.108, z]);
    }
    kit.tube(root, "#566661", dark, 0.039, 180);
    kit.tube(root, "#cbd3c2", shine, 0.017, 180);
  }
}
function flowerGeometry(kit) {
  const shape = new THREE3.Shape();
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * 2 / 5;
    const point = (r, angle) => [Math.cos(angle) * r, Math.sin(angle) * r];
    const [x, y] = point(0.35, a - 0.32);
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
    const [cx, cy] = point(1.2, a - 0.38);
    const [tx, ty] = point(0.92, a);
    shape.quadraticCurveTo(cx, cy, tx, ty);
    const [cx2, cy2] = point(1.2, a + 0.38);
    const [ex, ey] = point(0.35, a + 0.32);
    shape.quadraticCurveTo(cx2, cy2, ex, ey);
  }
  shape.closePath();
  return kit.geometry(new THREE3.ShapeGeometry(shape, 3));
}
function makeCherryTrees(kit, root) {
  const rng = random(415);
  const flower = flowerGeometry(kit);
  const blossomMaterial = kit.material(new THREE3.MeshToonMaterial({ color: "#ffe5e9", side: THREE3.DoubleSide }));
  const blossomInk = kit.material(new THREE3.MeshBasicMaterial({
    color: "#b78299",
    side: THREE3.BackSide,
    transparent: true,
    opacity: 0.35,
    depthWrite: false
  }));
  for (const [x, z, height, radius] of cherryLocations) {
    const tree = new THREE3.Group();
    tree.position.set(x, 0.055, z);
    root.add(tree);
    const lean = (rng() - 0.5) * 0.45;
    kit.rod(tree, "#786556", [0, 0, 0], [0.14, height * 0.36, 0.03], 0.2, 0.73, 8);
    kit.rod(tree, "#8c7562", [0.14, height * 0.35, 0.03], [lean, height * 0.73, 0.04], 0.14, 0.55, 7);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.256 + rng() * 0.3;
      kit.rod(tree, "#84715b", [0, 0.17, 0], [Math.cos(a) * 0.42, 0.018, Math.sin(a) * 0.42], 0.075, 0.26, 6);
      const reach = radius * (0.55 + rng() * 0.18);
      const end = [Math.cos(a) * reach, height * (0.72 + rng() * 0.08), Math.sin(a) * reach];
      const elbow = [end[0] * 0.55 + lean * 0.5, height * 0.57, end[2] * 0.55];
      kit.rod(tree, "#7c6557", [0.11, height * (0.37 + i * 0.045), 0.04], elbow, 0.11, 0.7);
      kit.rod(tree, "#897062", elbow, end, 0.075, 0.35);
      for (let j = 0; j < 2; j++) {
        kit.rod(
          tree,
          "#8c7063",
          [end[0] * 0.77, end[1] - 0.35, end[2] * 0.77],
          [end[0] + (rng() - 0.5) * 0.7, end[1] + 0.3, end[2] + (rng() - 0.5) * 0.7],
          0.035,
          0.25
        );
      }
    }
    const lobes = [];
    lobes.push({ pos: [lean, height - 0.25, 0], radius: radius * 0.69 });
    for (let i = 0; i < 11; i++) {
      const a = i * 2.39996;
      const r = radius * (i < 7 ? 0.67 : 0.35);
      lobes.push({
        pos: [Math.cos(a) * r + lean, height - 0.56 + (i < 7 ? 0 : 0.5) + rng() * 0.3, Math.sin(a) * r],
        radius: radius * (0.43 + rng() * 0.17)
      });
    }
    for (const lobe of lobes) {
      const [lx, ly, lz] = lobe.pos;
      const r = lobe.radius;
      const cloud = kit.blob(tree, pinks[Math.floor(rng() * pinks.length)], [r, r * 0.79, r * 0.94], [lx, ly, lz]);
      cloud.rotation.set(rng(), rng(), rng());
      const contour = new THREE3.Mesh(cloud.geometry, blossomInk);
      contour.scale.setScalar(1.013);
      cloud.add(contour);
      for (let i = 0; i < 7; i++) {
        const a = rng() * Math.PI * 2;
        const b = (rng() - 0.27) * Math.PI;
        const rr = r * (0.24 + rng() * 0.18);
        const offset = [lx + Math.cos(a) * Math.cos(b) * r * 0.8, ly + Math.sin(b) * r * 0.57, lz + Math.sin(a) * Math.cos(b) * r * 0.8];
        kit.blob(tree, pinks[Math.floor(rng() * pinks.length)], [rr * 1.1, rr * 0.83, rr], offset).rotation.y = a;
      }
      for (let i = 0; i < 13; i++) {
        const a = rng() * Math.PI * 2;
        const b = Math.acos(rng() * 1.7 - 0.7);
        const nx = Math.sin(b) * Math.cos(a);
        const ny = Math.cos(b);
        const nz = Math.sin(b) * Math.sin(a);
        const blossom = kit.mesh(
          tree,
          flower,
          blossomMaterial,
          [lx + nx * r * 0.98, ly + ny * r * 0.79, lz + nz * r * 0.94]
        );
        const size = 0.055 + rng() * 0.055;
        blossom.scale.setScalar(size);
        blossom.quaternion.setFromUnitVectors(new THREE3.Vector3(0, 0, 1), new THREE3.Vector3(nx, ny, nz));
        blossom.rotateZ(rng() * Math.PI);
        blossom.castShadow = false;
      }
    }
  }
}
function makeWillow(kit, root, moving, animate) {
  const rng = random(972);
  const x = -7.2;
  const z = 6.5;
  const height = 4.15;
  const trunk = new THREE3.Group();
  trunk.position.set(x, 0.05, z);
  root.add(trunk);
  kit.rod(trunk, "#7b7860", [0, 0, 0], [0.24, 1.9, -0.13], 0.23, 0.63, 8);
  kit.rod(trunk, "#8a8565", [0.24, 1.9, -0.13], [-0.16, height - 0.25, 0.1], 0.15, 0.35, 7);
  for (let i = 0; i < 7; i++) {
    const a = i * Math.PI * 2 / 7;
    kit.rod(trunk, "#888267", [0.12, 2.6, 0], [Math.cos(a) * 1.16, height - 0.2, Math.sin(a) * 1.16], 0.085, 0.3);
    kit.blob(trunk, i % 2 ? C.leaf : C.leafLight, [0.7, 0.35, 0.68], [Math.cos(a) * 0.7, height - 0.08, Math.sin(a) * 0.7]);
  }
  const leafShape = new THREE3.Shape();
  leafShape.moveTo(0, 0);
  leafShape.quadraticCurveTo(0.12, -0.14, 0, -0.34);
  leafShape.quadraticCurveTo(-0.1, -0.13, 0, 0);
  const leafGeometry = kit.geometry(new THREE3.ShapeGeometry(leafShape, 3));
  const leafMaterials = [C.leaf, C.leafLight, "#aebe77"].map((color) => kit.material(new THREE3.MeshToonMaterial({ color, side: THREE3.DoubleSide })));
  for (let i = 0; i < 26; i++) {
    const angle = i * 2.399 + rng() * 0.25;
    const radial = 0.7 + rng() * 0.7;
    const length = 1.75 + rng() * 1.25;
    const branch = new THREE3.Group();
    branch.position.set(x + Math.cos(angle) * radial * 0.63, height, z + Math.sin(angle) * radial * 0.63);
    moving.add(branch);
    const points = [
      [0, 0, 0],
      [Math.cos(angle) * 0.48, -0.3, Math.sin(angle) * 0.48],
      [Math.cos(angle) * 0.65, -length * 0.52, Math.sin(angle) * 0.65],
      [Math.cos(angle) * 0.45, -length, Math.sin(angle) * 0.45]
    ];
    kit.tube(branch, "#96a36c", points, 0.012, 18);
    const curve = new THREE3.CatmullRomCurve3(points.map((p) => new THREE3.Vector3(...p)));
    for (let j = 0; j < 31; j++) {
      const t = j / 32;
      const p = curve.getPoint(t);
      for (const side of [-1, 1]) {
        const leaf = kit.mesh(branch, leafGeometry, leafMaterials[(i + j) % 3], p.toArray());
        leaf.rotation.set(0.15 + rng() * 0.3, angle + side * 0.8, side * (0.5 + rng() * 0.4));
        leaf.scale.setScalar(0.68 + rng() * 0.3);
        leaf.castShadow = false;
      }
    }
    kit.batch(branch);
    animate.push((time) => {
      branch.rotation.z = Math.sin(time * 0.73 + i * 0.7) * 0.034;
      branch.rotation.x = Math.cos(time * 0.55 + i * 0.55) * 0.025;
    });
  }
}
function makeGroundPlants(kit, root) {
  const rng = random(928);
  const grassColors = ["#95aa76", "#a2b87e", "#bdc996", "#829b72"];
  for (let i = 0; i < 340; i++) {
    const x = -8.7 + rng() * 17.4;
    const z = -8.7 + rng() * 17.4;
    const river = streamCenter(x);
    if (Math.abs(x - TRACK_X) < 1.52 || Math.abs(z - river) < 1.83 || z > -3.6 && z < -1.5) continue;
    if (z < 0.9 && x < -2.2 && x > -8.5) continue;
    if (z < 1.3 && x > 2.4 && x < 4.3) continue;
    if (z < -3.5 && x > 3.3) continue;
    for (let j = 0; j < 4; j++) {
      const height = 0.09 + rng() * 0.19;
      const a = rng() * Math.PI * 2;
      const geo = new THREE3.BufferGeometry();
      const s = 0.022 + rng() * 0.018;
      geo.setAttribute("position", new THREE3.Float32BufferAttribute([
        -s,
        0,
        0,
        s,
        0,
        0,
        Math.cos(a) * 0.1,
        height,
        Math.sin(a) * 0.07
      ], 3));
      geo.computeVertexNormals();
      const blade = kit.mesh(root, kit.geometry(geo), grassColors[(i + j) % 4], [x + (rng() - 0.5) * 0.12, 0.05, z + (rng() - 0.5) * 0.12]);
      blade.rotation.y = a;
      blade.castShadow = false;
    }
    if (i % 5 === 0) {
      kit.rod(root, C.leafDark, [x, 0.05, z], [x, 0.25, z], 0.012, 0.6, 4);
      for (let p = 0; p < 5; p++) {
        const a = p * Math.PI * 2 / 5;
        kit.ball(root, "#f5efd5", [0.055, 0.018, 0.034], [x + Math.cos(a) * 0.055, 0.25, z + Math.sin(a) * 0.055]).rotation.y = -a;
      }
      kit.ball(root, "#d8b971", [0.029, 0.024, 0.029], [x, 0.26, z]);
    }
  }
  const petalGeometry = kit.geometry(new THREE3.CircleGeometry(1, 5));
  const petalMaterial = kit.material(new THREE3.MeshBasicMaterial({ color: "#f4ced6", side: THREE3.DoubleSide }));
  for (const [x, z, , radius] of cherryLocations) {
    for (let i = 0; i < 130; i++) {
      const angle = rng() * Math.PI * 2;
      const distance = Math.sqrt(rng()) * radius * 1.05;
      const px = x + Math.cos(angle) * distance;
      const pz = z + Math.sin(angle) * distance;
      if (Math.abs(px) > 8.95 || Math.abs(pz) > 8.95 || Math.abs(pz - streamCenter(px)) < 1.4) continue;
      const petal = kit.mesh(root, petalGeometry, petalMaterial, [px, 0.097, pz]);
      petal.rotation.set(-Math.PI / 2, 0, rng() * Math.PI);
      petal.scale.set(0.023 + rng() * 0.023, 0.013 + rng() * 0.018, 1);
      petal.castShadow = false;
    }
  }
}
function makeWater(kit, root, animate) {
  const positions = [];
  const indices = [];
  for (let i = 0; i <= 96; i++) {
    const x = -9 + i / 96 * 18;
    const center = streamCenter(x);
    positions.push(x, -0.255, center - STREAM_WIDTH / 2, x, -0.255, center + STREAM_WIDTH / 2);
    if (i < 96) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geometry = kit.geometry(new THREE3.BufferGeometry());
  geometry.setAttribute("position", new THREE3.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const material = kit.material(new THREE3.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    side: THREE3.DoubleSide,
    vertexShader: `
      varying vec3 vPosition;
      uniform float uTime;
      void main() {
        vPosition = position;
        vec3 p = position;
        p.y += sin(p.x * 2.8 + p.z * 6.0 - uTime * 1.25) * 0.007;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vPosition;
      uniform float uTime;
      void main() {
        vec2 p = vPosition.xz;
        float center = 2.78 + sin(p.x * 0.4) * 0.35 + cos(p.x * 0.8) * 0.1;
        float bank = abs(p.y - center) / 1.15;
        float wave = sin(p.x * 1.9 - uTime * 0.6 + sin(p.y * 9.0) * 0.3);
        vec3 col = mix(vec3(0.05, 0.38, 0.63), vec3(0.26, 0.67, 0.84), 0.42 + wave * 0.11 + bank * 0.3);
        float distort = sin(p.y * 31.0 + p.x * 2.0 + uTime * 1.4) * 0.14;
        float pink = exp(-pow((p.x + 4.05 + distort) / 1.2, 2.0)) * smoothstep(0.0, 1.0, center - p.y + 0.5);
        pink += exp(-pow((p.x - 7.1 + distort) / 1.45, 2.0)) * 0.53;
        col = mix(col, vec3(0.80, 0.67, 0.68), pink * 0.27);
        float bridgeShadow = smoothstep(-1.4, -0.8, p.x) * (1.0 - smoothstep(2.2, 2.8, p.x));
        col *= 1.0 - bridgeShadow * 0.16;
        float ribbon = sin(p.y * 39.0 + sin(p.x * 2.2 - uTime * 0.9) * 1.0 + p.x * 2.8 - uTime * 0.7);
        float shine = smoothstep(0.96, 1.0, ribbon) * smoothstep(-0.1, 0.9, sin(p.x * 5.3 + p.y * 4.0 - uTime * 1.2));
        col = mix(col, vec3(0.91, 0.95, 0.82), shine * 0.58);
        col = mix(col, vec3(0.76, 0.86, 0.72), smoothstep(0.86, 1.0, bank) * 0.38);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  }));
  const water = kit.mesh(root, geometry, material);
  water.castShadow = false;
  water.receiveShadow = false;
  const rng = random(175);
  const sparkleMaterial = kit.material(new THREE3.MeshBasicMaterial({ color: "#f4f4d6", transparent: true, opacity: 0.5, depthWrite: false }));
  const sparkles = new THREE3.InstancedMesh(kit.geometry(new THREE3.PlaneGeometry(1, 1)), sparkleMaterial, 86);
  sparkles.instanceMatrix.setUsage(THREE3.DynamicDrawUsage);
  sparkles.frustumCulled = false;
  root.add(sparkles);
  const particles = Array.from({ length: 86 }, () => ({ x: rng() * 18, z: (rng() - 0.5) * 1.9, size: 0.045 + rng() * 0.17, phase: rng() * 6.28 }));
  const dummy = new THREE3.Object3D();
  animate.push((time) => {
    material.uniforms.uTime.value = time;
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const x = (p.x + time * 0.14) % 18 - 9;
      dummy.position.set(x, -0.233, streamCenter(x) + p.z);
      dummy.rotation.set(-Math.PI / 2, 0, 0.1);
      dummy.scale.set(p.size * (0.55 + Math.sin(time * 1.2 + p.phase) * 0.4), 0.014, 1);
      dummy.updateMatrix();
      sparkles.setMatrixAt(i, dummy.matrix);
    }
    sparkles.instanceMatrix.needsUpdate = true;
  });
}

// sakura-town/src/scene/details.ts
import * as THREE4 from "../three-0.174.0/three.module.min.js";
function stoneLantern(kit, root, at) {
  const lantern = new THREE4.Group();
  lantern.position.set(...at);
  root.add(lantern);
  kit.box(lantern, "#afb7a1", [0.72, 0.12, 0.72], [0, 0.06, 0], true);
  kit.box(lantern, "#c7cbb3", [0.56, 0.13, 0.56], [0, 0.18, 0], true);
  kit.cylinder(lantern, "#adb6a0", 0.13, 0.21, 0.61, [0, 0.54, 0], 6);
  kit.cylinder(lantern, "#c7cbb3", 0.29, 0.18, 0.13, [0, 0.9, 0], 6);
  kit.box(lantern, "#a7b099", [0.49, 0.1, 0.49], [0, 1.01, 0], true);
  const glow = kit.material(new THREE4.MeshToonMaterial({ color: "#ead8a3", emissive: "#e7b964", emissiveIntensity: 0.16 }));
  kit.box(lantern, glow, [0.26, 0.32, 0.26], [0, 1.2, 0]);
  for (const x of [-0.185, 0.185]) {
    for (const z of [-0.185, 0.185]) kit.box(lantern, "#b4bda5", [0.105, 0.38, 0.105], [x, 1.2, z], true);
  }
  kit.box(lantern, "#c0c7af", [0.5, 0.095, 0.5], [0, 1.43, 0], true);
  kit.cylinder(lantern, "#b5bfa6", 0.13, 0.49, 0.23, [0, 1.59, 0], 4).rotation.y = Math.PI / 4;
  kit.box(lantern, "#c6ccb2", [0.69, 0.085, 0.69], [0, 1.48, 0], true);
  kit.cylinder(lantern, "#b7c0a6", 0.07, 0.13, 0.11, [0, 1.76, 0], 8);
  kit.ball(lantern, "#c7ceb4", [0.105, 0.13, 0.105], [0, 1.88, 0]);
}
function bambooFence(kit, root, start, end) {
  const distance = new THREE4.Vector3(...start).distanceTo(new THREE4.Vector3(...end));
  const count = Math.ceil(distance / 0.22);
  const a = new THREE4.Vector3(...start);
  const b = new THREE4.Vector3(...end);
  const angle = Math.atan2(end[2] - start[2], end[0] - start[0]);
  for (let i = 0; i <= count; i++) {
    const p = a.clone().lerp(b, i / count);
    const height = 0.63 + (i % 4 === 0 ? 0.13 : 0);
    kit.cylinder(root, i % 2 ? "#a7ac77" : "#b3b782", 0.025, 0.032, height, [p.x, p.y + height / 2, p.z], 6);
    for (const y of [0.2, 0.42]) {
      kit.cylinder(root, "#8e9766", 0.036, 0.036, 0.024, [p.x, p.y + y, p.z], 6);
    }
    if (i % 4 === 0) {
      const tie = kit.box(root, "#777a56", [0.083, 0.039, 0.065], [p.x, p.y + 0.53, p.z]);
      tie.rotation.y = -angle;
    }
  }
  for (const y of [0.22, 0.52]) {
    kit.rod(root, "#a5a976", [start[0], start[1] + y, start[2]], [end[0], end[1] + y, end[2]], 0.032, 1, 6);
  }
}
function vendingMachine(kit, root, at) {
  const group = new THREE4.Group();
  group.position.set(...at);
  root.add(group);
  kit.roundedBox(group, "#bf7c73", [0.88, 1.7, 0.61], [0, 0.9, 0], 0.045);
  kit.box(group, "#e1d8bb", [0.78, 1.54, 0.055], [0, 0.95, 0.323], true);
  kit.box(group, "#567b77", [0.57, 0.92, 0.037], [-0.055, 1.17, 0.366]);
  kit.label(group, { text: "DRINKS", width: 0.7, height: 0.17, background: "#bd7e75", color: "#fff1d9" }, [0, 1.65, 0.36]);
  const colors = ["#ddd4ab", "#82a58c", "#cd9d7b", "#a5c1b5", "#d7b8b5", "#b7bd8e"];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      const x = -0.266 + col * 0.135;
      const y = 0.9 + row * 0.245;
      kit.cylinder(group, colors[(row + col) % colors.length], 0.035, 0.037, 0.143, [x, y, 0.406], 8);
      kit.cylinder(group, "#dce3ca", 0.028, 0.028, 0.027, [x, y + 0.085, 0.406], 8);
      kit.box(group, "#ede6c9", [0.061, 0.043, 0.014], [x, y, 0.44]);
      kit.box(group, "#abcec0", [0.058, 0.024, 0.018], [x, y - 0.123, 0.426]);
    }
    kit.box(group, "#a9b8a1", [0.557, 0.024, 0.12], [-0.06, 0.798 + row * 0.245, 0.395]);
  }
  kit.box(group, "#547166", [0.105, 0.32, 0.022], [0.294, 0.99, 0.371], true);
  kit.box(group, "#d9d5b5", [0.044, 0.017, 0.01], [0.292, 1.052, 0.39]);
  kit.box(group, "#384f48", [0.56, 0.2, 0.09], [-0.04, 0.4, 0.355], true);
  kit.box(group, "#708a76", [0.56, 0.04, 0.11], [-0.04, 0.3, 0.377]);
  for (const side of [-1, 1]) kit.box(group, C.metal, [0.12, 0.1, 0.33], [side * 0.27, 0.055, 0]);
  kit.cylinder(group, "#a7b397", 0.2, 0.17, 0.7, [0.74, 0.39, 0], 10);
  kit.cylinder(group, "#c4c8ab", 0.225, 0.225, 0.065, [0.74, 0.77, 0], 10);
  kit.box(group, "#667b66", [0.12, 0.11, 0.018], [0.74, 0.63, 0.182]);
}
function postBox(kit, root, at) {
  const group = new THREE4.Group();
  group.position.set(...at);
  root.add(group);
  kit.cylinder(group, "#a2aa94", 0.24, 0.29, 0.1, [0, 0.08, 0], 10);
  kit.cylinder(group, "#ae5c4e", 0.12, 0.145, 0.53, [0, 0.38, 0], 10);
  kit.cylinder(group, "#ba6355", 0.255, 0.23, 0.68, [0, 0.99, 0], 14);
  kit.cylinder(group, "#cf7b65", 0.273, 0.273, 0.08, [0, 1.36, 0], 14);
  kit.ball(group, "#c46d5b", [0.266, 0.13, 0.266], [0, 1.38, 0]);
  kit.box(group, "#673f36", [0.245, 0.05, 0.038], [0, 1.16, 0.24]);
  kit.label(group, { text: "M", width: 0.21, height: 0.19, background: "#b96254", color: "#fae6c7" }, [0, 0.96, 0.255]);
  kit.label(group, { text: "POST", width: 0.2, height: 0.075, background: "#b96254", color: "#fae6c7" }, [0, 0.78, 0.253]);
}
function bicycle(kit, root, at, rotation = 0) {
  const group = new THREE4.Group();
  group.position.set(...at);
  group.rotation.set(0.07, rotation, 0.06);
  root.add(group);
  const tyre = kit.geometry(new THREE4.TorusGeometry(0.32, 0.03, 6, 24));
  const rim = kit.geometry(new THREE4.TorusGeometry(0.279, 0.012, 5, 24));
  for (const x of [-0.49, 0.49]) {
    kit.mesh(group, tyre, "#535e52", [x, 0.35, 0]);
    kit.mesh(group, rim, "#c6cbb3", [x, 0.35, 0]);
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * Math.PI * 2;
      kit.rod(group, "#a0af99", [x, 0.35, 0], [x + Math.cos(a) * 0.277, 0.35 + Math.sin(a) * 0.277, 0], 6e-3, 1, 4);
    }
    kit.cylinder(group, "#8b9986", 0.04, 0.04, 0.1, [x, 0.35, 0], 8).rotation.x = Math.PI / 2;
  }
  const edges = [
    [[-0.49, 0.35, 0], [-0.18, 0.78, 0]],
    [[-0.18, 0.78, 0], [0, 0.35, 0]],
    [[0, 0.35, 0], [-0.49, 0.35, 0]],
    [[-0.18, 0.78, 0], [0.35, 0.81, 0]],
    [[0.35, 0.81, 0], [0, 0.35, 0]],
    [[0.35, 0.81, 0], [0.49, 0.35, 0]],
    [[-0.18, 0.78, 0], [-0.24, 0.94, 0]],
    [[0.35, 0.81, 0], [0.29, 1, 0]]
  ];
  for (const [from, to] of edges) kit.rod(group, "#688b7c", from, to, 0.025, 1, 7);
  kit.roundedBox(group, "#665e49", [0.25, 0.065, 0.155], [-0.25, 0.98, 0], 0.028);
  kit.rod(group, "#9eab98", [0.29, 1, 0], [0.32, 1.045, 0.23], 0.023);
  kit.rod(group, "#9eab98", [0.29, 1, 0], [0.32, 1.045, -0.23], 0.023);
  for (const side of [-1, 1]) kit.rod(group, "#626955", [0.32, 1.045, side * 0.13], [0.32, 1.045, side * 0.23], 0.032);
  kit.mesh(group, kit.geometry(new THREE4.TorusGeometry(0.09, 0.014, 5, 14)), "#8d9b88", [0, 0.35, 0.065]);
  kit.rod(group, "#7c8a75", [0, 0.35, 0.065], [0.12, 0.28, 0.12], 0.014);
  kit.box(group, "#596858", [0.095, 0.028, 0.055], [0.12, 0.28, 0.13]);
  kit.box(group, "#b4b89b", [0.28, 0.024, 0.29], [0.56, 0.92, 0]);
  for (let i = 0; i < 5; i++) {
    for (const side of [-1, 1]) {
      kit.rod(group, "#9b9f83", [0.43 + i * 0.065, 0.92, side * 0.15], [0.4 + i * 0.08, 1.16, side * 0.18], 9e-3, 1, 4);
      kit.rod(group, "#9b9f83", [0.4, 0.94 + i * 0.05, side * 0.17], [0.73, 0.94 + i * 0.05, side * 0.17], 8e-3, 1, 4);
    }
  }
  kit.rod(group, "#7e8974", [-0.1, 0.4, 0], [-0.22, 0.04, 0.18], 0.017);
}
function streetLamp(kit, root, animate, at, phase) {
  const group = new THREE4.Group();
  group.position.set(...at);
  root.add(group);
  kit.cylinder(group, "#687a65", 0.12, 0.17, 0.22, [0, 0.13, 0], 8);
  kit.cylinder(group, "#667763", 0.04, 0.072, 2.92, [0, 1.54, 0], 9);
  kit.tube(group, "#667763", [[0, 2.92, 0], [0.02, 3.13, 0], [0.18, 3.25, 0], [0.43, 3.15, 0], [0.47, 3.02, 0]], 0.038, 20);
  kit.cylinder(group, "#778770", 0.105, 0.25, 0.145, [0.47, 2.96, 0], 12);
  const glow = kit.material(new THREE4.MeshToonMaterial({ color: "#f8e2ad", emissive: "#f4bd69", emissiveIntensity: 0.34 }));
  kit.ball(group, glow, [0.144, 0.11, 0.144], [0.47, 2.85, 0]);
  kit.cylinder(group, "#87947a", 0.18, 0.16, 0.04, [0.47, 2.82, 0], 12);
  const light = new THREE4.PointLight("#ffe2ac", 0.25, 3.1, 2);
  light.position.set(0.47, 2.75, 0);
  group.add(light);
  animate.push((time) => {
    glow.emissiveIntensity = 0.34 + Math.sin(time * 0.58 + phase) * 0.12;
    light.intensity = 0.25 + Math.sin(time * 0.58 + phase) * 0.04;
  });
}
function manhole(kit, root, at) {
  const group = new THREE4.Group();
  group.position.set(...at);
  root.add(group);
  kit.cylinder(group, "#8b9685", 0.29, 0.3, 0.022, [0, 0, 0], 24);
  kit.cylinder(group, "#738574", 0.247, 0.247, 9e-3, [0, 0.017, 0], 24);
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.058;
    const length = 2 * Math.sqrt(0.231 ** 2 - x ** 2);
    kit.box(group, "#a2ac95", [0.012, 9e-3, length], [x, 0.025, 0]);
    kit.box(group, "#a2ac95", [length, 9e-3, 0.012], [0, 0.026, x]);
  }
}
function makeStreetDetails(kit, root, animate) {
  stoneLantern(kit, root, [-1.45, 0.05, 5.55]);
  stoneLantern(kit, root, [2.94, 0.05, 0.99]);
  bench(kit, root, [5.28, 0.075, 5.24], Math.PI, 1.82);
  bambooFence(kit, root, [3.38, 0.05, 8.65], [8.65, 0.05, 8.65]);
  bambooFence(kit, root, [8.65, 0.05, 5.3], [8.65, 0.05, 8.65]);
  bambooFence(kit, root, [-8.65, 0.05, 4.88], [-8.65, 0.05, 8.6]);
  bambooFence(kit, root, [4.35, 0.05, -1.41], [6.05, 0.05, -1.41]);
  vendingMachine(kit, root, [3.39, 0.08, -3.83]);
  postBox(kit, root, [-3.15, 0.08, -0.86]);
  bicycle(kit, root, [-4.58, 0.13, -0.77], Math.PI / 2);
  streetLamp(kit, root, animate, [3.94, 0.08, -1.36], 2.1);
  streetLamp(kit, root, animate, [-3.57, 0.09, -3.4], 0);
  manhole(kit, root, [3.13, 0.092, -2.6]);
  manhole(kit, root, [-3.22, 0.092, -2.5]);
  pottedPlant(kit, root, [-3.89, 0.08, 0.1], 0.91, false, 423);
  pottedPlant(kit, root, [4.63, 0.07, -1.05], 0.95, true, 102);
  pottedPlant(kit, root, [6.25, 0.07, -1.3], 0.78, false, 18);
  const sign = new THREE4.Group();
  sign.position.set(-2.78, 0.05, 5.55);
  sign.rotation.y = -0.17;
  root.add(sign);
  kit.box(sign, C.wood, [0.11, 1.47, 0.11], [0, 0.745, 0], true);
  kit.box(sign, C.woodLight, [0.85, 0.235, 0.065], [0.05, 1.34, 0], true);
  kit.label(sign, { text: "ACDC \u2192", width: 0.76, height: 0.17, background: "#b59b75", color: "#655941" }, [0.05, 1.34, 0.043]);
  kit.box(sign, "#a58c66", [0.68, 0.2, 0.07], [-0.05, 1.06, 0], true);
  kit.label(sign, { text: "Campus Rd", width: 0.61, height: 0.15, background: "#a58c66", color: "#f3e2ba" }, [-0.05, 1.06, 0.044]);
  for (const x of [-5, 5.75]) {
    kit.box(root, "#899480", [0.48, 0.025, 0.2], [x, 0.095, -1.69]);
    for (let i = 0; i < 7; i++) kit.box(root, "#bcc4ab", [0.025, 0.011, 0.18], [x - 0.2 + i * 0.065, 0.114, -1.69]);
  }
  const rng = random(61);
  for (const center of [[-8.1, 8], [8.1, 7.9], [5.6, -0.85], [-8.4, -3.1]]) {
    for (let i = 0; i < 7; i++) {
      const x = center[0] + (rng() - 0.5) * 0.8;
      const z = center[1] + (rng() - 0.5) * 0.65;
      kit.blob(root, [C.leaf, C.leafDark, C.leafLight][i % 3], [0.32, 0.24 + rng() * 0.18, 0.3], [x, 0.23, z]);
    }
  }
}
function makeUtilities(kit, root, animate) {
  const poleX = 2.96;
  const poles = [-7.75, -0.7, 7.68];
  for (const z of poles) {
    kit.cylinder(root, "#9b9070", 0.095, 0.145, 5.35, [poleX, 2.71, z], 9);
    kit.cylinder(root, "#7d8270", 0.16, 0.19, 0.46, [poleX, 0.28, z], 9);
    for (const y of [4.73, 5.17]) {
      kit.box(root, "#7c8270", [1.57, 0.105, 0.13], [poleX, y, z], true);
      for (const dx of [-0.61, 0, 0.61]) {
        kit.cylinder(root, "#c4cfc0", 0.063, 0.073, 0.15, [poleX + dx, y + 0.13, z], 7);
        kit.cylinder(root, "#a5b6a8", 0.087, 0.087, 0.043, [poleX + dx, y + 0.15, z], 8);
        kit.cylinder(root, "#dde1c9", 0.07, 0.07, 0.035, [poleX + dx, y + 0.2, z], 8);
      }
    }
    kit.rod(root, "#7d8875", [poleX, 3.95, z], [TRACK_X - 0.55, 3.95, z], 0.04, 1, 6);
    kit.rod(root, "#8c967e", [poleX, 4.45, z], [TRACK_X - 0.55, 3.95, z], 0.025, 1, 5);
    kit.cylinder(root, "#c7cfb9", 0.07, 0.07, 0.19, [TRACK_X, 3.89, z], 8);
    kit.box(root, "#a5aa8b", [0.15, 0.39, 0.055], [poleX, 1.53, z + 0.135]);
    kit.box(root, "#dde0c2", [0.11, 0.27, 0.014], [poleX, 1.56, z + 0.17]);
  }
  for (let i = 0; i < poles.length - 1; i++) {
    const z1 = poles[i];
    const z2 = poles[i + 1];
    for (const dx of [-0.61, 0.61]) {
      kit.tube(root, "#686e5e", [[poleX + dx, 5.39, z1], [poleX + dx - 0.08, 4.99, (z1 + z2) / 2], [poleX + dx, 5.39, z2]], 0.016, 34);
    }
    kit.tube(root, "#6a715e", [[TRACK_X, 3.78, z1], [TRACK_X, 3.66, (z1 + z2) / 2], [TRACK_X, 3.78, z2]], 0.014, 40);
  }
  kit.tube(root, "#727565", [[2.96, 5.03, -7.75], [-1.55, 4.32, -7.45], [-6.88, 4.2, -6.9]], 0.014, 40);
  kit.tube(root, "#727565", [[2.96, 4.92, -0.7], [5.28, 4.09, -2.33], [7.69, 3.42, -4.78]], 0.013, 35);
  const signal = new THREE4.Group();
  signal.position.set(2.05, 0.07, -0.02);
  root.add(signal);
  kit.cylinder(signal, "#7b8773", 0.04, 0.055, 1.63, [0, 0.84, 0], 8);
  kit.box(signal, "#9fa98c", [0.27, 0.12, 0.27], [0, 0.08, 0]);
  kit.roundedBox(signal, "#475f53", [0.29, 0.79, 0.24], [0, 1.98, 0], 0.1);
  const green = kit.material(new THREE4.MeshToonMaterial({ color: "#b2c899", emissive: "#80b27b", emissiveIntensity: 0.55 }));
  for (let i = 0; i < 3; i++) {
    const y = 2.21 - i * 0.23;
    kit.cylinder(signal, "#344e43", 0.105, 0.105, 0.08, [0, y, 0.146], 12).rotation.x = Math.PI / 2;
    kit.ball(signal, i === 2 ? green : ["#956858", "#a18e62"][i], [0.071, 0.071, 0.023], [0, y, 0.197]);
    kit.box(signal, "#576c57", [0.22, 0.028, 0.2], [0, y + 0.095, 0.15]);
  }
  animate.push((time) => {
    green.emissiveIntensity = 0.43 + Math.sin(time * 0.4) * 0.08;
  });
  const crossing = new THREE4.Group();
  crossing.position.set(2.3, 0.075, -3.5);
  root.add(crossing);
  kit.cylinder(crossing, "#d5bd78", 0.055, 0.07, 2.22, [0, 1.15, 0], 7);
  for (let i = 0; i < 7; i++) kit.cylinder(crossing, "#5d6854", 0.071, 0.071, 0.135, [0, 0.24 + i * 0.28, 0], 7);
  for (const side of [-1, 1]) {
    kit.box(crossing, "#d6c58b", [0.87, 0.14, 0.055], [0, 2.34, 0], true).rotation.z = side * Math.PI / 4;
    kit.cylinder(crossing, "#5a6955", 0.13, 0.13, 0.095, [side * 0.2, 1.96, 0.025], 12).rotation.x = Math.PI / 2;
    kit.ball(crossing, "#9b6a54", [0.082, 0.082, 0.033], [side * 0.2, 1.96, 0.09]);
  }
}

// sakura-town/src/scene/tram.ts
import * as THREE5 from "../three-0.174.0/three.module.min.js";
function makeTram(kit, moving, animate) {
  const tram = new THREE5.Group();
  moving.add(tram);
  const cream = "#f4fbff";
  const green = "#1a76b5";
  const glass = kit.material(new THREE5.MeshStandardMaterial({
    color: "#beded2",
    transparent: true,
    opacity: 0.21,
    roughness: 0.22,
    metalness: 0.04,
    side: THREE5.DoubleSide,
    depthWrite: false
  }));
  const highlight = kit.material(new THREE5.MeshBasicMaterial({ color: "#edf5dc", transparent: true, opacity: 0.29, depthWrite: false }));
  const headlights = [0, 1].map(() => kit.material(new THREE5.MeshToonMaterial({
    color: "#ffe7ac",
    emissive: "#efbd6d",
    emissiveIntensity: 0.45
  })));
  kit.roundedBox(tram, "#144f83", [1.71, 0.29, 3.6], [0, 0.4, 0], 0.09);
  kit.roundedBox(tram, green, [1.78, 0.7, 3.66], [0, 0.87, 0], 0.09);
  kit.box(tram, "#bea777", [1.57, 0.075, 3.46], [0, 0.63, 0]);
  for (const side of [-1, 1]) {
    kit.box(tram, "#b8876b", [0.33, 0.17, 2.82], [side * 0.59, 1.015, 0]);
    kit.box(tram, "#b68770", [0.095, 0.39, 2.85], [side * 0.725, 1.23, 0]);
    kit.box(tram, "#697b60", [0.055, 0.37, 2.79], [side * 0.59, 0.79, 0]);
    kit.rod(tram, "#d2c395", [side * 0.56, 2.13, -1.5], [side * 0.56, 2.13, 1.5], 0.019, 1, 7);
    for (let i = 0; i < 6; i++) {
      const z = -1.15 + i * 0.46;
      kit.rod(tram, "#a8ae8c", [side * 0.56, 2.13, z], [side * 0.56, 1.99, z], 8e-3, 1, 5);
      const strap = kit.mesh(tram, kit.geometry(new THREE5.TorusGeometry(0.047, 0.012, 5, 10)), cream, [side * 0.56, 1.945, z]);
      strap.rotation.y = Math.PI / 2;
    }
    for (const z of [-1.43, 1.43]) kit.rod(tram, "#c7bd93", [side * 0.64, 0.66, z], [side * 0.64, 2.19, z], 0.023, 1, 7);
    kit.box(tram, cream, [0.055, 0.095, 3.59], [side * 0.884, 1.17, 0]);
    kit.box(tram, cream, [0.09, 0.16, 3.54], [side * 0.848, 2.25, 0]);
    kit.box(tram, "#dbcda5", [0.08, 0.09, 3.55], [side * 0.85, 1.3, 0]);
    for (let i = 0; i < 5; i++) {
      const z = -1.74 + i * 0.87;
      kit.box(tram, cream, [0.095, 1, 0.087], [side * 0.84, 1.76, z], true);
    }
    for (let i = 0; i < 4; i++) {
      const z = -1.305 + i * 0.87;
      kit.box(tram, glass, [0.014, 0.8, 0.744], [side * 0.87, 1.745, z]);
      kit.box(tram, "#c4c7a8", [0.03, 0.032, 0.756], [side * 0.884, 1.735, z]);
      const reflected = kit.box(tram, highlight, [9e-3, 0.67, 0.057], [side * 0.884, 1.775, z - 0.2]);
      reflected.rotation.x = -0.26;
    }
    for (const z of [-1.49, 1.49]) {
      kit.box(tram, "#477d6d", [0.036, 0.74, 0.018], [side * 0.896, 0.86, z]);
      kit.box(tram, "#e6d7ac", [0.035, 1.85, 0.043], [side * 0.897, 1.32, z]);
      kit.box(tram, "#b5ba94", [0.038, 0.19, 0.025], [side * 0.92, 1.2, z + 0.12]);
    }
    kit.label(tram, { text: "ACDC", width: 0.35, height: 0.15, background: green, color: "#f3deab" }, [side * 0.902, 0.885, -0.48], side * Math.PI / 2);
    kit.box(tram, "#3c6458", [0.11, 0.2, 3.24], [side * 0.77, 0.4, 0]);
  }
  for (const side of [-1, 1]) {
    const face = side * 1.82;
    kit.box(tram, cream, [1.64, 0.13, 0.095], [0, 1.305, face]);
    kit.box(tram, cream, [1.64, 0.25, 0.1], [0, 2.22, face]);
    for (const x of [-0.82, 0, 0.82]) kit.box(tram, cream, [x === 0 ? 0.055 : 0.09, 0.95, 0.09], [x, 1.775, face], true);
    for (const x of [-0.405, 0.405]) {
      kit.box(tram, glass, [0.717, 0.758, 0.013], [x, 1.745, side * 1.854]);
      const streak = kit.box(tram, highlight, [0.067, 0.65, 7e-3], [x - 0.14, 1.77, side * 1.865]);
      streak.rotation.z = -0.24;
      kit.rod(tram, "#6e7d64", [x - 0.17, 1.415, side * 1.873], [x + 0.035, 1.676, side * 1.873], 0.011, 1, 5);
    }
    kit.box(tram, cream, [1.7, 0.075, 0.033], [0, 1.176, side * 1.856]);
    kit.box(tram, "#638875", [1.71, 0.065, 0.06], [0, 1.345, side * 1.852]);
    kit.label(tram, { text: "ACDC", subtext: "BUPT", width: 0.96, height: 0.242, background: "#174b78", color: "#f9e7b7" }, [0, 2.242, side * 1.883], side === 1 ? 0 : Math.PI);
    kit.cylinder(tram, "#d5c9a1", 0.148, 0.148, 0.08, [0, 0.896, side * 1.856], 16).rotation.x = Math.PI / 2;
    kit.cylinder(tram, "#466c5b", 0.115, 0.115, 0.087, [0, 0.896, side * 1.865], 16).rotation.x = Math.PI / 2;
    kit.ball(tram, headlights[side === 1 ? 0 : 1], [0.09, 0.09, 0.055], [0, 0.896, side * 1.92]);
    for (const x of [-0.615, 0.615]) {
      kit.cylinder(tram, "#a4ab87", 0.055, 0.055, 0.038, [x, 0.649, side * 1.86], 10).rotation.x = Math.PI / 2;
      kit.ball(tram, "#b98363", [0.039, 0.039, 0.023], [x, 0.649, side * 1.89]);
    }
    kit.label(tram, { text: "ACDC", width: 0.31, height: 0.15, background: green, color: "#f0deb4" }, [0.535, 0.925, side * 1.866], side === 1 ? 0 : Math.PI);
    for (let i = 0; i < 3; i++) kit.box(tram, "#3e6e5e", [0.41, 0.027, 0.032], [-0.47, 0.866 - i * 0.075, side * 1.87]);
    kit.roundedBox(tram, "#485e4e", [1.35, 0.115, 0.22], [0, 0.4, side * 1.9], 0.04);
    kit.box(tram, "#53664f", [0.21, 0.12, 0.27], [0, 0.305, side * 2]);
    kit.box(tram, "#b0ab83", [1.43, 0.042, 0.18], [0, 0.463, side * 1.915]);
    kit.box(tram, "#69735a", [1.24, 0.31, 0.31], [0, 1.15, side * 1.45]);
    kit.box(tram, "#b9b68c", [0.5, 0.047, 0.3], [-0.3, 1.333, side * 1.45]);
  }
  for (const z of [-1.12, 1.12]) {
    kit.box(tram, "#53624f", [1.46, 0.17, 0.66], [0, 0.265, z]);
    for (const side of [-1, 1]) {
      kit.cylinder(tram, "#455748", 0.183, 0.183, 0.11, [side * 0.725, 0.2, z], 16).rotation.z = Math.PI / 2;
      kit.cylinder(tram, "#9aa58a", 0.084, 0.084, 0.12, [side * 0.734, 0.2, z], 12).rotation.z = Math.PI / 2;
      kit.box(tram, "#64745d", [0.085, 0.092, 0.4], [side * 0.742, 0.317, z]);
    }
  }
  kit.box(tram, cream, [1.75, 0.08, 3.55], [0, 2.346, 0]);
  kit.roundedBox(tram, "#809a88", [1.94, 0.235, 3.86], [0, 2.485, 0], 0.11);
  for (const side of [-1, 1]) kit.rod(tram, "#617f6a", [side * 0.97, 2.443, -1.75], [side * 0.97, 2.443, 1.75], 0.029, 1, 7);
  for (const z of [-1.13, 1.13]) {
    kit.roundedBox(tram, "#a4b09a", [0.41, 0.125, 0.43], [0, 2.654, z], 0.04);
    for (let i = 0; i < 4; i++) kit.box(tram, "#7a927b", [0.31, 0.01, 0.018], [0, 2.72, z - 0.12 + i * 0.078]);
  }
  kit.box(tram, "#657760", [0.7, 0.065, 0.88], [0, 2.643, 0]);
  kit.batch(tram);
  const pantograph = new THREE5.Group();
  pantograph.position.set(0, 2.69, 0);
  tram.add(pantograph);
  for (const x of [-0.29, 0.29]) {
    const a = [x, 0, 0];
    const b = [x, 0.42, -0.6];
    const c = [x, 0.89, 0];
    const d = [x, 0.42, 0.6];
    for (const pair of [[a, b], [b, c], [c, d], [d, a]]) kit.rod(pantograph, "#596951", pair[0], pair[1], 0.024, 1, 6);
    kit.cylinder(pantograph, "#a7ae8c", 0.07, 0.07, 0.06, [x, 0.02, 0], 8);
  }
  kit.box(pantograph, "#646d55", [1.12, 0.052, 0.16], [0, 0.94, 0]);
  kit.box(pantograph, "#a3a98a", [0.93, 0.026, 0.08], [0, 0.974, 0]);
  kit.batch(pantograph);
  const route = [
    [0, -1.13],
    [6, -1.13],
    [32, 6.44],
    [38, 6.44],
    [76, -5.84],
    [82, -5.84],
    [99, -1.13],
    [110, -1.13]
  ];
  animate.push((time) => {
    const phase = (time * 2.4 + 19) % 110;
    let z = -1.13;
    let forward = true;
    for (let i = 0; i < route.length - 1; i++) {
      const [start, from] = route[i];
      const [end, to] = route[i + 1];
      if (phase >= start && phase < end) {
        const p = (phase - start) / (end - start);
        z = from + (to - from) * (1 - Math.cos(Math.PI * p)) / 2;
        forward = to >= from;
        break;
      }
    }
    const front = trackHeight(z + 1.12);
    const rear = trackHeight(z - 1.12);
    const y = (front + rear) / 2 + 0.113;
    tram.position.set(TRACK_X, y, z);
    tram.rotation.x = -Math.atan2(front - rear, 2.24);
    const spanStart = z < -0.7 ? -7.75 : -0.7;
    const spanEnd = z < -0.7 ? -0.7 : 7.68;
    const span = THREE5.MathUtils.clamp((z - spanStart) / (spanEnd - spanStart), 0, 1);
    const wireY = 3.78 - Math.sin(span * Math.PI) * 0.12;
    pantograph.scale.y = Math.max(0.38, (wireY - y - 2.69) / 0.974);
    headlights[0].emissiveIntensity = forward ? 0.53 : 0.12;
    headlights[1].emissiveIntensity = forward ? 0.12 : 0.53;
  });
}

// sakura-town/src/scene/atmosphere.ts
import * as THREE6 from "../three-0.174.0/three.module.min.js";
function makePetals(kit, moving, animate) {
  const rng = random(754);
  const shape = new THREE6.Shape();
  shape.moveTo(0, -0.72);
  shape.bezierCurveTo(-0.8, -0.25, -0.73, 0.7, -0.18, 0.83);
  shape.lineTo(0, 0.6);
  shape.lineTo(0.19, 0.84);
  shape.bezierCurveTo(0.79, 0.67, 0.7, -0.29, 0, -0.72);
  const material = kit.material(new THREE6.MeshToonMaterial({ color: "#f8c9d6", side: THREE6.DoubleSide }));
  const petals = new THREE6.InstancedMesh(kit.geometry(new THREE6.ShapeGeometry(shape, 4)), material, 148);
  petals.instanceMatrix.setUsage(THREE6.DynamicDrawUsage);
  petals.frustumCulled = false;
  moving.add(petals);
  const particles = Array.from({ length: 148 }, (_, i) => {
    const [x, z, height, radius] = cherryLocations[i % cherryLocations.length];
    return {
      x: x + (rng() - 0.5) * radius * 1.9,
      z: z + (rng() - 0.5) * radius * 1.6,
      top: height + rng() * 0.4,
      phase: rng(),
      speed: 0.024 + rng() * 0.018,
      size: 0.034 + rng() * 0.026,
      spin: rng() * 6.28
    };
  });
  const object = new THREE6.Object3D();
  animate.push((time) => {
    particles.forEach((p, i) => {
      const age = (time * p.speed + p.phase) % 1;
      const swirl = time * 0.5 + p.spin;
      const x = p.x + Math.sin(age * 8 + p.spin) * 0.35 + age * 0.8;
      const z = p.z + Math.cos(age * 7 + p.spin) * 0.25 + age * 0.38;
      const bottom = Math.abs(z - streamCenter(x)) < 1.2 ? -0.2 : 0.08;
      object.position.set(x, p.top - age * (p.top - bottom), z);
      object.rotation.set(swirl, p.spin + time * 0.32, p.spin + time * 0.59);
      object.scale.set(p.size, p.size * 0.83, p.size);
      object.updateMatrix();
      petals.setMatrixAt(i, object.matrix);
    });
    petals.instanceMatrix.needsUpdate = true;
  });
}
function softTexture(kit, color = "#ffffff") {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  gradient.addColorStop(0, color);
  gradient.addColorStop(0.42, color);
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const texture = kit.texture(new THREE6.CanvasTexture(canvas));
  texture.colorSpace = THREE6.SRGBColorSpace;
  return texture;
}
function makeDappledLight(kit, moving, animate) {
  const rng = random(627);
  const material = kit.material(new THREE6.MeshBasicMaterial({
    color: "#fff0bd",
    map: softTexture(kit),
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1
  }));
  const lights = new THREE6.InstancedMesh(kit.geometry(new THREE6.PlaneGeometry(1, 1)), material, 65);
  lights.instanceMatrix.setUsage(THREE6.DynamicDrawUsage);
  lights.frustumCulled = false;
  moving.add(lights);
  const spots = Array.from({ length: 65 }, (_, i) => {
    const [x, z] = cherryLocations[i % cherryLocations.length];
    return { x: x + (rng() - 0.5) * 2.9, z: z + (rng() - 0.5) * 2.5, phase: rng() * 6.28, size: 0.2 + rng() * 0.38 };
  });
  const object = new THREE6.Object3D();
  animate.push((time) => {
    for (let i = 0; i < spots.length; i++) {
      const p = spots[i];
      const x = p.x + Math.sin(time * 0.21 + p.phase) * 0.1;
      const z = p.z + Math.cos(time * 0.16 + p.phase) * 0.08;
      const onLand = Math.abs(x) < 8.85 && Math.abs(z) < 8.85 && Math.abs(z - streamCenter(x)) > 1.62;
      object.position.set(x, 0.104, z);
      object.rotation.set(-Math.PI / 2, 0, p.phase);
      object.scale.set(p.size, p.size * 0.65, 1);
      if (!onLand) object.scale.setScalar(0);
      object.updateMatrix();
      lights.setMatrixAt(i, object.matrix);
    }
    lights.instanceMatrix.needsUpdate = true;
    material.opacity = 0.13 + Math.sin(time * 0.35) * 0.025;
  });
}
function makeBirds(kit, moving, animate) {
  const flock = new THREE6.Group();
  moving.add(flock);
  const wings = [];
  for (let i = 0; i < 5; i++) {
    const bird = new THREE6.Group();
    bird.position.set(-Math.abs(i - 2) * 0.39, i % 3 * 0.13, (i - 2) * 0.44);
    bird.scale.setScalar(0.39 - i % 2 * 0.06);
    flock.add(bird);
    kit.ball(bird, "#778373", [0.16, 0.085, 0.08], [0, 0, 0]);
    kit.ball(bird, "#778373", [0.068, 0.069, 0.068], [0.145, 0.035, 0]);
    for (const side of [-1, 1]) {
      const geometry = new THREE6.BufferGeometry();
      geometry.setAttribute("position", new THREE6.Float32BufferAttribute([0.08, 0, 0, -0.08, 0, 0, -0.17, 0.04, side * 0.57], 3));
      geometry.computeVertexNormals();
      const material = kit.material(new THREE6.MeshToonMaterial({ color: "#7c8676", side: THREE6.DoubleSide }));
      const wing = kit.mesh(bird, kit.geometry(geometry), material);
      wing.castShadow = false;
      wings.push({ mesh: wing, side, phase: i * 1.1 });
    }
  }
  animate.push((time) => {
    const phase = (time + 33) % 49;
    flock.visible = phase < 8;
    if (!flock.visible) return;
    flock.position.set(-8.1 + phase * 2.05, 7.5 + Math.sin(phase * 0.35) * 0.25, -3.5 + phase * 0.22);
    wings.forEach(({ mesh, side, phase: offset }) => {
      mesh.rotation.x = side * (0.15 + Math.sin(time * 7 + offset) * 0.52);
    });
  });
}
export {
  BRIDGE_LENGTH,
  BRIDGE_Z,
  C,
  ModelKit,
  STREAM_WIDTH,
  TRACK_X,
  bench,
  cherryLocations,
  makeBirds,
  makeBridgeAndTrack,
  makeBuildings,
  makeCherryTrees,
  makeDappledLight,
  makeGroundPlants,
  makePetals,
  makePlatform,
  makeStreetDetails,
  makeTerrain,
  makeTram,
  makeUtilities,
  makeWater,
  makeWillow,
  pottedPlant,
  random,
  softTexture,
  streamCenter,
  tiledRoof,
  trackHeight
};
