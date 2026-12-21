(() => {
	/** @type {IWebBrowser2} */
	const wb = /** @type {any} */ (document.getElementById("wb"));

	window.onload = () => {
		wb.RegisterAsDropTarget = true;

		wb.Navigate(`${location.href.replace(/[^\/\\]+$/, "")}index.html`);

		wb.attachEvent('onbeforenavigate2', (pDisp, URL, Flags, TargetFrameName, PostData, Headers, Cancel) => {
			if (!URL.includes("index.html")) {
				wb.Document.parentWindow.handleDroppedFilePath(URL);
				if (Cancel != null) Cancel.value = true;
			}
		});
	};
})();
