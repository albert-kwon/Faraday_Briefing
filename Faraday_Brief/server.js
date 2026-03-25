const http = require("http");
const fs = require("fs");
const path = require("path");

loadDotEnv();

const PORT = Number(process.env.PORT || 3000);
const OPENAI_API_KEY = process.env.OPENAI_API_KEY || "";
const OPENAI_MODEL = process.env.OPENAI_MODEL || "gpt-4o-mini";

const PUBLIC_DIR = __dirname;

function loadDotEnv() {
  const envCandidates = [".env", "secret.env"];
  const envPath = envCandidates
    .map((name) => path.join(__dirname, name))
    .find((p) => fs.existsSync(p));
  if (!envPath) return;
  const text = fs.readFileSync(envPath, "utf8");
  text.split(/\r?\n/).forEach((line, idx) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) return;
    const eq = trimmed.indexOf("=");
    if (eq === -1) return;
    let key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if (idx === 0 && key.charCodeAt(0) === 0xfeff) {
      key = key.slice(1);
    }
    if (val.startsWith('"') && val.endsWith('"')) {
      val = val.slice(1, -1);
    }
    if (val.startsWith("'") && val.endsWith("'")) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  res.end(JSON.stringify(data));
}

function safePath(urlPath) {
  const cleaned = urlPath.split("?")[0].replace(/\\/g, "/");
  const target = cleaned === "/" ? "/main.html" : cleaned;
  const full = path.join(PUBLIC_DIR, target);
  if (!full.startsWith(PUBLIC_DIR)) return null;
  return full;
}

function readBody(req, limit = 64 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    let body = "";
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(new Error("payload_too_large"));
        req.destroy();
        return;
      }
      body += chunk.toString("utf8");
    });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

async function generateImpacts({ title, summary }) {
  if (!OPENAI_API_KEY) {
    throw new Error("missing_api_key");
  }

  const schema = {
    type: "object",
    additionalProperties: false,
    properties: {
      impacts: {
        type: "array",
        minItems: 1,
        maxItems: 5,
        items: {
          type: "object",
          additionalProperties: false,
          properties: {
            title: { type: "string" },
            detail: { type: "string" }
          },
          required: ["title", "detail"]
        }
      }
    },
    required: ["impacts"]
  };

  const system = [
    "너는 한국어 뉴스 브리핑 애널리스트다.",
    "아래 기사 요약을 바탕으로 파급효과를 중요도 기준으로 1~5개만 작성해라.",
    "각 항목은 title(짧은 핵심 요약)과 detail(가장 적절한 길이의 1~2문장)로 구성해라.",
    "과장하지 말고, 근거가 부족하면 '추정' 또는 '가능성'이라고 표현해라.",
    "중복되는 관점은 합치고, 중요도가 낮으면 제외해라."
  ].join(" ");

  const user = `제목: ${title}\n요약: ${summary}`;

  const payload = {
    model: OPENAI_MODEL,
    input: [
      { role: "system", content: system },
      { role: "user", content: user }
    ],
    text: {
      format: {
        type: "json_schema",
        name: "impact",
        strict: true,
        schema
      }
    }
  };

  console.log("[impact] format:", JSON.stringify(payload.text.format));

  const resp = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${OPENAI_API_KEY}`
    },
    body: JSON.stringify(payload)
  });

  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`openai_error:${resp.status}:${errText}`);
  }

  const data = await resp.json();
  const text = extractOutputText(data);
  const parsed = JSON.parse(text);
  return parsed;
}

function extractOutputText(data) {
  if (data && typeof data.output_text === "string" && data.output_text) {
    return data.output_text;
  }
  if (data && Array.isArray(data.output)) {
    for (const item of data.output) {
      if (!item || !Array.isArray(item.content)) continue;
      for (const part of item.content) {
        if (part && typeof part.text === "string" && part.text) {
          return part.text;
        }
      }
    }
  }
  return "";
}

const server = http.createServer(async (req, res) => {
  if (req.method === "POST" && req.url.startsWith("/api/impact")) {
    try {
      console.log("[impact] request");
      const raw = await readBody(req);
      const body = JSON.parse(raw || "{}");
      const title = String(body.title || "").trim();
      const summary = String(body.summary || "").trim();

      if (!title && !summary) {
        sendJson(res, 400, { error: "missing_content" });
        return;
      }

      const impacts = await generateImpacts({ title, summary });
      sendJson(res, 200, { impacts });
    } catch (err) {
      const msg = err && err.message ? err.message : "unknown_error";
      console.error("[impact] error:", msg);
      const status = msg === "missing_api_key" ? 500 : 500;
      sendJson(res, status, { error: msg });
    }
    return;
  }

  if (req.method === "GET") {
    const filePath = safePath(req.url || "/");
    if (!filePath) {
      res.writeHead(400);
      res.end("Bad Request");
      return;
    }

    fs.readFile(filePath, (err, content) => {
      if (err) {
        res.writeHead(404);
        res.end("Not Found");
        return;
      }

      const ext = path.extname(filePath).toLowerCase();
      const mime =
        ext === ".html"
          ? "text/html; charset=utf-8"
          : ext === ".css"
          ? "text/css; charset=utf-8"
          : ext === ".js"
          ? "text/javascript; charset=utf-8"
          : ext === ".png"
          ? "image/png"
          : "application/octet-stream";

      res.writeHead(200, { "Content-Type": mime });
      res.end(content);
    });
    return;
  }

  res.writeHead(405);
  res.end("Method Not Allowed");
});

server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  if (!OPENAI_API_KEY) {
    console.warn("OPENAI_API_KEY is missing. Check .env or secret.env.");
  }
});
