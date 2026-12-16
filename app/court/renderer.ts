import { atlas } from './art'
import { actor, buildWorld } from './world'
import type { Camera, Walker } from './nav'
type Render = (camera: Camera, walker: Walker, show: boolean) => void
export type Renderer = { render: Render; dispose: () => void; gpu: boolean }
const vert = `
attribute vec3 position;
attribute vec3 color;
attribute vec2 uv;
uniform vec3 eye;
uniform vec4 basis;
uniform vec2 scale;
varying mediump vec3 tint;
varying mediump vec2 tex;
varying mediump float depth;
varying mediump float high;
void main(){
 vec3 p=position-eye;
 float f=p.x*basis.x-p.z*basis.y;
 float z=f*basis.w-p.y*basis.z;
 float x=p.x*basis.y+p.z*basis.x;
 float y=p.y*basis.w+f*basis.z;
 gl_Position=vec4(x*scale.x,y*scale.y,z*1.00313-.2003,z);
 high=basis.z>.99?position.y:0.;
 tex=uv;
 tint=color;
 depth=z;
}`
const frag = `
precision mediump float;
varying mediump vec3 tint;
varying mediump vec2 tex;
varying mediump float depth;
varying mediump float high;
uniform sampler2D paint;
void main(){
 if(high>3.)discard;
 vec3 col=tint;
 if(tex.x>=0.0)col*=texture2D(paint,tex).rgb;
 gl_FragColor=vec4(mix(col,vec3(1.,.963,.862),clamp((depth-6.)*.005,0.,.2)),1.);
}`
function webgl(gl: WebGLRenderingContext, art: HTMLCanvasElement, world: Float32Array): Renderer {
  const program = gl.createProgram()!
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, vert],
    [gl.FRAGMENT_SHADER, frag],
  ] as const) {
    const shader = gl.createShader(kind)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw new Error(gl.getShaderInfoLog(shader) || 'Shader')
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw new Error(gl.getProgramInfoLog(program) || 'WebGL')
  gl.useProgram(program)
  const fixed = gl.createBuffer(),
    moving = gl.createBuffer(),
    texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, art)
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.bindBuffer(gl.ARRAY_BUFFER, fixed)
  gl.bufferData(gl.ARRAY_BUFFER, world, gl.STATIC_DRAW)
  const attrs = ['position', 'color', 'uv'].map((k) => gl.getAttribLocation(program, k))
  for (const id of attrs) gl.enableVertexAttribArray(id)
  function draw(data: Float32Array, buffer: WebGLBuffer | null, dynamic = false) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    if (dynamic) gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW)
    attrs.forEach((a, i) => gl.vertexAttribPointer(a, i === 2 ? 2 : 3, gl.FLOAT, false, 32, 12 * i))
    gl.drawArrays(gl.TRIANGLES, 0, data.length / 8)
  }
  gl.enable(gl.DEPTH_TEST)
  gl.clearColor(0.9, 0.94, 0.91, 1)
  const uniform = (n: string) => gl.getUniformLocation(program, n)
  const eye = uniform('eye'),
    basis = uniform('basis'),
    scale = uniform('scale')
  function render(c: Camera, p: Walker, show: boolean) {
    const W = gl.drawingBufferWidth,
      H = gl.drawingBufferHeight
    gl.viewport(0, 0, W, H)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.uniform3f(eye, c.x, c.y, c.z)
    gl.uniform4f(basis, Math.sin(c.yaw), Math.cos(c.yaw), Math.sin(c.pitch), Math.cos(c.pitch))
    gl.uniform2f(scale, (c.f * H) / W, c.f)
    draw(world, fixed)
    if (show) draw(actor(p), moving, true)
  }
  return {
    render,
    gpu: true,
    dispose() {
      gl.deleteBuffer(fixed)
      gl.deleteBuffer(moving)
      gl.deleteTexture(texture)
      gl.deleteProgram(program)
    },
  }
}
// A small depth-buffer rasterizer for devices without WebGL. Same 3D coordinates and hit tests.
function cpu(ctx: CanvasRenderingContext2D, art: HTMLCanvasElement, world: Float32Array): Renderer {
  const pixels = art.getContext('2d')!.getImageData(0, 0, 2048, 2048).data
  let W = 0,
    H = 0,
    frame: ImageData,
    zbuf: Float32Array
  const projected = new Float32Array(8 * 6)
  function paintTriangle(ia: number, ib: number, ic: number) {
    const a = projected,
      ax = a[ia]!,
      ay = a[ia + 1]!,
      bx = a[ib]!,
      by = a[ib + 1]!,
      cx = a[ic]!,
      cy = a[ic + 1]!
    const left = Math.max(0, Math.ceil(Math.min(ax, bx, cx))),
      right = Math.min(W - 1, Math.floor(Math.max(ax, bx, cx)))
    const top = Math.max(0, Math.ceil(Math.min(ay, by, cy))),
      bottom = Math.min(H - 1, Math.floor(Math.max(ay, by, cy)))
    if (left > right || top > bottom) return
    const den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
    if (Math.abs(den) < 0.0001) return
    const da = (by - cy) / den,
      db = (cy - ay) / den
    const z1 = a[ia + 2]!,
      z2 = a[ib + 2]!,
      z3 = a[ic + 2]!,
      out = frame.data
    const textured = a[ia + 6]! >= 0
    const r = a[ia + 3]!,
      g = a[ia + 4]!,
      b = a[ia + 5]!
    for (let y = top; y <= bottom; y++) {
      let k = (left - cx) * da + ((cx - bx) * (y - cy)) / den,
        l = (left - cx) * db + ((ax - cx) * (y - cy)) / den
      for (let x = left; x <= right; x++, k += da, l += db) {
        const m = 1 - k - l
        if (k < -0.00001 || l < -0.00001 || m < -0.00001) continue
        const idx = y * W + x,
          iz = z1 * k + z2 * l + z3 * m
        if (iz <= zbuf[idx]!) continue
        zbuf[idx] = iz
        let R = r,
          G = g,
          B = b
        if (textured) {
          const u = ((a[ia + 6]! * k + a[ib + 6]! * l + a[ic + 6]! * m) / iz) | 0
          const v = ((a[ia + 7]! * k + a[ib + 7]! * l + a[ic + 7]! * m) / iz) | 0
          const off = 4 * (u + v * 2048)
          R = pixels[off]!
          G = pixels[off + 1]!
          B = pixels[off + 2]!
        }
        const fog = Math.min(0.2, Math.max(0, (1 / iz - 6) * 0.005))
        out[idx * 4] = R + (255 - R) * fog
        out[idx * 4 + 1] = G + (245 - G) * fog
        out[idx * 4 + 2] = B + (220 - B) * fog
      }
    }
  }
  const v = new Float32Array(24)
  function draw(verts: Float32Array, c: Camera) {
    const sy = Math.sin(c.yaw),
      cy = Math.cos(c.yaw),
      sp = Math.sin(c.pitch),
      cp = Math.cos(c.pitch),
      f = H * 0.5 * c.f
    for (let i = 0; i < verts.length; i += 24) {
      let mask = 0
      if (sp > 0.99 && (verts[i + 1]! > 3 || verts[i + 9]! > 3 || verts[i + 17]! > 3)) continue
      for (let j = 0; j < 24; j += 8) {
        const x = verts[i + j]! - c.x,
          y = verts[i + j + 1]! - c.y,
          z = verts[i + j + 2]! - c.z
        const forward = x * sy - z * cy
        v[j] = x * cy + z * sy
        v[j + 1] = y * cp + forward * sp
        v[j + 2] = forward * cp - y * sp
        if (v[j + 2]! > 0.1) mask++
      }
      if (!mask) continue
      let n = 0
      for (let j = 0; j < 24; j += 8) {
        const prev = (j + 16) % 24
        const here = v[j + 2]! > 0.1,
          last = v[prev + 2]! > 0.1
        if (here !== last) {
          const t = (0.1 - v[prev + 2]!) / (v[j + 2]! - v[prev + 2]!)
          projected[n] = W * 0.5 + f * 10 * (v[prev]! + (v[j]! - v[prev]!) * t)
          projected[n + 1] = H * 0.5 - f * 10 * (v[prev + 1]! + (v[j + 1]! - v[prev + 1]!) * t)
          projected[n + 2] = 10
          for (let k = 3; k <= 7; k++)
            projected[n + k] =
              (verts[i + prev + k]! + (verts[i + j + k]! - verts[i + prev + k]!) * t) *
              (k < 6 ? 255 : 20480)
          n += 8
        }
        if (here) {
          const inv = 1 / v[j + 2]!
          projected[n] = W * 0.5 + f * v[j]! * inv
          projected[n + 1] = H * 0.5 - f * v[j + 1]! * inv
          projected[n + 2] = inv
          for (let k = 3; k <= 7; k++)
            projected[n + k] = verts[i + j + k]! * (k < 6 ? 255 : 2048 * inv)
          n += 8
        }
      }
      paintTriangle(0, 8, 16)
      if (n === 32) paintTriangle(0, 16, 24)
    }
  }
  return {
    gpu: false,
    dispose() {},
    render(c, p, show) {
      if (W !== ctx.canvas.width || H !== ctx.canvas.height) {
        W = ctx.canvas.width
        H = ctx.canvas.height
        frame = ctx.createImageData(W, H)
        zbuf = new Float32Array(W * H)
      }
      frame.data.fill(255)
      zbuf.fill(0)
      draw(world, c)
      if (show) draw(actor(p), c)
      ctx.putImageData(frame, 0, 0)
    },
  }
}
export function renderer(el: HTMLCanvasElement): Renderer {
  const art = atlas(),
    world = buildWorld()
  const gl = el.getContext('webgl', {
    alpha: false,
    antialias: true,
    powerPreference: 'high-performance',
  })
  if (gl) return webgl(gl, art, world)
  return cpu(el.getContext('2d')!, art, world)
}
