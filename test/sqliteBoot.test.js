'use strict';

const { execFileSync } = require('node:child_process');
const test = require('node:test');

for (const passphrase of ['', 'test-only sync passphrase']) {
  test(`episode API boots without SQLite (sync ${passphrase ? 'configured' : 'disabled'})`, () => {
    execFileSync(
      process.execPath,
      [
        '-e',
        `
      const assert = require('node:assert/strict');
      const Module = require('node:module');
      const load = Module._load;
      let attempts = 0;
      Module._load = function (request, ...args) {
        if (request !== 'better-sqlite3') return load.call(this, request, ...args);
        attempts++;
        const error = new Error('SQLite module absent');
        error.code = 'MODULE_NOT_FOUND';
        throw error;
      };
      const server = require('./server').createApp().listen(0, '127.0.0.1', async () => {
        try {
          const address = 'http://127.0.0.1:' + server.address().port + '/api';
          const episodes = await fetch(address + '/episodes');
          assert.equal(episodes.status, 200);
          assert.ok((await episodes.json()).episodes.length);
          assert.equal(attempts, 0);
          const passphrase = process.env.LEARNER_SYNC_PASSPHRASE;
          if (passphrase) {
            const session = await fetch(address + '/learner/session', {
              method: 'POST', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ passphrase }),
            });
            assert.equal(session.status, 204);
            const cookie = session.headers.get('set-cookie').split(';')[0];
            const state = await fetch(address + '/learner/state', { headers: { cookie } });
            assert.equal(state.status, 503);
            assert.deepEqual(await state.json(), { error: 'Progress sync is unavailable on this machine' });
            assert.equal(attempts, 1);
          } else {
            assert.equal((await fetch(address + '/learner/state')).status, 503);
            assert.equal(attempts, 0);
          }
        } catch (error) {
          console.error(error);
          process.exitCode = 1;
        } finally {
          server.close();
        }
      });
    `,
      ],
      {
        cwd: require('node:path').join(__dirname, '..'),
        env: { ...process.env, LEARNER_SYNC_PASSPHRASE: passphrase, LEARNER_DB_PATH: ':memory:' },
        timeout: 10000,
      },
    );
  });
}
