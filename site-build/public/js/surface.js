/*
 * 3D-сцена: поверхность рельефа, свет и тени, оси с отметками, разрез,
 * свободный полёт камеры и скриншот.
 *
 * Логика разреза повторяет viewer3d.py (GLWidget):
 *   splitData  — плоскость отсечения из линии A-B, обе половины видимы;
 *   buildWall  — «заглушка»: вертикальная стенка вдоль линии среза;
 *   togglePart — независимое переключение видимости половины 1 и 2;
 *   resetCut   — сброс.
 *
 */

import { t } from "./i18n.js";

/*
 * Половина 1 — положительная сторона нормали (как cross > 0 в viewer3d.py).
 * Заглушка видна только когда одна из половин скрыта: у целой поверхности
 * перегородки быть не должно.
 */

let THREE = window.THREE;

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) { resolve(); return; }
    const s = document.createElement("script");
    s.src = src;
    s.async = false;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.appendChild(s);
  });
}

export function ensureThree() {
  if (THREE && THREE.OrbitControls) return Promise.resolve();
  let chain = Promise.resolve();
  if (!window.THREE) {
    chain = chain.then(() => loadScript("assets/vendor/three/three.min.js"));
  }
  return chain.then(() => {
    if (!window.THREE || !window.THREE.OrbitControls) {
      return loadScript("assets/vendor/three/OrbitControls.js");
    }
  }).then(() => {
    THREE = window.THREE;
    if (!THREE || !THREE.OrbitControls) throw new Error("Three.js failed to load");
  });
}

const DEFAULT_LIGHT = { azimuth: 140, elevation: 42, intensity: 0.85, shadows: true };

export class SurfaceView {
  constructor(container, axesCanvas) {
    this.container = container;
    this.axesCanvas = axesCanvas || null;
    // Фон сцены рисует CSS (градиент + зерно), поэтому canvas прозрачный.
    this.scene = new THREE.Scene();
    this.scene.background = null;

    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1e6);
    this.camera.position.set(0, 160, 220);
    this.camera.rotation.order = "YXZ";

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      preserveDrawingBuffer: true,
      alpha: true,
    });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.localClippingEnabled = true;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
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
    this.ambient = new THREE.AmbientLight(0xffffff, 0.4);
    this.scene.add(this.ambient);

    this.key = new THREE.DirectionalLight(0xffffff, DEFAULT_LIGHT.intensity);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.bias = -0.0009;
    this.scene.add(this.key);
    this.scene.add(this.key.target);

    this.fill = new THREE.DirectionalLight(0xdfefff, 0.18);
    this.fill.position.set(160, 130, -160);
    this.scene.add(this.fill);

    this.ground = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.ShadowMaterial({ opacity: 0.3, transparent: true }),
    );
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.position.y = -0.05;
    this.ground.receiveShadow = true;
    this.scene.add(this.ground);

    this.grid = null;
    this.span = 200;
    this.isDark = true;
    this.maxSide = 512;
    this.zFactor = 1;
    this.yScale = 1;
    this.axesMode = "extent";
    this.gridVisible = true;
    this.nmPerPixel = 0;
    this.unit = "nm";
    this.lightSettings = { ...DEFAULT_LIGHT };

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

    this.annotations = [];
    this.annotationGroup = new THREE.Group();
    this.scene.add(this.annotationGroup);

    // Точки ИИ-анализа: кликабельны так же, как пометки.
    this.markers = [];
    this.selectedMarker = -1;
    this.markerGroup = new THREE.Group();
    this.scene.add(this.markerGroup);
    this.onMarkerClick = null;
    // Акценты из текущей палитры: кольца точек и пометок на 3D.
    this.accentColors = null;

    // Клик по метке (без вращения камеры) открывает описание пометки.
    this.onAnnotationClick = null;
    this._markClick = null;
    this._onMarkDown = (event) => {
      this._markClick = { x: event.clientX, y: event.clientY };
    };
    this._onMarkUp = (event) => {
      const down = this._markClick;
      this._markClick = null;
      if (!down || this.fly || (!this.annotations.length && !this.markers.length)) return;
      if (Math.hypot(event.clientX - down.x, event.clientY - down.y) > 5) return;
      const hit = this._markAt(event);
      if (hit) {
        this.onAnnotationClick?.(hit.object.userData.annotation);
        return;
      }
      const marker = this._pick(event, this.markerGroup)[0];
      if (marker?.object?.userData) {
        this.selectedMarker = marker.object.userData.markerIndex;
        this._rebuildMarkers();
        this.onMarkerClick?.(
          marker.object.userData.marker,
          marker.object.userData.markerIndex,
        );
      }
    };
    // Указатель над меткой: видно, что она открывает описание. Во время
    // вращения камеры (кнопка зажата) и в полёте подсказка не нужна.
    this._onMarkMove = (event) => {
      const hit =
        !this.fly &&
        !event.buttons &&
        (this._markAt(event) || this._pick(event, this.markerGroup).length > 0);
      this._setMarkCursor(Boolean(hit));
    };
    this._onMarkLeave = () => this._setMarkCursor(false);
    this.renderer.domElement.addEventListener("pointerdown", this._onMarkDown);
    this.renderer.domElement.addEventListener("pointerup", this._onMarkUp);
    this.renderer.domElement.addEventListener("pointermove", this._onMarkMove);
    this.renderer.domElement.addEventListener("pointerleave", this._onMarkLeave);

    this.fly = false;
    this._flyKeys = new Set();
    this._flyDrag = null;
    this._yaw = 0;
    this._pitch = 0;
    this._clock = new THREE.Clock();

    this._rebuildGrid();
    this._resize();
    new ResizeObserver(() => this._resize()).observe(container);
    this.renderer.setAnimationLoop(() => this._frame());

    this._applyLight();
  }

  _frame() {
    const delta = Math.min(0.1, this._clock.getDelta());
    if (this.fly) this._flyStep(delta);
    else this.controls.update();
    this.renderer.render(this.scene, this.camera);
    if (this.axesMode !== "off" && this.mesh) this.drawAxes();
  }

  /** Лучи из указателя в группу объектов, сверху вниз. */
  _pick(event, group) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height || !group) return [];
    const pointer = new THREE.Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(pointer, this.camera);
    const hits = raycaster.intersectObjects(group.children, false);
    hits.sort(
      (a, b) =>
        (b.object.renderOrder || 0) - (a.object.renderOrder || 0) || a.distance - b.distance,
    );
    return hits;
  }

  /** Метка под указателем (спрайт, плоскость области или её контур). */
  _markAt(event) {
    const hits = this._pick(event, this.annotationGroup);
    return hits.find((entry) => entry.object?.userData?.annotation) || null;
  }

  _setMarkCursor(active) {
    const next = active ? "pointer" : "";
    const el = this.renderer.domElement;
    if (el.style.cursor !== next) el.style.cursor = next;
  }

  _resize() {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (!width || !height) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    if (this.axesCanvas) this.drawAxes();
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

  /* ------------------------------- тема ------------------------------- */

  setTheme(isDark) {
    // Пластина сцены тёмная в обеих темах оформления, поэтому сцена всегда
    // рисуется ночной палитрой — иначе сетка и подписи слепнут на чёрном.
    this.isDark = true;
    this._rebuildGrid();
    this._applyLight();
  }

  _rebuildGrid() {
    if (this.grid) {
      this.scene.remove(this.grid);
      this.grid.geometry.dispose();
      this.grid.material.dispose();
    }
    const colors = this.isDark ? [0x3c4231, 0x24271b] : [0x8fa6bd, 0xcbd6e2];
    this.grid = new THREE.GridHelper(this.span * 2.4, 20, colors[0], colors[1]);
    this.grid.position.y = -0.06;
    this.grid.material.transparent = true;
    this.grid.material.opacity = this.isDark ? 0.5 : 0.8;
    this.grid.visible = this.gridVisible;
    this.scene.add(this.grid);
  }

  /* ------------------------------- свет ------------------------------- */

  setLight(partial) {
    this.lightSettings = { ...this.lightSettings, ...partial };
    this._applyLight();
  }

  _applyLight() {
    const { azimuth, elevation, intensity, shadows } = this.lightSettings;
    const radius = Math.max(50, this.span * 1.8);
    const az = THREE.MathUtils.degToRad(azimuth);
    const el = THREE.MathUtils.degToRad(elevation);

    this.key.position.set(
      radius * Math.cos(el) * Math.cos(az),
      radius * Math.sin(el),
      radius * Math.cos(el) * Math.sin(az),
    );
    this.key.intensity = intensity;
    this.ambient.intensity = 0.26 + 0.24 * (1 - Math.min(1, intensity));
    this.renderer.shadowMap.enabled = Boolean(shadows);
    this.key.castShadow = Boolean(shadows);
    this.ground.visible = Boolean(shadows);
    if (this.mesh) this.mesh.material.needsUpdate = true;
  }

  setGridVisible(visible) {
    this.gridVisible = Boolean(visible);
    this.grid.visible = this.gridVisible;
  }

  setAxesMode(mode) {
    this.axesMode = ["off", "extent", "ticks"].includes(mode) ? mode : "extent";
    if (this.axesCanvas) {
      const ctx = this.axesCanvas.getContext("2d");
      const rect = this.axesCanvas.getBoundingClientRect();
      ctx.clearRect(0, 0, rect.width, rect.height);
    }
    this.drawAxes();
  }

  setScale(nmPerPixel, unit) {
    this.nmPerPixel = Number.isFinite(nmPerPixel) ? nmPerPixel : 0;
    if (unit) this.unit = unit;
  }

  setDetail(side) {
    const next = Math.max(64, Math.min(1024, Math.round(Number(side) || 512)));
    const changed = next !== this.maxSide;
    this.maxSide = next;
    return changed;
  }

  setZScale(factor) {
    this.zFactor = Math.max(0.1, Math.min(6, Number(factor) || 1));
    this._applyHeights();
    if (this.cutLine) this.buildWall(this.cutLine);
  }

  /**
   * Пропорции плана: масштаб по Y (строки скана) тянет за собой и X, чтобы
   * поверхность увеличивалась целиком, а не растягивалась вдоль одной оси.
   */
  setAspect(yScale) {
    this.yScale = Math.max(0.2, Math.min(3, Number(yScale) || 1));
    if (this.mesh) {
      this.mesh.scale.x = this.yScale;
      this.mesh.scale.z = this.yScale;
    }
    if (this.cutLine) {
      // Плоскость отсечения задана в мировых координатах — после смены
      // масштаба плана её нужно пересчитать, сохранив видимость половин.
      const [first, second] = [this.part1Visible, this.part2Visible];
      this.splitData(this.cutLine);
      this.part1Visible = first;
      this.part2Visible = second;
      this._updateClipping();
    }
    this._rebuildAnnotations();
    this.controls.target.set(0, ((this.max - this.min) * this.heightScale) / 2, 0);
  }

  /* ----------------------------- поверхность ----------------------------- */

  build(heights, rows, cols, min, max) {
    this.dispose();

    if (heights.length !== rows * cols) {
      throw new Error(t("surface.badLength", { got: heights.length, rows, cols }));
    }

    this.rows = rows;
    this.cols = cols;
    this.min = min;
    this.max = max;
    this.colorValues = heights;

    // Прореживание с усреднением по блоку: без него высокочастотный шум AFM
    // даёт «колючки» вместо рельефа, а сетка из миллиона полигонов тормозит.
    const step = Math.max(1, Math.ceil(Math.max(rows, cols) / this.maxSide));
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
    this.span = span;
    const range = max - min;
    this.heightScale = range > 0 ? (span * 0.2) / range : 1;

    geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(sampled.length * 3), 3));
    geometry.computeVertexNormals();

    const material = new THREE.MeshPhongMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      shininess: 6,
      specular: 0x0b1014,
      clippingPlanes: [],
    });

    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.scale.x = this.yScale;
    this.mesh.scale.z = this.yScale;
    this.scene.add(this.mesh);

    this._applyHeights();
    geometry.computeBoundingSphere();

    this.grid.scale.setScalar(Math.max(1, span / 400));
    this.ground.scale.set(span * 3, span * 3, 1);
    this.ground.position.y = -0.06;

    const shadowCamera = this.key.shadow.camera;
    shadowCamera.left = -span * 1.1;
    shadowCamera.right = span * 1.1;
    shadowCamera.top = span * 1.1;
    shadowCamera.bottom = -span * 1.1;
    shadowCamera.near = 0.1;
    shadowCamera.far = span * 6;
    shadowCamera.updateProjectionMatrix();
    this._applyLight();

    this.controls.target.set(0, (range * this.heightScale) / 2, 0);
    // В узкой высокой панели горизонтальный угол обзора меньше: без поправки
    // на аспект поверхность вылезает за края и оси уходят за экран.
    const distance = this._fitDistance(span);
    this.camera.near = Math.max(0.1, span / 5000);
    this.camera.far = span * 120;
    this.camera.position.set(distance * 0.75, distance * 0.85, distance * 1.0);
    this.camera.updateProjectionMatrix();
    this.controls.update();

    this.resetCut();
    this.drawAxes();
    this._rebuildAnnotations();
    this._rebuildMarkers();
  }

  _applyHeights() {
    if (!this.mesh || !this.sampled) return;
    const position = this.mesh.geometry.attributes.position;
    const scale = this.heightScale * this.zFactor;
    if (position.count !== this.sampled.length) return;
    for (let i = 0; i < this.sampled.length; i += 1) {
      position.setY(i, (this.sampled[i] - this.min) * scale);
    }
    position.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
    this.mesh.geometry.computeBoundingSphere();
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

  _halfExtents() {
    return {
      halfW: ((this.gridCols - 1) / 2) * this.yScale,
      halfH: ((this.gridRows - 1) / 2) * this.yScale,
    };
  }

  _dataToWorld(col, row) {
    const step = this.step || 1;
    return {
      x: (col / step - (this.gridCols - 1) / 2) * this.yScale,
      z: (row / step - (this.gridRows - 1) / 2) * this.yScale,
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
    this._updateWall();
  }

  /**
   * Заглушка: вертикальная стенка вдоль линии среза от основания до поверхности.
   *
   * Верх стенки строится по точному контуру отсечения: находятся пересечения
   * секущей плоскости с рёбрами треугольников поверхности, высота в них берётся
   * из тех же двух вершин сетки. Поэтому кромка стенки совпадает с обрезанной
   * поверхностью до последнего пиксела — раньше высота бралась билинейно из
   * усреднённой сетки, на грубых рельефах она расходилась с треугольниками и у
   * краёв разреза оставались щели.
   */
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

    const { gridRows, gridCols, sampled, yScale } = this;
    const halfC = (gridCols - 1) / 2;
    const halfR = (gridRows - 1) / 2;
    const yScaleFactor = this.heightScale * this.zFactor;

    // Контур отсечения зависит только от плоскости и сетки. Перекраска палитры
    // или контраста вызывает buildWall на каждое движение ползунка — считаем
    // контур заново только когда он действительно мог измениться.
    const cacheKey = `${A.x.toFixed(5)}|${A.z.toFixed(5)}|${dx.toFixed(5)}|${dz.toFixed(5)}|${gridCols}|${gridRows}|${yScale}`;
    let rim = null;
    if (this._wallCache && this._wallCache.key === cacheKey && this._wallCache.sampled === sampled) {
      rim = this._wallCache.rim;
    } else {
      rim = this._wallRim(A, dx, dz);
      if (!rim) return;
      this._wallCache = { key: cacheKey, sampled, rim };
    }

    const positions = [];
    const colors = [];
    const indices = [];

    for (const point of rim) {
      const y = (point.value - this.min) * yScaleFactor;
      const col = (point.x / yScale + halfC) * this.step;
      const row = (point.z / yScale + halfR) * this.step;
      const colorValue = this._sampleColorValue(col, row);
      const c = this.colorFn ? this.colorFn(colorValue) : { r: 0.6, g: 0.6, b: 0.6 };

      positions.push(point.x, -0.01, point.z);
      positions.push(point.x, y, point.z);
      colors.push(c.r * 0.28, c.g * 0.28, c.b * 0.28);
      colors.push(c.r, c.g, c.b);
    }

    for (let k = 0; k < rim.length - 1; k += 1) {
      const b = k * 2;
      indices.push(b, b + 1, b + 2);
      indices.push(b + 1, b + 3, b + 2);
    }

    this._addWallGeometry(positions, colors, indices);
  }

  /**
   * Точки контура среза: пересечения секущей плоскости с рёбрами треугольников
   * сетки (высота интерполируется по тем же двум вершинам, что у поверхности).
   * Возвращает null, если плоскость не задевает поверхность.
   */
  _wallRim(A, dx, dz) {
    const { gridRows, gridCols, sampled, yScale } = this;
    const halfC = (gridCols - 1) / 2;
    const halfR = (gridRows - 1) / 2;
    const worldX = (i) => (i - halfC) * yScale;
    const worldZ = (j) => (j - halfR) * yScale;

    // Расстояние вершины сетки до секущей плоскости (знак — какая сторона).
    const distances = new Float32Array(gridCols * gridRows);
    for (let j = 0; j < gridRows; j += 1) {
      const dz0 = worldZ(j) - A.z;
      const base = j * gridCols;
      for (let i = 0; i < gridCols; i += 1) {
        distances[base + i] = -dz * (worldX(i) - A.x) + dx * dz0;
      }
    }

    const points = [];
    const addEdge = (i0, j0, i1, j1) => {
      const s0 = distances[j0 * gridCols + i0];
      const s1 = distances[j1 * gridCols + i1];
      if ((s0 > 0 && s1 > 0) || (s0 < 0 && s1 < 0)) return;
      if (s0 === 0 && s1 === 0) return;
      const f = s0 === s1 ? 0 : s0 / (s0 - s1);
      const i = i0 + (i1 - i0) * f;
      const j = j0 + (j1 - j0) * f;
      const h0 = sampled[j0 * gridCols + i0];
      const h1 = sampled[j1 * gridCols + i1];
      const value = h0 + (h1 - h0) * Math.min(1, Math.max(0, f));
      const x = worldX(i);
      const z = worldZ(j);
      points.push({ t: (x - A.x) * dx + (z - A.z) * dz, x, z, value });
    };

    // Треугольники клетки повторяют PlaneGeometry: (a,b,d) и (b,c,d), где
    // a — (i,j), b — (i,j+1), c — (i+1,j+1), d — (i+1,j); диагональ b–d.
    for (let j = 0; j < gridRows - 1; j += 1) {
      for (let i = 0; i < gridCols - 1; i += 1) {
        const s00 = distances[j * gridCols + i];
        const s01 = distances[(j + 1) * gridCols + i];
        const s11 = distances[(j + 1) * gridCols + i + 1];
        const s10 = distances[j * gridCols + i + 1];
        const positive = s00 > 0;
        if (
          positive === (s01 > 0) &&
          positive === (s11 > 0) &&
          positive === (s10 > 0) &&
          s00 !== 0 && s01 !== 0 && s11 !== 0 && s10 !== 0
        ) {
          continue;
        }
        addEdge(i, j, i, j + 1);
        addEdge(i, j + 1, i + 1, j + 1);
        addEdge(i + 1, j, i, j);
        addEdge(i, j + 1, i + 1, j);
        addEdge(i + 1, j + 1, i + 1, j);
      }
    }
    if (points.length < 2) return null;

    points.sort((p, q) => p.t - q.t);
    const rim = [];
    for (const point of points) {
      // Одно и то же пересечение ребра приходит из двух соседних клеток.
      if (rim.length && Math.abs(point.t - rim[rim.length - 1].t) < 1e-4) continue;
      rim.push(point);
    }
    if (rim.length < 2) return null;

    // Стенка чуть заходит за край поверхности, чтобы торец не оставлял щель.
    const first = rim[0];
    const last = rim[rim.length - 1];
    const margin = 0.5;
    rim.unshift({ x: first.x - dx * margin, z: first.z - dz * margin, value: first.value });
    rim.push({ x: last.x + dx * margin, z: last.z + dz * margin, value: last.value });
    return rim;
  }

  /** Меш стенки из готовых вершин; материал общий для всех перестроек. */
  _addWallGeometry(positions, colors, indices) {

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
    this.wallMesh.castShadow = true;
    this.wallMesh.receiveShadow = true;
    this.scene.add(this.wallMesh);
    this._updateWall();
  }

  /** Заглушка нужна только когда одна половина скрыта. */
  _updateWall() {
    if (!this.wallMesh) return;
    this.wallMesh.visible = Boolean(this.cutLine) && !(this.part1Visible && this.part2Visible);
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
    this._updateWall();
  }

  /** Переключить видимость половины (1 или 2). Хотя бы одна остаётся. */
  togglePart(side) {
    if (!this.cutLine) return;

    const next1 = side === 1 ? !this.part1Visible : this.part1Visible;
    const next2 = side === 2 ? !this.part2Visible : this.part2Visible;
    // Обе половины скрыть нельзя: иначе сцена пустеет и «вернуть» нечего.
    if (!next1 && !next2) return;

    this.part1Visible = next1;
    this.part2Visible = next2;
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

  _fitDistance(span) {
    const aspect = Math.max(0.15, this.camera.aspect || 1);
    return span * 1.45 * Math.max(1, 1 / aspect);
  }

  resetView() {
    if (!this.mesh) return;
    const span = Math.max(this.gridRows, this.gridCols);
    const distance = this._fitDistance(span);
    this.camera.position.set(distance * 0.75, distance * 0.85, distance * 1.0);
    this.camera.lookAt(0, ((this.max - this.min) * this.heightScale) / 2, 0);
    this.controls.target.set(0, ((this.max - this.min) * this.heightScale) / 2, 0);
    this.controls.update();
    this.drawAxes();
  }

  /* ------------------------------ полёт камеры ------------------------------ */

  get isFlying() {
    return this.fly;
  }

  setFly(enabled) {
    const next = Boolean(enabled);
    if (next === this.fly) return;
    this.fly = next;
    this._setMarkCursor(false);
    this.controls.enabled = !next;

    if (next) {
      const direction = new THREE.Vector3();
      this.camera.getWorldDirection(direction);
      this._yaw = Math.atan2(-direction.x, -direction.z);
      this._pitch = Math.asin(THREE.MathUtils.clamp(direction.y, -1, 1));
      this._applyFlyRotation();

      this._onFlyKeyDown = (event) => {
        // event.code — физическая клавиша, не зависит от раскладки (WASD работает на русской клавиатуре).
        const codeMap = {
          KeyW: "w", KeyA: "a", KeyS: "s", KeyD: "d",
          KeyQ: "q", KeyE: "e", ShiftLeft: "shift", ShiftRight: "shift",
          ArrowUp: "arrowup", ArrowDown: "arrowdown", ArrowLeft: "arrowleft", ArrowRight: "arrowright",
        };
        const key = codeMap[event.code] || event.key.toLowerCase();
        if (["w", "a", "s", "d", "q", "e", "shift", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) {
          if (event.target.matches?.("input, select, textarea")) return;
          event.preventDefault();
          this._flyKeys.add(key);
        }
      };
      this._onFlyKeyUp = (event) => {
        const codeMap = { KeyW: "w", KeyA: "a", KeyS: "s", KeyD: "d", KeyQ: "q", KeyE: "e", ShiftLeft: "shift", ShiftRight: "shift", ArrowUp: "arrowup", ArrowDown: "arrowdown", ArrowLeft: "arrowleft", ArrowRight: "arrowright" };
        this._flyKeys.delete(codeMap[event.code] || event.key.toLowerCase());
      };
      this._onFlyPointerDown = (event) => {
        this._flyDrag = { x: event.clientX, y: event.clientY };
        try {
          this.renderer.domElement.setPointerCapture(event.pointerId);
        } catch (err) {
          /* синтетические события без capture */
        }
      };
      this._onFlyPointerMove = (event) => {
        if (!this._flyDrag) return;
        const dx = event.clientX - this._flyDrag.x;
        const dy = event.clientY - this._flyDrag.y;
        this._flyDrag = { x: event.clientX, y: event.clientY };
        this._yaw -= dx * 0.0032;
        this._pitch = THREE.MathUtils.clamp(this._pitch - dy * 0.0032, -1.45, 1.45);
        this._applyFlyRotation();
      };
      this._onFlyPointerUp = () => {
        this._flyDrag = null;
      };

      window.addEventListener("keydown", this._onFlyKeyDown);
      window.addEventListener("keyup", this._onFlyKeyUp);
      this.renderer.domElement.addEventListener("pointerdown", this._onFlyPointerDown);
      this.renderer.domElement.addEventListener("pointermove", this._onFlyPointerMove);
      this.renderer.domElement.addEventListener("pointerup", this._onFlyPointerUp);
    } else {
      window.removeEventListener("keydown", this._onFlyKeyDown);
      window.removeEventListener("keyup", this._onFlyKeyUp);
      this.renderer.domElement.removeEventListener("pointerdown", this._onFlyPointerDown);
      this.renderer.domElement.removeEventListener("pointermove", this._onFlyPointerMove);
      this.renderer.domElement.removeEventListener("pointerup", this._onFlyPointerUp);
      this._flyKeys.clear();
      this._flyDrag = null;
      // После полёта камера смотрит произвольно — возвращаем orbit-таргет.
      this.controls.target.set(0, ((this.max - this.min) * this.heightScale) / 2, 0);
      this.controls.update();
    }

    if (this.onFlyChange) this.onFlyChange(this.fly);
  }

  _applyFlyRotation() {
    this.camera.quaternion.setFromEuler(new THREE.Euler(this._pitch, this._yaw, 0, "YXZ"));
  }

  _flyStep(delta) {
    const keys = this._flyKeys;
    const speed = Math.max(20, this.span * 0.55) * delta * (keys.has("shift") ? 3 : 1);

    const forward = new THREE.Vector3(
      -Math.sin(this._yaw) * Math.cos(this._pitch),
      Math.sin(this._pitch),
      -Math.cos(this._yaw) * Math.cos(this._pitch),
    );
    const right = new THREE.Vector3(Math.cos(this._yaw), 0, -Math.sin(this._yaw));

    if (keys.has("w") || keys.has("arrowup")) this.camera.position.addScaledVector(forward, speed);
    if (keys.has("s") || keys.has("arrowdown")) this.camera.position.addScaledVector(forward, -speed);
    if (keys.has("d") || keys.has("arrowright")) this.camera.position.addScaledVector(right, speed);
    if (keys.has("a") || keys.has("arrowleft")) this.camera.position.addScaledVector(right, -speed);
    if (keys.has("e")) this.camera.position.y += speed;
    if (keys.has("q")) this.camera.position.y -= speed;
  }

  /* -------------------------------- оси -------------------------------- */

  drawAxes() {
    const canvas = this.axesCanvas;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(rect.width * dpr);
    const height = Math.round(rect.height * dpr);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);

    if (!this.mesh || this.axesMode === "off" || !canvas.offsetParent) return;

    const { halfW, halfH } = this._halfExtents();
    const topY = (this.max - this.min) * this.heightScale * this.zFactor;

    const project = (x, y, z) => {
      const vector = new THREE.Vector3(x, y, z).project(this.camera);
      return { x: (vector.x * 0.5 + 0.5) * rect.width, y: (-vector.y * 0.5 + 0.5) * rect.height };
    };

    const lineColor = this.isDark ? "rgba(233, 228, 214, 0.72)" : "rgba(32, 48, 68, 0.75)";
    const accent = this.isDark ? "#c9974f" : "#0f9c85";
    const labelColor = this.isDark ? "rgba(240, 236, 224, 0.94)" : "rgba(15, 23, 42, 0.9)";
    const font = '600 10px "JetBrains Mono", ui-monospace, monospace';

    const xLenNm = (this.gridCols - 1) * (this.step || 1) * (this.nmPerPixel || 0);
    const yLenNm = (this.gridRows - 1) * (this.step || 1) * (this.nmPerPixel || 0);

    // Центр сцены в экранных координатах: по нему считаем, куда «наружу»
    // сдвигать подписи осей, чтобы они не ложились на поверхность.
    const center = project(0, 0, 0);
    const visible = (x, y) =>
      x > 26 && y > 26 && x < rect.width - 26 && y < rect.height - 96;

    // Подписи не должны налезать друг на друга: на узкой панели отметки Z
    // сходились в одну кашу. Запоминаем занятые прямоугольники.
    const occupied = [];

    const drawAxis = (from, to, lengthNm, ticks, values, label, showTickLabels = true) => {
      const a = project(from[0], from[1], from[2]);
      const b = project(to[0], to[1], to[2]);
      const midPoint = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const outLength = Math.hypot(midPoint.x - center.x, midPoint.y - center.y) || 1;
      const outward = {
        x: ((midPoint.x - center.x) / outLength) * 16,
        y: ((midPoint.y - center.y) / outLength) * 16,
      };

      ctx.strokeStyle = lineColor;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      const drawLabel = (x, y, text, align) => {
        ctx.font = font;
        const metrics = ctx.measureText(text);
        const padding = 4;
        const boxW = metrics.width + padding * 2;
        const boxH = 15;
        const boxX = align === "right" ? x - boxW : align === "center" ? x - boxW / 2 : x;
        const boxY = y - boxH / 2;

        if (boxX < 4 || boxX + boxW > rect.width - 4) return;
        if (boxY < 4 || boxY + boxH > rect.height - 4) return;

        const box = { x1: boxX - 2, y1: boxY - 2, x2: boxX + boxW + 2, y2: boxY + boxH + 2 };
        const clashes = occupied.some(
          (other) => !(box.x2 < other.x1 || box.x1 > other.x2 || box.y2 < other.y1 || box.y1 > other.y2),
        );
        if (clashes) return;
        occupied.push(box);

        ctx.fillStyle = this.isDark ? "rgba(11, 12, 9, 0.78)" : "rgba(255, 255, 255, 0.82)";
        roundRect(ctx, boxX, boxY, boxW, boxH, 4);
        ctx.fill();
        ctx.fillStyle = labelColor;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(text, boxX + padding, y + 0.5);
      };

      if (this.axesMode === "extent") {
        const point = { x: midPoint.x + outward.x * 1.5, y: midPoint.y + outward.y * 1.5 };
        if (visible(point.x, point.y)) drawLabel(point.x, point.y, label, "center");
        ctx.fillStyle = accent;
        for (const point of [a, b]) {
          ctx.beginPath();
          ctx.arc(point.x, point.y, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
        return;
      }

      const steps = ticks;
      for (let index = 0; index <= steps; index += 1) {
        const t = index / steps;
        const x = a.x + (b.x - a.x) * t;
        const y = a.y + (b.y - a.y) * t;
        const nx = (b.y - a.y) / Math.max(1e-6, Math.hypot(b.x - a.x, b.y - a.y));
        const ny = -(b.x - a.x) / Math.max(1e-6, Math.hypot(b.x - a.x, b.y - a.y));
        ctx.strokeStyle = lineColor;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + nx * 5, y + ny * 5);
        ctx.stroke();
        const tickX = x + outward.x;
        const tickY = y + outward.y;
        if (showTickLabels && index > 0 && index < steps && visible(tickX, tickY)) {
          drawLabel(tickX, tickY, formatAxisValue(values[index], lengthNm), "center");
        }
      }
      // Общая длина — у дальнего конца, снаружи: не спорит с отметками и Z-осью.
      const endPoint = { x: b.x + outward.x * 1.8, y: b.y + outward.y * 1.8 };
      if (visible(endPoint.x, endPoint.y)) drawLabel(endPoint.x, endPoint.y, label, "center");
    };

    // X и Y по переднему и левому краю.
    const xValues = Array.from({ length: 5 }, (_, index) => index / 4);
    const yValues = Array.from({ length: 5 }, (_, index) => index / 4);

    drawAxis([-halfW, 0, halfH], [halfW, 0, halfH], xLenNm, 4, xValues, formatLength(xLenNm), true);
    drawAxis([-halfW, 0, -halfH], [-halfW, 0, halfH], yLenNm, 4, yValues, formatLength(yLenNm), false);

    // Z — вертикальная ось у ближнего левого угла.
    // Z — вертикальная ось у переднего правого угла: слева внизу висят
    // метрики, там подписи были бы закрыты.
    const zA = project(halfW, 0, halfH);
    const zB = project(halfW, topY, halfH);
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(zA.x, zA.y);
    ctx.lineTo(zB.x, zB.y);
    ctx.stroke();

    // Сверху вниз: на короткой оси три подписи не помещаются — оставляем две.
    const tallEnough = Math.abs(zA.y - zB.y) > 74;
    const zValues = this.axesMode === "ticks" ? (tallEnough ? [1, 0.5, 0] : [1, 0]) : [0.5];
    for (const fraction of zValues) {
      const y = zA.y + (zB.y - zA.y) * fraction;
      ctx.beginPath();
      ctx.moveTo(zA.x, y);
      ctx.lineTo(zA.x + 5, y);
      ctx.stroke();

      const value = this.min + (this.max - this.min) * fraction;
      const text = `${formatHeight(value)} ${this.unit}`.trim();
      ctx.font = font;
      const boxW = ctx.measureText(text).width + 8;
      const boxX = zA.x + 9;
      if (boxX + boxW > rect.width - 8) continue;
      ctx.fillStyle = this.isDark ? "rgba(11, 12, 9, 0.78)" : "rgba(255, 255, 255, 0.82)";
      roundRect(ctx, boxX, y - 7.5, boxW, 15, 4);
      ctx.fill();
      ctx.fillStyle = labelColor;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(text, boxX + 4, y + 0.5);
    }
  }

  /* --------------------------- аннотации на 3D --------------------------- */

  setAnnotations(list) {
    this.annotations = Array.isArray(list) ? list : [];
    this._rebuildAnnotations();
    this._setMarkCursor(false);
  }

  /** Точки ИИ-анализа на 3D: клик по кольцу открывает подпись точки. */
  setMarkers(list) {
    this.markers = Array.isArray(list) ? list : [];
    this.selectedMarker = -1;
    this._rebuildMarkers();
  }

  /** Подсветить точку ИИ-анализа по номеру. */
  setSelectedMarker(index) {
    this.selectedMarker = Number.isInteger(index) ? index : -1;
    this._rebuildMarkers();
  }

  /** Цвета выделения и точек из текущей палитры (см. paletteAccents). */
  setAccentColors(colors) {
    const next = colors && colors.main ? colors : null;
    const prev = this.accentColors;
    this.accentColors = next;
    if (prev && next && prev.main === next.main && prev.alt === next.alt) return;
    if (!prev && !next) return;
    this._rebuildMarkers();
    this._rebuildAnnotations();
  }

  /** Высота поверхности в исходных координатах сетки (билинейная). */
  _heightAt(col, row) {
    if (!this.rows || !this.cols) return 0;
    const c = Math.max(0, Math.min(this.cols - 1, col));
    const r = Math.max(0, Math.min(this.rows - 1, row));
    const c0 = Math.floor(c), r0 = Math.floor(r);
    const c1 = Math.min(this.cols - 1, c0 + 1);
    const r1 = Math.min(this.rows - 1, r0 + 1);
    const fc = c - c0, fr = r - r0;
    const src = this.colorValues || this.sampled;
    const v00 = src ? (src[r0 * this.cols + c0] ?? 0) : 0;
    const v01 = src ? (src[r0 * this.cols + c1] ?? 0) : 0;
    const v10 = src ? (src[r1 * this.cols + c0] ?? 0) : 0;
    const v11 = src ? (src[r1 * this.cols + c1] ?? 0) : 0;
    return v00 * (1 - fr) * (1 - fc) + v01 * (1 - fr) * fc + v10 * fr * (1 - fc) + v11 * fr * fc;
  }

  /** Перестроить спрайты точек ИИ-анализа на 3D. */
  _rebuildMarkers() {
    while (this.markerGroup.children.length) {
      const child = this.markerGroup.children.pop();
      if (child.material) {
        if (child.material.map) child.material.map.dispose();
        child.material.dispose();
      }
      if (child.geometry) child.geometry.dispose();
    }
    if (!this.mesh || !this.markers.length || !this.rows || !this.cols) return;

    const planeScale = this.yScale;
    const halfW = (((this.cols - 1) * this.step) / 2) * planeScale;
    const halfH = (((this.rows - 1) * this.step) / 2) * planeScale;
    const scale = this.heightScale * this.zFactor;
    const span = Math.max(halfW * 2, halfH * 2, 1e-6);
    const markerSize = Math.max(span * 0.05, 0.4);
    const accents = this.accentColors || {};
    const mainRing = accents.main || "#9fce94";
    const altRing = accents.alt || "#e7bb70";

    this.markers.forEach((mark, index) => {
      if (!Number.isFinite(mark.col) || !Number.isFinite(mark.row)) return;
      const col = Math.max(0, Math.min(this.cols - 1, mark.col));
      const row = Math.max(0, Math.min(this.rows - 1, mark.row));
      const h = this._heightAt(col, row);
      const x = col * this.step * planeScale - halfW;
      const z = row * this.step * planeScale - halfH;
      const y = (h - this.min) * scale + markerSize * 0.7;

      const canvas = document.createElement("canvas");
      canvas.width = 64; canvas.height = 64;
      const ctx = canvas.getContext("2d");
      const isSelected = index === this.selectedMarker;
      // Точки нейросети — ромб, пометки пользователя — круг: их не спутать.
      ctx.save();
      ctx.translate(32, 32);
      ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      ctx.rect(-19, -19, 38, 38);
      ctx.fillStyle = isSelected ? "rgba(13, 17, 23, 0.92)" : "rgba(13, 17, 23, 0.78)";
      ctx.fill();
      ctx.lineWidth = isSelected ? 5 : 3;
      // Бэкенд шлёт ключ в поле key; type оставлен для совместимости.
      const ring = (mark.key || mark.type) === "protrusion" ? altRing : mainRing;
      ctx.strokeStyle = ring;
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = isSelected ? ring : "#e8d5ae";
      ctx.font = "600 12px ui-monospace, monospace";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(String(index + 1), 32, 32.5);
      const texture = new THREE.CanvasTexture(canvas);
      const material = new THREE.SpriteMaterial({ map: texture, depthTest: false });
      const sprite = new THREE.Sprite(material);
      sprite.position.set(x, y, z);
      sprite.scale.set(markerSize, markerSize, 1);
      sprite.userData = { marker: mark, markerIndex: index };
      sprite.renderOrder = 6;
      this.markerGroup.add(sprite);
    });
  }

  _rebuildAnnotations() {
    // Очистить старые спрайты.
    while (this.annotationGroup.children.length) {
      const child = this.annotationGroup.children.pop();
      if (child.material) {
        if (child.material.map) child.material.map.dispose();
        child.material.dispose();
      }
      if (child.geometry) child.geometry.dispose();
    }
    if (!this.mesh || !this.annotations.length || !this.rows || !this.cols) return;

    const planeScale = this.yScale;
    const halfW = (((this.cols - 1) * this.step) / 2) * planeScale;
    const halfH = (((this.rows - 1) * this.step) / 2) * planeScale;
    const scale = this.heightScale * this.zFactor;
    // Точка компактная: на большом скане она не заслоняет рельеф, но попасть
    // по ней мышью всё равно легко — зона выбора больше самого кружка.
    const span = Math.max(halfW * 2, halfH * 2, 1e-6);
    const markerSize = Math.max(span * 0.045, 0.35);
    const accents = this.accentColors || {};
    const accentHex = accents.main || "#c08a3e";
    const accentNumber = /^#[0-9a-f]{6}$/i.test(accentHex)
      ? parseInt(accentHex.slice(1), 16)
      : 0xa9762f;
    this.annotations.forEach((mark, index) => {
      if (!Number.isFinite(mark.col) || !Number.isFinite(mark.row)) return;
      const col = Math.max(0, Math.min(this.cols - 1, mark.col));
      const row = Math.max(0, Math.min(this.rows - 1, mark.row));
      // Высота в точке (билинейная, как в 2D).
      const r0 = Math.floor(row), c0 = Math.floor(col);
      const r1 = Math.min(this.rows - 1, r0 + 1), c1 = Math.min(this.cols - 1, c0 + 1);
      const fr = row - r0, fc = col - c0;
      const v00 = this.colorValues ? this.colorValues[r0 * this.cols + c0] : 0;
      const v01 = this.colorValues ? this.colorValues[r0 * this.cols + c1] : 0;
      const v10 = this.colorValues ? this.colorValues[r1 * this.cols + c0] : 0;
      const v11 = this.colorValues ? this.colorValues[r1 * this.cols + c1] : 0;
      const h = (v00 * (1 - fr) * (1 - fc) + v01 * (1 - fr) * fc + v10 * fr * (1 - fc) + v11 * fr * fc) || 0;
      const x = col * this.step * planeScale - halfW;
      const z = row * this.step * planeScale - halfH;
      const y = (h - this.min) * scale + markerSize * 0.7;

      // Область: прозрачная плоскость над тем же участком поверхности.
      const areaWidth = Number(mark.width) || 0;
      const areaHeight = Number(mark.height) || 0;
      if (areaWidth > 0 && areaHeight > 0) {
        const planeW = areaWidth * this.step * planeScale;
        const planeH = areaHeight * this.step * planeScale;
        const geometry = new THREE.PlaneGeometry(planeW, planeH);
        const material = new THREE.MeshBasicMaterial({
          color: accentNumber,
          transparent: true,
          opacity: 0.26,
          side: THREE.DoubleSide,
          depthWrite: false,
          // Область не должна прятаться за рельефом: сверху она всегда видна.
          depthTest: false,
        });
        const plane = new THREE.Mesh(geometry, material);
        plane.rotation.x = -Math.PI / 2;
        plane.position.set(x, y + markerSize * 0.25, z);
        plane.renderOrder = 2;
        plane.userData.annotation = mark;
        this.annotationGroup.add(plane);

        const edgeGeometry = new THREE.EdgesGeometry(geometry);
        const edgeMaterial = new THREE.LineBasicMaterial({
          color: accentNumber,
          transparent: true,
          opacity: 0.9,
          depthTest: false,
        });
        const edges = new THREE.LineSegments(edgeGeometry, edgeMaterial);
        edges.rotation.x = -Math.PI / 2;
        edges.position.copy(plane.position);
        edges.renderOrder = 3;
        edges.userData.annotation = mark;
        this.annotationGroup.add(edges);
      }

      // Спрайт-маркер с номером.
      const canvas = document.createElement("canvas");
      canvas.width = 64; canvas.height = 64;
      const ctx = canvas.getContext("2d");
      // Точка в стиле приложения: латунное кольцо, тёмный центр, номер моно.
      ctx.beginPath(); ctx.arc(32, 32, 9, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(13, 17, 23, 0.82)";
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = accentHex;
      ctx.stroke();
      ctx.fillStyle = "#e8d5ae";
      ctx.font = "600 11px ui-monospace, monospace";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(String(index + 1), 32, 32.5);
      const texture = new THREE.CanvasTexture(canvas);
      const material = new THREE.SpriteMaterial({ map: texture, depthTest: false });
      const sprite = new THREE.Sprite(material);
      sprite.position.set(x, y, z);
      sprite.scale.set(markerSize, markerSize, 1);
      sprite.userData.annotation = mark;
      // Последним: значок виден и выбирается поверх полупрозрачной области.
      sprite.renderOrder = 4;
      this.annotationGroup.add(sprite);
    });
  }

  /* ------------------------------ скриншот ------------------------------ */

  /** Вернуть canvas текущей сцены с непрозрачным фоном и осями. */
  screenshotCanvas(scale = 2) {
    if (!this.mesh) return null;
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (!width || !height) return null;

    const pixelRatio = this.renderer.getPixelRatio();
    const previousBackground = this.scene.background;
    const previousSize = new THREE.Vector2();
    this.renderer.getSize(previousSize);

    try {
      this.renderer.setPixelRatio(1);
      this.renderer.setSize(width * scale, height * scale, false);
      this.scene.background = new THREE.Color(this.isDark ? 0x0a0e13 : 0xeef2f7);
      this.renderer.render(this.scene, this.camera);

      const output = document.createElement("canvas");
      output.width = this.renderer.domElement.width;
      output.height = this.renderer.domElement.height;
      const ctx = output.getContext("2d");
      ctx.drawImage(this.renderer.domElement, 0, 0);

      if (this.axesMode !== "off" && this.axesCanvas && this.axesCanvas.width) {
        ctx.drawImage(this.axesCanvas, 0, 0, output.width, output.height);
      }
      return output;
    } finally {
      this.scene.background = previousBackground;
      this.renderer.setPixelRatio(pixelRatio);
      this.renderer.setSize(previousSize.x, previousSize.y, false);
      this.renderer.render(this.scene, this.camera);
    }
  }
}

/* ------------------------------- утилиты ------------------------------- */

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function formatLength(nm) {
  if (!Number.isFinite(nm) || nm <= 0) return "—";
  if (nm >= 1000) return `${(nm / 1000).toFixed(2)} µm`;
  if (nm >= 10) return `${nm.toFixed(0)} nm`;
  return `${nm.toFixed(1)} nm`;
}

function formatAxisValue(fraction, totalNm) {
  if (!Number.isFinite(totalNm) || totalNm <= 0) return "—";
  const value = fraction * totalNm;
  if (value >= 1000) return `${(value / 1000).toFixed(2)}`;
  return `${value.toFixed(0)}`;
}

function formatHeight(value) {
  const abs = Math.abs(value);
  if (abs >= 1000) return `${(value / 1000).toFixed(2)}k`;
  if (abs >= 10) return value.toFixed(0);
  return value.toFixed(2);
}
