/**
 * Normalizes a single configured origin entry by stripping accidental wrapping quotes,
 * whitespace, and trailing slashes (browsers omit trailing slashes in the Origin header).
 */
export const normalizeOrigin = (rawOrigin) => {
  if (typeof rawOrigin !== 'string') return '';
  return rawOrigin
    .trim()
    .replace(/^['"]|['"]$/g, '')
    .trim()
    .replace(/\/+$/, '');
};

/**
 * Parses comma-separated origins from CLIENT_URL into a clean, deduplicated array.
 */
export const parseConfiguredOrigins = (clientUrl) => {
  if (typeof clientUrl !== 'string' || !clientUrl.trim()) {
    return [];
  }
  return Array.from(
    new Set(
      clientUrl
        .split(',')
        .map((entry) => normalizeOrigin(entry))
        .filter(Boolean)
    )
  );
};

/**
 * Builds the effective CORS origin allowlist for the current execution environment.
 */
export const buildAllowedOrigins = ({
  isProduction = process.env.NODE_ENV === 'production',
  clientUrl = process.env.CLIENT_URL
} = {}) => {
  const defaultDevOrigins = isProduction
    ? []
    : ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:3000'];

  const configuredOrigins = parseConfiguredOrigins(clientUrl);
  return Array.from(new Set([...defaultDevOrigins, ...configuredOrigins]));
};

/**
 * Creates strict CORS middleware options preserving production allowlist enforcement
 * while cleanly supporting OPTIONS preflight and credentialed Authorization requests.
 */
export const createCorsOptions = (options = {}) => {
  const isProduction = options.isProduction ?? process.env.NODE_ENV === 'production';
  const allowedOrigins = buildAllowedOrigins({
    isProduction,
    clientUrl: options.clientUrl ?? process.env.CLIENT_URL
  });

  return {
    origin: (origin, callback) => {
      // Allow requests without Origin header (server-to-server, curl, health checks)
      if (!origin) {
        return callback(null, true);
      }

      const normalizedRequestOrigin = normalizeOrigin(origin);
      if (
        allowedOrigins.includes(normalizedRequestOrigin) ||
        (!isProduction && allowedOrigins.includes('*'))
      ) {
        return callback(null, true);
      }

      return callback(new Error(`CORS policy violation: origin ${origin} is not allowed.`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    optionsSuccessStatus: 204
  };
};
