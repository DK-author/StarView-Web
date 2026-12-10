/*
 * Цветовые палитры.
 *
 * copper / gray / terrain / coolwarm / seismic — формулы из viewer3d.py (cmap_*).
 * viridis / plasma / inferno / magma / cividis / rainbow — интерполяция по
 * реальным контрольным точкам: линейные формулы из viewer3d.py давали один
 * оттенок (например, viridis выходил полностью фиолетовым) и не позволяли
 * различать высоты.
 */

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Интерполяция по таблице контрольных цветов [[t, r, g, b], ...]. */
function fromStops(stops, t) {
  const x = clamp01(t);
  for (let i = 1; i < stops.length; i += 1) {
    if (x <= stops[i][0] || i === stops.length - 1) {
      const [t0, r0, g0, b0] = stops[i - 1];
      const [t1, r1, g1, b1] = stops[i];
      const f = t1 > t0 ? (x - t0) / (t1 - t0) : 0;
      return { r: r0 + (r1 - r0) * f, g: g0 + (g1 - g0) * f, b: b0 + (b1 - b0) * f };
    }
  }
  const last = stops[stops.length - 1];
  return { r: last[1], g: last[2], b: last[3] };
}

// Контрольные точки из matplotlib (визуально проверенные).
const STOPS = {
  viridis: [
    [0.0, 0.267, 0.005, 0.329], [0.25, 0.229, 0.322, 0.545], [0.5, 0.128, 0.567, 0.551],
    [0.75, 0.369, 0.789, 0.383], [1.0, 0.993, 0.906, 0.144],
  ],
  plasma: [
    [0.0, 0.050, 0.030, 0.528], [0.25, 0.494, 0.011, 0.658], [0.5, 0.798, 0.280, 0.470],
    [0.75, 0.973, 0.585, 0.251], [1.0, 0.940, 0.975, 0.131],
  ],
  inferno: [
    [0.0, 0.001, 0.000, 0.014], [0.25, 0.341, 0.062, 0.429], [0.5, 0.735, 0.215, 0.330],
    [0.75, 0.978, 0.557, 0.035], [1.0, 0.988, 0.998, 0.645],
  ],
  magma: [
    [0.0, 0.001, 0.000, 0.014], [0.25, 0.316, 0.071, 0.485], [0.5, 0.716, 0.215, 0.475],
    [0.75, 0.967, 0.547, 0.463], [1.0, 0.987, 0.991, 0.750],
  ],
  cividis: [
    [0.0, 0.000, 0.135, 0.305], [0.25, 0.233, 0.277, 0.482], [0.5, 0.489, 0.485, 0.471],
    [0.75, 0.757, 0.673, 0.365], [1.0, 0.996, 0.909, 0.218],
  ],
  rainbow: [
    [0.0, 0.200, 0.000, 0.700], [0.25, 0.000, 0.600, 1.000], [0.5, 0.000, 0.850, 0.300],
    [0.75, 1.000, 0.850, 0.000], [1.0, 0.900, 0.100, 0.000],
  ],
};

export const PALETTES = {
  // Порт cmap_copper из viewer3d.py.
  copper: (t) => ({ r: 0.5 + 0.5 * t, g: 0.3 + 0.7 * t, b: 0.1 + 0.9 * t }),

  // Порт cmap_gray.
  gray: (t) => ({ r: 0.2 + 0.8 * t, g: 0.2 + 0.8 * t, b: 0.2 + 0.8 * t }),

  // Порт cmap_terrain.
  terrain: (t) => {
    if (t < 0.33) return { r: 0.1, g: 0.4 + 0.6 * t, b: 0.1 };
    if (t < 0.66) return { r: 0.3 + 0.3 * (t - 0.33), g: 0.5 + 0.3 * (t - 0.33), b: 0.1 };
    return { r: 0.6 + 0.4 * (t - 0.66), g: 0.4 + 0.4 * (t - 0.66), b: 0.2 };
  },

  viridis: (t) => fromStops(STOPS.viridis, t),
  plasma: (t) => fromStops(STOPS.plasma, t),
  inferno: (t) => fromStops(STOPS.inferno, t),
  magma: (t) => fromStops(STOPS.magma, t),
  cividis: (t) => fromStops(STOPS.cividis, t),
  rainbow: (t) => fromStops(STOPS.rainbow, t),

  // Порт cmap_coolwarm.
  coolwarm: (t) => ({ r: t, g: 0.5 + 0.5 * (1 - 2 * Math.abs(t - 0.5)), b: 1 - t }),

  // Порт cmap_seismic.
  seismic: (t) => (t < 0.5
    ? { r: 0, g: 2 * t, b: 1 }
    : { r: 1, g: 1 - 2 * (t - 0.5), b: 0 }),
};

export const PALETTE_NAMES = Object.keys(PALETTES);

/** Получить функцию палитры (с безопасным значением по умолчанию). */
export function palette(name) {
  return PALETTES[name] || PALETTES.copper;
}

/** Цвет по высоте с учётом диапазона, контраста и смещения. */
export function sampleColor(paletteFn, value, min, max, contrast = 0, offset = 0) {
  const range = max - min;
  let t = range > 0 ? (value - min) / range : 0.5;
  t = (t - 0.5) * (1 + contrast) + 0.5 + offset * 0.5;
  return paletteFn(clamp01(t));
}

/** CSS linear-gradient для шкалы цветов. */
export function gradientCss(paletteFn, steps = 12) {
  const stops = [];
  for (let i = 0; i < steps; i += 1) {
    const t = i / (steps - 1);
    const { r, g, b } = paletteFn(t);
    const hex = [r, g, b]
      .map((c) => Math.round(clamp01(c) * 255).toString(16).padStart(2, "0"))
      .join("");
    stops.push(`#${hex} ${(t * 100).toFixed(1)}%`);
  }
  return `linear-gradient(to top, ${stops.join(", ")})`;
}

/** CSS-цвет из {r, g, b} палитры. */
export function rgbToCss({ r, g, b }, alpha = null) {
  const channel = (c) => Math.round(clamp01(c) * 255);
  return alpha === null
    ? `#${[r, g, b].map((c) => channel(c).toString(16).padStart(2, "0")).join("")}`
    : `rgba(${channel(r)}, ${channel(g)}, ${channel(b)}, ${alpha})`;
}

/**
 * Акцентные цвета палитры: основной — для выделения и обычных точек,
 * второй — для выпячиваний (кончиков филоподий). Оба выбирают из концов
 * палитры те цвета, что дальше всего от середины: на средней высоте они
 * не сливаются с рельефом.
 */
export function paletteAccents(name) {
  const fn = palette(name);
  const mid = fn(0.5);
  const distance = (a, b) => Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
  const candidates = [0, 0.07, 0.14, 0.86, 0.93, 1].map((t) => fn(t));
  let main = candidates[0];
  let best = -1;
  for (const color of candidates) {
    const score = distance(color, mid);
    if (score > best) {
      best = score;
      main = color;
    }
  }
  let alt = candidates[candidates.length - 1];
  let bestAlt = -1;
  for (const color of candidates) {
    if (color === main) continue;
    const score = distance(color, main) + 0.5 * distance(color, mid);
    if (score > bestAlt) {
      bestAlt = score;
      alt = color;
    }
  }
  return { main: rgbToCss(main), alt: rgbToCss(alt) };
}