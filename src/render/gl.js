// Small WebGL2 helpers. Convention used everywhere: texel row 0 is the TOP of the screen; only the present pass flips Y.
// Nothing in here allocates per call (uniforms go through scalar setters), so a frame makes no garbage.

const SF = new Float32Array(4);

export function createGL(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('WebGL2 is not available in this browser');
  return initGL(gl);
}
/** state and extensions: run again after a context restore */
export function initGL(gl) {
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('this GPU cannot render to half-float textures');
  gl.disable(gl.BLEND); gl.disable(gl.DITHER); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  return gl;
}

/** Compiles and links. Samplers get a unit each, in declaration order. Unknown uniform names are ignored (the compiler drops unused ones). */
export function program(gl, label, vs, fs) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) {
      const log = gl.getShaderInfoLog(s), line = +(/:(\d+):/.exec(log)?.[1] || 0);
      throw new Error(`${label}: ${log}\n${src.split('\n').slice(Math.max(0, line - 2), line + 1).join('\n')}`);
    }
    gl.attachShader(p, s); gl.deleteShader(s);
  }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`${label}: ${gl.getProgramInfoLog(p)}`);
  const loc = new Map(), samp = new Map(); let unit = 0; gl.useProgram(p);
  for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; i < n; i++) {
    const info = gl.getActiveUniform(p, i), name = info.name.replace('[0]', ''), l = gl.getUniformLocation(p, info.name), arr = info.type === gl.SAMPLER_2D_ARRAY;
    if (arr || info.type === gl.SAMPLER_2D || info.type === gl.INT_SAMPLER_2D) { gl.uniform1i(l, unit); samp.set(name, { unit: unit++, target: arr ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D }); } else loc.set(name, l);
  }
  const P = {
    use() { gl.useProgram(p); return P; },
    // floats go through a scratch Float32Array and the *fv calls: a double handed to a WebGL binding is boxed (a heap number every call)
    f1(n, a) { const l = loc.get(n); if (l) { SF[0] = a; gl.uniform1fv(l, SF, 0, 1); } return P; },
    f2(n, a, b) { const l = loc.get(n); if (l) { SF[0] = a; SF[1] = b; gl.uniform2fv(l, SF, 0, 2); } return P; },
    f3(n, a, b, c) { const l = loc.get(n); if (l) { SF[0] = a; SF[1] = b; SF[2] = c; gl.uniform3fv(l, SF, 0, 3); } return P; },
    f4(n, a, b, c, d) { const l = loc.get(n); if (l) { SF[0] = a; SF[1] = b; SF[2] = c; SF[3] = d; gl.uniform4fv(l, SF, 0, 4); } return P; },
    /** one float read from a Float32Array (times k) without the read ever leaving this function: mood values */
    m1(n, arr, o) { const l = loc.get(n); if (l) gl.uniform1fv(l, arr, o, 1); return P; },
    /** arr[o] * brr[q], computed here so the product is never boxed */
    mm(n, arr, o, brr, q) { const l = loc.get(n); if (l) { SF[0] = arr[o] * brr[q]; gl.uniform1fv(l, SF, 0, 1); } return P; },
    /** c floats from a Float32Array at o */
    fv(n, arr, o, c) { const l = loc.get(n); if (l) { if (c === 1) gl.uniform1fv(l, arr, o, 1); else if (c === 2) gl.uniform2fv(l, arr, o, 2); else if (c === 3) gl.uniform3fv(l, arr, o, 3); else gl.uniform4fv(l, arr, o, 4); } return P; },
    v3(n, v, o = 0) { const l = loc.get(n); if (l) { if (v instanceof Float32Array) gl.uniform3fv(l, v, o, 3); else { SF[0] = v[o]; SF[1] = v[o + 1]; SF[2] = v[o + 2]; gl.uniform3fv(l, SF, 0, 3); } } return P; },
    v4s(n, arr) { const l = loc.get(n); if (l) gl.uniform4fv(l, arr); return P; },
    i2s(n, arr, c) { const l = loc.get(n); if (l) gl.uniform2iv(l, arr, 0, c * 2); return P; },
    i1(n, a) { const l = loc.get(n); if (l) gl.uniform1i(l, a); return P; },
    i3(n, a, b, c) { const l = loc.get(n); if (l) gl.uniform3i(l, a, b, c); return P; },
    i4(n, a, b, c, d) { const l = loc.get(n); if (l) gl.uniform4i(l, a, b, c, d); return P; },
    i2(n, a, b) { const l = loc.get(n); if (l) gl.uniform2i(l, a, b); return P; },
    tex(n, t) { const s = samp.get(n); if (s) { gl.activeTexture(gl.TEXTURE0 + s.unit); gl.bindTexture(s.target, t.tex); } return P; },
  };
  return P;
}

const FORMATS = { RGBA8: ['RGBA', 'UNSIGNED_BYTE'], RG8: ['RG', 'UNSIGNED_BYTE'], R8: ['RED', 'UNSIGNED_BYTE'], R8I: ['RED_INTEGER', 'BYTE'], RGBA16F: ['RGBA', 'HALF_FLOAT'] };
export function texture(gl, fmt, w, h, data = null, filter = 'NEAREST', wrap = 'CLAMP_TO_EDGE') {
  const tex = gl.createTexture(), [format, type] = FORMATS[fmt];
  gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl[fmt], w, h);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl[filter]); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl[filter]);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl[wrap]); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl[wrap]);
  const t = {
    tex, w, h,
    update(d) { gl.bindTexture(gl.TEXTURE_2D, tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl[format], gl[type], d); return t; },
    /** upload a rect of a tightly packed CPU array of the same size as the texture */
    updateRect(d, x, y, rw, rh) {
      gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, w); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, x); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, rw, rh, gl[format], gl[type], d);
      gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0); return t;
    },
    free() { gl.deleteTexture(tex); },
  };
  return data ? t.update(data) : t;
}

/** RGBA8 array texture (atlas pages) */
export function textureArray(gl, w, h, layers) {
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, w, h, layers);
  for (const k of ['MIN', 'MAG']) gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl[`TEXTURE_${k}_FILTER`], gl.NEAREST);
  for (const k of ['S', 'T']) gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl[`TEXTURE_WRAP_${k}`], gl.CLAMP_TO_EDGE);
  return {
    tex, w, h, layers,
    put(x, y, layer, rw, rh, d) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, x, y, layer, rw, rh, 1, gl.RGBA, gl.UNSIGNED_BYTE, d); },
    /** copy every layer of `src` into this one (growing) */
    copyFrom(src) {
      const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
      for (let i = 0; i < src.layers; i++) { gl.framebufferTextureLayer(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, src.tex, 0, i); gl.copyTexSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, 0, 0, w, h); }
      gl.deleteFramebuffer(fb);
    },
    free() { gl.deleteTexture(tex); },
  };
}

/** Framebuffer over textures. `write` (optional) says which attachments are drawable. */
export function target(gl, textures, write = textures.map(() => true)) {
  const fb = gl.createFramebuffer(), { w, h } = textures[0]; gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  textures.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t.tex, 0));
  gl.drawBuffers(write.map((on, i) => (on ? gl.COLOR_ATTACHMENT0 + i : gl.NONE)));
  const s = gl.checkFramebufferStatus(gl.FRAMEBUFFER); if (s !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) throw new Error('framebuffer incomplete 0x' + s.toString(16));
  return { fb, w, h, bind() { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, w, h); }, free() { gl.deleteFramebuffer(fb); } };
}

/** Instanced quads: one Float32 buffer of `vec4s` vec4 attributes per instance; corners come from gl_VertexID. */
export function instances(gl, vec4s, max, data = new Float32Array(vec4s * 4 * max)) {
  const vao = gl.createVertexArray(), buf = gl.createBuffer();
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  for (let i = 0; i < vec4s; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, vec4s * 16, i * 16); gl.vertexAttribDivisor(i, 1); }
  gl.bindVertexArray(null);
  return {
    data, max, stride: vec4s * 4,
    upload(n) { if (!n) return; gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * vec4s * 4); }, // orphan, then fill
    draw(n) { if (!n) return; gl.bindVertexArray(vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); },
  };
}

/** attribute-free full-screen triangle */
export function fullscreen(gl) { const vao = gl.createVertexArray(); return () => { gl.bindVertexArray(vao); gl.drawArrays(gl.TRIANGLES, 0, 3); }; }
