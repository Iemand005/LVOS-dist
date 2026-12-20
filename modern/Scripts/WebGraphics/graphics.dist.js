class GraphicsBase {
  constructor(element, context) {
    let canvas = null;
    if (element instanceof HTMLCanvasElement) canvas = element;
    else if (typeof element === "string") {
      const c = document.getElementById(element);
      if (c instanceof HTMLCanvasElement) canvas = c;
    } else canvas = document.createElement("canvas");
    if (!canvas) throw new Error("Object does not resolve to a canvas!");
    this.canvas = canvas;
    const self = this;
    this.canvas.onresize = () => {
      self.resize();
    };
    this.ctx = context ? canvas.getContext(context) : null;
  }
  get width() {
    return this.canvas.width;
  }
  set width(width) {
    if (typeof width === "number")
      this.canvas.width = width;
  }
  get height() {
    return this.canvas.height;
  }
  set height(height) {
    if (typeof height === "number")
      this.canvas.height = height;
  }
  /**
   * @param {number} [width]
   * @param {number} [height]
   */
  resize(width, height) {
    if (typeof width === "undefined" || typeof height === "undefined") {
      const rect = this.canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
    }
    const dpr = window.devicePixelRatio || 1;
    this.width = width * dpr;
    this.height = height * dpr;
    return dpr;
  }
  /**
   * @param {string} data
   * @param {string} [filename]
   */
  downloadImage(data, filename) {
    const a = document.createElement("a");
    a.href = data;
    a.download = filename || "untitled.jpeg";
    document.body.appendChild(a);
    a.click();
  }
  /**
   * @param {"png" | "jpeg" | "webp"} [type]  'png' | 'jpeg' | 'jpg' | 'webp' or a full mime type
   * @param {number} [quality]  0 to 1, used by jpeg and webp only
   */
  getDataUrl(type, quality) {
    return this.canvas.toDataURL(`image/${type || "png"}`, quality || 1);
  }
  /**
   * @param {string} [filename]
   */
  downloadCanvas(filename) {
    this.downloadImage(this.getDataUrl(), filename);
  }
}
class Graphics2D extends GraphicsBase {
  constructor(element, context) {
    super(element, context);
    const ctx = this.canvas.getContext("2d");
    if (!ctx) throw new Error("No 2d graphics??");
    this.ctx = ctx;
  }
  /**
   * @param {number} [width]
   * @param {number} [height]
   */
  resize(width, height) {
    const dpr = GraphicsBase.prototype.resize.call(this, width, height);
    this.ctx.scale(dpr, dpr);
    return dpr;
  }
}
class Graphics3D extends GraphicsBase {
  constructor(element, context) {
    super(element, context);
    if (context === "2d") return;
    this.gl = context === "webgl2" && this.canvas.getContext("webgl2") || this.canvas.getContext("webgl") || this.canvas.getContext("experimental-webgl");
    if (!this.gl) throw new Error("WebGL not supported!");
    this.gl.clearColor(0, 0, 0, 0);
    this.buffers = {
      position: [],
      indices: [],
      color: []
    };
    this.renderTarget = null;
    this.blitProgram = null;
    this.blitBuffer = null;
    this.blitAttribLocation = -1;
    this.blitTextureLocation = null;
    this.hasDepthBuffer = false;
    this.onrender = () => {
    };
  }
  clear() {
    let mask = this.gl.COLOR_BUFFER_BIT;
    if (this.hasDepthBuffer) mask |= this.gl.DEPTH_BUFFER_BIT;
    this.gl.clear(mask);
  }
  /**
   * @param {number} red 
   * @param {number} green 
   * @param {number} blue 
   * @param {number} alpha 
   */
  setClearColor(red, green, blue, alpha) {
    this.gl.clearColor(red, green, blue, alpha);
  }
  setRenderTarget(renderTarget) {
    this.renderTarget = renderTarget;
  }
  initBlitResources() {
    if (this.blitProgram) return;
    const gl = this.gl;
    const vsSource = "attribute vec2 aPosition; varying vec2 vUv; void main() { vUv = aPosition * 0.5 + 0.5; gl_Position = vec4(aPosition, 0.0, 1.0); }";
    const fsSource = "precision mediump float; uniform sampler2D uTexture; varying vec2 vUv; void main() { gl_FragColor = texture2D(uTexture, vUv); }";
    const vertexShader = this.loadShader(gl.VERTEX_SHADER, vsSource);
    const fragmentShader = this.loadShader(gl.FRAGMENT_SHADER, fsSource);
    if (!vertexShader || !fragmentShader) return console.warn("Failed to load shaders");
    const program = gl.createProgram();
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      alert(
        `Unable to initialize the blit shader program: ${gl.getProgramInfoLog(program)}`
      );
      return;
    }
    this.blitProgram = program;
    this.blitAttribLocation = gl.getAttribLocation(program, "aPosition");
    this.blitTextureLocation = gl.getUniformLocation(program, "uTexture");
    this.blitBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.blitBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
  }
  presentRenderTarget() {
    const gl = this.gl;
    if (!this.renderTarget || !gl) return;
    if (!this.blitProgram) this.initBlitResources();
    if (!this.blitProgram || this.blitAttribLocation === -1) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(this.blitProgram);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.blitBuffer);
    gl.vertexAttribPointer(this.blitAttribLocation, 2, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(this.blitAttribLocation);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.renderTarget.colorTexture);
    gl.uniform1i(this.blitTextureLocation, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }
  /**
   * @param {number} type 
   * @param {string} source 
   * @returns {WebGLShader | null}
   */
  loadShader(type, source) {
    const shader = this.gl.createShader(type);
    if (!shader) return null;
    this.gl.shaderSource(shader, source);
    this.gl.compileShader(shader);
    if (!this.gl.getShaderParameter(shader, this.gl.COMPILE_STATUS)) {
      alert(
        `An error occurred compiling the shaders: ${this.gl.getShaderInfoLog(shader)}`
      );
      this.gl.deleteShader(shader);
      return null;
    }
    return shader;
  }
  /**
   * @param {string} vsSource
   * @param {string} fsSource
   */
  initShaderProgram(vsSource, fsSource) {
    const vertexShader = this.loadShader(this.gl.VERTEX_SHADER, vsSource);
    const fragmentShader = this.loadShader(this.gl.FRAGMENT_SHADER, fsSource);
    if (!vertexShader || !fragmentShader) return;
    const shaderProgram = this.gl.createProgram();
    this.gl.attachShader(shaderProgram, vertexShader);
    this.gl.attachShader(shaderProgram, fragmentShader);
    this.gl.linkProgram(shaderProgram);
    if (!this.gl.getProgramParameter(shaderProgram, this.gl.LINK_STATUS)) {
      alert(
        `Unable to initialize the shader program: ${this.gl.getProgramInfoLog(shaderProgram)}`
      );
      return null;
    }
    return shaderProgram;
  }
  /**
   * @param {string} vsSource
   * @param {string} fsSource
   */
  loadShaders(vsSource, fsSource) {
    const gl = this.gl;
    this.shaderProgram = this.initShaderProgram(vsSource, fsSource);
    const positionBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
    const positions = [1, 1, -1, 1, 1, -1, -1, -1];
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);
    this.programInfo = {
      program: this.shaderProgram,
      attribLocations: {
        vertexPosition: this.gl.getAttribLocation(
          this.shaderProgram,
          "aVertexPosition"
        ),
        vertexColor: this.gl.getAttribLocation(this.shaderProgram, "aVertexColor")
      },
      uniformLocations: {
        projectionMatrix: this.gl.getUniformLocation(
          this.shaderProgram,
          "uProjectionMatrix"
        ),
        modelViewMatrix: this.gl.getUniformLocation(
          this.shaderProgram,
          "uModelViewMatrix"
        )
      }
    };
  }
  /**
   * 
   * @param {*} programInfo 
   * @param {number} deltaTime 
   * @param {Camera} camera 
   * @returns 
   */
  drawScene(programInfo, deltaTime2, camera) {
    const gl = this.gl;
    if (this.renderTarget) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.renderTarget.framebuffer);
      gl.viewport(0, 0, this.renderTarget.width, this.renderTarget.height);
    } else {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
    }
    gl.clearDepth(1);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.clearDepth(1);
    const fov = 45;
    const fieldOfView = fov * Math.PI / 180;
    const aspect = gl.canvas.clientWidth / gl.canvas.clientHeight;
    const zNear = 0.1;
    const zFar = 100;
    const projectionMatrix = mat4.create();
    mat4.perspective(projectionMatrix, fieldOfView, aspect, zNear, zFar);
    const modelViewMatrix = mat4.create();
    mat4.translate(
      modelViewMatrix,
      // destination matrix
      modelViewMatrix,
      // matrix to translate
      [-0, 0, -6]
    );
    mat4.rotate(
      modelViewMatrix,
      // destination matrix
      modelViewMatrix,
      // matrix to rotate
      camera.rotation.z,
      // amount to rotate in radians
      [0, 0, 1]
    );
    mat4.rotate(
      modelViewMatrix,
      // destination matrix
      modelViewMatrix,
      // matrix to rotate
      camera.rotation.y,
      // amount to rotate in radians
      [0, 1, 0]
    );
    mat4.rotate(
      modelViewMatrix,
      // destination matrix
      modelViewMatrix,
      // matrix to rotate
      camera.rotation.x,
      // amount to rotate in radians
      [1, 0, 0]
    );
    {
      const numComponents2 = 3;
      const type2 = gl.FLOAT;
      const normalize2 = false;
      const stride2 = 0;
      const offset2 = 0;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.position);
      gl.vertexAttribPointer(
        this.programInfo.attribLocations.vertexPosition,
        numComponents2,
        type2,
        normalize2,
        stride2,
        offset2
      );
      gl.enableVertexAttribArray(this.programInfo.attribLocations.vertexPosition);
    }
    const numComponents = 4;
    const type = gl.FLOAT;
    const normalize = false;
    const stride = 0;
    const offset = 0;
    if (this.programInfo.attribLocations.vertexColor !== -1) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.color);
      gl.vertexAttribPointer(
        this.programInfo.attribLocations.vertexColor,
        numComponents,
        type,
        normalize,
        stride,
        offset
      );
      gl.enableVertexAttribArray(this.programInfo.attribLocations.vertexColor);
    }
    gl.useProgram(this.programInfo.program);
    gl.uniformMatrix4fv(
      this.programInfo.uniformLocations.projectionMatrix,
      false,
      projectionMatrix
    );
    gl.uniformMatrix4fv(
      this.programInfo.uniformLocations.modelViewMatrix,
      false,
      modelViewMatrix
    );
    {
      const vertexCount = 36;
      const type2 = gl.UNSIGNED_SHORT;
      const offset2 = 0;
      gl.drawElements(gl.TRIANGLES, vertexCount, type2, offset2);
    }
    if (this.renderTarget && typeof uploadDepthFrame === "function" && typeof stereogramState !== "undefined" && stereogramState.depthSource === "generated") {
      const pixels = new Uint8Array(
        this.renderTarget.width * this.renderTarget.height * 4
      );
      gl.readPixels(
        0,
        0,
        this.renderTarget.width,
        this.renderTarget.height,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        pixels
      );
      uploadDepthFrame(pixels, this.renderTarget.width, this.renderTarget.height);
    }
    if (this.renderTarget) {
      this.presentRenderTarget();
    }
  }
  // Graphics.prototype.render = function () {
  // };
  render(now) {
    now *= 1e-3;
    deltaTime = now - then;
    then = now;
    this.drawScene(this.programInfo, deltaTime);
    requestAnimationFrame(Graphics3D.prototype.render.bind(this));
  }
  startRendering() {
    requestAnimationFrame(Graphics3D.prototype.render.bind(this));
  }
  /**
   * @param {number} width 
   * @param {number} height 
   */
  resize(width, height) {
    const dpr = GraphicsBase.prototype.resize.call(this, width, height);
    if (this.gl)
      this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    return dpr;
  }
}
const mat4 = {
  create() {
    return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  },
  multiply(out, a, b) {
    const a00 = a[0];
    const a01 = a[1];
    const a02 = a[2];
    const a03 = a[3];
    const a10 = a[4];
    const a11 = a[5];
    const a12 = a[6];
    const a13 = a[7];
    const a20 = a[8];
    const a21 = a[9];
    const a22 = a[10];
    const a23 = a[11];
    const a30 = a[12];
    const a31 = a[13];
    const a32 = a[14];
    const a33 = a[15];
    const b00 = b[0];
    const b01 = b[1];
    const b02 = b[2];
    const b03 = b[3];
    const b10 = b[4];
    const b11 = b[5];
    const b12 = b[6];
    const b13 = b[7];
    const b20 = b[8];
    const b21 = b[9];
    const b22 = b[10];
    const b23 = b[11];
    const b30 = b[12];
    const b31 = b[13];
    const b32 = b[14];
    const b33 = b[15];
    out[0] = a00 * b00 + a10 * b01 + a20 * b02 + a30 * b03;
    out[1] = a01 * b00 + a11 * b01 + a21 * b02 + a31 * b03;
    out[2] = a02 * b00 + a12 * b01 + a22 * b02 + a32 * b03;
    out[3] = a03 * b00 + a13 * b01 + a23 * b02 + a33 * b03;
    out[4] = a00 * b10 + a10 * b11 + a20 * b12 + a30 * b13;
    out[5] = a01 * b10 + a11 * b11 + a21 * b12 + a31 * b13;
    out[6] = a02 * b10 + a12 * b11 + a22 * b12 + a32 * b13;
    out[7] = a03 * b10 + a13 * b11 + a23 * b12 + a33 * b13;
    out[8] = a00 * b20 + a10 * b21 + a20 * b22 + a30 * b23;
    out[9] = a01 * b20 + a11 * b21 + a21 * b22 + a31 * b23;
    out[10] = a02 * b20 + a12 * b21 + a22 * b22 + a32 * b23;
    out[11] = a03 * b20 + a13 * b21 + a23 * b22 + a33 * b23;
    out[12] = a00 * b30 + a10 * b31 + a20 * b32 + a30 * b33;
    out[13] = a01 * b30 + a11 * b31 + a21 * b32 + a31 * b33;
    out[14] = a02 * b30 + a12 * b31 + a22 * b32 + a32 * b33;
    out[15] = a03 * b30 + a13 * b31 + a23 * b32 + a33 * b33;
    return out;
  },
  perspective(out, fovy, aspect, near, far) {
    const f = 1 / Math.tan(fovy / 2);
    out[0] = f / aspect;
    out[1] = 0;
    out[2] = 0;
    out[3] = 0;
    out[4] = 0;
    out[5] = f;
    out[6] = 0;
    out[7] = 0;
    out[8] = 0;
    out[9] = 0;
    out[11] = -1;
    out[12] = 0;
    out[13] = 0;
    out[15] = 0;
    if (far == null || far === Infinity) {
      out[10] = -1;
      out[14] = -2 * near;
    } else {
      const nf = 1 / (near - far);
      out[10] = (far + near) * nf;
      out[14] = 2 * far * near * nf;
    }
    return out;
  },
  translate(out, a, v) {
    const x = v[0];
    const y = v[1];
    const z = v[2];
    if (a === out) {
      out[12] = a[0] * x + a[4] * y + a[8] * z + a[12];
      out[13] = a[1] * x + a[5] * y + a[9] * z + a[13];
      out[14] = a[2] * x + a[6] * y + a[10] * z + a[14];
      out[15] = a[3] * x + a[7] * y + a[11] * z + a[15];
      return out;
    }
    out[0] = a[0];
    out[1] = a[1];
    out[2] = a[2];
    out[3] = a[3];
    out[4] = a[4];
    out[5] = a[5];
    out[6] = a[6];
    out[7] = a[7];
    out[8] = a[8];
    out[9] = a[9];
    out[10] = a[10];
    out[11] = a[11];
    out[12] = a[0] * x + a[4] * y + a[8] * z + a[12];
    out[13] = a[1] * x + a[5] * y + a[9] * z + a[13];
    out[14] = a[2] * x + a[6] * y + a[10] * z + a[14];
    out[15] = a[3] * x + a[7] * y + a[11] * z + a[15];
    return out;
  },
  rotate(out, a, rad, axis) {
    let x = axis[0];
    let y = axis[1];
    let z = axis[2];
    const len = Math.sqrt(x * x + y * y + z * z);
    if (!len) return null;
    x /= len;
    y /= len;
    z /= len;
    const s = Math.sin(rad);
    const c = Math.cos(rad);
    const t = 1 - c;
    const a00 = a[0];
    const a01 = a[1];
    const a02 = a[2];
    const a03 = a[3];
    const a10 = a[4];
    const a11 = a[5];
    const a12 = a[6];
    const a13 = a[7];
    const a20 = a[8];
    const a21 = a[9];
    const a22 = a[10];
    const a23 = a[11];
    const a30 = a[12];
    const a31 = a[13];
    const a32 = a[14];
    const a33 = a[15];
    const b00 = x * x * t + c;
    const b01 = y * x * t + z * s;
    const b02 = z * x * t - y * s;
    const b10 = x * y * t - z * s;
    const b11 = y * y * t + c;
    const b12 = z * y * t + x * s;
    const b20 = x * z * t + y * s;
    const b21 = y * z * t - x * s;
    const b22 = z * z * t + c;
    out[0] = a00 * b00 + a10 * b01 + a20 * b02;
    out[1] = a01 * b00 + a11 * b01 + a21 * b02;
    out[2] = a02 * b00 + a12 * b01 + a22 * b02;
    out[3] = a03 * b00 + a13 * b01 + a23 * b02;
    out[4] = a00 * b10 + a10 * b11 + a20 * b12;
    out[5] = a01 * b10 + a11 * b11 + a21 * b12;
    out[6] = a02 * b10 + a12 * b11 + a22 * b12;
    out[7] = a03 * b10 + a13 * b11 + a23 * b12;
    out[8] = a00 * b20 + a10 * b21 + a20 * b22;
    out[9] = a01 * b20 + a11 * b21 + a21 * b22;
    out[10] = a02 * b20 + a12 * b21 + a22 * b22;
    out[11] = a03 * b20 + a13 * b21 + a23 * b22;
    out[12] = a30;
    out[13] = a31;
    out[14] = a32;
    out[15] = a33;
    return out;
  }
};
class Vector3D {
  constructor(x, y, z) {
    this.x = 0;
    this.y = 0;
    this.z = 0;
    if (typeof x === "number") {
      this.x = x;
      if (y === void 0 || z === void 0)
        this.y = x, this.z = x;
      else this.y = y, this.z = z;
    } else if (typeof x == "object" && x.x && x.y && x.z) {
      this.x = x.x, this.y = x.y, this.z = x.z;
    }
  }
  /** @param {number} amount */
  div(amount) {
    this.x /= amount, this.y /= amount, this.z /= amount;
    return this;
  }
  normalize() {
    return this.div(this.x + this.y + this.z);
  }
}
let deltaTime = 0;
let then = 0;
function Camera() {
  this.rotation = new Vector3D();
}
(() => {
  const api = window.os && window.os.graphics;
  if (!api) return;
  api.GraphicsBase = GraphicsBase;
  api.Graphics = GraphicsBase;
  api.Graphics2D = Graphics2D;
  api.Graphics3D = Graphics3D;
  api._resolve();
})();
