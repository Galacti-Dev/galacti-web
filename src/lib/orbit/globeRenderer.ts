import land from '../../data/land-outline.json';
import type { FramePair, OrbitFrame } from './frames';
import type { Mat4 } from './camera';
import type { Vec3 } from './geometry';

type Color = [number, number, number];

/** All colours come from the CSS tokens of the current theme. */
export interface GlobeColors {
  space: Color;
  night: Color;
  day: Color;
  land: Color;
  outline: Color;
  dim: Color;
  bright: Color;
}

export interface GlobeScene {
  viewProjection: Mat4;
  eye: Vec3;
  /** Rotation of the Earth in the inertial frame */
  gmst: number;
  pair: FramePair | null;
  observer: Vec3;
  /** Selected satellite */
  selected: Vec3 | null;
  colors: GlobeColors;
}

const EARTH_VERTEX = `#version 300 es
in vec3 position;
uniform mat4 viewProjection;
out vec3 normal;
void main() {
  normal = position;
  gl_Position = viewProjection * vec4(position, 1.0);
}`;

const EARTH_FRAGMENT = `#version 300 es
precision highp float;
in vec3 normal;
uniform vec3 eye, sun, day, night, outline;
out vec4 color;
void main() {
  vec3 n = normalize(normal);
  float lit = smoothstep(-0.02, 0.02, dot(n, sun));
  float facing = dot(n, normalize(eye - n));
  color = vec4(mix(outline, mix(night, day, lit), smoothstep(0.0, 0.14, facing)), 1.0);
}`;

// Every segment is a screen-aligned rectangle, because WebGL lines are always 1 device pixel wide
const LINE_VERTEX = `#version 300 es
in vec2 corner;
in vec3 start, end;
uniform mat4 viewProjection;
uniform vec2 viewport;
uniform float gmst, width;
vec4 place(vec3 p) {
  float c = cos(gmst), s = sin(gmst);
  return viewProjection * vec4(c * p.x - s * p.y, s * p.x + c * p.y, p.z, 1.0);
}
void main() {
  vec4 a = place(start), b = place(end);
  vec2 direction = (b.xy / b.w - a.xy / a.w) * viewport;
  direction = length(direction) > 0.0 ? normalize(direction) : vec2(1.0, 0.0);
  vec4 p = corner.x < 0.5 ? a : b;
  p.xy += vec2(-direction.y, direction.x) * corner.y * width / viewport * p.w;
  gl_Position = p;
}`;

const LINE_FRAGMENT = `#version 300 es
precision mediump float;
uniform vec3 lineColor;
out vec4 color;
void main() { color = vec4(lineColor, 1.0); }`;

// Same Hermite formula as interpolate() in frames.ts
const SATELLITE_VERTEX = `#version 300 es
in vec3 p0, v0, p1, v1;
in float shape, visible;
uniform mat4 viewProjection;
uniform float u, seconds, pixelRatio;
flat out int kind;
void main() {
  float u2 = u * u, u3 = u2 * u;
  vec3 p = (2.0 * u3 - 3.0 * u2 + 1.0) * p0 + (u3 - 2.0 * u2 + u) * seconds * v0
         + (3.0 * u2 - 2.0 * u3) * p1 + (u3 - u2) * seconds * v1;
  kind = int(shape);
  gl_Position = visible > 0.5 ? viewProjection * vec4(p, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
  float size = kind == 4 ? 11.0 : kind == 3 ? 9.0 : kind == 2 ? 7.0 : kind == 1 ? 1.8 : 2.6;
  gl_PointSize = size * pixelRatio;
}`;

const SHAPES = `
float shapeAlpha(int kind, vec2 p) {
  float soft = fwidth(p.x) * 1.2;
  if (kind == 5) { // cross: the observer
    vec2 a = abs(p);
    return max(step(a.x, 0.13), step(a.y, 0.13));
  }
  if (kind == 4 || kind == 6) { // ring: station, thinner for the selection
    float inner = kind == 4 ? 0.62 : 0.84;
    float r = length(p);
    return smoothstep(inner - soft, inner, r) * (1.0 - smoothstep(1.0 - soft, 1.0, r));
  }
  if (kind == 3) { // triangle: navigation
    float d = max(abs(p.x) * 0.87 + p.y * 0.5, -p.y) - 0.5;
    return smoothstep(-0.32 - soft, -0.32, d) * (1.0 - smoothstep(-soft, 0.0, d));
  }
  if (kind == 2) return 1.0 - smoothstep(1.0 - soft, 1.0, abs(p.x) + abs(p.y)); // diamond
  return 1.0 - smoothstep(1.0 - soft, 1.0, length(p));
}`;

const SATELLITE_FRAGMENT = `#version 300 es
precision mediump float;
flat in int kind;
uniform vec3 dim, bright;
out vec4 color;
${SHAPES}
void main() {
  float alpha = shapeAlpha(kind, vec2(1.0, -1.0) * (gl_PointCoord * 2.0 - 1.0));
  if (alpha < 0.05) discard;
  color = vec4(kind == 1 ? dim : bright, kind == 1 ? alpha * 0.75 : alpha);
}`;

const MARKER_VERTEX = `#version 300 es
uniform mat4 viewProjection;
uniform vec3 position;
uniform float size;
void main() {
  gl_Position = viewProjection * vec4(position, 1.0);
  gl_PointSize = size;
}`;

const MARKER_FRAGMENT = `#version 300 es
precision mediump float;
uniform int kind;
uniform vec3 bright;
out vec4 color;
${SHAPES}
void main() {
  float alpha = shapeAlpha(kind, gl_PointCoord * 2.0 - 1.0);
  if (alpha < 0.05) discard;
  color = vec4(bright, alpha);
}`;

const LAND_HEIGHT = 1.002;

/** Land outline as pairs of segment ends in the Earth-fixed frame. */
function landSegments(): Float32Array {
  const ends: number[] = [];
  for (const line of land) {
    let lon = 0;
    let lat = 0;
    let previous: number[] | null = null;
    for (let i = 0; i < line.length; i += 2) {
      lon += line[i];
      lat += line[i + 1];
      const l = (lon / 100) * (Math.PI / 180);
      const b = (lat / 100) * (Math.PI / 180);
      const point = [Math.cos(b) * Math.cos(l), Math.cos(b) * Math.sin(l), Math.sin(b)].map(
        (value) => value * LAND_HEIGHT,
      );
      if (previous) ends.push(...previous, ...point);
      previous = point;
    }
  }
  return Float32Array.from(ends);
}

function sphereTriangles(): Float32Array {
  const columns = 128;
  const rows = 64;
  const at = (column: number, row: number) => {
    const lon = (column / columns) * 2 * Math.PI;
    const lat = (row / rows - 0.5) * Math.PI;
    return [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)];
  };
  const vertices: number[] = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const a = at(column, row);
      const b = at(column + 1, row);
      const c = at(column + 1, row + 1);
      const d = at(column, row + 1);
      vertices.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  }
  return Float32Array.from(vertices);
}

/** Path points as pairs of segment ends. */
function pathSegments(points: Float32Array): Float32Array {
  const ends = new Float32Array(Math.max(0, points.length / 3 - 1) * 6);
  for (let i = 0; i < ends.length / 6; i++) {
    ends.set(points.subarray(i * 3, i * 3 + 6), i * 6);
  }
  return ends;
}

interface Program {
  handle: WebGLProgram;
  uniform: (name: string) => WebGLUniformLocation | null;
  attribute: (name: string) => number;
}

function createProgram(gl: WebGL2RenderingContext, vertex: string, fragment: string): Program {
  const handle = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) throw new Error('WebGL: nie można utworzyć shadera.');
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(handle, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(handle);
  if (!gl.getProgramParameter(handle, gl.LINK_STATUS) && !gl.isContextLost()) {
    throw new Error(`WebGL: ${gl.getProgramInfoLog(handle)}`);
  }
  const uniforms = new Map<string, WebGLUniformLocation | null>();
  return {
    handle,
    uniform: (name) => {
      if (!uniforms.has(name)) uniforms.set(name, gl.getUniformLocation(handle, name));
      return uniforms.get(name) ?? null;
    },
    attribute: (name) => gl.getAttribLocation(handle, name),
  };
}

export class GlobeRenderer {
  private readonly gl: WebGL2RenderingContext;
  private readonly earth: Program;
  private readonly line: Program;
  private readonly satellites: Program;
  private readonly marker: Program;
  private readonly sphereBuffer: WebGLBuffer;
  private readonly sphereVertexCount: number;
  private readonly cornerBuffer: WebGLBuffer;
  private readonly landBuffer: WebGLBuffer;
  private readonly landCount: number;
  private readonly pathBuffer: WebGLBuffer;
  private pathCount = 0;
  private readonly shapeBuffer: WebGLBuffer;
  private readonly visibleBuffer: WebGLBuffer;
  private count = 0;
  private readonly frameBuffers = new Map<OrbitFrame, WebGLBuffer>();

  /** Throws when the browser has no WebGL 2. */
  constructor(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: true });
    if (!gl) throw new Error('WebGL 2 niedostępny.');
    this.gl = gl;
    this.earth = createProgram(gl, EARTH_VERTEX, EARTH_FRAGMENT);
    this.line = createProgram(gl, LINE_VERTEX, LINE_FRAGMENT);
    this.satellites = createProgram(gl, SATELLITE_VERTEX, SATELLITE_FRAGMENT);
    this.marker = createProgram(gl, MARKER_VERTEX, MARKER_FRAGMENT);

    const sphere = sphereTriangles();
    this.sphereBuffer = this.createBuffer(sphere);
    this.sphereVertexCount = sphere.length / 3;
    this.cornerBuffer = this.createBuffer(new Float32Array([0, -1, 1, -1, 0, 1, 1, 1]));
    const segments = landSegments();
    this.landBuffer = this.createBuffer(segments);
    this.landCount = segments.length / 6;
    this.pathBuffer = this.createBuffer(new Float32Array(0));
    this.shapeBuffer = this.createBuffer(new Uint8Array(0));
    this.visibleBuffer = this.createBuffer(new Uint8Array(0));
    gl.enable(gl.DEPTH_TEST);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  }

  private createBuffer(data: Float32Array | Uint8Array): WebGLBuffer {
    const buffer = this.gl.createBuffer();
    this.upload(buffer, data);
    return buffer;
  }

  private upload(buffer: WebGLBuffer, data: Float32Array | Uint8Array): void {
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, buffer);
    this.gl.bufferData(this.gl.ARRAY_BUFFER, data as BufferSource, this.gl.DYNAMIC_DRAW);
  }

  setShapes(groups: Uint8Array): void {
    this.count = groups.length;
    this.upload(this.shapeBuffer, groups);
  }

  setVisible(visible: Uint8Array): void {
    this.upload(this.visibleBuffer, visible);
  }

  setPath(points: Float32Array | null): void {
    const segments = pathSegments(points ?? new Float32Array(0));
    this.pathCount = segments.length / 6;
    this.upload(this.pathBuffer, segments);
  }

  private frameBuffer(frame: OrbitFrame): WebGLBuffer {
    let buffer = this.frameBuffers.get(frame);
    if (!buffer) {
      buffer = this.createBuffer(frame.states);
      this.frameBuffers.set(frame, buffer);
    }
    return buffer;
  }

  private attribute(
    program: Program,
    name: string,
    buffer: WebGLBuffer,
    size: number,
    layout: { type?: number; stride?: number; offset?: number; divisor?: number } = {},
  ): void {
    const { gl } = this;
    const location = program.attribute(name);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(
      location,
      size,
      layout.type ?? gl.FLOAT,
      false,
      layout.stride ?? 0,
      layout.offset ?? 0,
    );
    gl.vertexAttribDivisor(location, layout.divisor ?? 0);
  }

  private use(program: Program, viewProjection: Mat4): void {
    const { gl } = this;
    for (let i = 0; i < 6; i++) {
      gl.disableVertexAttribArray(i);
      gl.vertexAttribDivisor(i, 0);
    }
    gl.useProgram(program.handle);
    gl.uniformMatrix4fv(program.uniform('viewProjection'), false, viewProjection);
  }

  private drawLines(
    buffer: WebGLBuffer,
    count: number,
    scene: GlobeScene,
    options: { width: number; color: Color; gmst: number },
  ): void {
    const { gl, line } = this;
    if (count === 0) return;
    this.use(line, scene.viewProjection);
    this.attribute(line, 'corner', this.cornerBuffer, 2);
    this.attribute(line, 'start', buffer, 3, { stride: 24, divisor: 1 });
    this.attribute(line, 'end', buffer, 3, { stride: 24, offset: 12, divisor: 1 });
    gl.uniform2f(line.uniform('viewport'), gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.uniform1f(line.uniform('gmst'), options.gmst);
    gl.uniform1f(line.uniform('width'), options.width);
    gl.uniform3fv(line.uniform('lineColor'), options.color);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
  }

  private drawMarker(kind: number, position: Vec3, size: number, scene: GlobeScene): void {
    const { gl, marker } = this;
    this.use(marker, scene.viewProjection);
    gl.uniform3fv(marker.uniform('position'), position);
    gl.uniform1f(marker.uniform('size'), size);
    gl.uniform1i(marker.uniform('kind'), kind);
    gl.uniform3fv(marker.uniform('bright'), scene.colors.bright);
    gl.drawArrays(gl.POINTS, 0, 1);
  }

  draw(scene: GlobeScene, pixelRatio: number): void {
    const { gl, earth, satellites } = this;
    const { colors, pair } = scene;
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clearColor(...colors.space, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.BLEND);

    this.use(earth, scene.viewProjection);
    this.attribute(earth, 'position', this.sphereBuffer, 3);
    gl.uniform3fv(earth.uniform('eye'), scene.eye);
    gl.uniform3fv(earth.uniform('sun'), pair?.from.sun ?? [0, 0, 0]);
    gl.uniform3fv(earth.uniform('day'), colors.day);
    gl.uniform3fv(earth.uniform('night'), colors.night);
    gl.uniform3fv(earth.uniform('outline'), colors.outline);
    gl.drawArrays(gl.TRIANGLES, 0, this.sphereVertexCount);

    this.drawLines(this.landBuffer, this.landCount, scene, {
      width: 0.8 * pixelRatio,
      color: colors.land,
      gmst: scene.gmst,
    });

    gl.enable(gl.BLEND);
    this.drawMarker(5, scene.observer, 17 * pixelRatio, scene);

    if (pair && this.count > 0) {
      for (const [frame, buffer] of this.frameBuffers) {
        if (frame !== pair.from && frame !== pair.to) {
          gl.deleteBuffer(buffer);
          this.frameBuffers.delete(frame);
        }
      }
      const from = this.frameBuffer(pair.from);
      const to = this.frameBuffer(pair.to);
      this.use(satellites, scene.viewProjection);
      this.attribute(satellites, 'p0', from, 3, { stride: 24 });
      this.attribute(satellites, 'v0', from, 3, { stride: 24, offset: 12 });
      this.attribute(satellites, 'p1', to, 3, { stride: 24 });
      this.attribute(satellites, 'v1', to, 3, { stride: 24, offset: 12 });
      this.attribute(satellites, 'shape', this.shapeBuffer, 1, { type: gl.UNSIGNED_BYTE });
      this.attribute(satellites, 'visible', this.visibleBuffer, 1, { type: gl.UNSIGNED_BYTE });
      gl.uniform1f(satellites.uniform('u'), pair.u);
      gl.uniform1f(
        satellites.uniform('seconds'),
        (pair.to.timeMs - pair.from.timeMs) / 1000,
      );
      gl.uniform1f(satellites.uniform('pixelRatio'), pixelRatio);
      gl.uniform3fv(satellites.uniform('dim'), colors.dim);
      gl.uniform3fv(satellites.uniform('bright'), colors.bright);
      gl.drawArrays(gl.POINTS, 0, this.count);
    }

    this.drawLines(this.pathBuffer, this.pathCount, scene, {
      width: 1.4 * pixelRatio,
      color: colors.bright,
      gmst: 0,
    });
    if (scene.selected) this.drawMarker(6, scene.selected, 20 * pixelRatio, scene);
  }

  dispose(): void {
    const { gl } = this;
    for (const program of [this.earth, this.line, this.satellites, this.marker]) {
      gl.deleteProgram(program.handle);
    }
    for (const buffer of [
      this.sphereBuffer,
      this.cornerBuffer,
      this.landBuffer,
      this.pathBuffer,
      this.shapeBuffer,
      this.visibleBuffer,
      ...this.frameBuffers.values(),
    ]) {
      gl.deleteBuffer(buffer);
    }
  }
}

/** The production build shortens #111111 to #111. */
export function parseHex(value: string): Color {
  let hex = value.trim().replace('#', '');
  if (hex.length === 3) hex = hex.replace(/./g, '$&$&');
  return [0, 2, 4].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255) as Color;
}

export function readGlobeColors(element: Element): GlobeColors {
  const style = getComputedStyle(element);
  const token = (name: string) => parseHex(style.getPropertyValue(name));
  return {
    space: token('--g-surface-lowest'),
    night: token('--g-surface'),
    day: token('--g-surface-container-high'),
    land: token('--g-on-surface-variant'),
    outline: token('--g-outline'),
    dim: token('--g-on-surface-variant'),
    bright: token('--g-primary'),
  };
}
