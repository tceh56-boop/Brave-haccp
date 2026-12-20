import { Client } from 'pg';

const DEFAULT_TEST_DATABASE_URL = 'postgres://ceh@localhost:54329/ceh_test';
const SAFE_TEST_HOSTS = new Set(['localhost', '127.0.0.1', '::1', 'db', 'postgres']);

/**
 * Разрушительный сброс схемы разрешён только для явно тестовой БД
 * на локальном/служебном адресе. Это защита от случайного запуска тестов
 * с DATABASE_URL рабочего окружения.
 */
export function assertSafeTestDatabaseUrl(rawUrl: string, nodeEnv = process.env.NODE_ENV): URL {
  if (nodeEnv === 'production') {
    throw new Error('Тесты запрещены при NODE_ENV=production');
  }

  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new Error('TEST_DATABASE_URL должен быть корректным PostgreSQL URL');
  }

  if (!['postgres:', 'postgresql:'].includes(url.protocol)) {
    throw new Error('TEST_DATABASE_URL должен использовать протокол postgres:// или postgresql://');
  }

  const database = decodeURIComponent(url.pathname.replace(/^\//, ''));
  if (!/(?:_test|_testing)$/i.test(database)) {
    throw new Error(
      `Отказ от сброса схемы: имя тестовой БД должно оканчиваться на _test или _testing (получено: ${database || 'пусто'})`,
    );
  }

  const host = url.hostname.toLowerCase();
  if (!SAFE_TEST_HOSTS.has(host)) {
    throw new Error(`Отказ от сброса схемы: хост БД «${host}» не входит в список локальных тестовых хостов`);
  }

  return url;
}

/** Перед прогоном: чистая тестовая база и все миграции с нуля. */
export default async function setup() {
  const rawUrl = process.env.TEST_DATABASE_URL || DEFAULT_TEST_DATABASE_URL;
  assertSafeTestDatabaseUrl(rawUrl);

  const c = new Client({ connectionString: rawUrl });
  await c.connect();
  try {
    await c.query('drop schema public cascade; create schema public;');
  } finally {
    await c.end();
  }

  process.env.DATABASE_URL = rawUrl;
  const { migrate } = await import('../src/server/db/migrate');
  const { closePool } = await import('../src/server/db/pool');
  try {
    await migrate();
  } finally {
    await closePool();
  }
}
