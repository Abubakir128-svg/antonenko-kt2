import assert from 'node:assert/strict';
import test from 'node:test';
import { buildApp } from '../server.js';

test('форма добавляет пользователя в список и сервер раздаёт стили', async (t) => {
  const app = await buildApp();
  t.after(() => app.close());

  const before = await app.inject('/users');
  assert.equal(before.statusCode, 200);
  assert.match(before.body, /Анна Иванова/);
  assert.doesNotMatch(before.body, /alex@example.com/);

  const form = await app.inject('/users/create');
  assert.equal(form.statusCode, 200);
  assert.match(form.body, /form method="post" action="\/users"/);
  const csrf = form.body.match(/name="csrf" value="([^"]+)"/)[1];

  const response = await app.inject({
    method: 'POST', url: '/users',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    payload: new URLSearchParams({ name: 'Алексей', email: 'alex@example.com', csrf }).toString(),
  });
  assert.equal(response.statusCode, 303);
  assert.equal(response.headers.location, '/users');
  const after = await app.inject('/users');
  assert.match(after.body, /Алексей/);
  assert.match(after.body, /alex@example.com/);

  const styles = await app.inject('/assets/styles.css');
  assert.equal(styles.statusCode, 200);
  assert.match(styles.headers['content-type'], /text\/css/);
});
