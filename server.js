import Fastify from 'fastify';
import fastifyStatic from '@fastify/static';
import formbody from '@fastify/formbody';
import view from '@fastify/view';
import pug from 'pug';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const localPath = (relative) => fileURLToPath(new URL(relative, import.meta.url));

export async function buildApp() {
  const app = Fastify();
  const users = [
    { id: 1, name: 'Анна Иванова', email: 'anna@example.com' },
    { id: 2, name: 'Максим Петров', email: 'maxim@example.com' },
  ];
  const csrf = randomBytes(32).toString('base64url');

  await app.register(fastifyStatic, { root: localPath('./public/'), prefix: '/assets/', index: false });
  await app.register(formbody);
  await app.register(view, { engine: { pug }, root: localPath('./views/'), viewExt: 'pug' });

  function renderForm(reply, user, errors = {}, status = 200) {
    return reply.code(status).viewAsync('user-form', {
      title: 'Создать пользователя', action: '/users', user, errors, csrf,
    });
  }

  app.get('/', (_request, reply) => reply.redirect('/users'));
  app.get('/api', (_request, reply) => reply.type('text/plain; charset=utf-8').send('Запрос прошел успешно'));
  app.get('/users', (_request, reply) => reply.viewAsync('users', { title: 'Пользователи', users }));
  app.get('/users/create', (_request, reply) => renderForm(reply, { name: '', email: '' }));
  app.post('/users', (request, reply) => {
    if (request.body?.csrf !== csrf) {
      return reply.code(403).send('Обновите страницу и повторите отправку формы.');
    }

    const name = typeof request.body.name === 'string' ? request.body.name.trim() : '';
    const email = typeof request.body.email === 'string' ? request.body.email.trim() : '';
    const errors = {};
    if (!name || name.length > 100) errors.name = 'Введите имя длиной от 1 до 100 символов.';
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email)) {
      errors.email = 'Введите адрес электронной почты, например user@example.com.';
    }
    if (Object.keys(errors).length) return renderForm(reply, { name, email }, errors, 400);

    users.push({ id: users.length + 1, name, email });
    return reply.code(303).redirect('/users');
  });

  return app;
}

if (process.argv[1] === localPath('./server.js')) {
  const server = await buildApp();
  const address = await server.listen({ host: '127.0.0.1', port: Number(process.env.PORT ?? 3000) });
  console.log(`Сервер запущен на ${address}`);
}
