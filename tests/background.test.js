import test from "node:test";
import assert from "node:assert/strict";
import handler, { buildUnsplashSearchUrl } from "../api/background.js";

function createMockRes() {
  const headers = {};
  return {
    statusCode: 200,
    headers,
    body: null,
    setHeader(key, value) {
      headers[key] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

test("buildUnsplashSearchUrl encodes city query", () => {
  const url = buildUnsplashSearchUrl("New Delhi");
  assert.match(url, /query=New%20Delhi%20famous%20landmark/);
  assert.match(url, /orientation=landscape/);
});

test("handler rejects non-GET requests", async () => {
  const res = createMockRes();
  await handler({ method: "POST", query: { query: "Paris" } }, res);
  assert.equal(res.statusCode, 405);
});

test("handler rejects missing or blank query", async () => {
  const res = createMockRes();
  await handler({ method: "GET", query: { query: "   " } }, res);
  assert.equal(res.statusCode, 400);
});

test("handler returns 500 when UNSPLASH_KEY is missing", async () => {
  const originalKey = process.env.UNSPLASH_KEY;
  delete process.env.UNSPLASH_KEY;
  try {
    const res = createMockRes();
    await handler({ method: "GET", query: { query: "Tokyo" } }, res);
    assert.equal(res.statusCode, 500);
  } finally {
    if (originalKey !== undefined) process.env.UNSPLASH_KEY = originalKey;
  }
});

test("handler prefers urls.regular and sets 24h cache header", async () => {
  const originalKey = process.env.UNSPLASH_KEY;
  const originalFetch = globalThis.fetch;
  process.env.UNSPLASH_KEY = "test-key";
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => ({
      results: [
        {
          urls: {
            regular: "https://images.unsplash.com/photo-regular",
            full: "https://images.unsplash.com/photo-full",
          },
        },
      ],
    }),
  });

  try {
    const res = createMockRes();
    await handler({ method: "GET", query: { query: "Tokyo" } }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.imageUrl, "https://images.unsplash.com/photo-regular");
    assert.equal(
      res.headers["Cache-Control"],
      "s-maxage=86400, stale-while-revalidate"
    );
  } finally {
    globalThis.fetch = originalFetch;
    if (originalKey !== undefined) {
      process.env.UNSPLASH_KEY = originalKey;
    } else {
      delete process.env.UNSPLASH_KEY;
    }
  }
});

test("handler falls back to urls.full when urls.regular is absent", async () => {
  const originalKey = process.env.UNSPLASH_KEY;
  const originalFetch = globalThis.fetch;
  process.env.UNSPLASH_KEY = "test-key";
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => ({
      results: [{ urls: { full: "https://images.unsplash.com/photo-full" } }],
    }),
  });

  try {
    const res = createMockRes();
    await handler({ method: "GET", query: { query: "Rome" } }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.imageUrl, "https://images.unsplash.com/photo-full");
  } finally {
    globalThis.fetch = originalFetch;
    if (originalKey !== undefined) {
      process.env.UNSPLASH_KEY = originalKey;
    } else {
      delete process.env.UNSPLASH_KEY;
    }
  }
});
