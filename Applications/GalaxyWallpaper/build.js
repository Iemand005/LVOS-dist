const fs = require('fs');
const path = require('path');

const root = __dirname;
const htmlPath = path.join(root, 'index.html');
const outDir = path.join(root, 'docs');
const outPath = path.join(outDir, 'index.html');

const html = fs.readFileSync(htmlPath, 'utf8');

// Remove all external (deferred) script references; they get inlined below.
let out = html.replace(/<script\s+src="[^"]+"\s+defer\s*><\/script>\s*\n?/g, '');

const scripts = [
	'VulpAPI/VulpAPI.js',
	'WebGraphics/Graphics.js',
	'WebGraphics/Graphics2D.js',
	'galaxy.js',
];

let inlined = '';
for (const rel of scripts) {
	const js = fs.readFileSync(path.join(root, rel), 'utf8');
	inlined += `<script>\n${js}\n</script>\n`;
}
out = out.replace('</body>', inlined + '</body>');

if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(outPath, out);
console.log('Built', outPath);