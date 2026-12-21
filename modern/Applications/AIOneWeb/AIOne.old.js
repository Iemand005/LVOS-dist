
/** @param {string} [baseUrl] */
class AIOne {
    constructor(baseUrl) {
        this.baseUrl = baseUrl || "https://api.groq.com/openai/v1";
        this.apiKey = "";
    }

    /** @param {(models:string[])=>void} callback */
    getModels(callback) {
        if (!this.apiKey) throw new Error("API Key not defined");

        fetch(`${this.baseUrl}/models`, {
            method: "GET",
            headers: {
                "Authorization": `Bearer ${this.apiKey}`,
                "Content-Type": "application/json"
            }
        }).then(response => response.json()).then(result => {
            const models = result.data;
            console.log(models);
            callback(models);
        });
    }

    /** 
     * @param {string} model 
     * @param {any[]} messages 
     * @param {(token:string)=>void} onTokenCallback 
     * @param {()=>void} onDoneCallback 
     */
    streamCompletion(model, messages, onTokenCallback, onDoneCallback) {
        if (!this.apiKey) throw new Error("API Key not defined");

        const bodyData = {
            "model": model,
            "messages": messages,
            "stream": true
        };

        fetch(`${this.baseUrl}/chat/completions`, {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${this.apiKey}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify(bodyData)
        }).then(response => {
            if (!response.body) throw new Error("Streaming not supported by browser response");
            
            const reader = response.body.getReader();
            const decoder = new TextDecoder("utf-8");
            let buffer = "";

            /** @param {{done:boolean, value?:Uint8Array}} chunkResult @returns {Promise<void>|void} */
            function processChunk(chunkResult) {
                if (chunkResult.done) {
                    if (onDoneCallback) onDoneCallback();
                    return;
                }

                buffer += decoder.decode(chunkResult.value, { stream: true });
                const lines = buffer.split("\n");
                
                buffer = lines.pop() || "";

                for (let i = 0; i < lines.length; i++) {
                    const line = lines[i].replace(/^\s+|\s+$/g, "");
                    if (line === "") continue;
                    if (line === "data: [DONE]") {
                        if (onDoneCallback) onDoneCallback();
                        return;
                    }

                    if (line.indexOf("data: ") === 0) {
                        const jsonStr = line.substring(6);
                        try {
                            const parsed = JSON.parse(jsonStr);
                            const delta = parsed.choices[0].delta;
                            if (delta && delta.content) {
                                onTokenCallback(delta.content);
                            }
                        } catch (e) {
                            // Sla corrupte of onvolledige regels over
                        }
                    }
                }

                return reader.read().then(processChunk);
            }

            return reader.read().then(processChunk);
        })["catch"](err => {
            console.error("Stream error:", err);
        });
    }
}

const aiOne = new AIOne("https://openrouter.ai/api/v1");

function initAIOne() {
	const apiForm = document.getElementById("api-form");
	const apiKeyInput = document.getElementById("api-key-input");
	const inputForm = document.getElementById("message-form");
	const messageInput = document.getElementById("message-input");
	const modelInput = document.getElementById("model-input");
	const outputDiv = document.getElementById("message-list");
	let selectedModel = "llama-3.3-70b-versatile";
	const modelSelect = modelInput instanceof HTMLSelectElement ? modelInput : null;

	if (!(inputForm instanceof HTMLFormElement)) return;
	if (!(apiForm instanceof HTMLFormElement)) return;

	if (modelSelect) {
		const currentModelSelect = modelSelect;
		currentModelSelect.onchange = () => {
			selectedModel = currentModelSelect.value;
		};
	}

	apiForm.onsubmit = ev => {
		ev.preventDefault();

		console.log("Sending model request...");
		if (apiKeyInput instanceof HTMLInputElement) {
			aiOne.apiKey = apiKeyInput.value.trim();
		}
		aiOne.getModels(models => {
			console.log("Received models list!!", models);
			if (modelSelect) {
                modelSelect.innerHTML = "";

                for (const model of models) {
                    const option = document.createElement("option");
                    const modelId = model && typeof model === "object" && "id" in model ? String(model["id"]) : String(model);
                    option.value = modelId;
                    option.textContent = modelId;
                    modelSelect.appendChild(option);
                }

                if (models.length > 0) {
					const firstModel = models[0];
					const firstModelId = firstModel && typeof firstModel === "object" && "id" in firstModel ? String(firstModel["id"]) : String(firstModel);
					selectedModel = modelSelect.value || firstModelId;
				}
            }
		});
	};

	inputForm.onsubmit = ev => {
		ev.preventDefault();
		if (!(messageInput instanceof HTMLInputElement)) return;
		if (!(outputDiv)) return;

		const messageItem = document.createElement("li");
		outputDiv.appendChild(messageItem);

		console.log("Sending message...");

		const prompt = messageInput.value;
		const messages = [
			{ "role": "user", "content": prompt }
		];

		aiOne.streamCompletion(
			selectedModel,
			messages,
			token => {
				if (messageItem) {
					messageItem.innerHTML += token;
				}
			},
			() => {
				console.log("Stream completely finished!");
			}
		);
	};
}

window.addEventListener("load", initAIOne, false);