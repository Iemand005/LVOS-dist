/** @param {HTMLInputElement} output */
class Calculator {
    constructor(output) {
        this.expression = "";
        this.output = output;
    }

    updateDisplay() {
        this.output.value = this.expression || "0";
    }

    calculate() {
        const safeExpr = this.expression.replace(/[^0-9+\-*/.]/g, "");

        if (!safeExpr) {
            this.expression = "0";
            this.updateDisplay();
            return;
        }

        try {
            this.expression = String(eval(safeExpr));
        } catch (e) {
            this.expression = "Error";
        }

        this.updateDisplay();
    }

    clearAll() {
        this.expression = "";
        this.updateDisplay();
    }

    /** @param {string} value */
    press(value) {
        if (value === "=")
           return this.calculate();

        if (value === "C")
            return this.clearAll();

        if (this.expression === "Error")
            this.expression = "";

        this.expression += value;
        this.updateDisplay();
    }
}

/** @type {Calculator | null} */
let calculator = null;

/**
 * @param {HTMLElement | null} element
 * @returns {element is HTMLInputElement}
 */
function hasValueProperty(element) {
    return !!element && "value" in element;
}

function load() {
    const output = document.getElementById("display");
    const cells = document.getElementsByTagName("button");

    if (!hasValueProperty(output)) return;
    calculator = new Calculator(output);

    for (let i = 0; i < cells.length; i++) {
        cells[i].onclick = function () {
            if (!calculator) return;
            calculator.press(this.textContent || this.innerText);
        };
    }

    calculator.updateDisplay();
}

window.addEventListener("load", load, false);

// LVMessenger.registerThemeChangeHandler();