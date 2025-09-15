import express from "express";
import fetch from "node-fetch";

const app = express();
app.use(express.json());

// Health check
app.get("/", (req, res) => {
  res.send("Shopper Relay running ✅");
});

// Streaming route
app.post("/stream", async (req, res) => {
  const { productName, countryCode = "AU" } = req.body;

  if (!process.env.PPX_KEY) {
    res.status(500).json({ error: "Missing PPX_KEY environment variable" });
    return;
  }

  // Prepare response as SSE
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  const payload = {
    model: "sonar-pro",
    stream: true,
    messages: [
      { role: "system", content: "You output JSON product objects incrementally." },
      { role: "user", content: `Find product detail pages (PDPs) for: ${productName} in ${countryCode}. Return title, url, snippet, price, and thumbnail as JSON.` }
    ]
  };

  try {
    const perplexity = await fetch("https://api.perplexity.ai/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${process.env.PPX_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    if (!perplexity.ok || !perplexity.body) {
      res.write(`data: {"error":"Perplexity error ${perplexity.status}"}\n\n`);
      res.end();
      return;
    }

    perplexity.body.on("data", (chunk) => {
      res.write(chunk.toString());
    });

    perplexity.body.on("end", () => {
      res.end();
    });

  } catch (err) {
    res.write(`data: {"error":"${err.message}"}\n\n`);
    res.end();
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`✅ Shopper Relay running on port ${PORT}`);
});
