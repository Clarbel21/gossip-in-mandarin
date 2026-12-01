'use strict';

const http = require('node:http');
const test = require('node:test');
const assert = require('node:assert/strict');

process.env.STT_API_KEY = '';
const config = require('../server/config');
const { createApp } = require('../server');
let app, provider, base;
const forwarded = [];

async function start(server) {
  server.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  return `http://127.0.0.1:${server.address().port}`;
}

test.before(async () => {
  provider = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    forwarded.push({
      url: req.url,
      auth: req.headers.authorization,
      body: Buffer.concat(chunks).toString(),
    });
    res.setHeader('Content-Type', 'application/json');
    if (forwarded.length === 2) {
      res.statusCode = 401;
      return res.end(JSON.stringify({ error: 'private provider error' }));
    }
    res.end(JSON.stringify({ text: '  我觉得可以。  ' }));
  });
  config.stt.baseUrl = (await start(provider)) + '/v1';
  app = http.createServer(createApp());
  base = (await start(app)) + '/api/stt';
});

test.after(async () => {
  await Promise.all(
    [app, provider].map(
      (server) =>
        new Promise((resolve) => {
          server.close(resolve);
          server.closeAllConnections();
        }),
    ),
  );
});

const post = (type, body = 'fake recording') =>
  fetch(base, { method: 'POST', headers: { 'Content-Type': type }, body });

test('disabled transcription has an explicit fallback', async () => {
  assert.deepEqual(await (await fetch(base)).json(), { available: false });
  assert.equal((await post('audio/webm')).status, 503);
  assert.equal(forwarded.length, 0);
});

test('forwards browser audio as a Mandarin multipart transcription and conceals provider errors', async () => {
  config.stt.apiKey = 'test-stt-key';
  assert.deepEqual(await (await fetch(base)).json(), { available: true });
  assert.equal((await post('text/plain')).status, 415);
  assert.equal((await post('audio/webm', '')).status, 400);
  assert.equal((await post('audio/webm', Buffer.alloc(5 * 1024 * 1024 + 1))).status, 413);
  const success = await post('audio/webm; codecs=opus');
  assert.equal(success.status, 200);
  assert.deepEqual(await success.json(), { text: '我觉得可以。' });
  const request = forwarded[0];
  assert.equal(request.url, '/v1/audio/transcriptions');
  assert.equal(request.auth, 'Bearer test-stt-key');
  assert.match(request.body, /filename="speech.webm"/);
  assert.match(request.body, /name="language"\r\n\r\nzh/);
  assert.match(request.body, /fake recording/);

  const failed = await post('audio/mp4');
  assert.equal(failed.status, 502);
  assert.deepEqual(await failed.json(), { error: 'Transcription provider returned an error' });
});
