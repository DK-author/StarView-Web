/*
 * 3D-сцена: поверхность рельефа, разрез с заглушкой, камера.
 *
 * Логика разреза повторяет viewer3d.py (GLWidget):
 *   split_data  — плоскость отсечения из линии A-B, обе половины видимы;
 *   build_wall  — «заглушка»: вертикальная стенка вдоль линии среза;
 *   toggle_part — независимое переключение видимости половины 1 и 2;
 *   reset_cut   — сброс.
 *
 * Половина 1 — положительная сторона нормали (как cross > 0 в viewer3d.py).
 */

const THREE = window.THREE;

export class SurfaceView {
  constructor(container) {
    this.container = container;
    // Фон сцены рисует CSS (градиент + зерно), поэтому canvas прозрачный.
    this.scene = new THREE.Scene();
    this.scene.background = null;

    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1e6);
    this.camera.position.set(0, 160, 220);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      preserveDrawingBuffer: true,
      alpha: true,
    });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.localClippingEnabled = true;
    container.appendChild(this.renderer.domElement);

    this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.mouseButtons = {
      LEFT: THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.PAN,
    };

    // Сумма интенсивностей ≤ 1.2, иначе светлые тона палитры уходят в белый.
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.45));
    const key = new THREE.DirectionalLight(0xffffff, 0.55);
    key.position.set(-140, 220, 160);
    this.scene.add(key);
    const fill = new THREE.DirectionalLight(0xdfefff, 0.18);
    fill.position.set(160, 130, -160);
    this.scene.add(fill);

    this.grid = new THREE.GridHelper(400, 20, 0x33505c, 0x1a2630);
    this.grid.position.y = -0.02;
    this.scene.add(this.grid);

    this.mesh = null;
    this.wallMesh = null;

    this.rows = 0;
    this.cols = 0;
    this.min = 0;
    this.max = 1;
    this.heightScale = 1;

    this.step = 1;
    this.gridRows = 0;
    this.gridCols = 0;
    this.sampled = null;
    this.colorValues = null;
    this.colorFn = null;

    this.clipPlane = null;
    this.cutLine = null;
    this.part1Visible = true;
    this.part2Visible = true;

    this._resize();
    new ResizeObserver(() => this._resize()).observe(container);
    this.renderer.setAnimationLoop(() => {
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
    });
  }

  _resize() {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (!width || !height) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  dispose() {
    if (this.mesh) {
      this.scene.remove(this.mesh);
      this.mesh.geometry.dispose();
      this.mesh.material.dispose();
      this.mesh = null;
    }
    this._disposeWall();
  }

  /* ----------------------------- поверхность ----------------------------- */

  build(heights, rows, cols, min, max) {
    this.dispose();

    if (heights.length !== rows * cols) {
      throw new Error(`Длина массива ${heights.length} не равна ${rows}×${cols}`);
    }

    this.rows = rows;
    this.cols = cols;
    this.min = min;
    this.max = max;
    this.colorValues = heights;

    // Прореживание как step=2 в viewer3d.py, но с усреднением по блоку:
    // без него высокочастотный шум AFM даёт «колючки» вместо рельефа.
    const step = Math.max(1, Math.ceil(Math.max(rows, cols) / 512));
    const gridRows = Math.max(2, Math.floor(rows / step));
    const gridCols = Math.max(2, Math.floor(cols / step));
    this.step = step;

    const sampled = new Float32Array(gridRows * gridCols);
    for (let r = 0; r < gridRows; r += 1) {
      const rowStart = r * step;
      const rowEnd = Math.min(rows, rowStart + step);
      for (let c = 0; c < gridCols; c += 1) {
        const colStart = c * step;
        const colEnd = Math.min(cols, colStart + step);
        let sum = 0;
        let count = 0;
        for (let rr = rowStart; rr < rowEnd; rr += 1) {
          const base = rr * cols;
          for (let cc = colStart; cc < colEnd; cc += 1) {
            const v = heights[base + cc];
            if (Number.isFinite(v)) {
              sum += v;
              count += 1;
            }
          }
        }
        sampled[r * gridCols + c] = count > 0 ? sum / count : min;
      }
    }
    this.sampled = sampled;
    this.gridRows = gridRows;
    this.gridCols = gridCols;

    const geometry = new THREE.PlaneGeometry(gridCols - 1, gridRows - 1, gridCols - 1, gridRows - 1);
    geometry.rotateX(-Math.PI / 2);

    // viewer3d.py: scale = rows / z_range * 0.2, где rows — размер сетки.
    const span = Math.max(gridRows, gridCols);
    const range = max - min;
    this.heightScale = range > 0 ? (span * 0.2) / range : 1;

    const position = geometry.attributes.position;
    for (let i = 0; i < sampled.length; i += 1) {
      const value = sampled[i];
      if (!Number.isFinite(value)) {
        throw new Error(`Некорректное значение высоты в позиции ${i}`);
      }
      position.setY(i, (value - min) * this.heightScale);
    }
    position.needsUpdate = true;

    geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(sampled.length * 3), 3));
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();

    const material = new THREE.MeshPhongMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      shininess: 4,
      specular: 0x0a0f12,
      clippingPlanes: [],
    });

    this.mesh = new THREE.Mesh(geometry, material);
    this.scene.add(this.mesh);

    this.grid.scale.setScalar(Math.max(1, span / 400));

    this.controls.target.set(0, (range * this.heightScale) / 2, 0);
    const distance = span * 1.45;
    this.camera.near = Math.max(0.1, span / 5000);
    this.camera.far = span * 120;
    this.camera.position.set(distance * 0.75, distance * 0.85, distance * 1.0);
    this.camera.updateProjectionMatrix();
    this.controls.update();

    this.resetCut();
  }

  recolor(colorValues, colorFn) {
    this.colorFn = colorFn;
    if (colorValues) this.colorValues = colorValues;
    if (!this.mesh || !this.sampled) return;

    const attr = this.mesh.geometry.attributes.color;
    const step = this.step || 1;
    const { gridRows, gridCols, rows, cols } = this;

    for (let r = 0; r < gridRows; r += 1) {
      const rowStart = r * step;
      const rowEnd = Math.min(rows, rowStart + step);
      for (let c = 0; c < gridCols; c += 1) {
        const colStart = c * step;
        const colEnd = Math.min(cols, colStart + step);
        let sum = 0;
        let count = 0;
        for (let rr = rowStart; rr < rowEnd; rr += 1) {
          const base = rr * cols;
          for (let cc = colStart; cc < colEnd; cc += 1) {
            const v = colorValues ? colorValues[base + cc] : this.sampled[r * gridCols + c];
            if (Number.isFinite(v)) {
              sum += v;
              count += 1;
            }
          }
        }
        const value = count > 0 ? sum / count : this.min;
        const { r: cr, g: cg, b: cb } = colorFn(value);
        attr.setXYZ(r * gridCols + c, cr, cg, cb);
      }
    }
    attr.needsUpdate = true;

    // Заглушка тоже перекрашивается вместе с поверхностью.
    if (this.cutLine) this.buildWall(this.cutLine);
  }

  /* --------------------------- координаты/сэмплинг --------------------------- */

  _dataToWorld(col, row) {
    const step = this.step || 1;
    return {
      x: col / step - (this.gridCols - 1) / 2,
      z: row / step - (this.gridRows - 1) / 2,
    };
  }

  _sampleHeight(col, row) {
    const step = this.step || 1;
    const W = this.gridCols;
    const gc = Math.min(this.gridCols - 1, Math.max(0, col / step));
    const gr = Math.min(this.gridRows - 1, Math.max(0, row / step));
    const c0 = Math.floor(gc);
    const r0 = Math.floor(gr);
    const c1 = Math.min(this.gridCols - 1, c0 + 1);
    const r1 = Math.min(this.gridRows - 1, r0 + 1);
    const fc = gc - c0;
    const fr = gr - r0;
    const s = this.sampled;
    const v00 = s[r0 * W + c0];
    const v10 = s[r0 * W + c1];
    const v01 = s[r1 * W + c0];
    const v11 = s[r1 * W + c1];
    return (1 - fc) * (1 - fr) * v00 + fc * (1 - fr) * v10 + (1 - fc) * fr * v01 + fc * fr * v11;
  }

  _sampleColorValue(col, row) {
    const src = this.colorValues;
    if (!src || src === this.sampled) return this._sampleHeight(col, row);
    const W = this.cols;
    const c = Math.min(this.cols - 1, Math.max(0, col));
    const r = Math.min(this.rows - 1, Math.max(0, row));
    const c0 = Math.floor(c);
    const r0 = Math.floor(r);
    const c1 = Math.min(this.cols - 1, c0 + 1);
    const r1 = Math.min(this.rows - 1, r0 + 1);
    const fc = c - c0;
    const fr = r - r0;
    const v00 = src[r0 * W + c0];
    const v10 = src[r0 * W + c1];
    const v01 = src[r1 * W + c0];
    const v11 = src[r1 * W + c1];
    return (1 - fc) * (1 - fr) * v00 + fc * (1 - fr) * v10 + (1 - fc) * fr * v01 + fc * fr * v11;
  }

  /* -------------------------------- разрез -------------------------------- */

  _disposeWall() {
    if (!this.wallMesh) return;
    this.scene.remove(this.wallMesh);
    this.wallMesh.geometry.dispose();
    this.wallMesh.material.dispose();
    this.wallMesh = null;
  }

  /** Плоскость отсечения из линии A-B (см. GLWidget.split_data). */
  splitData(line) {
    if (!this.mesh || !line) return;

    const A = this._dataToWorld(line.a.col, line.a.row);
    const B = this._dataToWorld(line.b.col, line.b.row);
    let dx = B.x - A.x;
    let dz = B.z - A.z;
    const len = Math.hypot(dx, dz);
    if (len < 1e-6) return;
    dx /= len;
    dz /= len;

    // normal = cross(line, up) = (-dz, 0, dx); положительная сторона = половина 1.
    const plane = new THREE.Plane(new THREE.Vector3(-dz, 0, dx), 0)
      .translate(new THREE.Vector3(A.x, 0, A.z));

    this.clipPlane = plane;
    this.cutLine = line;
    this.part1Visible = true;
    this.part2Visible = true;

    this.buildWall(line);
    this._updateClipping();
  }

  /** Заглушка: вертикальная стенка вдоль линии среза от основания до поверхности. */
  buildWall(line) {
    this._disposeWall();
    if (!line || !this.sampled || !this.mesh) return;

    const A = this._dataToWorld(line.a.col, line.a.row);
    const B = this._dataToWorld(line.b.col, line.b.row);
    let dx = B.x - A.x;
    let dz = B.z - A.z;
    const len = Math.hypot(dx, dz);
    if (len < 1e-6) return;
    dx /= len;
    dz /= len;

    const halfW = (this.gridCols - 1) / 2;
    const halfH = (this.gridRows - 1) / 2;
    const corners = [[-halfW, -halfH], [-halfW, halfH], [halfW, -halfH], [halfW, halfH]];
    let tMin = Infinity;
    let tMax = -Infinity;
    for (const [cx, cz] of corners) {
      const t = (cx - A.x) * dx + (cz - A.z) * dz;
      if (t < tMin) tMin = t;
      if (t > tMax) tMax = t;
    }
    tMin -= 0.5;
    tMax += 0.5;

    const steps = Math.max(10, Math.min(600, Math.round((tMax - tMin) * 2)));
    const positions = [];
    const colors = [];
    const indices = [];

    for (let k = 0; k <= steps; k += 1) {
      const t = tMin + ((tMax - tMin) * k) / steps;
      const wx = A.x + dx * t;
      const wz = A.z + dz * t;
      const col = (wx + halfW) * this.step;
      const row = (wz + halfH) * this.step;

      const value = this._sampleHeight(col, row);
      const y = (value - this.min) * this.heightScale;
      const colorValue = this._sampleColorValue(col, row);
      const c = this.colorFn ? this.colorFn(colorValue) : { r: 0.6, g: 0.6, b: 0.6 };

      positions.push(wx, 0, wz);
      positions.push(wx, y, wz);
      colors.push(c.r * 0.3, c.g * 0.3, c.b * 0.3);
      colors.push(c.r, c.g, c.b);
    }

    for (let k = 0; k < steps; k += 1) {
      const b = k * 2;
      indices.push(b, b + 1, b + 2);
      indices.push(b + 1, b + 3, b + 2);
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();

    const material = new THREE.MeshPhongMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      shininess: 4,
      specular: 0x0a0f12,
    });

    this.wallMesh = new THREE.Mesh(geometry, material);
    this.scene.add(this.wallMesh);
  }

  /** Обновить плоскости отсечения по видимости половин. */
  _updateClipping() {
    if (!this.mesh) return;
    const planes = [];
    if (this.clipPlane) {
      // Three.js отбрасывает фрагменты с distance < 0 (отрицательная сторона).
      if (!this.part2Visible) planes.push(this.clipPlane.clone()); // скрыть половину 2
      if (!this.part1Visible) planes.push(this.clipPlane.clone().negate()); // скрыть половину 1
    }
    this.mesh.material.clippingPlanes = planes;
    this.mesh.material.needsUpdate = true;
  }

  /** Переключить видимость половины (1 или 2). Хотя бы одна остаётся. */
  togglePart(side) {
    if (!this.cutLine) return;

    if (side === 1) {
      if (!this.part1Visible && !this.part2Visible) this.part2Visible = true;
      this.part1Visible = !this.part1Visible;
    } else if (side === 2) {
      if (!this.part1Visible && !this.part2Visible) this.part1Visible = true;
      this.part2Visible = !this.part2Visible;
    }
    this._updateClipping();
  }

  resetCut() {
    this.clipPlane = null;
    this.cutLine = null;
    this.part1Visible = true;
    this.part2Visible = true;
    this._disposeWall();
    if (this.mesh) {
      this.mesh.material.clippingPlanes = [];
      this.mesh.material.needsUpdate = true;
    }
  }

  /* -------------------------------- прочее -------------------------------- */

  isCutActive() {
    return Boolean(this.cutLine);
  }

  resetView() {
    if (!this.mesh) return;
    const span = Math.max(this.gridRows, this.gridCols);
    const distance = span * 1.45;
    this.camera.position.set(distance * 0.75, distance * 0.85, distance * 1.0);
    this.controls.target.set(0, ((this.max - this.min) * this.heightScale) / 2, 0);
    this.controls.update();
  }

  screenshot() {
    if (!this.mesh) return null;
    // Сцена прозрачная: для снимка подкладываем тёмный фон.
    const previous = this.scene.background;
    this.scene.background = new THREE.Color(0x0a0e13);
    this.renderer.render(this.scene, this.camera);
    const dataUrl = this.renderer.domElement.toDataURL("image/png");
    this.scene.background = previous;
    return dataUrl;
  }
}
