'use strict';

const { createHash, createHmac, randomBytes, timingSafeEqual } = require('node:crypto');
const express = require('express');
const { openLearnerStore, validateLearner, SqliteUnavailableError } = require('../learnerStore');
const config = require('../config');

const SESSION_COOKIE = 'gim_session';
const SESSION_MS = 7 * 24 * 60 * 60 * 1000;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_LIMIT = 10;

function digest(value) {
  return createHash('sha256').update(value).digest();
}

function createLearnerRouter({ passphrase, databasePath, secureCookies = false }) {
  const router = express.Router();
  let store;
  let loginWindowEnds = 0;
  let failedLogins = 0;
  const passphraseHash = digest(passphrase);
  const sign = (payload) =>
    createHmac('sha256', passphraseHash).update(payload).digest('base64url');
  const cookieOptions = (req) => ({
    httpOnly: true,
    secure: req.secure || secureCookies,
    sameSite: 'strict',
    path: '/api',
  });

  function isAuthorized(req) {
    const cookie = (req.headers.cookie ?? '')
      .split(';')
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${SESSION_COOKIE}=`));
    const token = cookie?.slice(SESSION_COOKIE.length + 1) ?? '';
    const match = /^(\d{13}\.[a-f0-9]{32})\.([A-Za-z0-9_-]{43})$/.exec(token);
    return Boolean(
      match &&
      Number(match[1].slice(0, 13)) > Date.now() &&
      timingSafeEqual(Buffer.from(match[2]), Buffer.from(sign(match[1]))),
    );
  }

  router.use('/api/learner', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (!passphrase) return res.status(503).json({ error: 'Learner sync is disabled' });
    next();
  });

  router.post('/api/learner/session', (req, res) => {
    const submitted = req.body?.passphrase;
    if (
      !req.is('application/json') ||
      typeof submitted !== 'string' ||
      !submitted ||
      submitted.length > 1024
    ) {
      return res.status(400).json({ error: 'A passphrase is required' });
    }
    const now = Date.now();
    if (now >= loginWindowEnds) {
      failedLogins = 0;
      loginWindowEnds = now + LOGIN_WINDOW_MS;
    }
    if (failedLogins >= LOGIN_LIMIT) {
      res.set('Retry-After', String(Math.ceil((loginWindowEnds - now) / 1000)));
      return res.status(429).json({ error: 'Too many login attempts' });
    }
    if (!timingSafeEqual(digest(submitted), passphraseHash)) {
      failedLogins++;
      return res.status(401).json({ error: 'Incorrect passphrase' });
    }
    failedLogins = 0;
    const payload = `${now + SESSION_MS}.${randomBytes(16).toString('hex')}`;
    res.cookie(SESSION_COOKIE, `${payload}.${sign(payload)}`, {
      ...cookieOptions(req),
      maxAge: SESSION_MS,
    });
    res.clearCookie(SESSION_COOKIE, { ...cookieOptions(req), path: '/api/learner' });
    res.sendStatus(204);
  });

  router.delete('/api/learner/session', (req, res) => {
    res.clearCookie(SESSION_COOKIE, cookieOptions(req));
    res.clearCookie(SESSION_COOKIE, { ...cookieOptions(req), path: '/api/learner' });
    res.sendStatus(204);
  });

  router.use('/api/learner/state', (req, res, next) => {
    if (!isAuthorized(req)) return res.status(401).json({ error: 'Sign in to sync progress' });
    next();
  });

  function withStore(handler) {
    return (req, res) => {
      try {
        handler(req, res, database());
      } catch (error) {
        if (error instanceof SqliteUnavailableError) {
          return res.status(503).json({ error: error.message });
        }
        console.error('[learner sync]', error.code || 'database error');
        res.status(500).json({ error: 'Could not sync learner progress' });
      }
    };
  }

  router.get(
    '/api/learner/state',
    withStore((req, res, database) => res.json(database.read())),
  );
  router.put(
    '/api/learner/state',
    withStore((req, res, database) => {
      const { revision, state } = req.body ?? {};
      if (
        !req.is('application/json') ||
        !Number.isSafeInteger(revision) ||
        revision < 0 ||
        !validateLearner(state)
      ) {
        return res.status(400).json({ error: 'Invalid learner state or revision' });
      }
      const updated = database.write(revision, state);
      if (!updated)
        return res.status(409).json({ error: 'Learner progress changed on another device' });
      res.json(updated);
    }),
  );

  function database() {
    store ??= openLearnerStore(databasePath);
    return store;
  }

  function readSyncedState(req) {
    if (!passphrase) return null;
    if (!isAuthorized(req)) {
      throw Object.assign(new Error('Sign in to use learner sync'), { status: 401 });
    }
    return database().read().state;
  }

  return { router, readSyncedState };
}

module.exports = createLearnerRouter(config.learnerSync);
