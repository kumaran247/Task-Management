const dns = require('dns');
const mongoose = require('mongoose');

const DEFAULT_PUBLIC_DNS_SERVERS = ['8.8.8.8', '1.1.1.1'];
const DNS_RETRY_ERROR_CODES = new Set([
  'ECONNREFUSED',
  'EREFUSED',
  'ETIMEOUT',
  'ESERVFAIL',
  'ENOTFOUND',
  'ENODATA',
]);

const parseDnsServers = (rawValue) =>
  String(rawValue || '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);

/**
 * Ensures Node.js c-ares SRV resolution can reach MongoDB Atlas SRV records
 * before Mongoose attempts `mongodb+srv://` discovery (fixes Windows Node.js
 * `querySrv ECONNREFUSED` when default c-ares servers fall back to 127.0.0.1).
 */
const configureDnsForSrv = async (uri) => {
  if (!uri || !uri.startsWith('mongodb+srv://')) {
    return;
  }

  const customServers = parseDnsServers(process.env.MONGODB_DNS_SERVERS);
  if (customServers.length > 0) {
    dns.setServers(customServers);
    console.log(`Configured custom DNS servers for MongoDB SRV lookup: ${customServers.join(', ')}`);
    return;
  }

  let srvHostname = '';
  try {
    srvHostname = new URL(uri).hostname;
  } catch {
    return;
  }

  if (!srvHostname) {
    return;
  }

  try {
    await dns.promises.resolveSrv(`_mongodb._tcp.${srvHostname}`);
  } catch (err) {
    if (DNS_RETRY_ERROR_CODES.has(err?.code)) {
      const previousServers = dns.getServers();
      dns.setServers(DEFAULT_PUBLIC_DNS_SERVERS);
      console.warn(
        `Default Node DNS SRV lookup failed (${err.code}; servers=${previousServers.join(', ') || 'none'}); using public DNS fallback (${DEFAULT_PUBLIC_DNS_SERVERS.join(', ')}) for MongoDB Atlas.`
      );
    }
  }
};

const connectDB = async () => {
  if (!process.env.MONGODB_URI) {
    console.warn('MONGODB_URI not configured; running without MongoDB connection.');
    return false;
  }

  if (mongoose.connection.readyState === 1 || mongoose.connection.readyState === 2) {
    return true;
  }

  await configureDnsForSrv(process.env.MONGODB_URI);

  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 10000,
    });
    console.log(`MongoDB Connected: ${conn.connection.host}`);
    return true;
  } catch (error) {
    console.error(`MongoDB connection unavailable (${error.code || 'ERR'}: ${error.message}). Firebase/AI routes remain active.`);
    return false;
  }
};

module.exports = connectDB;
module.exports.configureDnsForSrv = configureDnsForSrv;
