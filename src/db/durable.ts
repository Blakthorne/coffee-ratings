// Kysely on the SQLite database inside a Durable Object. Its queries are synchronous and
// it has one connection, so there is no pool and nothing to open or close.
import {
  type CompiledQuery,
  type DatabaseConnection,
  type Dialect,
  type Driver,
  type QueryResult,
  SqliteAdapter,
  SqliteIntrospector,
  SqliteQueryCompiler,
} from 'kysely';

class Connection implements DatabaseConnection {
  private readonly sql: SqlStorage;

  constructor(sql: SqlStorage) {
    this.sql = sql;
  }

  // How many rows an update or delete touched is not reported: SqlStorage counts index
  // writes too. Ask with `returning` when it matters.
  async executeQuery<R>(query: CompiledQuery): Promise<QueryResult<R>> {
    const rows = this.sql.exec(query.sql, ...(query.parameters as SqlStorageValue[])).toArray();
    return { rows: rows as R[] };
  }

  // biome-ignore lint/correctness/useYield: the interface asks for a generator; nothing streams
  async *streamQuery<R>(): AsyncIterableIterator<QueryResult<R>> {
    throw new Error('Streaming is not supported.');
  }
}

const noBegin = async () => {
  throw new Error('A Durable Object has no BEGIN. Use the transaction() handed to the app.');
};

export function durableDialect(sql: SqlStorage): Dialect {
  const connection = new Connection(sql);
  const nothing = async () => {};
  const driver: Driver = {
    init: nothing,
    acquireConnection: async () => connection,
    beginTransaction: noBegin,
    commitTransaction: noBegin,
    rollbackTransaction: noBegin,
    releaseConnection: nothing,
    destroy: nothing,
  };
  return {
    createAdapter: () => new SqliteAdapter(),
    createDriver: () => driver,
    createIntrospector: (db) => new SqliteIntrospector(db),
    createQueryCompiler: () => new SqliteQueryCompiler(),
  };
}
