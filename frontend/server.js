const express = require("express");
const path = require("path");

const app = express();
const port = process.env.FRONTEND_PORT || 3000;
const backendUrl = process.env.BACKEND_URL || "http://127.0.0.1:8000";

app.use(express.json());

app.use("/api", async (req, res) => {
  try {
    const targetUrl = `${backendUrl}/api${req.url}`;
    const response = await fetch(targetUrl, {
      method: req.method,
      headers: { "Content-Type": "application/json" },
      body: ["GET", "HEAD"].includes(req.method)
        ? undefined
        : JSON.stringify(req.body),
    });

    const data = await response.text();
    res.status(response.status);
    res.setHeader(
      "Content-Type",
      response.headers.get("content-type") || "application/json"
    );
    res.send(data);
  } catch (error) {
    res.status(502).json({ detail: "Could not reach backend service." });
  }
});

app.use(express.static(path.join(__dirname, "public")));

app.listen(port, "0.0.0.0", () => {
  console.log(`Frontend running at http://0.0.0.0:${port}`);
});

