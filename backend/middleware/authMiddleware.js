const jwt = require('jsonwebtoken');

const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let cachedCerts = null;
let cachedCertsExpiresAt = 0;

const getFirebaseProjectId = () =>
  (process.env.FIREBASE_PROJECT_ID || 'task-management-8455c').trim();

const parseMaxAgeMs = (cacheControlHeader) => {
  if (!cacheControlHeader || typeof cacheControlHeader !== 'string') return 3600 * 1000;
  const match = cacheControlHeader.match(/max-age=(\d+)/i);
  return match ? Number(match[1]) * 1000 : 3600 * 1000;
};

const fetchFirebasePublicCerts = async (forceRefresh = false) => {
  if (!forceRefresh && cachedCerts && Date.now() < cachedCertsExpiresAt) {
    return cachedCerts;
  }

  const response = await fetch(FIREBASE_CERTS_URL);
  if (!response.ok) {
    throw new Error(`Failed to fetch Firebase public certificates (${response.status})`);
  }

  const certs = await response.json();
  const maxAgeMs = parseMaxAgeMs(response.headers.get('cache-control'));
  cachedCerts = certs;
  cachedCertsExpiresAt = Date.now() + Math.max(60_000, maxAgeMs);
  return certs;
};

const verifyFirebaseIdToken = async (token) => {
  const projectId = getFirebaseProjectId();
  const decodedHeader = jwt.decode(token, { complete: true });

  if (!decodedHeader || !decodedHeader.header || decodedHeader.header.alg !== 'RS256') {
    throw new Error('Invalid Firebase ID token algorithm');
  }

  const kid = decodedHeader.header.kid;
  if (!kid) {
    throw new Error('Missing Firebase token key ID');
  }

  let certs = await fetchFirebasePublicCerts(false);
  if (!certs[kid]) {
    certs = await fetchFirebasePublicCerts(true);
  }
  const cert = certs[kid];
  if (!cert) {
    throw new Error('Unknown Firebase signing key ID');
  }

  const payload = jwt.verify(token, cert, {
    algorithms: ['RS256'],
    audience: projectId,
    issuer: `https://securetoken.google.com/${projectId}`,
  });

  if (!payload || typeof payload.sub !== 'string' || !payload.sub.trim()) {
    throw new Error('Firebase token missing subject');
  }

  return {
    uid: payload.sub,
    userId: payload.sub,
    email: typeof payload.email === 'string' ? payload.email.toLowerCase() : '',
    name: typeof payload.name === 'string' ? payload.name : '',
    authType: 'firebase',
    firebaseIdToken: token,
  };
};

const getJwtSecret = () => {
  const secret = (process.env.JWT_SECRET || '').trim();
  if (secret) return secret;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET environment variable must be configured in production.');
  }
  return 'taskflow_dev_local_jwt_secret_key';
};

const verifyLocalJwt = (token) => {
  const decoded = jwt.verify(token, getJwtSecret(), {
    algorithms: ['HS256'],
  });
  const uid = decoded?.userId || decoded?.id || decoded?.sub;
  if (!uid) {
    throw new Error('Local JWT missing userId');
  }
  return {
    ...decoded,
    uid: String(uid),
    userId: String(uid),
    email: typeof decoded.email === 'string' ? decoded.email.toLowerCase() : '',
    authType: 'local',
  };
};

const authMiddleware = async (req, res, next) => {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  if (!token) {
    return res.status(401).json({
      code: 'UNAUTHENTICATED',
      message: 'Unauthorized - No authentication token provided.',
    });
  }

  try {
    const unverified = jwt.decode(token, { complete: true });
    const alg = unverified?.header?.alg;

    if (alg === 'RS256') {
      req.user = await verifyFirebaseIdToken(token);
      return next();
    }

    if (alg === 'HS256') {
      req.user = verifyLocalJwt(token);
      return next();
    }

    return res.status(401).json({
      code: 'INVALID_TOKEN',
      message: 'Unauthorized - Unsupported or invalid authentication token.',
    });
  } catch (error) {
    return res.status(401).json({
      code: 'INVALID_TOKEN',
      message: 'Unauthorized - Authentication token is invalid or expired.',
    });
  }
};

authMiddleware.verifyFirebaseIdToken = verifyFirebaseIdToken;
authMiddleware.getJwtSecret = getJwtSecret;

module.exports = authMiddleware;
