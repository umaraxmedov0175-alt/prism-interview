import { castLight, silhouette, type Beam, type Point } from './optics';
import { BACKDROP_REACH, createPrismRenderer, rotation } from './renderer';

const TURN = Math.PI * 2;

export interface Angles {
  x: number;
  y: number;
  z: number;
}

/** How the prism stands when nobody touches it. */
export const REST: Angles = { x: 0.2, y: -0.4, z: -0.02 };
/** From here light passes through two parallel faces, so it comes out white. */
export const STRAIGHT_THROUGH: Angles = { x: 0.22, y: -1.24, z: -0.02 };

/** The beam aims at the left face, in units of half the canvas from its centre. */
const AIM: Point = [-0.25, 0.14];
/** At this slope light goes in through one side and leaves through the other. */
export const BEAM_SLOPE = Math.tan((36 * Math.PI) / 180);

/** Where the light enters a prism drawn at this place. */
export function targetOf({ x, y, size }: Placement['prism']): Point {
  return [x + (AIM[0] * size) / 2, y - (AIM[1] * size) / 2];
}

export interface Placement {
  /** Centre and side of the square the prism is drawn in. */
  prism: { x: number; y: number; size: number };
  /** Where the words that become the light come from. */
  source: Point;
}

export interface StageState {
  /** How much of each colour comes out, 0 to 1. Red first. Null takes the colour out. */
  values: Array<number | null>;
  /** The text whose words shape the incoming beam. */
  words: string;
  rest: Angles;
  /** Drifts and leans towards the pointer. A still stage only draws when something changes. */
  alive: boolean;
  /** The light swells while somebody speaks. */
  speaking: boolean;
}

export interface StageParts {
  host: HTMLElement;
  rays: SVGGElement;
  bars: SVGPathElement;
  glass: SVGPolygonElement;
  canvas: HTMLCanvasElement;
  inside: SVGGElement;
  front: SVGGElement;
  clip: SVGPolygonElement;
  grip: HTMLElement;
  labels: HTMLElement | null;
}

interface Scene extends Placement {
  width: number;
  target: Point;
  /** The column the labels move in. */
  zone: { top: number; height: number };
  words: PaintedWord[];
}

interface PaintedWord {
  text: string;
  x: number;
  baseline: number;
  width: number;
  font: string;
  color: string;
}

/** Screens show brightness on a curve, so a faint reflection still reads as light. */
const glow = (light: number) => Math.min(1, light ** (1 / 2.2) * 1.05);

/** Even a colour with nothing in it stays visible as a thin line. */
const bandWidth = (value: number) => 0.05 + 0.95 * value;

/** From prism space, where y points up, to the page. */
function toPage({ prism }: Placement, [x, y]: Point): Point {
  return [prism.x + (x * prism.size) / 2, prism.y - (y * prism.size) / 2];
}
const toPath = (scene: Scene, outline: Point[]) =>
  outline.map((p) => toPage(scene, p).map((n) => n.toFixed(1))).join(' ');

/** Keeps one polygon per beam in an SVG group. */
function showBeams(group: SVGGElement, scene: Scene, beams: Beam[], colors: string[]) {
  while (group.childElementCount > beams.length) group.lastElementChild!.remove();
  while (group.childElementCount < beams.length) {
    group.append(document.createElementNS('http://www.w3.org/2000/svg', 'polygon'));
  }
  beams.forEach((beam, i) => {
    const el = group.children[i] as SVGPolygonElement;
    el.setAttribute('points', toPath(scene, beam.outline));
    el.setAttribute('fill', colors[beam.colour]);
    el.setAttribute('fill-opacity', glow(beam.light).toFixed(3));
    // Overlapping colours add up towards white, as light does.
    el.style.mixBlendMode = 'screen';
  });
}

const LABEL_GAP = 34;

/** Labels ride on their colour, but stay readable: never on top of each other or outside. */
function labelTops(scene: Scene, beams: Beam[]): number[] {
  const { zone, width } = scene;
  const lowest = zone.height - LABEL_GAP / 2;
  const tops: number[] = [];
  for (let i = 0; i < 5; i++) {
    let wanted = (zone.height / 5) * (i + 0.5);
    let brightest = 0;
    for (const { colour, light, layer, from, direction } of beams) {
      if (colour !== i || layer === 'inside' || light < brightest || direction[0] <= 0) continue;
      const [x, y] = toPage(scene, from);
      brightest = light;
      wanted = y - (direction[1] / direction[0]) * (width - 90 - x) - zone.top;
    }
    const above = i === 0 ? LABEL_GAP / 2 : tops[i - 1] + LABEL_GAP;
    tops.push(Math.min(lowest - (4 - i) * LABEL_GAP, Math.max(above, wanted)));
  }
  return tops;
}

/** One bar per word, as tall as the word is long: the shape of the answer on its way in. */
function wordBars({ source, target, prism }: Scene, text: string): Point[][] {
  const length = Math.hypot(target[0] - source[0], target[1] - source[1]);
  const [ux, uy] = [(target[0] - source[0]) / length, (target[1] - source[1]) / length];
  const words = text.split(/\s+/).filter(Boolean);
  const count = Math.max(8, Math.floor(length / 7));
  const tallest = Math.min(22, prism.size * 0.06);
  return Array.from({ length: count }, (_, i) => {
    const word = words[Math.floor((i / count) * words.length)] ?? '';
    const taper = Math.min(1, (count - i) / (count * 0.3));
    const half = Math.max(1, Math.min(tallest, word.length * (i % 2 ? 1.1 : 2.1)) * taper);
    const [x, y] = [source[0] + ux * i * 7, source[1] + uy * i * 7];
    return [
      [x + uy * half, y - ux * half],
      [x - uy * half, y + ux * half],
    ];
  });
}

/** Words marked with data-behind-glass are painted again behind the prism, so it can bend them. */
function readWords(host: HTMLElement, origin: DOMRect): PaintedWord[] {
  const probe = document.createElement('canvas').getContext('2d')!;
  return Array.from(host.querySelectorAll<HTMLElement>('[data-behind-glass]')).map((el) => {
    const style = getComputedStyle(el);
    const box = el.getBoundingClientRect();
    const font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    probe.font = font;
    const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = probe.measureText('P');
    const line = parseFloat(style.lineHeight) || up + down;
    return {
      text: el.textContent ?? '',
      x: box.left - origin.left,
      baseline: box.top - origin.top + (line - up - down) / 2 + up,
      width: box.width,
      font,
      color: style.color,
    };
  });
}

/**
 * Runs one prism: the glass, the light through it, the labels on the light, and the hand that
 * turns it. `place` is asked again whenever the page changes size, `read` on every frame.
 */
export function createPrismStage(
  parts: StageParts,
  place: (host: HTMLElement) => Placement,
  read: () => StageState
) {
  const { host, rays, bars, glass, canvas, inside, front, clip, grip, labels } = parts;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  const renderer = createPrismRenderer(canvas);
  const backdrop = document.createElement('canvas');
  const lightLayer = document.createElement('canvas');
  const values = [0, 0, 0, 0, 0];
  const present: number[] = read().values.map((value) => (value === null ? 0 : 1));
  const pointer = { x: 0, y: 0 };
  const lean = { x: 0, y: 0 };
  const base = { ...read().rest };
  // What a person adds by grabbing the prism, on top of its own slow movement.
  const spin = { x: 0, y: 0, vx: 0, vy: 0 };
  let held: { id: number; x: number; y: number } | null = null;
  let scene: Scene | null = null;
  let colors = { bg: '', text: '', rays: [] as string[], dark: false };
  let barLines: Point[][] = [];
  let barWords: string | null = null;
  let tops: number[] | null = null;
  let frame = 0;
  let last = 0;
  let visible = true;

  function readColors() {
    const style = getComputedStyle(document.documentElement);
    const ground = getComputedStyle(host).backgroundColor;
    const get = (name: string) => style.getPropertyValue(name).trim();
    colors = {
      // Clear glass shows whatever its box is painted with.
      bg: ground === 'rgba(0, 0, 0, 0)' ? get('--bg') : ground,
      text: get('--text'),
      rays: ['red', 'amber', 'green', 'blue', 'violet'].map((c) => get(`--ray-${c}`)),
      dark: document.documentElement.classList.contains('dark'),
    };
  }

  function measure() {
    const origin = host.getBoundingClientRect();
    if (!origin.width || !origin.height) {
      scene = null;
      return;
    }
    const placement = place(host);
    const { x, y, size } = placement.prism;
    const column = labels?.getBoundingClientRect();
    scene = {
      ...placement,
      width: origin.width,
      target: targetOf(placement.prism),
      zone: { top: column ? column.top - origin.top : 0, height: column?.height ?? 0 },
      words: readWords(host, origin),
    };
    barWords = null;
    // After a change of size labels start at their place instead of travelling to it.
    tops = null;

    canvas.style.display = 'block';
    canvas.style.width = canvas.style.height = `${size}px`;
    canvas.style.left = `${x - size / 2}px`;
    canvas.style.top = `${y - size / 2}px`;
    const reach = size * 0.7;
    grip.style.width = grip.style.height = `${reach}px`;
    grip.style.left = `${x - reach / 2}px`;
    grip.style.top = `${y - reach / 2}px`;
    renderer?.resize(Math.round(size * Math.min(window.devicePixelRatio || 1, 1.5)));
  }

  /** Paints what lies behind the glass, at the same place as on the page. */
  function paintBackdrop(beams: Beam[]) {
    if (!renderer || !scene) return;
    const { prism, words } = scene;
    const span = prism.size * BACKDROP_REACH;
    const pixels = Math.min(640, Math.round(span * 1.25));
    if (backdrop.width !== pixels) backdrop.width = backdrop.height = pixels;
    if (lightLayer.width !== pixels) lightLayer.width = lightLayer.height = pixels;
    const scale = pixels / span;
    const [left, top] = [-(prism.x - span / 2) * scale, -(prism.y - span / 2) * scale];

    // The light is mixed on its own layer first, so colours add to each other and not to the page.
    const lit = lightLayer.getContext('2d')!;
    lit.setTransform(1, 0, 0, 1, 0, 0);
    lit.clearRect(0, 0, pixels, pixels);
    lit.globalCompositeOperation = 'screen';
    lit.setTransform(scale, 0, 0, scale, left, top);
    for (const beam of beams) {
      lit.globalAlpha = glow(beam.light);
      lit.fillStyle = colors.rays[beam.colour];
      lit.beginPath();
      beam.outline.forEach((p) => lit.lineTo(...toPage(scene!, p)));
      lit.fill();
    }

    const ctx = backdrop.getContext('2d')!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = colors.bg;
    ctx.fillRect(0, 0, pixels, pixels);
    ctx.drawImage(lightLayer, 0, 0);
    ctx.setTransform(scale, 0, 0, scale, left, top);
    ctx.strokeStyle = colors.text;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const [a, b] of barLines) {
      ctx.moveTo(...a);
      ctx.lineTo(...b);
    }
    ctx.stroke();
    for (const word of words) {
      ctx.save();
      ctx.fillStyle = word.color;
      ctx.font = word.font;
      ctx.translate(word.x, word.baseline);
      ctx.scale(word.width / Math.max(1, ctx.measureText(word.text).width), 1);
      ctx.fillText(word.text, 0, 0);
      ctx.restore();
    }
    renderer.setBackdrop(backdrop);
  }

  function draw(now: number) {
    frame = 0;
    if (!scene) return;
    const state = read();
    const calm = still.matches;
    const alive = state.alive && !calm;
    const speaking = state.speaking && !calm;
    // Slow and fast screens must see the same movement: 1 is one step at 60 frames a second.
    const step = Math.min(4, (now - last) / 16.7);
    last = now;
    const t = now / 1000;
    let moving = alive || speaking;
    /** Moves part of the way to a goal, and keeps the loop running until it is there. */
    const ease = (from: number, to: number, rate: number, close: number) => {
      if (calm || Math.abs(to - from) <= close) return to;
      moving = true;
      return from + (to - from) * Math.min(1, rate * step);
    };

    state.values.forEach((value, i) => {
      const swell = speaking ? 0.6 + 0.4 * Math.sin(t * (5 + i * 0.7) + i * 1.9) : 1;
      values[i] = ease(values[i], (value ?? 0) * swell, 0.11, 0.002);
      present[i] = ease(present[i], value === null ? 0 : 1, 0.11, 0.002);
    });
    if (state.words !== barWords) {
      barWords = state.words;
      barLines = wordBars(scene, state.words);
      bars.setAttribute('d', barLines.map(([a, b]) => `M${a.join(' ')}L${b.join(' ')}`).join(''));
    }

    for (const axis of ['x', 'y', 'z'] as const) {
      base[axis] = ease(base[axis], state.rest[axis], 0.07, 0.001);
    }
    if (!held) {
      spin.x += spin.vx * step;
      spin.y += spin.vy * step;
      spin.vx *= calm ? 0 : 0.95 ** step;
      spin.vy *= calm ? 0 : 0.95 ** step;
      const speed = Math.abs(spin.vx) + Math.abs(spin.vy);
      if (speed > 0.0005) moving = true;
      // Once it slows down, it settles back the short way round.
      if (!calm && speed < 0.01) {
        spin.x = ease(spin.x, Math.round(spin.x / TURN) * TURN, 0.03, 0.002);
        spin.y = ease(spin.y, Math.round(spin.y / TURN) * TURN, 0.03, 0.002);
      }
    }
    lean.x = ease(lean.x, alive ? pointer.x : 0, 0.08, 0.001);
    lean.y = ease(lean.y, alive ? pointer.y : 0, 0.08, 0.001);
    const drift = alive ? 1 : 0;
    const scrolled = alive ? window.scrollY / window.innerHeight : 0;
    const turned = rotation(
      base.x + drift * Math.sin(t * 0.6) * 0.06 + lean.y * 0.16 + spin.x,
      base.y + drift * Math.sin(t * 0.43) * 0.1 + lean.x * 0.22 + scrolled * 0.8 + spin.y,
      base.z + drift * Math.sin(t * 0.31) * 0.05 - scrolled * 0.4
    );

    const { source, target } = scene;
    const [dx, dy] = [target[0] - source[0], source[1] - target[1]];
    const length = Math.hypot(dx, dy);
    const beams = castLight(turned, AIM, [dx / length, dy / length], values.map(bandWidth))
      .map((beam) => ({ ...beam, light: beam.light * present[beam.colour] }))
      .filter((beam) => beam.light > 0.001);
    const outline = toPath(scene, silhouette(turned));
    const only = (test: (beam: Beam) => boolean) => beams.filter(test);
    showBeams(
      rays,
      scene,
      only((b) => b.layer !== 'inside'),
      colors.rays
    );
    showBeams(
      inside,
      scene,
      only((b) => b.layer === 'inside'),
      colors.rays
    );
    showBeams(
      front,
      scene,
      only((b) => b.layer === 'front'),
      colors.rays
    );
    clip.setAttribute('points', outline);

    if (labels) {
      const goals = labelTops(scene, beams);
      tops = goals.map((goal, i) => (tops ? ease(tops[i], goal, 0.2, 0.3) : goal));
      const slot = scene.zone.height / 5;
      Array.from(labels.children).forEach((el, i) => {
        const shift = tops![i] - slot * (i + 0.5);
        (el as HTMLElement).style.transform = `translateY(${shift.toFixed(1)}px)`;
      });
    }
    if (renderer) {
      paintBackdrop(beams);
      renderer.draw(turned, colors.dark);
      glass.style.display = 'none';
    } else {
      glass.setAttribute('points', outline);
    }
    if (visible && moving) request();
  }

  function request() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function refresh() {
    readColors();
    measure();
    request();
  }

  const listeners = new AbortController();
  const { signal } = listeners;
  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'touch') return;
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
    },
    { passive: true, signal }
  );
  grip.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0) return;
      held = { id: e.pointerId, x: e.clientX, y: e.clientY };
      spin.vx = spin.vy = 0;
      grip.setPointerCapture(e.pointerId);
    },
    { signal }
  );
  grip.addEventListener(
    'pointermove',
    (e) => {
      if (held?.id !== e.pointerId) return;
      spin.vy = (e.clientX - held.x) * 0.009;
      spin.vx = (e.clientY - held.y) * 0.007;
      spin.y += spin.vy;
      spin.x += spin.vx;
      held.x = e.clientX;
      held.y = e.clientY;
      request();
    },
    { signal }
  );
  grip.addEventListener(
    'lostpointercapture',
    () => {
      held = null;
      request();
    },
    { signal }
  );

  refresh();
  void document.fonts.ready.then(() => {
    if (!signal.aborted) refresh();
  });
  const resizes = new ResizeObserver(refresh);
  resizes.observe(host);
  const sight = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) request();
  });
  sight.observe(host);
  const themes = new MutationObserver(refresh);
  themes.observe(document.documentElement, { attributeFilter: ['class'] });

  return {
    request,
    destroy() {
      cancelAnimationFrame(frame);
      listeners.abort();
      resizes.disconnect();
      sight.disconnect();
      themes.disconnect();
      renderer?.dispose();
    },
  };
}
