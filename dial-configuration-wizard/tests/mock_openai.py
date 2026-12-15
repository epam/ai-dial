# A stand-in for the OpenAI API, for tests/integration.mjs. Every answer names the model it was
# asked for, so a test can see which model handled a request: "MOCK[gpt-6-luna] <last user message>".
# Chat completions and the Responses API (streamed or not) and embeddings; nothing leaves the Docker
# network. Each answer's id tells the API that gave it: "chatcmpl-mock" or "resp_mock".
import json
import sys
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


def text_of(content):
    if isinstance(content, str):
        return content
    parts = []
    for part in content or []:
        if part.get("type") == "text":
            parts.append(part.get("text", ""))
        elif part.get("type") == "image_url":
            parts.append("[image]")
    return " ".join(parts)


def has_image(messages):
    return any(
        isinstance(m.get("content"), list) and any(p.get("type") == "image_url" for p in m["content"])
        for m in messages
    )


def last_user_input(items):
    """The last user message of a Responses API request, and whether any user message has a picture."""
    if isinstance(items, str):
        return items, False
    last, image = "", False
    for item in items or []:
        if item.get("role") != "user":
            continue
        content = item.get("content")
        if isinstance(content, str):
            last = content
            continue
        parts = []
        for part in content or []:
            if part.get("type") in ("input_text", "text"):
                parts.append(part.get("text", ""))
            elif part.get("type") == "input_image":
                parts.append("[image]")
                image = True
        last = " ".join(parts)
    return last, image


def response_object(model, created, reply, status="completed"):
    return {
        "id": "resp_mock", "object": "response", "created_at": created, "model": model, "status": status,
        "incomplete_details": None, "error": None,
        "output": [] if status != "completed" else [{
            "type": "message", "id": "msg_mock", "role": "assistant", "status": "completed",
            "content": [{"type": "output_text", "text": reply, "annotations": []}],
        }],
        "usage": None if status != "completed" else {
            "input_tokens": 1, "output_tokens": 1, "total_tokens": 2,
            "input_tokens_details": {"cached_tokens": 0, "cache_write_tokens": 0},
            "output_tokens_details": {"reasoning_tokens": 0},
        },
    }


def log(text):
    sys.stderr.write(text + "\n")
    sys.stderr.flush()


class Handler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass

    def send_json(self, status, payload):
        data = json.dumps(payload).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        log("GET " + self.path)
        self.send_json(200, {"object": "list", "data": []})

    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers.get("Content-Length") or 0)) or b"{}")
        model = body.get("model", "?")
        log("POST %s model=%s stream=%s" % (self.path, model, body.get("stream")))
        created = int(time.time())
        if self.path.endswith("/embeddings"):
            inputs = body.get("input")
            inputs = inputs if isinstance(inputs, list) else [inputs]
            data = [{"object": "embedding", "index": i, "embedding": [0.1 * (i + 1)] * 8} for i, _ in enumerate(inputs)]
            return self.send_json(200, {"object": "list", "model": model, "data": data,
                                        "usage": {"prompt_tokens": 1, "total_tokens": 1}})
        if self.path.endswith("/responses"):
            return self.answer_responses(body, model, created)
        if not self.path.endswith("/chat/completions"):
            return self.send_json(404, {"error": {"message": "mock: no such path " + self.path}})
        messages = body.get("messages", [])
        last = ""
        for message in messages:
            if message.get("role") == "user":
                last = text_of(message.get("content"))
        reply = "MOCK[%s]%s %s" % (model, " (saw image)" if has_image(messages) else "", last[:400])
        if not body.get("stream"):
            return self.send_json(200, {
                "id": "chatcmpl-mock", "object": "chat.completion", "created": created, "model": model,
                "choices": [{"index": 0, "message": {"role": "assistant", "content": reply}, "finish_reason": "stop"}],
                "usage": {"prompt_tokens": 1, "completion_tokens": 1, "total_tokens": 2},
            })
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()

        def chunk(delta, finish=None):
            payload = {"id": "chatcmpl-mock", "object": "chat.completion.chunk", "created": created, "model": model,
                       "choices": [{"index": 0, "delta": delta, "finish_reason": finish}]}
            self.wfile.write(("data: " + json.dumps(payload) + "\n\n").encode())
            self.wfile.flush()

        chunk({"role": "assistant", "content": ""})
        step = max(1, len(reply) // 3)
        for start in range(0, len(reply), step):
            chunk({"content": reply[start:start + step]})
        chunk({}, "stop")
        self.wfile.write(b"data: [DONE]\n\n")
        self.wfile.flush()


    def answer_responses(self, body, model, created):
        last, image = last_user_input(body.get("input"))
        reply = "MOCK[%s]%s %s" % (model, " (saw image)" if image else "", last[:400])
        if not body.get("stream"):
            return self.send_json(200, response_object(model, created, reply))
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        sequence = iter(range(1000))

        def event(payload):
            payload["sequence_number"] = next(sequence)
            self.wfile.write(("event: %s\ndata: %s\n\n" % (payload["type"], json.dumps(payload))).encode())
            self.wfile.flush()

        event({"type": "response.created", "response": response_object(model, created, reply, "in_progress")})
        step = max(1, len(reply) // 3)
        for start in range(0, len(reply), step):
            event({"type": "response.output_text.delta", "item_id": "msg_mock", "output_index": 0, "content_index": 0,
                   "delta": reply[start:start + step], "logprobs": []})
        event({"type": "response.completed", "response": response_object(model, created, reply)})


ThreadingHTTPServer(("0.0.0.0", 8000), Handler).serve_forever()
