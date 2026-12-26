Loader.onVulpOS(() => {
	window.addEventListener('message', function (e) {
		var d = e.data;
		if (!d || d.type !== 'os-event' || !d.name) return;
		var ev;
		try {
			if (d.name === 'mousemove' || d.name === 'click' || d.name === 'mousedown' || d.name === 'mouseup')
				ev = new MouseEvent(d.name, { bubbles: true, clientX: d.detail && d.detail.clientX || 0, clientY: d.detail && d.detail.clientY || 0, button: d.detail && d.detail.button || 0, buttons: d.detail && d.detail.buttons || 0 });
			else
				ev = new CustomEvent(d.name, { detail: d.detail });
		} catch (ex) {
			ev = document.createEvent('Event');
			ev.initEvent(d.name, true, false);
			if (d.detail) for (var k in d.detail) { try { ev[k] = d.detail[k]; } catch (e2) { } }
		}
		window.dispatchEvent(ev);
	});

	window.addEventListener('mousemove', function (e) {
		if (typeof window.fluidPointerMove === 'function')
			window.fluidPointerMove({ clientX: e.clientX, clientY: e.clientY, buttons: e.buttons });
	});
	window.addEventListener('click', function (e) {
		if (typeof window.fluidPointerDown === 'function')
			window.fluidPointerDown({ clientX: e.clientX, clientY: e.clientY });
	});
});
