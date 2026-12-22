// Tweak these numbers to change detail level and speed.
// Master multipliers: countMultiplier scales every count; cloudMultiplier scales cloud counts on top.
/** @type {any} */
const GALAXY_CONFIG = {
	countMultiplier: 1.1,
	cloudMultiplier: 1.2,
	dust: 1900,
	gasClouds: 2700,
	discStars: 16000,
	coreCluster: 1500,
	magenta: 450,
	blueGlow: 230,
	puffyClouds: 1300,
	splodges: 23,
	splodgeDots: 70,
	outerArms: 4500,
	wisps: 1200,
	skyStars: 1400,
	brightStars: 14,
	orbiters: 30,
	fixedSparkles: 1300,
	movers: 325,
	glints: 55,
	sharpStars: 950,
	coreClouds: 130,
	grainStreaks: 260,
	grainDots: 16,
};

class Galaxy extends Graphics2D {
	constructor() {
		super(/** @type {any} */ (document.querySelector('canvas')));
		this.c = this.canvas;
		this.main = this.ctx;
		this.ctx = this.main;
		this.still = matchMedia('(prefers-reduced-motion: reduce)').matches;
		this.W = 0; this.H = 0; this.R = 0; this.mx = 0; this.my = 0; this.px = 0; this.py = 0; this.lastTrailX = null; this.lastTrailY = null;
		this.last = 0;
		this.paused = true;
		this._raf = null;
		this._visibilityHandler = null;
		this._hiddenByDoc = false;
		this._embedded = typeof window !== 'undefined' && window.parent && window.parent !== window;
		this._hiddenByDesktop = !!this._embedded;
		this._awaitingVisibility = !!this._embedded;
		this._offscreen = false;
				this.audioData = null;
		this.auraColor = null;
		this.armColorMix = 0.45;
		this.audioSmooth = 0;
		this.audioBass = 0;
		this.audioHigh = 0;

		// cloud-related counts get the extra cloudMultiplier on top of countMultiplier
		const cloudKeys = new Set(['gasClouds', 'puffyClouds', 'splodges', 'splodgeDots', 'coreClouds']);
		/** @type {any} */ this.C = {};
		for (const key of Object.keys(GALAXY_CONFIG)) {
			if (key === 'countMultiplier' || key === 'cloudMultiplier') { this.C[key] = GALAXY_CONFIG[key]; continue; }
			const mult = GALAXY_CONFIG.countMultiplier * (cloudKeys.has(key) ? GALAXY_CONFIG.cloudMultiplier : 1);
			this.C[key] = Math.max(1, Math.round(GALAXY_CONFIG[key] * mult));
		}

		// round soft dot, drawn once and reused
		// Natural Andromeda-inspired palette
		this.coreGold = this.dot('245,214,152'); // softer warm yellow-cream core
		this.corePeach = this.dot('228,180,128'); // soft pale gold inner disc
		this.armViolet = this.dot('178,128,176'); // dusty lavender-pink arm haze
		this.armMagenta = this.dot('196,98,158');  // subtle H-II pink-magenta knots
		this.armBlue = this.dot('92,152,226');  // bright cool outer spiral arms
		this.rimBlue = this.dot('48,96,178');   // deep outer wispy blue
		this.dustBrown = this.dot('48,26,24');    // natural dark reddish-brown dust lanes
		this.dustDeep = this.dot('10,16,32');    // deep outer silhouette dust
		this.starWarm = this.dot('242,216,168'); // warm white-gold star
		this.starWhite = this.dot('222,232,248'); // crisp cool starlight
		this.starBlue = this.dot('166,204,250'); // blue giant star
		this.starRed = this.dot('218,118,88');  // rare distant warm star

		// muted, solid cloud colours: painted over the sky instead of added as light
		this.solid = new Map([
			[this.corePeach, this.dot('192,138,112')],
			[this.armViolet, this.dot('146,96,156')],
			[this.armBlue, this.dot('62,110,186')],
			[this.rimBlue, this.dot('34,70,138')]
		]);

		this.sparkleRand = Array.from({ length: 100 }, () => Math.random());
		this.sparkleRandTarget = this.sparkleRand.slice();
		this.sparkleRandIndex = 0;
		this.sparkleRandLast = 0;
		this.sparkleCycleMs = 2400;

		this.stars = [];
		// soft gas clouds transitioning naturally from warm gold -> lavender -> blue
		for (let i = 0; i < this.C.gasClouds; i++) {
			const r = .08 + Math.random() * .88;
			const sprite = r < .32 ? this.corePeach : r < .58 ? this.armViolet : (i % 2 ? this.armBlue : this.rimBlue);
			const fade = Math.max(.22, 1 - r * .72);
			const coreDim = r < .22 ? .58 : 1;
			const s = this.star(r, this.solid.get(sprite), 58 + Math.random() * 100, .09 * fade * coreDim);
			s.dust = true;
			s.auraTint = sprite === this.armViolet;
			s.ox *= 2; s.oy *= 2; this.stars.push(s);
		}
		this.addDust();
		// main disc stars following the color gradient
		for (let i = 0; i < this.C.discStars; i++) {
			const r = Math.pow(Math.random(), 1.3);
			const fade = Math.max(.26, 1 - r * .75);
			const coreDim = r < .2 ? .65 : 1;
			const sprite = r < .26 ? this.coreGold : r < .48 ? (Math.random() < .6 ? this.starWarm : this.starWhite) : (Math.random() < .55 ? this.starBlue : this.starWhite);
			this.stars.push(this.star(r, sprite, 1.1 + Math.random() ** 4 * 3.4, .062 * fade * coreDim));
		}
		// toned-down soft yellow-cream core cluster
		for (let i = 0; i < this.C.coreCluster; i++) {
			this.stars.push(this.star(Math.abs(this.gauss()) * .24, i % 3 ? this.coreGold : this.corePeach, 2.0, .012));
		}
		// delicate pink/magenta star-forming regions in the middle arms
		this.magentaStars = [];
		for (let i = 0; i < this.C.magenta; i++) {
			const r = .24 + Math.random() * .56;
			const s = this.star(r, this.armMagenta, 5 + Math.random() * 9.5, .07);
			s.magenta = true;
			this.magentaStars.push(s);
			this.stars.push(s);
		}
		// subtle blue glow patches along outer arms
		for (let i = 0; i < this.C.blueGlow; i++) {
			this.stars.push(this.star(.42 + Math.random() * .52, this.armBlue, 36, .026));
		}
		// puffy clouds that break up the outer edge
		for (let i = 0; i < this.C.puffyClouds; i++) {
			const tintSprite = i % 5 === 0 ? this.armViolet : i % 2 ? this.armBlue : this.rimBlue;
			const s = this.star(.62 + Math.random() * .4, this.solid.get(tintSprite), 30 + Math.random() * 75, .11);
			s.ox *= 4; s.oy *= 4; s.speed = 0; s.dust = true; s.auraTint = tintSprite === this.armViolet; this.stars.push(s);
		}
		// irregular splodges of cloud and star dust
		for (let n = 0; n < this.C.splodges; n++) {
			const r = .4 + Math.random() * .55, t = Math.random() * Math.PI * 2, ox = this.gauss() * .12, oy = this.gauss() * .12;
			const tintSprite = [this.armViolet, this.armBlue, this.rimBlue][n % 3];
			const colour = this.solid.get(tintSprite), spread = .03 + Math.random() * .07;
			for (let i = 0; i < this.C.splodgeDots; i++) {
				const cloud = i < 25;
				const s = this.star(r, cloud ? colour : n % 2 ? this.starBlue : this.starWarm, cloud ? 16 + Math.random() * 46 : 1.2 + Math.random() * 3, cloud ? .12 : .3);
				s.t = t; s.speed = 0; s.dust = cloud; s.auraTint = cloud && tintSprite === this.armViolet; s.ox = ox + this.gauss() * spread * 2; s.oy = oy + this.gauss() * spread; this.stars.push(s);
			}
		}
		// denser outer arms with a light blue glow
		this.lightBlue = this.dot('80,165,240');
		for (let i = 0; i < this.C.outerArms; i++) {
			const glow = i % 10 === 0;
			const s = this.star(.58 + Math.random() * .38, this.lightBlue,
				glow ? 30 + Math.random() * 50 : 1.2 + Math.random() ** 4 * 4, glow ? .03 : .12 + Math.random() * .14);
			s.t = (i % 2) * Math.PI + this.gauss() * 1.6; s.speed = 0; this.stars.push(s);
		}
		// cool blue wisps around the outer rim
		for (let i = 0; i < this.C.wisps; i++) {
			const dark = i % 2 === 0;
			const s = this.star(.78 + Math.random() * .36, dark ? this.dustDeep : this.armBlue, 20 + Math.random() * 40, dark ? .06 : .042);
			s.t = (i % 4 < 2 ? 0 : Math.PI) + this.gauss() * 1.4; s.speed = 0; s.dust = dark; this.stars.push(s);
		}

		this.sky = Array.from({ length: this.C.skyStars }, () => [Math.random(), Math.random(), Math.random()]);
		this.bright = Array.from({ length: this.C.brightStars }, (_, i) => ({ a: Math.random(), b: Math.random(), m: Math.random(), spark: i % this.sparkleRand.length }));

		// stars circling the galaxy in 3D
		this.orbiters = Array.from({ length: this.C.orbiters }, (_, i) => ({
			r: .35 + Math.random() * .6, t: Math.random() * Math.PI * 2, h: this.gauss() * .35,
			speed: .0025 + Math.random() * .005, size: 1.8 + Math.random() ** 2 * 2.2,
			sprite: i % 4 === 0 ? this.starBlue : i % 5 === 0 ? this.starWarm : this.starWhite
		}));

		this.back = document.createElement('canvas');
		this.disc = document.createElement('canvas');
		this.core = document.createElement('canvas');

		// crisp natural starlight sparkles matched to the galaxy's color zones
		this.sparksCore = ['248,220,162', '240,204,142', '236,194,148'].map((rgb) => this.makeSpark(rgb));
		this.sparksMid = ['224,162,204', '206,142,212', '242,226,238'].map((rgb) => this.makeSpark(rgb));
		this.sparksOuter = ['162,204,255', '132,182,248', '220,236,255'].map((rgb) => this.makeSpark(rgb));

		this.fixed = Array.from({ length: this.C.fixedSparkles }, () => this.sparkle());
		this.movers = Array.from({ length: this.C.movers }, () => this.sparkle());

		// bright sparklers scattered through the disc, a few twinkling at a time
		this.glints = Array.from({ length: this.C.glints }, () => {
			const r = .14 + Math.random() * .7, pool = r < .32 ? this.sparksCore : r < .6 ? this.sparksMid : this.sparksOuter;
			return this.star(r, pool[Math.floor(Math.random() * pool.length)], 7 + Math.random() * 7, .95);
		});

		this.sharp = Array.from({ length: this.C.sharpStars }, (_, i) => ({
			a: Math.random(), b: Math.random(),
			z: Math.random() ** 1.8, r: i % 90 === 0 ? 1.45 + Math.random() * .5 : .35 + Math.random() * .45,
			spark: i % this.sparkleRand.length
		}));
		this.farStars = this.sharp.filter((s) => s.z < .65);
		this.nearStars = this.sharp.filter((s) => s.z >= .65 && s.z < .9);
		this.frontStars = this.sharp.filter((s) => s.z >= .9);

		this.shade = document.createElement('canvas');
		this.shade.width = this.shade.height = 256;
		{
			const g = /** @type {any} */ (this.shade.getContext('2d')), v = g.createRadialGradient(128, 128, 45, 128, 128, 181);
			v.addColorStop(0, 'rgba(0,1,6,0)'); v.addColorStop(.5, 'rgba(0,1,6,.3)'); v.addColorStop(1, 'rgba(0,1,6,.7)');
			g.fillStyle = v; g.fillRect(0, 0, 256, 256);
		}

		this.updateArmColors();

		/** @type {any} */ let resizeTimer = null;
		window.addEventListener('resize', () => {
			if (resizeTimer) clearTimeout(resizeTimer);
			resizeTimer = setTimeout(() => this.resize(), 150);
		});
		window.addEventListener('pointermove', (e) => {
			this.mx = e.clientX / innerWidth - .5; this.my = e.clientY / innerHeight - .5;
			if (e.buttons) {
				if (this.lastTrailX === null || Math.hypot(e.clientX - this.lastTrailX, e.clientY - this.lastTrailY) > 18) {
					this.spawnClickStar(e.clientX, e.clientY);
					this.lastTrailX = e.clientX; this.lastTrailY = e.clientY;
				}
			} else { this.lastTrailX = null; this.lastTrailY = null; }
		});
		window.addEventListener('click', (e) => { this.spawnClickStar(e.clientX, e.clientY); });
		if (typeof wallpaperAPI !== 'undefined') {
			wallpaperAPI.on('mousemove', (p) => {
				this.mx = p.x / innerWidth - .5; this.my = p.y / innerHeight - .5;
				if (p.buttons) {
					if (this.lastTrailX === null || Math.hypot(p.x - this.lastTrailX, p.y - this.lastTrailY) > 18) {
						this.spawnClickStar(p.x, p.y);
						this.lastTrailX = p.x; this.lastTrailY = p.y;
					}
				} else { this.lastTrailX = null; this.lastTrailY = null; }
			});
			wallpaperAPI.on('click', (p) => { this.spawnClickStar(p.x, p.y); });
		}

		this._syncPause = () => {
			this._hiddenByDoc = (typeof document !== 'undefined' && document.visibilityState === 'hidden');
			this.setPaused(this._hiddenByDoc || this._hiddenByDesktop || this._offscreen);
		};
		this._onVisibilityChange = this._syncPause;
		if (typeof document !== 'undefined') document.addEventListener('visibilitychange', this._onVisibilityChange);
		if (typeof IntersectionObserver !== 'undefined' && this.c) {
			this._io = new IntersectionObserver((entries) => {
				for (const entry of entries) this._offscreen = !entry.isIntersecting;
				this._syncPause();
			});
			try { this._io.observe(this.c); } catch (ex) { console.error('Galaxy wallpaper visibility observer failed:', ex); }
		}
		this._hiddenByDoc = (typeof document !== 'undefined' && document.visibilityState === 'hidden');

		this.resize();
		this._syncPause();
		if (this._awaitingVisibility) {
			setTimeout(() => {
				if (!this._awaitingVisibility) return;
				this._awaitingVisibility = false;
				this._hiddenByDesktop = false;
				this._syncPause();
			}, 2000);
		}
	}

	dot(rgb) {
		const s = document.createElement('canvas'); s.width = s.height = 32;
		const g = /** @type {any} */ (s.getContext('2d')), f = g.createRadialGradient(16, 16, 0, 16, 16, 16);
		f.addColorStop(0, `rgba(${rgb},1)`); f.addColorStop(.3, `rgba(${rgb},.4)`); f.addColorStop(1, `rgba(${rgb},0)`);
		g.fillStyle = f; g.fillRect(0, 0, 32, 32); return s;
	}
	
	gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
	wrap = (v, max) => ((v % max) + max) % max;

	/** @returns {any} */
	star(r, sprite, size, alpha) {
		return {
			r, sprite, size, alpha, t: Math.random() * Math.PI * 2,
			speed: .014 / (r + .25), ox: this.gauss() * .025, oy: this.gauss() * .025
		};
	}

	addDust() {
		for (let i = 0; i < this.C.dust; i++) {
			const r = .15 + Math.random() * .7;
			const s = this.star(r, r < .5 ? this.dustBrown : this.dustDeep, 3.5 + Math.random() * 8.5, r < .5 ? .22 : .10);
			s.t = (i % 2) * Math.PI + this.gauss() * 1.5; s.speed = 0; s.dust = true; this.stars.push(s);
		}
	}

	drawOrbiters(front, time, cx, cy, u) {
		for (const o of this.orbiters) {
			const t = o.t + time * o.speed, z = o.r * Math.sin(t);
			if ((z > 0) !== front) continue;
			const f = 1.6 / (1.6 - z);
			const size = o.size * Math.max(u, .8) * Math.min(f, 1.5);
			const sx = cx + o.r * Math.cos(t) * this.R * f - this.px * this.W * .02 * f;
			const sy = cy + (z * .3 + o.h) * this.R * f - this.py * this.H * .02 * f;
			this.ctx.globalAlpha = Math.min(.62, .18 + f * .2);
			this.ctx.drawImage(o.sprite, sx - size / 2, sy - size / 2, size, size);
		}
	}

	makeSpark(rgb) {
		const cv = document.createElement('canvas'); cv.width = cv.height = 32;
		const g = /** @type {any} */ (cv.getContext('2d')), f = g.createRadialGradient(16, 16, 0, 16, 16, 16);
		f.addColorStop(0, 'rgba(255,252,245,.92)'); f.addColorStop(.12, `rgba(${rgb},.75)`); f.addColorStop(.38, `rgba(${rgb},.14)`); f.addColorStop(1, `rgba(${rgb},0)`);
		g.fillStyle = f; g.fillRect(0, 0, 32, 32);
		g.fillStyle = `rgba(${rgb},.32)`; g.fillRect(4, 15.6, 24, .8); g.fillRect(15.6, 4, .8, 24);
		return cv;
	}

	sparkle() {
		const r = .1 + Math.random() * .82;
		const pool = r < .32 ? this.sparksCore : r < .6 ? this.sparksMid : this.sparksOuter;
		const fade = Math.max(.26, 1 - r * .72);
		const coreDim = r < .22 ? .65 : 1;
		return this.star(r, pool[Math.floor(Math.random() * pool.length)], 2.6 + Math.random() ** 3 * 8, (.24 + Math.random() * .26) * fade * coreDim);
	}

	lump(gx, gy) {
		const a = Math.atan2(gy, gx), d = Math.min(1, Math.hypot(gx, gy) * 1.6);
		return 1 + d * (.07 * Math.sin(2 * a + .7) + .05 * Math.sin(3 * a + 2.1) + .045 * Math.sin(5 * a + .4) + .03 * Math.sin(11 * a + 4));
	}

	grain(cx, cy, u, tilt, ca, sa) {
		const hues = ['#4a2033', '#603045', '#141c4a', '#241440'];
		this.ctx.globalCompositeOperation = 'source-over';
		for (let n = 0; n < this.C.grainStreaks; n++) {
			const r = .3 + Math.sqrt(Math.random()) * .58, t0 = (n % 2) * Math.PI + this.gauss() * 1.9, w = r * 7;
			const outer = r > .64, red = !outer && (r < .42 || n % 4 < 2);
			this.ctx.fillStyle = outer ? (n % 2 ? '#6fa8dc' : '#4f86c4') : hues[r < .42 ? n % 2 : n % 4];
			for (let i = 0; i < this.C.grainDots; i++) {
				const t = t0 + i * .018 + this.gauss() * .02, rr = r + this.gauss() * .014;
				const ex = rr * Math.cos(t), ey = rr * .78 * Math.sin(t);
				const gx = ex * Math.cos(w) - ey * Math.sin(w), gy = (ex * Math.sin(w) + ey * Math.cos(w)) * tilt;
				const k = this.R * this.lump(gx, gy / tilt), d = (.7 + Math.random() * 1.7) * Math.max(u, .8) * (red ? 1.5 : 1);
				this.ctx.globalAlpha = (.12 + Math.random() * .22) * (red ? .65 : 1);
				this.ctx.fillRect(cx + (gx * ca - gy * sa) * k, cy + (gx * sa + gy * ca) * k, d, d);
			}
		}
		this.ctx.globalCompositeOperation = 'lighter';
	}

	place(s, time, cx, cy, u, tilt, ca, sa, alpha) {
		const t = s.t + time * s.speed, w = s.r * 7;
		const ex = s.r * Math.cos(t), ey = s.r * .78 * Math.sin(t);
		const gx = ex * Math.cos(w) - ey * Math.sin(w) + s.ox * 2, gy = (ex * Math.sin(w) + ey * Math.cos(w) + s.oy * 2) * tilt;
		const size = s.size * Math.max(u, .8) * 1.6;
		this.ctx.globalAlpha = alpha;
		const k = this.lump(gx, gy / tilt);
		this.ctx.drawImage(s.sprite, cx + (gx * ca - gy * sa) * this.R * k - size / 2, cy + (gx * sa + gy * ca) * this.R * k - size / 2, size, size);
	}

		specks(list, audioBoost, time) {
		audioBoost = audioBoost || 0;
		time = time || 0;
		const music = Math.min(1, Math.max(0, (Math.max(this.audioSmooth || 0, this.audioBass || 0, this.audioHigh || 0) - 0.02) * 2.0));
		for (const s of list) {
			const k = .003 + s.z * s.z * .045; // nearer stars shift further
			const sx = this.wrap(s.a * this.W - this.px * this.W * k, this.W), sy = this.wrap(s.b * this.H - this.py * this.H * k, this.H);
			const rnd = (this.sparkleRand && this.sparkleRand[s.spark]) || 0;
			const dice = (Math.sin(s.a * 4242.4 + s.b * 9876.5 + s.z * 13.7) + 1) / 2;
			const starLit = Math.max(0, Math.min(1, (this.audioHigh * 3.0) - dice * 0.5));
			const twinkle = .5 + .5 * Math.sin(time * (0.2 + rnd * 0.25 + music * (1.8 + rnd * 3.8)) + rnd * Math.PI * 2);
			const pulse = 1 + ((0.45 + twinkle * 0.55) - 1) * music;
			const r = s.r * (.75 + s.z * .6) * (1 + starLit * 1.1) * pulse;
			if (s.r > 1.4) {
				const baseHalo = .32;
				const musicHalo = .2 + starLit * (0.7 + 0.3 * twinkle) + twinkle * 0.45;
				this.ctx.globalAlpha = Math.min(1, baseHalo + (musicHalo - baseHalo) * music);
				this.ctx.drawImage(this.starWhite, sx - r * 5, sy - r * 5, r * 10, r * 10);
			}
			const baseAlpha = .42 + s.z * .28;
			const musicAlpha = .15 + s.z * .25 + twinkle * 0.65 + starLit * (0.5 + 0.5 * twinkle);
			this.ctx.globalAlpha = Math.min(1, baseAlpha + (musicAlpha - baseAlpha) * music);
			this.ctx.fillStyle = '#fff';
			this.ctx.fillRect(sx - r, sy - r, r * 1.8, r * 1.8);
		}
	}

	updateArmColors() {
		const mix = this.armColorMix || 0;
		const aura = this.auraColor;
		const blend = (baseStr) => {
			if (!aura || mix <= 0) return baseStr;
			const base = baseStr.split(',').map((n) => parseInt(n, 10));
			const r = Math.round(base[0] * (1 - mix) + aura.r * mix);
			const g = Math.round(base[1] * (1 - mix) + aura.g * mix);
			const b = Math.round(base[2] * (1 - mix) + aura.b * mix);
			return r + ',' + g + ',' + b;
		};
		const key = (aura && mix > 0) ? (blend('178,128,176') + '|' + blend('196,98,158') + '|' + blend('146,96,156')) : 'default';
		if (this._auraColorKey === key) return;
		this._auraColorKey = key;
		const repaint = (canvas, rgbStr) => {
			if (!canvas) return;
			const g = canvas.getContext('2d');
			g.clearRect(0, 0, canvas.width, canvas.height);
			const f = g.createRadialGradient(canvas.width/2, canvas.height/2, 0, canvas.width/2, canvas.height/2, canvas.width/2);
			f.addColorStop(0, 'rgba(' + rgbStr + ',1)');
			f.addColorStop(.3, 'rgba(' + rgbStr + ',.4)');
			f.addColorStop(1, 'rgba(' + rgbStr + ',0)');
			g.fillStyle = f; g.fillRect(0, 0, canvas.width, canvas.height);
		};
		repaint(this.armViolet, blend('178,128,176'));
		repaint(this.armMagenta, blend('196,98,158'));
		const solidViolet = this.solid.get(this.armViolet);
		repaint(solidViolet, blend('146,96,156'));
	}

	spawnClickStar(x, y) {
		if (!this.W || !this.H) return;
		this.frontStars.push({ a: x / this.W, b: y / this.H, z: 0.5, r: 0.5 + Math.random() * 1.5 });
	}

	layer(cv) { cv.width = this.W; cv.height = this.H; this.ctx = /** @type {any} */ (cv.getContext('2d')); }

	build() {
		const time = 0, u = this.R / 900, cx = this.W / 2, cy = this.H / 2, tilt = .33, ca = Math.cos(-.22), sa = Math.sin(-.22);
		this.layer(this.back);
		// deep natural blue space gradient
		const bg = this.ctx.createRadialGradient(this.W / 2, this.H / 2, 0, this.W / 2, this.H / 2, Math.hypot(this.W, this.H) / 2);
		bg.addColorStop(0, '#23509c'); bg.addColorStop(.5, '#102a5a'); bg.addColorStop(1, '#030816');
		this.ctx.fillStyle = bg; this.ctx.fillRect(0, 0, this.W, this.H);
		// soft blue nebula wisps in the background
		for (const [bx, by, br, al] of [[.12, .72, .38, .3], [.25, .85, .32, .25], [.82, .22, .3, .22], [.88, .55, .34, .24], [.52, .52, .55, .16], [.08, .35, .26, .18], [.68, .9, .26, .16], [.42, .12, .22, .14]]) {
			const r = br * Math.max(this.W, this.H), sp = this.ctx.createRadialGradient(bx * this.W, by * this.H, 0, bx * this.W, by * this.H, r);
			sp.addColorStop(0, `rgba(38,98,176,${al})`); sp.addColorStop(.6, `rgba(22,64,126,${al * .45})`); sp.addColorStop(1, 'rgba(12,34,76,0)');
			this.ctx.fillStyle = sp; this.ctx.fillRect(0, 0, this.W, this.H);
		}
		this.ctx.globalCompositeOperation = 'lighter';
		// background starfield
		for (const [a, b, m] of this.sky) {
			this.ctx.globalAlpha = .45 + m * .55;
			const k = .02 + m * .05;
			const sz = .8 + m * m * 1.8 * u;
			this.ctx.drawImage(m > .7 ? this.starBlue : this.starWhite, this.wrap(a * this.W - this.px * this.W * k, this.W), this.wrap(b * this.H - this.py * this.H * k, this.H), sz, sz);
		}
		// wide faint halo so the galaxy fades into the sky
		this.ctx.save(); this.ctx.translate(cx, cy); this.ctx.rotate(-.22); this.ctx.scale(1, .55); this.ctx.globalAlpha = 1;
		const halo = this.ctx.createRadialGradient(0, 0, 0, 0, 0, this.R * 1.35);
		halo.addColorStop(0, 'rgba(120,95,165,.2)'); halo.addColorStop(.45, 'rgba(65,100,175,.17)'); halo.addColorStop(1, 'rgba(30,60,120,0)');
		this.ctx.fillStyle = halo; this.ctx.fillRect(-this.R * 1.4, -this.R * 1.4, this.R * 2.8, this.R * 2.8); this.ctx.restore();
		this.layer(this.disc);
		// natural disc haze: softer yellow-cream core -> lavender mid -> soft blue rim
		this.ctx.save(); this.ctx.globalCompositeOperation = 'source-over'; this.ctx.globalAlpha = 1;
		this.ctx.translate(cx, cy); this.ctx.rotate(-.22); this.ctx.scale(1, tilt);
		const haze = this.ctx.createRadialGradient(0, 0, 0, 0, 0, this.R * .68);
		haze.addColorStop(0, 'rgba(242,208,148,.55)');
		haze.addColorStop(.26, 'rgba(212,162,136,.34)');
		haze.addColorStop(.52, 'rgba(148,108,156,.18)');
		haze.addColorStop(.78, 'rgba(68,118,188,.16)');
		haze.addColorStop(1, 'rgba(16,32,68,0)');
		this.ctx.fillStyle = haze; this.ctx.fillRect(-this.R, -this.R, this.R * 2, this.R * 2); this.ctx.restore();
		this.ctx.globalCompositeOperation = 'lighter';
		this.auraTintStars = [];
		for (const s of this.stars) {
			if (s.magenta) continue;
			if (s.auraTint) { this.auraTintStars.push(s); continue; }
			const a = s.r, b = s.r * (s.r < .12 ? .95 : .78), w = s.r * 7;
			const t = s.t + time * s.speed;
			const ex = a * Math.cos(t), ey = b * Math.sin(t);
			const gx = ex * Math.cos(w) - ey * Math.sin(w) + s.ox;
			const gy = (ex * Math.sin(w) + ey * Math.cos(w) + s.oy) * tilt;
			const size = s.size * u * 1.6;
			this.ctx.globalCompositeOperation = s.dust ? 'source-over' : 'lighter';
			this.ctx.globalAlpha = s.alpha;
			const k = this.lump(gx, gy / tilt);
			this.ctx.drawImage(s.sprite, cx + (gx * ca - gy * sa) * this.R * k - size / 2, cy + (gx * sa + gy * ca) * this.R * k - size / 2, size, size);
		}
		// light blue ring of glow around the outside
		this.ctx.save(); this.ctx.translate(cx, cy); this.ctx.rotate(-.22); this.ctx.scale(1, tilt); this.ctx.globalAlpha = 1;
		const ring = this.ctx.createRadialGradient(0, 0, this.R * .45, 0, 0, this.R * 1.05);
		ring.addColorStop(0, 'rgba(60,145,230,0)'); ring.addColorStop(.55, 'rgba(65,155,235,.11)'); ring.addColorStop(1, 'rgba(45,125,220,0)');
		this.ctx.fillStyle = ring; this.ctx.fillRect(-this.R * 1.1, -this.R * 1.1, this.R * 2.2, this.R * 2.2); this.ctx.restore();
		this.grain(cx, cy, u, tilt, ca, sa);
		for (const f of this.fixed) this.place(f, 0, cx, cy, u, tilt, ca, sa, f.alpha);

		// warm core drawn on its own layer so live tinted clouds can pass behind it
		this.layer(this.core);
		this.ctx.globalCompositeOperation = 'lighter';
		this.ctx.globalAlpha = 1;
		const g = this.ctx.createRadialGradient(cx, cy, 0, cx, cy, this.R * .3);
		g.addColorStop(0, 'rgba(248,224,174,.22)');
		g.addColorStop(.18, 'rgba(232,188,128,.11)');
		g.addColorStop(.45, 'rgba(182,126,124,.025)');
		g.addColorStop(1, 'rgba(110,92,140,0)');
		this.ctx.fillStyle = g; this.ctx.fillRect(cx - this.R, cy - this.R, this.R * 2, this.R * 2);
		// denser cloud in the centre, then streaks over it
		for (let i = 0; i < this.C.coreClouds; i++) {
			const size = (25 + Math.random() * 60) * u * 1.6, ox = this.gauss() * this.R * .2, oy = this.gauss() * this.R * .08;
			this.ctx.globalAlpha = .06;
			this.ctx.drawImage(i % 2 ? this.coreGold : this.corePeach, cx + ox * ca - oy * sa - size / 2, cy + ox * sa + oy * ca - size / 2, size, size);
		}
		this.ctx = this.main;
	}

	requestFrame() {
		if (this.still || this.paused || this._raf) return;
		this._raf = requestAnimationFrame((m) => {
			this._raf = null;
			this.draw(m);
		});
	}

	setPaused(paused) {
		const next = !!paused || !!this.still;
		this.paused = !!paused;
		if (next) {
			if (this._raf) { cancelAnimationFrame(this._raf); this._raf = null; }
			return;
		}
		// reset timing so we don't do a big catch-up jump after being hidden
		this.last = 0;
		this.sparkleRandLast = 0;
		this.requestFrame();
	}

	resize() {
		const dpr = Graphics2D.prototype.resize.call(this, innerWidth, innerHeight);
		this.W = innerWidth; this.H = innerHeight;
		this.R = Math.max(this.W, this.H) * .46;
		this.build();
		if (this.still) this.draw(0);
		return dpr;
	}

	/** Rolls one random sparkle value per step, spread evenly over a cycle to avoid deterministic bursts. */
	updateSparkle(ms) {
		if (!this.sparkleRand || !this.sparkleRand.length) return;
		if (!this.sparkleRandLast) { this.sparkleRandLast = ms || 0; return; }
		const step = (this.sparkleCycleMs || 2400) / this.sparkleRand.length;
		// ease current values toward their targets for smooth, non-deterministic twinkle
		for (let i = 0; i < this.sparkleRand.length; i++) {
			const v = this.sparkleRand[i];
			const t = this.sparkleRandTarget ? this.sparkleRandTarget[i] : v;
			this.sparkleRand[i] = v + (t - v) * 0.03;
		}
		const elapsed = ms - this.sparkleRandLast;
		if (elapsed < step) return;
		if (elapsed > this.sparkleCycleMs) { this.sparkleRandLast = ms; return; }
		while (ms - this.sparkleRandLast >= step) {
			if (this.sparkleRandTarget) this.sparkleRandTarget[this.sparkleRandIndex] = Math.random();
			this.sparkleRandIndex = (this.sparkleRandIndex + 1) % this.sparkleRand.length;
			this.sparkleRandLast += step;
		}
	}

	draw(ms) {
		if (this.paused || this.still) { this._raf = null; return; }
		try {
			this._drawFrame(ms);
		} catch (ex) {
			console.error('Galaxy wallpaper draw failed:', ex);
			if (!this.paused && !this.still) this.requestFrame();
		}
	}

	_drawFrame(ms) {
		// Smooth the audio level even on skipped frames so motion stays gentle.
		var audioTarget = 0;
		var bassTarget = 0;
		var highTarget = 0;
		if (this.audioData && this.audioData.frequencyBins && this.audioData.frequencyBins.length) {
			var bins = this.audioData.frequencyBins;
			var sum = 0;
			for (var i = 0; i < bins.length; i++) sum += bins[i];
			audioTarget = Math.min(1, ((sum / bins.length) / 255) * 2.2);
			var bassCount = Math.max(1, Math.floor(bins.length / 8));
			var bsum = 0;
			for (var bi = 0; bi < bassCount; bi++) bsum += bins[bi];
			bassTarget = Math.min(1, ((bsum / bassCount) / 255) * 2.4);
			var highStart = Math.floor(bins.length * 0.6);
			var highCount = Math.max(1, bins.length - highStart);
			var hsum = 0;
			for (var hi = highStart; hi < bins.length; hi++) hsum += bins[hi];
			highTarget = Math.min(1, ((hsum / highCount) / 255) * 3.5);
		}
				this.audioSmooth += (audioTarget - this.audioSmooth) * 0.18;
		this.audioBass += (bassTarget - this.audioBass) * 0.22;
		this.audioHigh += (highTarget - this.audioHigh) * 0.24;
		if (this.audioSmooth < 0) this.audioSmooth = 0;
		if (this.audioSmooth > 1) this.audioSmooth = 1;
		if (this.audioBass < 0) this.audioBass = 0;
		if (this.audioBass > 1) this.audioBass = 1;
		if (this.audioHigh < 0) this.audioHigh = 0;
		if (this.audioHigh > 1) this.audioHigh = 1;

		if (this.auraColor && typeof this.updateArmColors === 'function') this.updateArmColors();

		if (!this.still && !this.paused) this.requestFrame();
		if (ms && ms - this.last < 32) return; // about 30 frames a second
		this.last = ms;
		this.updateSparkle(ms);
		const time = ms / 1000, u = this.R / 900;
		this.px += (this.mx - this.px) * .12; this.py += (this.my - this.py) * .12;
		const cx = this.W / 2 + this.px * 12, cy = this.H / 2 + this.py * 12, tilt = .33, ca = Math.cos(-.22), sa = Math.sin(-.22);
		this.ctx.globalCompositeOperation = 'source-over'; this.ctx.globalAlpha = 1;
		this.ctx.drawImage(this.back, -this.W * .03 - this.px * this.W * .015, -this.H * .03 - this.py * this.H * .015, this.W * 1.06, this.H * 1.06);
		this.ctx.globalCompositeOperation = 'lighter';
		const audioBoost = this.audioSmooth;
		const bassBoost = this.audioBass;
		// pronounced audio-driven glow at the centre
		if (audioBoost > 0.01) {
			this.ctx.save();
			this.ctx.globalAlpha = audioBoost * 0.45 + bassBoost * 0.35;
			const ag = this.ctx.createRadialGradient(this.W / 2, this.H / 2, 0, this.W / 2, this.H / 2, Math.max(this.W, this.H) * 0.5);
			ag.addColorStop(0, 'rgba(255,255,255,0.95)');
			ag.addColorStop(0.4, 'rgba(180,220,255,0.6)');
			ag.addColorStop(1, 'rgba(120,180,255,0)');
			this.ctx.fillStyle = ag;
			this.ctx.fillRect(0, 0, this.W, this.H);
			this.ctx.restore();
		}
		// larger twinkling stars with a soft, natural halo
		this.bright.forEach((s, i) => {
			const a = s.a, b = s.b, m = s.m;
			const r = this.sparkleRand[s.spark] || 0;
			const dice = (Math.sin(a * 12345.67 + b * 8910.11 + m * 42) + 1) / 2;
			const starLit = Math.max(0, Math.min(1, (this.audioBass * 2.0) - dice * 0.6));
			const twinkle = .5 + .5 * Math.sin(time * (.22 + r * .85) + r * Math.PI * 2);
			const sizeBoost = 1 + starLit * 1.2 + twinkle * 0.18;
			const size = (8 + m * m * 20) * Math.max(u, .6) * sizeBoost;
			this.ctx.globalAlpha = Math.min(1, .5 + .22 * twinkle + starLit * 0.8);
			const sx = this.wrap(a * this.W - this.px * this.W * (.012 + m * .02), this.W), sy = this.wrap(b * this.H - this.py * this.H * (.012 + m * .02), this.H);
			this.ctx.drawImage(i % 12 === 0 ? this.starRed : i % 3 === 0 ? this.starBlue : this.starWhite, sx - size / 2, sy - size / 2, size, size);
			this.ctx.drawImage(this.starWhite, sx - size / 7, sy - size / 7, size / 3.5, size / 3.5);
		});
		this.specks(this.farStars, audioBoost, time);
		this.drawOrbiters(false, time, cx, cy, u);
		this.specks(this.nearStars, audioBoost, time);
		this.ctx.globalCompositeOperation = 'source-over'; this.ctx.globalAlpha = 1;
		// a gentle shift and a very slight tip with the mouse, no spinning
		const discScale = 1 + bassBoost * 0.06 + audioBoost * 0.03;
		this.ctx.save();
		this.ctx.translate(cx, cy); this.ctx.rotate(-.22); this.ctx.scale(discScale, discScale * (1 + this.py * .06));
		this.ctx.rotate(.22); this.ctx.translate(-this.W / 2, -this.H / 2);
		this.ctx.drawImage(this.disc, 0, 0);
		this.ctx.restore();
		// magenta/violet star-forming regions and clouds, drawn live so their colour can follow the music
		{
			this.ctx.save();
			this.ctx.translate(cx, cy); this.ctx.rotate(-.22); this.ctx.scale(discScale, discScale * (1 + this.py * .06));
			this.ctx.rotate(.22); this.ctx.translate(-this.W / 2, -this.H / 2);
			this.ctx.globalCompositeOperation = 'lighter';
			for (const s of this.magentaStars) {
				const a = s.r, b = s.r * (s.r < .12 ? .95 : .78), w = s.r * 7;
				const t = s.t + time * s.speed;
				const ex = a * Math.cos(t), ey = b * Math.sin(t);
				const gx = ex * Math.cos(w) - ey * Math.sin(w) + s.ox;
				const gy = (ex * Math.sin(w) + ey * Math.cos(w) + s.oy) * tilt;
				const size = s.size * u * 1.6;
				this.ctx.globalAlpha = s.alpha;
				const k = this.lump(gx, gy / tilt);
				this.ctx.drawImage(s.sprite, cx + (gx * ca - gy * sa) * this.R * k - size / 2, cy + (gx * sa + gy * ca) * this.R * k - size / 2, size, size);
			}
			if (this.auraTintStars) {
				for (const s of this.auraTintStars) {
					const a = s.r, b = s.r * (s.r < .12 ? .95 : .78), w = s.r * 7;
					const t = s.t + time * s.speed;
					const ex = a * Math.cos(t), ey = b * Math.sin(t);
					const gx = ex * Math.cos(w) - ey * Math.sin(w) + s.ox;
					const gy = (ex * Math.sin(w) + ey * Math.cos(w) + s.oy) * tilt;
					const size = s.size * u * 1.6;
					this.ctx.globalCompositeOperation = s.dust ? 'source-over' : 'lighter';
					this.ctx.globalAlpha = s.alpha;
					const k = this.lump(gx, gy / tilt);
					this.ctx.drawImage(s.sprite, cx + (gx * ca - gy * sa) * this.R * k - size / 2, cy + (gx * sa + gy * ca) * this.R * k - size / 2, size, size);
				}
			}
			this.ctx.restore();
		}
		// keep the warm core in front of the live tinted ring
		this.ctx.save();
		this.ctx.translate(cx, cy); this.ctx.rotate(-.22); this.ctx.scale(discScale, discScale * (1 + this.py * .06));
		this.ctx.rotate(.22); this.ctx.translate(-this.W / 2, -this.H / 2);
		this.ctx.globalCompositeOperation = 'lighter';
		this.ctx.globalAlpha = 1;
		this.ctx.drawImage(this.core, 0, 0);
		this.ctx.restore();
		{
			const cx = this.W / 2, cy = this.H / 2;
			this.ctx.globalCompositeOperation = 'lighter';
			this.movers.forEach((s, i) => this.place(s, time, cx, cy, u, tilt, ca, sa, Math.min(1, s.alpha * (.75 + .15 * Math.sin(time * .7 + i) + audioBoost * 0.85 + bassBoost * 0.4))));
			this.glints.forEach((s, i) => this.place(s, time, cx, cy, u, tilt, ca, sa, Math.min(1, s.alpha * (.65 + .35 * Math.sin(time * (.8 + i % 5 * .25) + i) + audioBoost * 0.9 + bassBoost * 0.5))));

		}
		this.drawOrbiters(true, time, cx, cy, u);
		this.specks(this.frontStars, audioBoost, time);
		this.ctx.globalCompositeOperation = 'source-over'; this.ctx.globalAlpha = 1;
		this.ctx.drawImage(this.shade, 0, 0, this.W, this.H);
	}
}

const wallpaperAPI = {
	_listeners: {},
	on(type, cb) { (this._listeners[type] = this._listeners[type] || []).push(cb); },
	_emit(type, payload) { (this._listeners[type] || []).forEach((cb) => { try { cb(payload); } catch (ex) { console.error('Galaxy wallpaper event listener failed:', ex); } }); }
};
if (typeof LVMessenger !== 'undefined') {
	LVMessenger.receive((type, data) => {
		if (type === 'wallpaper-event' && data && data.event) wallpaperAPI._emit(data.event, data.payload);
	});
}

wallpaperAPI.on('visibility', (payload) => {
	if (!galaxy) return;
	// payload.active === true means this desktop/wallpaper is the visible one
	if (payload && typeof payload.active === 'boolean') {
		galaxy._awaitingVisibility = false;
		galaxy._hiddenByDesktop = !payload.active;
		galaxy._syncPause();
	}
});
let galaxy;
var galaxyOs = null;
function startGalaxy() {
	try {
		galaxy = new Galaxy();
		if (typeof window !== 'undefined') window.galaxy = galaxy;
	} catch (ex) {
		console.error('Galaxy wallpaper failed to start:', ex);
	}
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startGalaxy);
else startGalaxy();

// Best-effort OS integration: only available when this wallpaper runs inside VulpOS.
// Outside of that context these calls simply fail and the wallpaper keeps working.
try {
	if (typeof Loader !== 'undefined' && typeof Loader.onVulpOS === 'function') {
		Loader.onVulpOS(function (os) {
			if (!os) return;
			galaxyOs = os;
			try {
				if (typeof os.registerAudioVisualizer === 'function') {
					os.registerAudioVisualizer(function (data) {
						try {
							if (galaxy) {
								galaxy.audioData = data;
								if (data && data.color) {
									galaxy.auraColor = data.color;
									if (!galaxy.paused) galaxy.updateArmColors();
								}
							}
						} catch (ex) { console.error('Galaxy wallpaper audio visualizer failed:', ex); }
					});
				} else if (typeof os.onAudioVisualizerData === 'function') {
					os.onAudioVisualizerData(function (data) {
						try {
							if (galaxy) {
								galaxy.audioData = data;
								if (data && data.color) {
									galaxy.auraColor = data.color;
									if (!galaxy.paused) galaxy.updateArmColors();
								}
							}
						} catch (ex) { console.error('Galaxy wallpaper audio visualizer failed:', ex); }
					});
				}
			} catch (ex) {
				console.error('Galaxy wallpaper OS integration failed:', ex);
			}
		});
	}
} catch (ex) {
	console.error('Galaxy wallpaper OS integration failed:', ex);
}
// galaxy