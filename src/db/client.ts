import * as SQLite from "expo-sqlite";
import type { SqlBindValue, SqlDatabase, SqlRunResult } from "./driver.ts";
import { migrateDatabase } from "./schema.ts";

export const DATABASE_NAME = "blink_kids.db";

let databasePromise: Promise<SqlDatabase> | null = null;

function wrapExpoDatabase(rawDb: SQLite.SQLiteDatabase): SqlDatabase {
  let transactionQueue: Promise<void> = Promise.resolve();

  return {
    execAsync(source: string): Promise<void> {
      return rawDb.execAsync(source);
    },
    async runAsync(source: string, params: SqlBindValue[] = []): Promise<SqlRunResult> {
      const result = await rawDb.runAsync(source, params);
      return {
        changes: result.changes,
        lastInsertRowId: result.lastInsertRowId,
      };
    },
    getFirstAsync<T>(source: string, params: SqlBindValue[] = []): Promise<T | null> {
      return rawDb.getFirstAsync<T>(source, params);
    },
    getAllAsync<T>(source: string, params: SqlBindValue[] = []): Promise<T[]> {
      return rawDb.getAllAsync<T>(source, params);
    },
    withTransactionAsync(task: () => Promise<void>): Promise<void> {
      const run = transactionQueue.then(() => rawDb.withTransactionAsync(task));
      transactionQueue = run.catch(() => {});
      return run;
    },
  };
}

/**
 * Opens (or returns the singleton) local SQLite database and runs any pending migrations.
 */
export function getDatabase(): Promise<SqlDatabase> {
  if (!databasePromise) {
    databasePromise = (async () => {
      const rawDb = await SQLite.openDatabaseAsync(DATABASE_NAME);
      const db = wrapExpoDatabase(rawDb);
      await migrateDatabase(db);
      return db;
    })().catch((error) => {
      databasePromise = null;
      throw error;
    });
  }
  return databasePromise;
}
