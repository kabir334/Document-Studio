import { openDB, type IDBPDatabase } from 'idb'

const DB_NAME = 'document-studio'
const STORE = 'kv'
const VERSION = 1

let dbPromise: Promise<IDBPDatabase> | null = null

function getDb(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE)
        }
      },
    })
  }
  return dbPromise
}

export async function kvGet(key: string): Promise<string | null> {
  try {
    const db = await getDb()
    const value = await db.get(STORE, key)
    return typeof value === 'string' ? value : null
  } catch {
    try {
      return localStorage.getItem(key)
    } catch {
      return null
    }
  }
}

export async function kvSet(key: string, value: string): Promise<void> {
  try {
    const db = await getDb()
    await db.put(STORE, value, key)
  } catch {
    /* IndexedDB unavailable */
  }
  try {
    localStorage.setItem(key, value)
  } catch {
    /* quota / private mode */
  }
}

export async function kvRemove(key: string): Promise<void> {
  try {
    const db = await getDb()
    await db.delete(STORE, key)
  } catch {
    /* ignore */
  }
  try {
    localStorage.removeItem(key)
  } catch {
    /* ignore */
  }
}

export function kvGetSync(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

export function kvSetSync(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* ignore */
  }
  void kvSet(key, value)
}

export async function hydrateLocalStorageFromIdb(keys: string[]): Promise<void> {
  await Promise.all(
    keys.map(async (key) => {
      const fromIdb = await kvGet(key)
      if (fromIdb == null) return
      try {
        if (localStorage.getItem(key) == null) {
          localStorage.setItem(key, fromIdb)
        }
      } catch {
        /* ignore */
      }
    }),
  )
}

export const PERSIST_KEYS = [
  'document-studio-saved',
  'document-studio-data-sources',
  'document-studio-preferences',
  'document-studio-custom-templates',
  'document-studio-export-history',
  'document-studio-env',
  'document-studio-theme',
  'document-studio-draft',
  'document-studio-conversion-queue',
] as const
