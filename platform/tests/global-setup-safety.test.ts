import { describe, expect, it } from 'vitest';
import { assertSafeTestDatabaseUrl } from './global-setup';

describe('test database safety guard', () => {
  it('accepts the local test database used by the project', () => {
    expect(() =>
      assertSafeTestDatabaseUrl('postgres://ceh@localhost:54329/ceh_test', 'test'),
    ).not.toThrow();
  });

  it('rejects production mode before any destructive database operation', () => {
    expect(() =>
      assertSafeTestDatabaseUrl('postgres://ceh@localhost:54329/ceh_test', 'production'),
    ).toThrow(/Тесты запрещены/);
  });

  it('rejects a database without a test suffix', () => {
    expect(() =>
      assertSafeTestDatabaseUrl('postgres://ceh@localhost:54329/ceh', 'test'),
    ).toThrow(/должно оканчиваться/);
  });

  it('rejects remote database hosts', () => {
    expect(() =>
      assertSafeTestDatabaseUrl('postgres://ceh@db.example.com:5432/ceh_test', 'test'),
    ).toThrow(/не входит в список локальных тестовых хостов/);
  });

  it('rejects non-PostgreSQL URLs', () => {
    expect(() =>
      assertSafeTestDatabaseUrl('https://localhost/ceh_test', 'test'),
    ).toThrow(/протокол postgres/);
  });
});
