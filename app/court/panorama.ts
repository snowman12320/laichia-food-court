// Positive yaw points right. Positive pitch looks down.
// Both the panorama and its links use the same pinhole camera.
import { clamp, delta } from './nav'
export type Lens = { yaw: number; pitch: number; zoom: number }
export type Hotspot = { u: number; v: number; label: string; to?: number; shop?: number }
const tau = Math.PI * 2
export function focal(aspect: number, zoom: number) {
  return Math.min(1.68, Math.max(0.87, 1.03 * aspect)) * zoom
}
export function project(spot: Hotspot, lens: Lens, aspect: number) {
  const yaw = delta((spot.u - 0.5) * tau - lens.yaw),
    lat = (spot.v - 0.5) * Math.PI
  const x = Math.sin(yaw) * Math.cos(lat),
    z = Math.cos(yaw) * Math.cos(lat),
    y = Math.sin(lat)
  const cp = Math.cos(lens.pitch),
    sp = Math.sin(lens.pitch),
    d = z * cp + y * sp
  if (d <= 0.04) return null
  const f = (0.5 * focal(aspect, lens.zoom)) / d
  return { left: 0.5 + (x * f) / aspect, top: 0.5 + (y * cp - z * sp) * f }
}
export function groundDirection(lens: Lens, u: number, v: number, aspect: number) {
  const f = focal(aspect, lens.zoom),
    x = ((u * 2 - 1) * aspect) / f,
    y = (v * 2 - 1) / f
  return lens.yaw + Math.atan2(x, Math.cos(lens.pitch) - Math.sin(lens.pitch) * y)
}
export type Sphere = {
  software?: boolean
  draw: (lens: Lens) => void
  load: (image: HTMLImageElement) => void
  dispose: () => void
}
// The fallback is also used for offline preview exports.
export function software(ctx: CanvasRenderingContext2D): Sphere {
  let src: ImageData | undefined, frame: ImageData | undefined
  return {
    software: true,
    load(img) {
      const sheet = document.createElement('canvas')
      sheet.width = img.naturalWidth || img.width
      sheet.height = img.naturalHeight || img.height
      const c = sheet.getContext('2d')!
      c.drawImage(img, 0, 0)
      src = c.getImageData(0, 0, sheet.width, sheet.height)
    },
    draw(lens) {
      if (!src) return
      const w = ctx.canvas.width,
        h = ctx.canvas.height
      if (!w || !h) return
      if (frame?.width !== w || frame.height !== h) frame = ctx.createImageData(w, h)
      const cp = Math.cos(lens.pitch),
        sp = Math.sin(lens.pitch),
        f = h * 0.5 * focal(w / h, lens.zoom)
      const a = src.data,
        b = frame.data,
        n = src.width,
        m = src.height
      let k = 0
      for (let j = 0; j < h; j++) {
        const y = (j + 0.5 - h / 2) / f,
          z = cp - y * sp,
          dy = sp + y * cp
        for (let i = 0; i < w; i++) {
          const x = (i + 0.5 - w / 2) / f
          const angle = 0.5 + (Math.atan2(x, z) + lens.yaw) / tau
          const u = (angle - Math.floor(angle)) * n,
            v = clamp((0.5 + Math.atan2(dy, Math.sqrt(x * x + z * z)) / Math.PI) * m, 0, m - 1.001)
          const X = u | 0,
            Y = v | 0,
            tx = u - X,
            ty = v - Y,
            p = (Y * n + X) * 4,
            q = X < n - 1 ? p + 4 : p + 4 - 4 * n
          for (let ch = 0; ch < 3; ch++) {
            const r = p + ch,
              s = q + ch
            b[k++] =
              (1 - ty) * (a[r]! * (1 - tx) + a[s]! * tx) +
              ty * (a[r + n * 4]! * (1 - tx) + a[s + n * 4]! * tx)
          }
          b[k++] = 255
        }
      }
      ctx.putImageData(frame, 0, 0)
    },
    dispose() {
      src = frame = undefined
    },
  }
}
export function sphere(el: HTMLCanvasElement): Sphere {
  const gl = el.getContext('webgl', { alpha: false, antialias: false })
  if (!gl) return software(el.getContext('2d')!)
  const program = gl.createProgram()!
  const vertex = `attribute vec2 p;
 varying mediump vec2 uv;
 void main(){uv=p;gl_Position=vec4(p,0.,1.);}`
  const fragment = `
 #ifdef GL_FRAGMENT_PRECISION_HIGH
 precision highp float;
 #else
 precision mediump float;
 #endif
 varying mediump vec2 uv;
 uniform sampler2D photo;
 uniform vec4 lens;
 void main(){
 float cp=cos(lens.y),sp=sin(lens.y);
 vec2 ray=vec2(uv.x*lens.w,-uv.y)/lens.z;
 float f=cp-sp*ray.y;
 float az=atan(ray.x,f)+lens.x;
 float el=atan(sp+cp*ray.y,length(vec2(ray.x,f)));
 vec2 st=vec2(fract(.5+az*.1591549431),.5+el*.3183098862);
 vec3 c=texture2D(photo,st).rgb;
 float edge=min(st.x,1.-st.x);
 if(edge<.004)c=mix(texture2D(photo,vec2(1.-st.x,st.y)).rgb,c,.5+.5*smoothstep(0.,.004,edge));
 gl_FragColor=vec4(c,1.);
 }`
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error('Panorama shader failed')
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error('Panorama link failed')
  gl.useProgram(program)
  const buffer = gl.createBuffer(),
    texture = gl.createTexture(),
    attr = gl.getAttribLocation(program, 'p'),
    loc = gl.getUniformLocation(program, 'lens')
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(attr)
  gl.vertexAttribPointer(attr, 2, gl.FLOAT, false, 0, 0)
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  return {
    load(img) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img)
    },
    draw(lens) {
      const w = gl.drawingBufferWidth,
        h = gl.drawingBufferHeight
      gl.viewport(0, 0, w, h)
      gl.uniform4f(loc, delta(lens.yaw), lens.pitch, focal(w / h, lens.zoom), w / h)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    dispose() {
      gl.deleteBuffer(buffer)
      gl.deleteTexture(texture)
      gl.deleteProgram(program)
    },
  }
}
