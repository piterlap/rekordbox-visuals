export interface Size { width: number; height: number }
export interface Target extends Size { tex: WebGLTexture; fbo: WebGLFramebuffer }
export interface PingPong extends Size { read: Target; write: Target; swap(): void }
/** Many pictures of one size: a short memory of the camera. */
export interface Stack extends Size { tex: WebGLTexture; fbo: WebGLFramebuffer; layers: number }
type Uniform = number | readonly number[] | Float32Array | Target | Stack | WebGLTexture;

const VERT = `#version 300 es
out vec2 uv;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  uv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;
const HEAD = `#version 300 es
precision highp float;
precision highp sampler2D;
precision highp sampler2DArray;
in vec2 uv;
out vec4 o;
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
`;

/** Creates and frees GPU resources, so switching effects or quality never leaks memory. */
export class Gpu {
  private programs = new Map<string, { prog: WebGLProgram; locs: Map<string, WebGLUniformLocation | null> }>();
  private targets = new Set<Target>();
  private vao: WebGLVertexArrayObject;

  constructor(readonly gl: WebGL2RenderingContext) {
    const float = gl.getExtension('EXT_color_buffer_float') ?? gl.getExtension('EXT_color_buffer_half_float');
    if (!float) throw new Error('Ta karta graficzna nie obsługuje potrzebnych tekstur.');
    this.vao = gl.createVertexArray()!;
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
  }

  private program(frag: string) {
    let p = this.programs.get(frag);
    if (p) return p;
    const { gl } = this;
    const prog = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, HEAD + frag]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost())
        throw new Error(`Shader: ${gl.getShaderInfoLog(s)}`);
      gl.attachShader(prog, s);
      gl.deleteShader(s);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS) && !gl.isContextLost())
      throw new Error(`Shader link: ${gl.getProgramInfoLog(prog)}`);
    p = { prog, locs: new Map() };
    this.programs.set(frag, p);
    return p;
  }

  /** Runs one fragment shader over the whole target. null = the canvas.
   *  over: add to the existing picture, which is first multiplied by the shader's alpha. */
  draw(frag: string, target: Target | null, uniforms: Record<string, Uniform>, over = false): void {
    const { gl } = this;
    const { prog, locs } = this.program(frag);
    gl.useProgram(prog);
    gl.bindVertexArray(this.vao);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target?.fbo ?? null);
    gl.viewport(0, 0, target?.width ?? gl.drawingBufferWidth, target?.height ?? gl.drawingBufferHeight);
    let unit = 0;
    for (const name in uniforms) {
      let loc = locs.get(name);
      if (loc === undefined) locs.set(name, (loc = gl.getUniformLocation(prog, name)));
      const v = uniforms[name]!;
      if (typeof v === 'number') gl.uniform1f(loc, v);
      else if (v instanceof Float32Array) gl.uniform3fv(loc, v);
      else if (Array.isArray(v)) {
        if (v.length === 2) gl.uniform2f(loc, v[0], v[1]);
        else if (v.length === 3) gl.uniform3f(loc, v[0], v[1], v[2]);
        else if (v.length > 4) gl.uniform1fv(loc, v);
        else gl.uniform4f(loc, v[0], v[1], v[2], v[3]);
      } else if ('layers' in v) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, (v as Stack).tex);
        gl.uniform1i(loc, unit++);
      } else {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, 'tex' in v ? (v as Target).tex : (v as WebGLTexture));
        gl.uniform1i(loc, unit++);
      }
    }
    if (over) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.SRC_ALPHA); }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (over) gl.disable(gl.BLEND);
  }

  target(width: number, height: number, kind: 'half' | 'byte' = 'half', mip = false): Target {
    const { gl } = this;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    const levels = mip ? Math.floor(Math.log2(Math.max(width, height))) + 1 : 1;
    gl.texStorage2D(gl.TEXTURE_2D, levels, kind === 'half' ? gl.RGBA16F : gl.RGBA8, width, height);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fbo = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const t = { tex, fbo, width, height };
    this.targets.add(t);
    return t;
  }

  stack(width: number, height: number, layers: number): Stack {
    const { gl } = this;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, width, height, layers);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, gl.CLAMP_TO_EDGE);
    const s = { tex, fbo: gl.createFramebuffer()!, width, height, layers };
    this.targets.add(s);
    return s;
  }

  /** Points the stack at one of its pictures, so draw() can fill it. */
  layer(s: Stack, index: number): Target {
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, s.fbo);
    gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, s.tex, 0, index);
    return { tex: s.tex, fbo: s.fbo, width: s.width, height: s.height };
  }

  /** A small table of numbers, one row per line, smooth between columns. */
  data(target: Target, values: Float32Array): void {
    const { gl } = this;
    gl.bindTexture(gl.TEXTURE_2D, target.tex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, target.width, target.height, gl.RGBA, gl.FLOAT, values);
  }

  pingPong(width: number, height: number): PingPong {
    const p: PingPong = {
      width, height, read: this.target(width, height), write: this.target(width, height),
      swap() { const t = p.read; p.read = p.write; p.write = t; },
    };
    return p;
  }

  /** New size, same picture. */
  resized(old: PingPong, width: number, height: number): PingPong {
    if (old.width === width && old.height === height) return old;
    const next = this.pingPong(width, height);
    this.draw(COPY, next.read, { uTex: old.read });
    this.free(old.read, old.write);
    return next;
  }

  mipmap(t: Target): void {
    this.gl.bindTexture(this.gl.TEXTURE_2D, t.tex);
    this.gl.generateMipmap(this.gl.TEXTURE_2D);
  }

  free(...list: Target[]): void {
    for (const t of list) {
      this.gl.deleteTexture(t.tex);
      this.gl.deleteFramebuffer(t.fbo);
      this.targets.delete(t);
    }
  }

  dispose(): void {
    this.free(...this.targets);
    for (const { prog } of this.programs.values()) this.gl.deleteProgram(prog);
    this.programs.clear();
    this.gl.deleteVertexArray(this.vao);
  }
}

export const COPY = `uniform sampler2D uTex; void main() { o = texture(uTex, uv); }`;
