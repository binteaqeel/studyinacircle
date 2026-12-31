import { MongoClient, Db, Collection } from 'mongodb';
import type {
  MongoAuthTokenDoc,
  MongoCourseDoc,
  MongoSessionDoc,
  MongoUserDoc,
} from './models.ts';

let client: MongoClient | null = null;
let dbInstance: Db | null = null;
let indexesReady = false;

export interface Collections {
  users: Collection<MongoUserDoc>;
  courses: Collection<MongoCourseDoc>;
  studySessions: Collection<MongoSessionDoc>;
  userSessions: Collection<MongoAuthTokenDoc>;
}

export function isMongoConfigured(): boolean {
  const uri = process.env.MONGODB_URI?.trim() || '';
  return uri.startsWith('mongodb://') || uri.startsWith('mongodb+srv://');
}

export function isMongoConnectionError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: string; message?: string; code?: string | number };
  const msg = `${e.name || ''} ${e.message || ''} ${e.code || ''}`.toLowerCase();
  return (
    msg.includes('mongoserverselectionerror') ||
    msg.includes('mongonetworkerror') ||
    msg.includes('ssl alert number 80') ||
    msg.includes('tlsv1 alert internal error') ||
    msg.includes('err_ssl_tlsv1_alert_internal_error') ||
    msg.includes('replicasetnoprimary') ||
    msg.includes('bad auth') ||
    msg.includes('authentication failed') ||
    msg.includes('querysrv') ||
    msg.includes('enotfound') ||
    msg.includes('econnrefused') ||
    msg.includes('mongodb_uri is not set')
  );
}

export function describeMongoError(err: unknown, fallback: string): string {
  if (!err || typeof err !== 'object') return fallback;
  const e = err as { name?: string; message?: string; code?: string | number; cause?: unknown };
  const combined = [
    e.name || '',
    e.message || '',
    String(e.code || ''),
    e.cause && typeof e.cause === 'object' ? String((e.cause as { message?: string }).message || '') : '',
  ]
    .join(' ')
    .toLowerCase();

  if (combined.includes('mongodb_uri is not set')) {
    return 'MONGODB_URI is not set. Add it in Settings → Secrets (or your local .env file) and restart the server.';
  }
  if (
    combined.includes('ssl alert number 80') ||
    combined.includes('tlsv1 alert internal error') ||
    combined.includes('err_ssl_tlsv1_alert_internal_error') ||
    combined.includes('ip address is not whitelisted')
  ) {
    return 'MongoDB Atlas blocked this server’s IP address. In MongoDB Atlas → Network Access → Add IP Address, allow 0.0.0.0/0 (Allow Access from Anywhere), wait ~30 seconds, and try again.';
  }
  if (combined.includes('bad auth') || combined.includes('authentication failed')) {
    return 'MongoDB Atlas rejected the username or password. Check MONGODB_URI in Settings → Secrets.';
  }
  if (
    combined.includes('querysrv') ||
    combined.includes('enotfound') ||
    combined.includes('econnrefused')
  ) {
    return 'Could not reach the MongoDB cluster address. Verify MONGODB_URI in Settings → Secrets.';
  }
  if (
    combined.includes('mongoserverselectionerror') ||
    combined.includes('replicasetnoprimary') ||
    combined.includes('mongonetworkerror')
  ) {
    return 'Could not connect to MongoDB Atlas. Check Network Access (allow 0.0.0.0/0) and verify MONGODB_URI in Settings → Secrets.';
  }
  return fallback;
}

export async function getMongoDb(): Promise<Db> {
  if (dbInstance) {
    return dbInstance;
  }

  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error(
      'MONGODB_URI is not set. Add it in AI Studio Secrets or your local .env file.'
    );
  }

  const dbName = process.env.MONGODB_DB_NAME?.trim() || 'studycircle';
  const nextClient = new MongoClient(uri, {
    serverSelectionTimeoutMS: 5000,
    connectTimeoutMS: 5000,
  });

  try {
    await nextClient.connect();
    const db = nextClient.db(dbName);
    if (!indexesReady) {
      await ensureIndexes(db);
      indexesReady = true;
    }
    client = nextClient;
    dbInstance = db;
    return db;
  } catch (err) {
    client = null;
    dbInstance = null;
    indexesReady = false;
    await nextClient.close().catch(() => {});
    throw err;
  }
}

export async function getCollections(): Promise<Collections> {
  const db = await getMongoDb();
  return {
    users: db.collection<MongoUserDoc>('users'),
    courses: db.collection<MongoCourseDoc>('courses'),
    studySessions: db.collection<MongoSessionDoc>('study_sessions'),
    userSessions: db.collection<MongoAuthTokenDoc>('user_sessions'),
  };
}

async function ensureIndexes(db: Db): Promise<void> {
  const users = db.collection<MongoUserDoc>('users');
  const courses = db.collection<MongoCourseDoc>('courses');
  const studySessions = db.collection<MongoSessionDoc>('study_sessions');
  const userSessions = db.collection<MongoAuthTokenDoc>('user_sessions');

  await Promise.all([
    users.createIndex({ email: 1 }, { unique: true }),
    users.createIndex({ slug: 1 }, { unique: true }),
    courses.createIndex({ code: 1 }, { unique: true }),
    studySessions.createIndex({ numericId: 1 }, { unique: true }),
    studySessions.createIndex({ senderSlug: 1, recipientSlug: 1 }),
    userSessions.createIndex({ tokenHash: 1 }, { unique: true }),
    userSessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
  ]);
}

export async function getNextNumericId<T extends { numericId: number }>(
  collection: Collection<T>
): Promise<number> {
  const latest = await collection
    .find({} as never, { projection: { numericId: 1 } })
    .sort({ numericId: -1 })
    .limit(1)
    .toArray();
  return latest.length > 0 ? latest[0].numericId + 1 : 1;
}
