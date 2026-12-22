import { AsyncLocalStorage } from 'node:async_hooks';
import mongoose from 'mongoose';

export const DEMO_DB_NAME = 'placetrack_demo';
export const PRIMARY_DB_NAME = 'placetrack';

export const DB_SCOPES = Object.freeze({
  PRIMARY: 'primary',
  DEMO: 'demo'
});

const dbScopeStorage = new AsyncLocalStorage();
const modelRegistry = new Map();

let demoConnectionRef = null;

export const resolveConnectionDbName = (conn) => {
  if (!conn) return '';
  return conn.db?.databaseName || conn.name || '';
};

/**
 * Extracts and validates the database name from a MongoDB URI.
 * Supports mongodb:// and mongodb+srv:// URIs including replica-set host lists.
 */
export const extractMongoDatabaseName = (uri) => {
  if (typeof uri !== 'string') return null;
  const trimmed = uri.trim();
  if (!trimmed || (!trimmed.startsWith('mongodb://') && !trimmed.startsWith('mongodb+srv://'))) {
    return null;
  }

  const schemeEnd = trimmed.indexOf('://');
  const afterScheme = trimmed.slice(schemeEnd + 3);
  const slashIdx = afterScheme.indexOf('/');
  if (slashIdx <= 0) return null;

  const authority = afterScheme.slice(0, slashIdx).trim();
  if (!authority) return null;

  const dbName = afterScheme.slice(slashIdx + 1).split('?')[0].split('/')[0].trim();
  if (!dbName || !/^[A-Za-z0-9_-]+$/.test(dbName)) {
    return null;
  }
  return dbName;
};

export const getCurrentDbScope = () => {
  const store = dbScopeStorage.getStore();
  return store?.scope === DB_SCOPES.DEMO ? DB_SCOPES.DEMO : DB_SCOPES.PRIMARY;
};

export const runInDbScope = (scope, fn) => {
  const normalized = scope === DB_SCOPES.DEMO ? DB_SCOPES.DEMO : DB_SCOPES.PRIMARY;
  return dbScopeStorage.run({ scope: normalized }, fn);
};

export const registerAllModelsOnConnection = (conn) => {
  if (!conn) return;
  for (const [name, entry] of modelRegistry.entries()) {
    if (!conn.models[name]) {
      conn.model(name, entry.schema);
    }
  }
};

export const setDemoConnection = (conn) => {
  demoConnectionRef = conn || null;
  if (demoConnectionRef) {
    registerAllModelsOnConnection(demoConnectionRef);
  }
};

export const getDemoConnection = () => {
  if (!demoConnectionRef || demoConnectionRef.readyState !== 1) {
    return null;
  }
  if (resolveConnectionDbName(demoConnectionRef) !== DEMO_DB_NAME) {
    return null;
  }
  return demoConnectionRef;
};

/**
 * Returns whether demo database operations can safely execute against placetrack_demo.
 * In production, strictly requires an isolated secondary connection pointing to placetrack_demo.
 */
export const isDemoDbReady = () => {
  if (getDemoConnection()) {
    return true;
  }
  if (
    process.env.NODE_ENV !== 'production' &&
    mongoose.connection?.readyState === 1 &&
    resolveConnectionDbName(mongoose.connection) === DEMO_DB_NAME
  ) {
    return true;
  }
  return false;
};

export const getActiveConnection = () => {
  if (getCurrentDbScope() === DB_SCOPES.DEMO) {
    const demoConn = getDemoConnection();
    if (demoConn) {
      return demoConn;
    }
    if (
      process.env.NODE_ENV !== 'production' &&
      mongoose.connection?.readyState === 1 &&
      resolveConnectionDbName(mongoose.connection) === DEMO_DB_NAME
    ) {
      return mongoose.connection;
    }
    throw new Error(
      `Database isolation violation: demo session requires an active '${DEMO_DB_NAME}' connection.`
    );
  }

  return mongoose.connection;
};

export const getActiveDatabaseName = () => {
  const scope = getCurrentDbScope();
  if (scope === DB_SCOPES.DEMO) {
    const conn = getActiveConnection();
    return resolveConnectionDbName(conn);
  }
  return resolveConnectionDbName(mongoose.connection) || PRIMARY_DB_NAME;
};

const getModelForActiveScope = (modelName, schema, primaryModel) => {
  const scope = getCurrentDbScope();
  if (scope !== DB_SCOPES.DEMO) {
    return primaryModel;
  }

  const activeConn = getActiveConnection();
  if (activeConn === mongoose.connection) {
    return primaryModel;
  }
  return activeConn.models[modelName] || activeConn.model(modelName, schema);
};

/**
 * Creates a Mongoose model bound to the primary connection and wrapped in a Proxy
 * that dynamically dispatches queries and document instantiations to the active
 * AsyncLocalStorage database scope ('primary' -> placetrack, 'demo' -> placetrack_demo).
 */
export const createScopedModel = (modelName, schema) => {
  const primaryModel = mongoose.models[modelName] || mongoose.model(modelName, schema);
  modelRegistry.set(modelName, { schema, primaryModel });

  if (demoConnectionRef && !demoConnectionRef.models[modelName]) {
    demoConnectionRef.model(modelName, schema);
  }

  return new Proxy(primaryModel, {
    get(_target, prop) {
      const model = getModelForActiveScope(modelName, schema, primaryModel);
      const value = Reflect.get(model, prop, model);
      return typeof value === 'function' ? value.bind(model) : value;
    },
    construct(_target, args) {
      const model = getModelForActiveScope(modelName, schema, primaryModel);
      return Reflect.construct(model, args);
    }
  });
};
