
import { Agent, fetch as ollamaFetch } from "undici";

const OLLAMA_URL =
    process.env.OLLAMA_URL || "http://127.0.0.1:11434";

const OLLAMA_MODEL =
    process.env.OLLAMA_MODEL || "qwen2.5:3b";

const REQUEST_TIMEOUT_MS = 20 * 60 * 1000;

const ollamaDispatcher = new Agent({
    connectTimeout: 30000,
    headersTimeout: 15 * 60 * 1000,
    bodyTimeout: 0,
    connections: 1,
    pipelining: 1
});

export async function generateWithOllama(prompt) {
    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
        throw new Error("Ollama received an empty prompt.");
    }

    const controller = new AbortController();
    const startedAt = Date.now();

    let timeout;
    let responseStarted = false;

    try {
        console.log("\n========== OLLAMA REQUEST ==========");
        console.log("URL:", OLLAMA_URL);
        console.log("Model:", OLLAMA_MODEL);
        console.log("Prompt length:", prompt.length);
        console.log("Maximum output tokens:", 2800);
        console.log("Streaming:", true);
        console.log("====================================\n");

        timeout = setTimeout(() => {
            controller.abort();
        }, REQUEST_TIMEOUT_MS);

        const response = await ollamaFetch(
            `${OLLAMA_URL}/api/chat`,
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                dispatcher: ollamaDispatcher,
                signal: controller.signal,

                body: JSON.stringify({
                    model: OLLAMA_MODEL,

                    messages: [
                        {
                            role: "user",
                            content: prompt
                        }
                    ],

                    stream: true,
                    format: "json",

                    options: {
                        temperature: 0.1,
                        num_ctx: 8192,
                        num_predict: 2800
                    },

                    keep_alive: "10m"
                })
            }
        );

        responseStarted = true;

        console.log(
            "Ollama HTTP response received in",
            ((Date.now() - startedAt) / 1000).toFixed(1),
            "seconds."
        );

        if (!response.ok) {
            const errorText = await response.text();

            throw new Error(
                `Ollama request failed (${response.status}): ${errorText}`
            );
        }

        if (!response.body) {
            throw new Error("Ollama returned an empty response stream.");
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();

        let buffer = "";
        let generatedContent = "";
        let generatedCharacters = 0;
        let chunkCount = 0;
        let generationFinished = false;
        let finishReason = null;

        const processLine = (line) => {
            const trimmedLine = line.trim();

            if (!trimmedLine) {
                return;
            }

            let data;

            try {
                data = JSON.parse(trimmedLine);
            } catch {
                throw new Error(
                    "Ollama returned an invalid streaming data chunk."
                );
            }

            if (data.error) {
                throw new Error(
                    `Ollama generation error: ${data.error}`
                );
            }

            const content = data.message?.content;

            if (typeof content === "string" && content.length > 0) {
                generatedContent += content;
                generatedCharacters += content.length;
                chunkCount++;

                if (chunkCount === 1) {
                    console.log(
                        "First AI output received after",
                        ((Date.now() - startedAt) / 1000).toFixed(1),
                        "seconds."
                    );
                }

                if (chunkCount % 50 === 0) {
                    console.log(
                        `Ollama generating... ${generatedCharacters} characters received.`
                    );
                }
            }

            if (data.done === true) {
                generationFinished = true;
                finishReason = data.done_reason || "unknown";

                console.log("\n========== OLLAMA GENERATION COMPLETE ==========");
                console.log("Generated characters:", generatedCharacters);
                console.log("Finish reason:", finishReason);
                console.log(
                    "Generation duration:",
                    ((Date.now() - startedAt) / 1000).toFixed(1),
                    "seconds"
                );
                console.log("================================================\n");
            }
        };

        try {
            while (true) {
                const { value, done } = await reader.read();

                if (done) {
                    break;
                }

                buffer += decoder.decode(value, {
                    stream: true
                });

                const lines = buffer.split("\n");
                buffer = lines.pop() || "";

                for (const line of lines) {
                    processLine(line);
                }
            }

            buffer += decoder.decode();

            if (buffer.trim()) {
                processLine(buffer);
            }
        } finally {
            reader.releaseLock();
        }

        if (!generationFinished) {
            throw new Error(
                "Ollama closed the response stream before completing generation."
            );
        }

        if (!generatedContent.trim()) {
            throw new Error(
                "Ollama completed generation but returned empty content."
            );
        }

        // Detect output-token exhaustion before attempting JSON parsing.
        if (finishReason === "length") {
            throw new Error(
                `Ollama reached its output token limit. Generated ${generatedCharacters} characters. Increase num_predict or reduce the requested response length.`
            );
        }

        let parsed;

        try {
            parsed = JSON.parse(generatedContent);
        } catch (error) {
            console.error("Ollama JSON parsing failed:", {
                message: error.message,
                finishReason,
                generatedCharacters,
                responseEnding: generatedContent.slice(-500)
            });

            throw new Error(
                `Ollama completed generation but returned invalid JSON (finish reason: ${finishReason}). The response may be incomplete or malformed.`
            );
        }

        if (
            !parsed ||
            typeof parsed !== "object" ||
            Array.isArray(parsed)
        ) {
            throw new Error(
                "Ollama returned an invalid JSON object."
            );
        }

        console.log("Ollama JSON validation successful.");

        return parsed;

    } catch (error) {
        console.error("Ollama request failed:", {
            name: error.name,
            message: error.message,
            code: error.cause?.code,
            cause: error.cause?.message,
            responseStarted
        });

        if (error.name === "AbortError") {
            throw new Error(
                "Ollama generation exceeded the 20-minute request limit. Check model performance and system resources."
            );
        }

        if (error.cause?.code === "UND_ERR_HEADERS_TIMEOUT") {
            throw new Error(
                "Ollama did not return response headers in time. Check whether the model is responding."
            );
        }

        if (
            error.message?.includes("fetch failed") ||
            error.cause?.code === "ECONNREFUSED"
        ) {
            throw new Error(
                `Cannot connect to Ollama at ${OLLAMA_URL}. Make sure Ollama is running and the model is installed.`
            );
        }

        throw error;

    } finally {
        if (timeout) {
            clearTimeout(timeout);
        }
    }
}
