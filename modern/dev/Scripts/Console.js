
var bindConsole = false; // TODO: Before you turn back on console please look ingo requestAnimationFrame or requestIdleCallback because this causes intense slowdown of mouse event handles and everythng that logs is really really slow. put it in arrays and batch rpocess later async!!

/** @typedef {"input" | "return" | "log" | "warn" | "error"} ConsoleOutputType */
/**
 * @typedef ConsoleOutput
 * @prop {ConsoleOutputType} type
 * @prop {any[]} data
 */

var ConsoleOutType = {
	Input: -1,
	Return: 0,
	Log: 1,
	Warn: 2,
	Error: 3
};

class ConsoleInterceptor {
    constructor() {
        /** @type {ConsoleOutput[]} */
        this.results = [];
        /** @type {HTMLElement | null} */
        this.stdout = null;
        /** @type {HTMLInputElement | null} */
        this.stdin = null;
    }

    intercept() {
        if (!this.stdout) return;
        try {
        if (this.stdout.firstChild) this.stdout.removeChild(this.stdout.firstChild);
        var html = this.getHTML();
        this.stdout.appendChild(html);
        this.stdout.scrollTop = this.stdout.scrollHeight;
        } catch(ex){ alert(ex); }
    }

    init() {
        var self = this;
        //windowManager && windowManager.windows && windowManager.windows["console"] &&windowManager.windows["console"].originalBody ||
        var consoleForm =  document.getElementById("console").getElementsByTagName("form")[0]; //consoleElement.getElementsByTagName("form")[0];
        this.stdout = consoleForm.stdout || consoleForm.getElementsByTagName("output")[0] || document.getElementById("stdout");
        this.stdin = consoleForm.stdin ||consoleForm.getElementsByTagName("INPUT")[0] || consoleForm.getElementById("stdin");

        var interceptConsole = () => { self.intercept(); };


        consoleForm.addEventListener("submit", function(event) {
            event.preventDefault();
            try {

                var input = (event.target.input || this.stdin).value;

                self.results.push({
                    type: ConsoleOutType.Input,
                    data: [input]
                });
                self.results.push({
                    type: ConsoleOutType.Log,
                    data: [eval(input)]
                });
            } catch (exception) {
                alert(exception);
                self.results.push({ type: ConsoleOutType.Error, data: [exception] });
            }
            interceptConsole();
        }, false);
    }

    bindage() {

        var self = this;

        // We gaan hier de console calls opvangen door de functie te binden aan een nieuwe en de originele te vervangen met een aangepaste.
        if (bindConsole && console && console.log) {
            console.standardLog = console.log.bind(console);
            console.logs = [];
            console.log = function(...args) {
                console.standardLog(...args); // Here we call the original log so everything is visible in the browser console too. Only the line number is different.
                self.results.push({ type: ConsoleOutType.Log, data: args });
                self.intercept();
            };

            console.standardWarning = console.error.bind(console);
            console.warnings = [];
            console.warn = function(...args) {
                console.standardWarning(...args);
                self.results.push({ type: ConsoleOutType.Warn, data: args });
                self.intercept();
            };

            console.standardError = console.error.bind(console);
            console.errors = [];
            console.error = function(...args) {
                console.standardError(...args);
                self.results.push({ type: ConsoleOutType.Error, data: args });
                self.intercept();
            };
        }
    }

    getHTML() {
        var output = document.createElement("table");

        for (var i = 0; i < this.results.length; i++) {

            var result = this.results[i];

            var tableRow = document.createElement("tr");
            var tableData = document.createElement("td");

            for (var j = 0; j < result.data.length; j++) {

                var data = result.data[j];
                var span = document.createElement("span");
                // span.style.background = "blue";

                if (result.type === ConsoleOutType.Input) {
                    span.style.color = "black";
                    span.appendChild(document.createTextNode(data));

                    tableData.appendChild(document.createTextNode("← "));
                    tableData.appendChild(span);

                } else if (result.type === ConsoleOutType.Log) {
                    span.style.color = "gray";
                    span.appendChild(document.createTextNode(data));

                    tableData.appendChild(document.createTextNode("→ "));
                    tableData.appendChild(span);

                } else if (result.type === ConsoleOutType.Warn) {
                    span.style.color = "yellow";
                    span.appendChild(document.createTextNode(`⚠ ${data}`));
                    tableData.appendChild(span);

                } else if (result.type === ConsoleOutType.Error) {
                    span.style.color = "red";
                    span.appendChild(document.createTextNode(`⚠ ${data}`));
                    tableData.appendChild(span);

                } else {
                    tableData.appendChild(document.createTextNode(`${data}\t`));
                }
            }

            tableRow.appendChild(tableData);
            output.appendChild(tableRow);
        }

        return output;
    }
}

var interceptor = new ConsoleInterceptor();
interceptor.bindage();

window.addEventListener("load", () => {
  	if (bindConsole) interceptor.init();
}, false);
