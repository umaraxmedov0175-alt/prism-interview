import { FACE, HALF_LENGTH } from './prism-optics';

/**
 * Draws a glass prism in WebGL. Every pixel follows a ray through the solid and out of the back,
 * once per wavelength, then reads the picture of the page behind it. Outside the glass the canvas
 * is transparent, so the real page shows through.
 */

const VERTEX = `attribute vec2 a;varying vec2 v;void main(){v=a;gl_Position=vec4(a,0.,1.);}`;

const FRAGMENT = `
precision highp float;
varying vec2 v;
uniform mat3 uRot;
uniform sampler2D uBack;
uniform float uReach;
uniform float uDark;

const float FACE = ${FACE};
const float HALF_LENGTH = ${HALF_LENGTH};
const int WAVES = 7;

vec3 plane(int i) {
  if (i == 0) return vec3(0., -1., 0.);
  if (i == 1) return vec3(.8660254, .5, 0.);
  if (i == 2) return vec3(-.8660254, .5, 0.);
  if (i == 3) return vec3(0., 0., 1.);
  return vec3(0., 0., -1.);
}
float dist(int i) { return i < 3 ? FACE : HALF_LENGTH; }

// A small studio: one broad window above, one narrow strip at the side.
vec3 room(vec3 d) {
  float top = smoothstep(-.15, .75, d.y);
  float strip = smoothstep(.06, .0, abs(d.x - .55)) + .6 * smoothstep(.12, .0, abs(d.x + .7));
  vec3 lit = mix(vec3(.60, .61, .64), vec3(1.), top) + strip * .4;
  vec3 night = mix(vec3(.07, .07, .08), vec3(.42, .43, .47), top) + strip * .75;
  return mix(lit, night, uDark);
}

float leave(vec3 o, vec3 d, out vec3 n) {
  float t = 1e5;
  n = vec3(0.);
  for (int i = 0; i < 5; i++) {
    vec3 p = plane(i);
    float k = dot(p, d);
    if (k > 1e-5) {
      float s = (dist(i) - dot(p, o)) / k;
      if (s < t) { t = s; n = p; }
    }
  }
  return t;
}

void main() {
  vec3 o = vec3(v, 3.) * uRot;
  vec3 d = vec3(0., 0., -1.) * uRot;

  float near = -1e5, far = 1e5;
  vec3 n = vec3(0.);
  for (int i = 0; i < 5; i++) {
    vec3 p = plane(i);
    float k = dot(p, d), s = dist(i) - dot(p, o);
    if (k < 0.) { float t = s / k; if (t > near) { near = t; n = p; } }
    else { far = min(far, s / k); }
  }
  float depth = far - near;
  if (depth <= 0.) { gl_FragColor = vec4(0.); return; }

  vec3 hit = o + d * near;
  vec3 sum = vec3(0.), total = vec3(0.);
  for (int w = 0; w < WAVES; w++) {
    float f = float(w) / float(WAVES - 1);
    float ior = mix(1.30, 1.42, f);
    vec3 weight = vec3(smoothstep(.62, .0, f), 1. - smoothstep(.0, .5, abs(f - .5)), smoothstep(.38, 1., f)) + .02;
    vec3 pos = hit, dir = refract(d, n, 1. / ior), m;
    vec3 seen = vec3(0.);
    for (int bounce = 0; bounce < 4; bounce++) {
      pos += dir * leave(pos, dir, m);
      vec3 outside = refract(dir, -m, ior);
      if (dot(outside, outside) > .5) {
        vec3 q = uRot * pos, e = uRot * outside;
        if (e.z < -.12) {
          vec2 at = q.xy + e.xy * ((-.8 - q.z) / e.z);
          seen = texture2D(uBack, clamp(at * uReach * .5 + .5, .002, .998)).rgb;
        } else {
          seen = room(e);
        }
        break;
      }
      dir = reflect(dir, m);
      seen = room(uRot * dir);
    }
    sum += seen * weight;
    total += weight;
  }
  vec3 color = sum / total;

  // Reflection on the near faces. The eye is close, so the room slides across each face.
  vec3 world = uRot * n;
  vec3 eye = normalize(vec3(v * .55, -1.));
  float facing = clamp(-dot(eye, world), 0., 1.);
  float fresnel = .10 + .90 * pow(1. - facing, 3.);
  color = mix(color, room(reflect(eye, world)), clamp(fresnel, 0., .8));

  // Each face takes a slightly different amount of light, so the solid reads as solid.
  color *= mix(.99 + .05 * world.y + .05 * world.x, 1., uDark);
  color += uDark * (.02 + .05 * max(world.y, 0.));

  // Polished edges.
  float second = 1e5;
  for (int i = 0; i < 5; i++) {
    float s = dist(i) - dot(plane(i), hit);
    if (dot(plane(i), n) < .99) second = min(second, s);
  }
  float edge = smoothstep(.014, .003, second);
  color = mix(color, mix(vec3(1.), vec3(.95), uDark), edge * .85);
  color = mix(color, vec3(.12), smoothstep(.022, .014, second) * smoothstep(.010, .014, second) * .28 * (1. - uDark));

  float alpha = smoothstep(0., .03, depth);
  gl_FragColor = vec4(color * alpha, alpha);
}`;

export interface PrismRenderer {
  resize(pixels: number): void;
  setBackdrop(source: HTMLCanvasElement): void;
  draw(turned: Float32Array, dark: boolean): void;
  dispose(): void;
}

/** How much more of the page than the canvas itself the backdrop picture must cover. */
export const BACKDROP_REACH = 1.6;

/** How the solid is turned, for the shader and for the light tracer. */
export function rotation(x: number, y: number, z: number): Float32Array {
  const [sx, cx, sy, cy, sz, cz] = [x, y, z].flatMap((a) => [Math.sin(a), Math.cos(a)]);
  // Column order, z then x then y.
  return new Float32Array([
    cy * cz + sy * sx * sz,
    cx * sz,
    -sy * cz + cy * sx * sz,
    -cy * sz + sy * sx * cz,
    cx * cz,
    sy * sz + cy * sx * cz,
    sy * cx,
    -sx,
    cy * cx,
  ]);
}

/** Returns null when WebGL is missing or the shader does not compile. */
export function createPrismRenderer(canvas: HTMLCanvasElement): PrismRenderer | null {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, depth: false });
  if (!gl) return null;

  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const attribute = gl.getAttribLocation(program, 'a');
  gl.enableVertexAttribArray(attribute);
  gl.vertexAttribPointer(attribute, 2, gl.FLOAT, false, 0, 0);

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);

  const rot = gl.getUniformLocation(program, 'uRot');
  const isDark = gl.getUniformLocation(program, 'uDark');
  gl.uniform1f(gl.getUniformLocation(program, 'uReach'), 1 / BACKDROP_REACH);

  return {
    resize(pixels) {
      canvas.width = pixels;
      canvas.height = pixels;
      gl.viewport(0, 0, pixels, pixels);
    },
    setBackdrop(source) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    },
    draw(turned, dark) {
      gl.uniformMatrix3fv(rot, false, turned);
      gl.uniform1f(isDark, dark ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}
