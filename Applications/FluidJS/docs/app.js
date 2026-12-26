// ---- Fluid.js ----
const USE_GAUSS_SEIDEL = true;

/**
 * @param {number} a
 * @param {number} b
 * @param {number} s
 */
const lerp = (a, b, s) => a + (b - a) * s

class Fluid {
	/**
	 * @param {number} w
	 * @param {number} h
	 */
	constructor(w, h) {
		this.viscosity = 0;
		this.W = w;
		this.H = h;
		this.u = this.makeArray();
		this.v = this.makeArray();
		this.nextU = this.makeArray();
		this.nextV = this.makeArray();
		this.divergence = this.makeArray();
		this.pressure = this.makeArray();
		this.nextPressure = this.makeArray();
	}

	makeArray = () => new Float32Array(this.W * this.H);

	/**
	 * @param {number} w
	 * @param {number} h
	 */
	resize(w, h) {
		this.W = w;
		this.H = h;
		this.u = this.makeArray();
		this.nextU = this.makeArray();
		this.v = this.makeArray();
		this.nextV = this.makeArray();
		this.divergence = this.makeArray();
		this.pressure = this.makeArray();
		this.nextPressure = this.makeArray();
	}

	/**
	 * @param {Float32Array} a
	 * @param {number} x
	 * @param {number} y
	 */
	get(a, x, y) {
		if (!this.isInBounds(x, y)) return 0;
		return a[y * this.W + x]
	}

	/**
	 * @param {number} x
	 * @param {number} y
	 */
	isInBounds = (x, y) => x >= 0 && x < this.W && y >= 0 && y < this.H;

	/**
	 * @param {Float32Array} a
	 * @param {number} x
	 * @param {number} y
	 */
	sample(a, x, y) {
		const W = this.W, H = this.H;
		const x0 = Math.floor(x);
		const y0 = Math.floor(y);
		const s = x - x0;
		const t = y - y0;
		const g00 = (x0 >= 0 && x0 < W && y0 >= 0 && y0 < H) ? a[y0 * W + x0] : 0;
		const g10 = (x0 + 1 >= 0 && x0 + 1 < W && y0 >= 0 && y0 < H) ? a[y0 * W + (x0 + 1)] : 0;
		const g01 = (x0 >= 0 && x0 < W && y0 + 1 >= 0 && y0 + 1 < H) ? a[(y0 + 1) * W + x0] : 0;
		const g11 = (x0 + 1 >= 0 && x0 + 1 < W && y0 + 1 >= 0 && y0 + 1 < H) ? a[(y0 + 1) * W + (x0 + 1)] : 0;
		const top = g00 + (g10 - g00) * s;
		const bottom = g01 + (g11 - g01) * s;
		return top + (bottom - top) * t;
	}

	/** @param {(x: number, y: number, i: number)=>void} callback */
	forEach(callback) {
		for (let y = 0, i = 0; y < this.H; y++)
			for (let x = 0; x < this.W; x++, i++)
				callback(x, y, i);
	}

	diffuseVelocity() {
		const u = this.u, v = this.v, nextU = this.nextU, nextV = this.nextV;
		const W = this.W, H = this.H, viscosity = this.viscosity;

		if (viscosity > 0) {
			for (let y = 0, i = 0; y < H; y++) {
				for (let x = 0; x < W; x++, i++) {
					if (x === 0 || x === W - 1 || y === 0 || y === H - 1) {
						nextU[i] = u[i];
						nextV[i] = v[i];
					} else {
						const ua = (u[i - 1] + u[i + 1] + u[i - W] + u[i + W]) * 0.25;
						const va = (v[i - 1] + v[i + 1] + v[i - W] + v[i + W]) * 0.25;
						nextU[i] = u[i] + (ua - u[i]) * viscosity;
						nextV[i] = v[i] + (va - v[i]) * viscosity;
					}
				}
			}
			this.u = nextU; this.nextU = u;
			this.v = nextV; this.nextV = v;
		}

		const uu = this.u, vv = this.v;
		for (let y = 0, i = 0; y < H; y++) {
			for (let x = 0; x < W; x++, i++) {
				if (x === 0 || x === W - 1) uu[i] = 0;
				if (y === 0 || y === H - 1) vv[i] = 0;
			}
		}
	}

	calculateDivergence() {
		const u = this.u, v = this.v, div = this.divergence;
		const W = this.W, H = this.H;
		for (let y = 0, i = 0; y < H; y++) {
			for (let x = 0; x < W; x++, i++) {
				const uleft = x === 0 ? u[i] : u[i - 1];
				const uright = x === W - 1 ? u[i] : u[i + 1];
				const vtop = y === 0 ? v[i] : v[i - W];
				const vbottom = y === H - 1 ? v[i] : v[i + W];
				div[i] = (uright - uleft) * 0.5 + (vbottom - vtop) * 0.5;
			}
		}
	}

	jacobiStep() {
		const pressure = this.pressure;
		const W = this.W, H = this.H;
		const div = this.divergence;
		const next = this.nextPressure;
		for (let y = 0, i = 0; y < H; y++) {
			for (let x = 0; x < W; x++, i++) {
				const pLeft = x === 0 ? pressure[i] : pressure[i - 1];
				const pRight = x === W - 1 ? pressure[i] : pressure[i + 1];
				const pTop = y === 0 ? pressure[i] : pressure[i - W];
				const pBottom = y === H - 1 ? pressure[i] : pressure[i + W];
				next[i] = (pLeft + pRight + pBottom + pTop - div[i]) * 0.25;
			}
		}
		const tmp = this.pressure;
		this.pressure = this.nextPressure;
		this.nextPressure = tmp;
	}

	solvePressure(iterations = 24) {
		const { W, H } = this;
		let p = this.pressure, q = this.nextPressure;
		const div = this.divergence;
		for (let i = 0; i < p.length; i++) p[i] *= 0.8;
		for (let n = 0; n < iterations; n++) {
			for (let y = 0, i = 0; y < H; y++) {
				const up = y > 0 ? -W : 0, down = y < H - 1 ? W : 0;
				for (let x = 0; x < W; x++, i++) {
					q[i] = (p[x > 0 ? i - 1 : i] + p[x < W - 1 ? i + 1 : i] + p[i + up] + p[i + down] - div[i]) * 0.25;
				}
			}
			const tmp = p; p = q; q = tmp;
		}
		this.pressure = p;
		this.nextPressure = q;
	}

	solvePressureGaussSeidel(iterations = 10) {
		const p = this.pressure;
		const div = this.divergence;
		const W = this.W, H = this.H;
		for (let i = 0; i < p.length; i++) p[i] *= 0.8;
		for (let n = 0; n < iterations; n++) {
			for (let y = 0, i = 0; y < H; y++) {
				for (let x = 0; x < W; x++, i++) {
					const pLeft = x === 0 ? p[i] : p[i - 1];
					const pRight = x === W - 1 ? p[i] : p[i + 1];
					const pTop = y === 0 ? p[i] : p[i - W];
					const pBottom = y === H - 1 ? p[i] : p[i + W];
					p[i] = (pLeft + pRight + pTop + pBottom - div[i]) * 0.25;
				}
			}
		}
	}

	projectVelocity() {
		const pressure = this.pressure, u = this.u, v = this.v, nextU = this.nextU, nextV = this.nextV;
		const W = this.W, H = this.H;

		for (let y = 0, i = 0; y < H; y++) {
			for (let x = 0; x < W; x++, i++) {
				const pLeft = x === 0 ? pressure[i] : pressure[i - 1];
				const pRight = x === W - 1 ? pressure[i] : pressure[i + 1];
				const pTop = y === 0 ? pressure[i] : pressure[i - W];
				const pBottom = y === H - 1 ? pressure[i] : pressure[i + W];

				nextU[i] = u[i] - (pRight - pLeft) * 0.5;
				nextV[i] = v[i] - (pBottom - pTop) * 0.5;
			}
		}

		this.u = nextU; this.nextU = u;
		this.v = nextV; this.nextV = v;
	}

	step() {
		const u = this.u, v = this.v, nextU = this.nextU, nextV = this.nextV;
		const W = this.W, H = this.H;

		for (let y = 0, i = 0; y < H; y++) {
			for (let x = 0; x < W; x++, i++) {
				let mx = x - u[i] * 0.5;
				let my = y - v[i] * 0.5;

				let ux0 = Math.floor(mx), uy0 = Math.floor(my);
				let us = mx - ux0, ut = my - uy0;
				let u00 = (ux0 >= 0 && ux0 < W && uy0 >= 0 && uy0 < H) ? u[uy0 * W + ux0] : 0;
				let u10 = (ux0 + 1 >= 0 && ux0 + 1 < W && uy0 >= 0 && uy0 < H) ? u[uy0 * W + (ux0 + 1)] : 0;
				let u01 = (ux0 >= 0 && ux0 < W && uy0 + 1 >= 0 && uy0 + 1 < H) ? u[(uy0 + 1) * W + ux0] : 0;
				let u11 = (ux0 + 1 >= 0 && ux0 + 1 < W && uy0 + 1 >= 0 && uy0 + 1 < H) ? u[(uy0 + 1) * W + (ux0 + 1)] : 0;
				let topU = u00 + (u10 - u00) * us;
				let botU = u01 + (u11 - u01) * us;
				let midU = topU + (botU - topU) * ut;

				let v00 = (ux0 >= 0 && ux0 < W && uy0 >= 0 && uy0 < H) ? v[uy0 * W + ux0] : 0;
				let v10 = (ux0 + 1 >= 0 && ux0 + 1 < W && uy0 >= 0 && uy0 < H) ? v[uy0 * W + (ux0 + 1)] : 0;
				let v01 = (ux0 >= 0 && ux0 < W && uy0 + 1 >= 0 && uy0 + 1 < H) ? v[(uy0 + 1) * W + ux0] : 0;
				let v11 = (ux0 + 1 >= 0 && ux0 + 1 < W && uy0 + 1 >= 0 && uy0 + 1 < H) ? v[(uy0 + 1) * W + (ux0 + 1)] : 0;
				let topV = v00 + (v10 - v00) * us;
				let botV = v01 + (v11 - v01) * us;
				let midV = topV + (botV - topV) * ut;

				let fromX = x - midU;
				let fromY = y - midV;

				let fx0 = Math.floor(fromX), fy0 = Math.floor(fromY);
				let fs = fromX - fx0, ft = fromY - fy0;
				let fu00 = (fx0 >= 0 && fx0 < W && fy0 >= 0 && fy0 < H) ? u[fy0 * W + fx0] : 0;
				let fu10 = (fx0 + 1 >= 0 && fx0 + 1 < W && fy0 >= 0 && fy0 < H) ? u[fy0 * W + (fx0 + 1)] : 0;
				let fu01 = (fx0 >= 0 && fx0 < W && fy0 + 1 >= 0 && fy0 + 1 < H) ? u[(fy0 + 1) * W + fx0] : 0;
				let fu11 = (fx0 + 1 >= 0 && fx0 + 1 < W && fy0 + 1 >= 0 && fy0 + 1 < H) ? u[(fy0 + 1) * W + (fx0 + 1)] : 0;
				let topFU = fu00 + (fu10 - fu00) * fs;
				let botFU = fu01 + (fu11 - fu01) * fs;
				nextU[i] = (topFU + (botFU - topFU) * ft) * 0.999;

				let fv00 = (fx0 >= 0 && fx0 < W && fy0 >= 0 && fy0 < H) ? v[fy0 * W + fx0] : 0;
				let fv10 = (fx0 + 1 >= 0 && fx0 + 1 < W && fy0 >= 0 && fy0 < H) ? v[fy0 * W + (fx0 + 1)] : 0;
				let fv01 = (fx0 >= 0 && fx0 < W && fy0 + 1 >= 0 && fy0 + 1 < H) ? v[(fy0 + 1) * W + fx0] : 0;
				let fv11 = (fx0 + 1 >= 0 && fx0 + 1 < W && fy0 + 1 >= 0 && fy0 + 1 < H) ? v[(fy0 + 1) * W + (fx0 + 1)] : 0;
				let topFV = fv00 + (fv10 - fv00) * fs;
				let botFV = fv01 + (fv11 - fv01) * fs;
				nextV[i] = (topFV + (botFV - topFV) * ft) * 0.999;
			}
		}

		this.u = nextU; this.nextU = u;
		this.v = nextV; this.nextV = v;

		this.diffuseVelocity();

		this.calculateDivergence();
		if (USE_GAUSS_SEIDEL) this.solvePressureGaussSeidel(10);
		else this.solvePressure(20);
		this.projectVelocity();
	}

	maxDivergence() {
		this.calculateDivergence();
		let max = 0;
		const d = this.divergence;
		for (let i = 0; i < d.length; i++) {
			const a = d[i] < 0 ? -d[i] : d[i];
			if (a > max) max = a;
		}
		return max;
	}
}

class DyedFluid extends Fluid {
	/**
	 * @param {number} width
	 * @param {number} height
	 * @param {number} channels
	 */
	constructor(width, height, channels = 3, scale = 2, fade = 0.99) {
		super(width, height);
		this.scale = scale;
		this.fade = fade;
		this.splatRadius = 6;
		const make = () => new Float32Array(width * scale * height * scale);
		this.dye = Array.from({ length: channels }, make);
		this.spare = Array.from({ length: channels }, make);
		this.curl = this.makeArray();
	}

	/**
	 * @param {number} w
	 * @param {number} h
	 */
	resize(w, h) {
		super.resize(w, h);
		const make = () => new Float32Array(w * this.scale * h * this.scale);
		this.dye = this.dye.map(make);
		this.spare = this.spare.map(make);
	}

	step() {
		super.step();
		this.moveDye();
	}

	swirl(amount = 0.15) {
		const { u, v, curl: c, W, H } = this;
		for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
			const i = y * W + x;
			c[i] = (v[i + 1] - v[i - 1] - u[i + W] + u[i - W]) * 0.5;
		}
		for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
			const i = y * W + x;
			const gx = (Math.abs(c[i + 1]) - Math.abs(c[i - 1])) * 0.5;
			const gy = (Math.abs(c[i + W]) - Math.abs(c[i - W])) * 0.5;
			const k = amount * c[i] / (Math.hypot(gx, gy) + 1e-5);
			u[i] += gy * k;
			v[i] -= gx * k;
		}
	}

	/**
	 * @param {number} x
	 * @param {number} y
	 * @param {number} dx
	 * @param {number} dy
	 * @param {number[]} color
	 * @param {number} radius
	 */
	splat(x, y, dx, dy, color, radius = 6) {
		const W = this.W, H = this.H, scale = this.scale;
		const r = radius * 2;

		{
			const w = W, h = H;
			const cx0 = Math.max(0, Math.floor(x - r));
			const cx1 = Math.min(w - 1, Math.floor(x + r));
			const cy0 = Math.max(0, Math.floor(y - r));
			const cy1 = Math.min(h - 1, Math.floor(y + r));
			const wX = new Float32Array(cx1 - cx0 + 1);
			const wY = new Float32Array(cy1 - cy0 + 1);
			for (let i = 0; i < wX.length; i++) {
				const d = (cx0 + i) - x;
				wX[i] = Math.exp(-(d * d) / (radius * radius));
			}
			for (let i = 0; i < wY.length; i++) {
				const d = (cy0 + i) - y;
				wY[i] = Math.exp(-(d * d) / (radius * radius));
			}
			for (let j = 0; j < wY.length; j++) {
				const wy = wY[j];
				const cy = cy0 + j;
				for (let i = 0; i < wX.length; i++) {
					const k = wX[i] * wy;
					const cx = cx0 + i;
					const idx = cy * w + cx;
					this.u[idx] += dx * k;
					this.v[idx] += dy * k;
				}
			}
		}

		{
			const w = W * scale, h = H * scale;
			const cx = x * scale, cy = y * scale;
			const rr = radius * scale;
			const r2 = rr * 2;
			const cx0 = Math.max(0, Math.floor(cx - r2));
			const cx1 = Math.min(w - 1, Math.floor(cx + r2));
			const cy0 = Math.max(0, Math.floor(cy - r2));
			const cy1 = Math.min(h - 1, Math.floor(cy + r2));
			const wX = new Float32Array(cx1 - cx0 + 1);
			const wY = new Float32Array(cy1 - cy0 + 1);
			for (let i = 0; i < wX.length; i++) {
				const d = (cx0 + i) - cx;
				wX[i] = Math.exp(-(d * d) / (rr * rr));
			}
			for (let i = 0; i < wY.length; i++) {
				const d = (cy0 + i) - cy;
				wY[i] = Math.exp(-(d * d) / (rr * rr));
			}
			for (let j = 0; j < wY.length; j++) {
				const wy = wY[j];
				const yy = cy0 + j;
				for (let i = 0; i < wX.length; i++) {
					const k = wX[i] * wy;
					const xx = cx0 + i;
					const idx = yy * w + xx;
					for (let n = 0; n < this.dye.length; n++)
						this.dye[n][idx] = Math.min(2, this.dye[n][idx] + color[n] * k);
				}
			}
		}
	}

	moveDye() {
		const { u, v, W, H, dye, spare, scale, fade } = this;
		const nChannels = dye.length;

		if (scale === 1) {
			for (let y = 0, i = 0; y < H; y++) {
				for (let x = 0; x < W; x++, i++) {
					let fx = x - u[i];
					let fy = y - v[i];
					fx = fx < 0 ? 0 : fx > W - 1.001 ? W - 1.001 : fx;
					fy = fy < 0 ? 0 : fy > H - 1.001 ? H - 1.001 : fy;

					const x0 = fx | 0, y0 = fy | 0;
					const s = fx - x0, t = fy - y0;
					const p = y0 * W + x0;
					const a = (1 - s) * (1 - t) * fade;
					const b = s * (1 - t) * fade;
					const c = (1 - s) * t * fade;
					const d = s * t * fade;

					for (let n = 0; n < nChannels; n++) {
						const from = dye[n];
						spare[n][i] = from[p] * a + from[p + 1] * b + from[p + W] * c + from[p + W + 1] * d;
					}
				}
			}
			this.dye = spare;
			this.spare = dye;
			return;
		}

		const w = W * scale, h = H * scale;
		const maxX = w - 1.001, maxY = h - 1.001;

		for (let y = 0, i = 0; y < h; y++) {
			const vy = Math.max(0, Math.min(H - 1.001, (y + 0.5) / scale - 0.5));
			const j = vy | 0, tv = vy - j, row = j * W;

			for (let x = 0; x < w; x++, i++) {
				const vx = Math.max(0, Math.min(W - 1.001, (x + 0.5) / scale - 0.5));
				const k = vx | 0, sv = vx - k, q = row + k;
				const wa = (1 - sv) * (1 - tv), wb = sv * (1 - tv);
				const wc = (1 - sv) * tv, wd = sv * tv;

				let fx = x - (u[q] * wa + u[q + 1] * wb + u[q + W] * wc + u[q + W + 1] * wd) * scale;
				let fy = y - (v[q] * wa + v[q + 1] * wb + v[q + W] * wc + v[q + W + 1] * wd) * scale;
				fx = fx < 0 ? 0 : fx > maxX ? maxX : fx;
				fy = fy < 0 ? 0 : fy > maxY ? maxY : fy;

				const x0 = fx | 0, y0 = fy | 0, s = fx - x0, t = fy - y0;
				const p = y0 * w + x0;
				const a = (1 - s) * (1 - t) * fade, b = s * (1 - t) * fade;
				const c = (1 - s) * t * fade, d = s * t * fade;

				for (let n = 0; n < nChannels; n++) {
					const from = dye[n];
					spare[n][i] = from[p] * a + from[p + 1] * b + from[p + w] * c + from[p + w + 1] * d;
				}
			}
		}
		this.dye = spare;
		this.spare = dye;
	}
}

if (typeof module !== 'undefined') {
	module.exports = DyedFluid
}

// ---- WebGraphics/Graphics.js ----
/**
 * @class
 * @class
 * @param {CanvasLike} [element]
 * @param {CanvasContext} [context]
 */
function GraphicsBase(element, context) {
	/** @type {HTMLCanvasElement | null} */
	var canvas = null;

	if (element instanceof HTMLCanvasElement) canvas = element;
	else if (typeof element === "string") {
		var c = document.getElementById(element);
		if (c instanceof HTMLCanvasElement) canvas = c;
	} else canvas = document.createElement("canvas");

	if (!canvas) throw new Error("Object does not resolve to a canvas!");

	/** @type {HTMLCanvasElement} */
	this.canvas = canvas;

	var self = this;

	this.canvas.onresize = function() { self.resize(); };

	/** @type {RenderingContext | CanvasRenderingContext2D | WebGL2RenderingContext | WebGLRenderingContext | null} */
	this.ctx = context ? canvas.getContext(context) : null;
}

Object.defineProperty(GraphicsBase.prototype, "width", {
	get: function() { return this.canvas.width; },
	set: function(width) {
		if (typeof width === "number")
			this.canvas.width = width;
	}
});

Object.defineProperty(GraphicsBase.prototype, "height", {
	get: function() { return this.canvas.height; },
	set: function(height) {
		if (typeof height === "number")
			this.canvas.height = height;
	}
});

/**
 * @param {number} [width]
 * @param {number} [height]
 */
GraphicsBase.prototype.resize = function(width, height) {
	if (typeof width === "undefined" || typeof height === "undefined") {
		var rect = this.canvas.getBoundingClientRect();
		width = rect.width;
		height = rect.height;
	}

	var dpr = window.devicePixelRatio || 1;
	this.width = width * dpr;
	this.height = height * dpr;
	return dpr;
};

/**
 * @param {string} data
 * @param {string} [filename]
 */
GraphicsBase.prototype.downloadImage = function(data, filename) {
	var a = document.createElement("a");
	a.href = data;
	a.download = filename || "untitled.jpeg";
	document.body.appendChild(a);
	a.click();
};


/**
 * @param {"png" | "jpeg" | "webp"} [type]  'png' | 'jpeg' | 'jpg' | 'webp' or a full mime type
 * @param {number} [quality]  0 to 1, used by jpeg and webp only
 */
GraphicsBase.prototype.getDataUrl = function(type, quality) {
	return this.canvas.toDataURL("image/" + (type || "png"), quality || 1);
};

/**
 * @param {string} [filename]
 */
GraphicsBase.prototype.downloadCanvas = function(filename) {
	this.downloadImage(this.getDataUrl(), filename);
};

// ---- WebGraphics/Graphics2D.js ----

/**
 * @constructor
 * @class
 * @param {CanvasLike} [element]
 * @param {CanvasContext} [context]
 */
function Graphics2D(element, context) {
	GraphicsBase.call(this, element, context);
	var ctx = this.canvas.getContext("2d");
	if (!ctx) throw new Error("No 2d graphics??");
	this.ctx = ctx;
}

Graphics2D.prototype = Object.create(GraphicsBase.prototype);
Graphics2D.prototype.constructor = Graphics2D;

/**
 * @param {number} [width]
 * @param {number} [height]
 */
Graphics2D.prototype.resize = function (width, height) {
	var dpr = GraphicsBase.prototype.resize.call(this, width, height);
	this.ctx.scale(dpr, dpr);
	return dpr;
};

// ---- CanvasFluid.js ----

const GRID = 96, PASSES = 24, SWIRL = 0.15, FADE = 0.99;
const IE = (typeof document !== "undefined" && !!document.documentMode);
const DYE = IE ? 1 : 2;   // colour cells per velocity cell: 1 = fastest, 3 = sharpest
const GLOW = 0.15;
// Glow is disabled by default (expensive full-canvas compositing pass).
// Set window.__fluidGlow = true before load to enable it.

class ColorFluid extends DyedFluid {}

class FluidRenderer extends Graphics2D {
	constructor() {
		super();
		this.canvas.className = "fluid-canvas";
		/** @type {DyedFluid} */
		this.fluid = new ColorFluid(1, 1, 3, DYE);
		// reused luminance buffer
		this.lumBuffer = new Float32Array(1);
		// exp lookup table covering full input range
		const LUT_SIZE = 1024, LUT_MAX = 8;
		this.expLUT = new Float32Array(LUT_SIZE + 1);
		for (let i = 0; i <= LUT_SIZE; i++) this.expLUT[i] = Math.exp(-(i * LUT_MAX / LUT_SIZE));
		this.expLUTScale = LUT_SIZE / LUT_MAX;
		this.expLUTMax = LUT_MAX;
		this.resize();
	}

	/**
	 * @param {number} [width]
	 * @param {number} [height]
	 */
	resize(width, height) {
		const sw = Math.max(1, window.innerWidth), sh = Math.max(1, window.innerHeight);
		const short = Math.min(sw, sh);
		const w = Math.round(GRID * Math.min(sw / short, 2.5));
		const h = Math.round(GRID * Math.min(sh / short, 2.5));
		if (this.fluid && this.fluid.W === w && this.fluid.H === h) return 1;
		this.fluid = new ColorFluid(w, h, 3, DYE);
		const dw = w * DYE, dh = h * DYE;
		// bitmap at native simulation resolution; CSS scales to the window
		this.canvas.width = dw;
		this.canvas.height = dh;
		this.imageData = this.ctx.createImageData(dw, dh);
		this.lumBuffer = new Float32Array(dw * dh);
		return 1;
	}

	draw() {
		const { dye } = this.fluid;
		const W = this.fluid.W * DYE, H = this.fluid.H * DYE;
		const [r, g, b] = dye;
		const px = this.imageData.data;
		const lumArr = this.lumBuffer;
		for (let i = 0; i < W * H; i++) lumArr[i] = r[i] + g[i] + b[i];
		const lut = this.expLUT, lutScale = this.expLUTScale, lutMax = this.expLUTMax;
		for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
			const i = y * W + x;
			// fake lighting from the slope of the dye
			const slope = (x > 0 ? lumArr[i - 1] : 0) - (x < W - 1 ? lumArr[i + 1] : 0)
				+ (y > 0 ? lumArr[i - W] : 0) - (y < H - 1 ? lumArr[i + W] : 0);
			const light = Math.max(0.6, Math.min(1.4, 1 + slope * 0.25));
			for (let c = 0; c < 3; c++) {
				const xin = dye[c][i] * light * 1.6;
				let e;
				if (xin <= 0) e = 1;
				else if (xin >= lutMax) e = lut[lut.length - 1];
				else e = lut[(xin * lutScale) | 0];
				px[i * 4 + c] = 255 * (1 - e);
			}
			px[i * 4 + 3] = 255;
		}
		this.ctx.putImageData(this.imageData, 0, 0);
		if (typeof window !== "undefined" && window.__fluidGlow) {
			const ctx = this.ctx;
			ctx.globalCompositeOperation = "lighter";
			ctx.globalAlpha = GLOW;
			ctx.drawImage(this.canvas, 0, 0);
			ctx.globalAlpha = 1;
			ctx.globalCompositeOperation = "source-over";
		}
	}
}

const renderer = new FluidRenderer();
const canvas = renderer.canvas;
document.body.appendChild(canvas);

let resizeTimer;
window.addEventListener("resize", () => {
	clearTimeout(resizeTimer);
	resizeTimer = setTimeout(() => renderer.resize(), 200);
});

const pointers = Object.create(null);
let hue = 0;

const toGrid = (ev) => {
	const box = canvas.getBoundingClientRect();
	return [(ev.clientX - box.left) / box.width * renderer.fluid.W,
	(ev.clientY - box.top) / box.height * renderer.fluid.H];
};
const colour = (h) => [0, 2, 4].map((k) => (0.5 + 0.5 * Math.cos(h + k)) ** 2);

/** @param {MouseEvent | PointerEvent} ev  */
function pointerId(ev) {
	return ev && ev.pointerId != null ? ev.pointerId : "mouse";
}

function onPointerDown(ev) {
	const id = pointerId(ev);
	if (typeof canvas.setPointerCapture === "function" && ev.pointerId != null) {
		try { canvas.setPointerCapture(ev.pointerId); } catch (e) { /* IE/HTA */ }
	}
	hue += 1.7;
	const [x, y] = toGrid(ev);
	pointers[id] = { x, y, hue };
	renderer.fluid.splat(x, y, 0, 0, colour(hue), renderer.fluid.splatRadius);
}

function onPointerMove(ev) {
	const id = pointerId(ev);
	const p = pointers[id];
	if (!p) return;
	const [x, y] = toGrid(ev);
	const dx = x - p.x, dy = y - p.y;
	if (Math.hypot(dx, dy) < 0.75) { p.x = x; p.y = y; return; }   // ignore tiny movement
	const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 2));   // no gaps in fast strokes
	const color = colour(p.hue += 0.03).map((c) => c * 0.25);
	for (let s = 1; s <= steps; s++)
		renderer.fluid.splat(p.x + dx * s / steps, p.y + dy * s / steps,
			dx * 0.5 / steps, dy * 0.5 / steps, color, renderer.fluid.splatRadius);
	p.x = x;
	p.y = y;
}

function onPointerUp(ev) {
	delete pointers[pointerId(ev)];
}

// Standard pointer events
canvas.addEventListener("pointerdown", onPointerDown);
canvas.addEventListener("pointermove", onPointerMove);
canvas.addEventListener("pointerup", onPointerUp);
canvas.addEventListener("pointercancel", onPointerUp);

// Expose for HTA/mouse-event shim builds.
window.fluidPointerDown = onPointerDown;
window.fluidPointerMove = onPointerMove;
window.fluidPointerUp = onPointerUp;

const dt = 1 / 60;
let accumulator = 0;
let lastTime = performance.now();
let changed = false;

function render(now) {
	accumulator = Math.min(accumulator + (now - lastTime) / 1000, dt * 3);
	lastTime = now;
	while (accumulator >= dt) {
		// keep emitting smoke for pointers that are held still
		for (const id in pointers) {
			const p = pointers[id];
			if (!p) continue;
			p.hue += 0.01;
			const color = colour(p.hue).map((c) => c * 0.25);
			renderer.fluid.splat(p.x, p.y, 0, 0, color, renderer.fluid.splatRadius);
		}
		renderer.fluid.step();
		accumulator -= dt;
		changed = true;
	}
	if (changed) renderer.draw();
	requestAnimationFrame(render);
}
requestAnimationFrame(render);

// ---- CanvasFluidAdvanced.js ----
// Advanced layer on top of CanvasFluid.js.
// Load this file after CanvasFluid.js.

class AdvancedFluid {
	constructor(renderer) {
		this.renderer = renderer;
		this.fluid = renderer.fluid;
		this.settings = {
			force: 0.2,
			viscosity: 0.45,
			buoyancy: 0.1,
			accelScale: 0.1,
			glow: (typeof window !== "undefined" && !!window.__fluidGlow),
			flames: false,
			accelEnabled: false,
			decay: 0.9,
			swirliness: 0.29,
			flameSize: 5,
			turbulence: 0.35
		};
		this.accel = { x: 0, y: 0 };
		this.menuOpen = false;
		this._wrapRenderer();
		this._buildUI();
		this._setupAccelerometer();
	}

	_wrapRenderer() {
		const self = this;
		const r = this.renderer;

		const originalResize = r.resize.bind(r);
		r.resize = function () {
			const result = originalResize.apply(r, arguments);
			self.fluid = r.fluid;
			self._wrapFluid();
			return result;
		};
		this._wrapFluid();

		const originalDraw = r.draw.bind(r);
		r.draw = function () {
			if (self.settings.flames) self.drawFlames();
			else originalDraw();
		};
	}

	_wrapFluid() {
		const self = this;
		const f = this.fluid;
		const originalStep = f.step.bind(f);
		f.step = function () {
			if (self.settings.swirliness && (self.settings.accelEnabled || self.settings.flames))
				self.fluid.swirl(self.settings.swirliness);
			self.applyForces();
			originalStep();
		};
	}

	applyForces() {
		const f = this.fluid;
		if (!f) return;
		f.viscosity = this.settings.viscosity;
		f.fade = this.settings.decay;
		f.splatRadius = this.settings.flameSize;
		if (this.settings.flames && this.settings.turbulence > 0) {
			const t = (typeof performance !== "undefined" ? performance.now() : Date.now()) * 0.001;
			const amp = this.settings.turbulence * 0.04;
			const W = f.W, H = f.H;
			for (let y = 0, i = 0; y < H; y++) {
				for (let x = 0; x < W; x++, i++) {
					f.u[i] += Math.sin(x * 0.17 + t * 1.3) * Math.cos(y * 0.13 - t * 0.9) * amp;
					f.v[i] += Math.sin(x * 0.11 - t * 0.7 + y * 0.15) * Math.cos(y * 0.09 + t * 1.1) * amp;
				}
			}
		}
		const ax = this.settings.accelEnabled ? this.accel.x : 0;
		const ay = this.settings.accelEnabled ? this.accel.y : 0;
		if (!this.settings.accelEnabled) return;
		const gmag = Math.hypot(ax, ay);
		let dx, dy;
		if (this.settings.flames) {
			// Flame rises opposite gravity.
			if (gmag < 1e-3) { dx = 0; dy = -1; }
			else { dx = -ax / gmag; dy = -ay / gmag; }
		} else {
			// Smoke falls with gravity.
			if (gmag < 1e-3) { dx = 0; dy = 1; }
			else { dx = ax / gmag; dy = ay / gmag; }
		}
		const b = this.settings.buoyancy;
		const fx = this.settings.flames ? 0 : this.settings.force * ax * this.settings.accelScale;
		const fy = this.settings.flames ? 0 : this.settings.force * ay * this.settings.accelScale;
		const bx = dx * b;
		const by = dy * b;
		for (let i = 0; i < f.u.length; i++) {
			f.u[i] += fx + bx;
			f.v[i] += fy + by;
		}
	}

	drawFlames() {
		const r = this.renderer;
		const f = r.fluid;
		if (!f || !r.imageData) return;
		const W = f.W * DYE, H = f.H * DYE;
		const [rr, gg, bb] = f.dye;
		const px = r.imageData.data;
		const lumArr = r.lumBuffer;
		for (let i = 0; i < W * H; i++) lumArr[i] = rr[i] + gg[i] + bb[i];
		for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
			const i = y * W + x;
			const val = Math.min(1, Math.max(0, lumArr[i]));
			let R = 0, G = 0, B = 0;
			if (val < 0.15) {
				const k = val / 0.15;
				R = 20 * k;
				G = 26 * k;
				B = 40 * k;
			} else if (val < 0.25) {
				const k = (val - 0.15) / 0.1;
				R = 20 + 235 * k;
				G = 26 * (1 - k);
				B = 40 * (1 - k);
			} else if (val < 0.5) {
				R = 255;
				G = (val - 0.25) * 4 * 255;
			} else if (val < 0.75) {
				R = 255;
				G = 255;
				B = (val - 0.5) * 4 * 255;
			} else {
				R = 255;
				G = 255;
				B = 255;
			}
			const slope = (x > 0 ? lumArr[i - 1] : 0) - (x < W - 1 ? lumArr[i + 1] : 0)
				+ (y > 0 ? lumArr[i - W] : 0) - (y < H - 1 ? lumArr[i + W] : 0);
			const light = Math.max(0.6, Math.min(1.4, 1 + slope * 0.25));
			px[i * 4] = Math.min(255, R * light) | 0;
			px[i * 4 + 1] = Math.min(255, G * light) | 0;
			px[i * 4 + 2] = Math.min(255, B * light) | 0;
			px[i * 4 + 3] = 255;
		}
		r.ctx.putImageData(r.imageData, 0, 0);
		if (typeof window !== "undefined" && window.__fluidGlow) {
			const ctx = r.ctx;
			ctx.globalCompositeOperation = "lighter";
			ctx.globalAlpha = 0.15;
			ctx.drawImage(r.canvas, 0, 0);
			ctx.globalAlpha = 1;
			ctx.globalCompositeOperation = "source-over";
		}
	}

	reset() {
		const f = this.fluid;
		if (!f) return;
		for (let n = 0; n < f.dye.length; n++) f.dye[n].fill(0);
		f.u.fill(0);
		f.v.fill(0);
	}

	_buildUI() {
		const self = this;

		// Hamburger button (touch friendly, bottom right)
		const btn = document.createElement("button");
		btn.type = "button";
		btn.className = "fluid-menu-btn";
		btn.setAttribute("aria-label", "Open settings");
		btn.innerHTML = "&#9776;";
		document.body.appendChild(btn);
		this.menuButton = btn;

		// Overlay
		const overlay = document.createElement("div");
		overlay.className = "fluid-overlay";
		document.body.appendChild(overlay);
		this.overlay = overlay;

		// Card
		const card = document.createElement("div");
		card.className = "fluid-card";
		overlay.appendChild(card);

		const header = document.createElement("div");
		header.className = "fluid-header";
		const title = document.createElement("h2");
		title.className = "fluid-title";
		title.textContent = "Settings";
		const closeBtn = document.createElement("button");
		closeBtn.type = "button";
		closeBtn.className = "fluid-close";
		closeBtn.innerHTML = "&times;";
		header.appendChild(title);
		header.appendChild(closeBtn);
		card.appendChild(header);

		const makeRange = (label, key, min, max, step) => {
			const wrap = document.createElement("div");
			wrap.className = "fluid-range-wrap";
			const lab = document.createElement("div");
			lab.className = "fluid-range-lab";
			const name = document.createElement("span");
			name.className = "fluid-range-name";
			name.textContent = label;
			const val = document.createElement("span");
			val.className = "fluid-range-val";
			val.textContent = this.settings[key];
			lab.appendChild(name);
			lab.appendChild(val);
			const input = document.createElement("input");
			input.type = "range";
			input.className = "fluid-range";
			input.min = min;
			input.max = max;
			input.step = step;
			input.value = this.settings[key];
			input.oninput = (e) => {
				this.settings[key] = parseFloat(e.target.value);
				val.textContent = this.settings[key];
				if (key === "viscosity" && this.fluid) this.fluid.viscosity = this.settings.viscosity;
			};
			wrap.appendChild(lab);
			wrap.appendChild(input);
			card.appendChild(wrap);
		};

		const makeToggle = (label, key, onChange) => {
			const wrap = document.createElement("label");
			wrap.className = "fluid-toggle-wrap";
			const name = document.createElement("span");
			name.className = "fluid-toggle-name";
			name.textContent = label;
			const input = document.createElement("input");
			input.type = "checkbox";
			input.className = "fluid-toggle";
			input.checked = !!this.settings[key];
			input.onchange = (e) => {
				this.settings[key] = e.target.checked;
				if (onChange) onChange(e.target.checked);
			};
			wrap.appendChild(name);
			wrap.appendChild(input);
			card.appendChild(wrap);
		};

		makeToggle("Flame mode", "flames", (v) => {
			if (v) this.settings.buoyancy = this.settings.buoyancy || 0.5;
		});
		makeToggle("Glow", "glow", (v) => {
			window.__fluidGlow = v;
		});
		makeRange("Viscosity", "viscosity", 0, 1, 0.01);
		makeRange("Force", "force", 0, 5, 0.1);
		makeRange("Buoyancy", "buoyancy", 0, 2, 0.1);
		makeRange("Accel scale", "accelScale", 0, 5, 0.1);
		makeRange("Decay", "decay", 0.9, 0.999, 0.001);
		makeRange("Swirliness", "swirliness", 0, 0.5, 0.01);
		makeRange("Flame size", "flameSize", 1, 8, 0.5);
		makeRange("Turbulence", "turbulence", 0, 1, 0.01);

		// Accelerometer
		const accelWrap = document.createElement("div");
		accelWrap.className = "fluid-accel-wrap";
		this.accelButton = document.createElement("button");
		this.accelButton.type = "button";
		this.accelButton.className = "fluid-accel-btn";
		this.accelButton.textContent = "Enable accelerometer";
		accelWrap.appendChild(this.accelButton);
		card.appendChild(accelWrap);

		// Reset
		const resetBtn = document.createElement("button");
		resetBtn.type = "button";
		resetBtn.className = "fluid-reset-btn";
		resetBtn.textContent = "Reset simulation";
		resetBtn.onclick = () => this.reset();
		card.appendChild(resetBtn);

		const toggleMenu = (open) => {
			this.menuOpen = open;
			overlay.classList.toggle("open", open);
		};
		btn.onclick = () => toggleMenu(true);
		closeBtn.onclick = () => toggleMenu(false);
		overlay.addEventListener("click", (e) => {
			if (e.target === overlay) toggleMenu(false);
		});
	}

	_setupAccelerometer() {
		const self = this;
		const button = this.accelButton;
		const isApple = typeof navigator !== "undefined" && /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent);
		const handler = (e) => {
			const a = (e && (e.accelerationIncludingGravity || e.acceleration));
			if (!a) return;
			// Normalize to the Android/W3C sign convention (proper acceleration).
			let sign = isApple ? -1 : 1;
			if (Math.abs(a.z || 0) > 2) sign = (a.z || 0) > 0 ? 1 : -1;
			// Store gravity in screen-plane coords: x right, y down.
			self.accel.x = -sign * (a.x || 0) / 9.81;
			self.accel.y = sign * (a.y || 0) / 9.81;
		};

		let enabled = false;
		const setEnabled = (on) => {
			if (on) {
				window.addEventListener("devicemotion", handler);
				self.settings.accelEnabled = true;
				button.textContent = "Accelerometer on";
			} else {
				window.removeEventListener("devicemotion", handler);
				self.settings.accelEnabled = false;
				self.accel.x = 0;
				self.accel.y = 0;
				button.textContent = "Enable accelerometer";
			}
			enabled = on;
			button.disabled = false;
		};

		if (typeof DeviceMotionEvent !== "undefined" &&
			typeof DeviceMotionEvent.requestPermission === "function") {
			button.onclick = async () => {
				if (enabled) {
					setEnabled(false);
					return;
				}
				try {
					const result = await DeviceMotionEvent.requestPermission();
					if (result === "granted") setEnabled(true);
					else button.textContent = "Permission denied";
				} catch (err) {
					button.textContent = "Accelerometer error";
				}
			};
		} else if (typeof window !== "undefined" && "DeviceMotionEvent" in window) {
			button.onclick = () => setEnabled(!enabled);
			setEnabled(true);
		} else {
			button.textContent = "No accelerometer";
			button.disabled = true;
		}
	}
}

const CanvasFluidAdvanced = AdvancedFluid;
const FluidAdvanced = AdvancedFluid;

if (typeof renderer !== "undefined") {
	window.advancedFluid = new AdvancedFluid(renderer);
	window.canvasFluidAdvanced = window.advancedFluid;
}
