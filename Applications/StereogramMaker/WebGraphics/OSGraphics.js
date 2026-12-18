// Publishes the shared graphics constructors on the OS object. This is the
// bridge between the deferred WebGraphics bundle and app-facing `os.graphics`.

(function () {
	var api = window.os && window.os.graphics;
	if (!api) return;

	api.GraphicsBase = GraphicsBase;
	api.Graphics = GraphicsBase;
	api.Graphics2D = Graphics2D;
	api.Graphics3D = Graphics3D;
	api._resolve();
})();
