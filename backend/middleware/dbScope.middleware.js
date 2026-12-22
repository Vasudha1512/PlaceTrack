import { verifyToken } from '../utils/jwt.js';
import { DB_SCOPES, isDemoDbReady, runInDbScope } from '../config/dbContext.js';

/**
 * Request-scoped database routing middleware.
 * Routes verified demo JWT sessions strictly into AsyncLocalStorage 'demo' scope (placetrack_demo),
 * while defaulting all other traffic cleanly to 'primary' scope (placetrack).
 * Never trusts client headers, query params, or unsigned tokens.
 */
export const resolveRequestDbScopeMiddleware = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const parts = authHeader.split(' ');
    if (parts.length === 2) {
      const token = parts[1].trim();
      try {
        const decoded = verifyToken(token);
        const hasDemoSessionFlag = decoded?.isDemoSession === true;
        const hasDemoScopeClaim = decoded?.dbScope === DB_SCOPES.DEMO;

        if (hasDemoSessionFlag || hasDemoScopeClaim) {
          if (!hasDemoSessionFlag || !hasDemoScopeClaim) {
            return res.status(401).json({
              success: false,
              message: 'Invalid demo session token claims.',
              timestamp: new Date().toISOString()
            });
          }

          if (!isDemoDbReady()) {
            return res.status(503).json({
              success: false,
              message: 'Demo database connection is currently unavailable.',
              timestamp: new Date().toISOString()
            });
          }

          return runInDbScope(DB_SCOPES.DEMO, next);
        }
      } catch {
        // Invalid/expired tokens proceed in primary scope and are rejected cleanly by protect middleware
      }
    }
  }

  return runInDbScope(DB_SCOPES.PRIMARY, next);
};

export default resolveRequestDbScopeMiddleware;
