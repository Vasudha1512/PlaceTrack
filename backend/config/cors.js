const INVISIBLE_CHAR_REGEX = /[\uFEFF\u200B-\u200D\u2060\u00A0]/g;
const WRAPPING_QUOTES_REGEX = /^['"\u2018\u2019\u201C\u201D]+|['"\u2018\u2019\u201C\u201D]+$/g;
const CLIENT_URL_PREFIX_REGEX = /^CLIENT_URL\s*=\s*/i;

const cleanRawFragment = (value) => {
  if (typeof value !== 'string') return '';
  let cleaned = value.replace(INVISIBLE_CHAR_REGEX, '').trim();
  cleaned = cleaned.replace(WRAPPING_QUOTES_REGEX, '').trim();
  cleaned = cleaned.replace(CLIENT_URL_PREFIX_REGEX, '').trim();
  cleaned = cleaned.replace(WRAPPING_QUOTES_REGEX, '').trim();
  return cleaned;
};

/**
 * Normalizes a single origin entry:
 * - Strips BOM, zero-width, NBSP characters, wrapping quotes (ordinary & smart), and accidental CLIENT_URL= prefix.
 * - Preserves '*' only as an explicit wildcard token (blocked in production by JWT startup guard and corsOptions).
 * - Canonicalizes valid HTTP/HTTPS URLs using URL.origin (lowercases scheme/host, strips default ports, paths, and trailing slashes).
 * - Rejects malformed or non-HTTP(S) entries by returning ''.
 */
export const normalizeOrigin = (rawOrigin) => {
  const cleaned = cleanRawFragment(rawOrigin);
  if (!cleaned) return '';

  if (cleaned === '*') {
    return '*';
  }

  try {
    const parsed = new URL(cleaned);
    if ((parsed.protocol !== 'http:' && parsed.protocol !== 'https:') || !parsed.hostname) {
      return '';
    }
    if (parsed.username || parsed.password) {
      return '';
    }
    return parsed.origin;
  } catch {
    return '';
  }
};

/**
 * Parses comma-, semicolon-, or newline-separated origins from CLIENT_URL into a clean, deduplicated array.
 */
export const parseConfiguredOrigins = (clientUrl) => {
  const preCleaned = cleanRawFragment(clientUrl);
  if (!preCleaned) {
    return [];
  }

  return Array.from(
    new Set(
      preCleaned
        .split(/[,;\r\n]+/)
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
        normalizedRequestOrigin &&
        normalizedRequestOrigin !== '*' &&
        allowedOrigins.includes(normalizedRequestOrigin)
      ) {
        return callback(null, true);
      }

      if (!isProduction && allowedOrigins.includes('*')) {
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
