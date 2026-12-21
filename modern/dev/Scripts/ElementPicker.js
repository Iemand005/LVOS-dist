
/**
 * @param {{onSelect: (el: Element)=>void, onMove?: (this: ElementPicker, el: HTMLElement) => boolean}} options
 */
class ElementPicker {
    constructor(options) {
        this.active = false;
        this.onSelect = options.onSelect || (el => {
            console.log('Selected:', el);
        });
        this.statusEl = null;

        /** @type {HTMLElement | null} */
        this.hovered = null;
        this.prevOutline = '';

        const self = this;
     
        /** @param {Event} e */
        this.onMove = function(e) {
            const el = e.target;
            if (!(el instanceof HTMLElement)) return;
            if (options.onMove && options.onMove.call(self, el)) return;
            this.highlight(el);
        };

        this.boundMove = this.onMove.bind(this);
        this.boundClick = this.onClick.bind(this);
        this.boundKey = this.onKey.bind(this);
    }

    register() {
        const self = this;
        document.addEventListener('keydown', e => {
            if (e.shiftKey && e.key.toLowerCase() === 's') {
                e.preventDefault();
                self.active ? self.stop() : self.start();
            }
        });
    }

    start() {
        this.active = true;
        document.body.style.cursor = 'crosshair';

        document.addEventListener('mousemove', this.boundMove, true);
        document.addEventListener('click', this.boundClick, true);
        document.addEventListener('keydown', this.boundKey, true);

        this.status('Pick mode: click an element (Esc to cancel)');
        document.body.classList.add("picking");
    }

    stop() {
        this.active = false;
        document.body.style.cursor = '';

        document.removeEventListener('mousemove', this.boundMove, true);
        document.removeEventListener('click', this.boundClick, true);
        document.removeEventListener('keydown', this.boundKey, true);

        this.status('');
        document.body.classList.remove("picking");
    }

    highlight(/** @type {HTMLElement} */ el) {
        if (el === this.hovered) return;
        this.unhighlight();
        this.hovered = el;
        this.prevOutline = el.style.outline;
        el.style.outline = '3px solid #2f81f7';
    }

    /** @param {boolean} [skipRemove] */
    unhighlight(skipRemove) {
        if (!this.hovered) return;
        this.hovered.style.outline = this.prevOutline;
        if (skipRemove) return;
        this.hovered = null;
        this.prevOutline = '';
    }

    /** @param {MouseEvent} e */
    onClick(e) {
        if (!e.isTrusted) return;
        e.preventDefault();
        e.stopPropagation();
        this.stop();
        this.unhighlight(true);
        if (this.hovered) this.onSelect(this.hovered);
        this.unhighlight();
    }

    /** @param {KeyboardEvent} e */
    onKey(e) {
        if (e.key === 'Escape') this.stop();
    }

    status(msg) {
        if (!this.statusEl) {
            this.statusEl = document.createElement('div');
            Object.assign(this.statusEl.style, {
                position: 'fixed', bottom: '12px', right: '12px',
                background: '#222', color: '#fff', padding: '6px 12px',
                borderRadius: '6px', font: '13px system-ui, sans-serif',
                zIndex: 2147483647, display: 'none'
            });
            document.body.appendChild(this.statusEl);
        }
        this.statusEl.textContent = msg;
        this.statusEl.style.display = msg ? 'block' : 'none';
    }
}
