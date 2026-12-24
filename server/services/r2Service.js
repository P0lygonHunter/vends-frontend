/**
 * Cloudflare R2 (S3-compatible) storage helper.
 * When R2 env vars are missing, isEnabled() is false and callers keep Mongo/base64 behaviour.
 *
 * Required env (Vercel):
 *   R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME
 * Optional:
 *   R2_PUBLIC_URL — public base URL (custom domain or r2.dev). Signed URLs work without it.
 */

const crypto = require('crypto');

function isEnabled() {
  return !!(
    process.env.R2_ACCOUNT_ID &&
    process.env.R2_ACCESS_KEY_ID &&
    process.env.R2_SECRET_ACCESS_KEY &&
    process.env.R2_BUCKET_NAME
  );
}

let _client = null;
function getClient() {
  if (_client) return _client;
  if (!isEnabled()) return null;
  const { S3Client } = require('@aws-sdk/client-s3');
  _client = new S3Client({
    region: 'auto',
    endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
    },
  });
  return _client;
}

function bucket() {
  return process.env.R2_BUCKET_NAME;
}

function buildKey(schoolId, folder, fileName) {
  const safe = String(fileName || 'file')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .slice(0, 80);
  const id = crypto.randomUUID();
  return `schools/${schoolId}/${folder || 'docs'}/${id}-${safe}`;
}

async function uploadBuffer({ schoolId, folder, fileName, mimeType, buffer }) {
  if (!isEnabled()) {
    const err = new Error('R2 is not configured.');
    err.status = 503;
    throw err;
  }
  const { PutObjectCommand } = require('@aws-sdk/client-s3');
  const key = buildKey(schoolId, folder, fileName);
  const client = getClient();
  await client.send(
    new PutObjectCommand({
      Bucket: bucket(),
      Key: key,
      Body: buffer,
      ContentType: mimeType || 'application/octet-stream',
    })
  );
  const publicBase = (process.env.R2_PUBLIC_URL || '').replace(/\/$/, '');
  const url = publicBase ? `${publicBase}/${key}` : '';
  return { key, url, size: buffer.length };
}

function bufferFromFileData(fileData) {
  if (!fileData) return Buffer.alloc(0);
  const s = String(fileData);
  const m = /^data:[^;]+;base64,(.+)$/i.exec(s);
  const b64 = m ? m[1] : s;
  return Buffer.from(b64, 'base64');
}

async function uploadFromFileData({ schoolId, folder, fileName, mimeType, fileData }) {
  const buffer = bufferFromFileData(fileData);
  if (!buffer.length) {
    const err = new Error('Empty file data.');
    err.status = 400;
    throw err;
  }
  return uploadBuffer({ schoolId, folder, fileName, mimeType, buffer });
}

async function deleteObject(key) {
  if (!isEnabled() || !key) return;
  const { DeleteObjectCommand } = require('@aws-sdk/client-s3');
  const client = getClient();
  try {
    await client.send(new DeleteObjectCommand({ Bucket: bucket(), Key: key }));
  } catch (e) {
    if (e && e.name !== 'NoSuchKey') {
      console.warn('[r2] delete failed:', key, e.message);
    }
  }
}

async function getSignedDownloadUrl(key, expiresIn = 3600) {
  if (!isEnabled() || !key) return null;
  const { GetObjectCommand } = require('@aws-sdk/client-s3');
  const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
  const client = getClient();
  const cmd = new GetObjectCommand({ Bucket: bucket(), Key: key });
  return getSignedUrl(client, cmd, { expiresIn });
}

/**
 * Resolve display URL for a media field that may be R2 or legacy base64.
 * Mutates plain objects: sets screenshot / mediaData / proofImage to a usable src.
 */
async function resolveMediaUrl(doc, { dataField = 'screenshot', keyField = 'storageKey', providerField = 'storageProvider', expiresIn = 3600 } = {}) {
  if (!doc) return doc;
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  const provider = plain[providerField] || 'mongo';
  const key = plain[keyField];
  if (provider === 'r2' && key && isEnabled()) {
    try {
      const signed = await getSignedDownloadUrl(key, expiresIn);
      if (signed) plain[dataField] = signed;
    } catch (e) {
      console.warn('[r2] resolveMediaUrl failed:', e.message);
    }
  }
  // strip internal keys from client payloads if desired — keep for admin debug
  return plain;
}

async function resolveMediaList(list, opts) {
  if (!Array.isArray(list) || !list.length) return list || [];
  return Promise.all(list.map((item) => resolveMediaUrl(item, opts)));
}

/**
 * Prefer R2 upload for a base64 data-URL. Returns storage fields + size.
 * If R2 off or upload fails, falls back to mongo (keeps fileData).
 */
async function storeMediaPreferR2({ schoolId, folder, fileName, mimeType, fileData }) {
  const size = bufferFromFileData(fileData).length;
  if (!fileData || !size) {
    return { storageProvider: 'mongo', storageKey: '', fileData: '', size: 0, url: '' };
  }
  if (isEnabled()) {
    try {
      const uploaded = await uploadFromFileData({ schoolId, folder, fileName, mimeType, fileData });
      return {
        storageProvider: 'r2',
        storageKey: uploaded.key,
        fileData: '',
        size: uploaded.size || size,
        url: uploaded.url || '',
      };
    } catch (e) {
      console.warn('[r2] upload failed, falling back to mongo:', e.message);
    }
  }
  return {
    storageProvider: 'mongo',
    storageKey: '',
    fileData: String(fileData),
    size,
    url: '',
  };
}

function mimeFromDataUrl(dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string') return 'application/octet-stream';
  const m = /^data:([^;]+);base64,/i.exec(dataUrl);
  return m ? m[1] : 'application/octet-stream';
}

module.exports = {
  isEnabled,
  uploadBuffer,
  uploadFromFileData,
  deleteObject,
  getSignedDownloadUrl,
  buildKey,
  bufferFromFileData,
  resolveMediaUrl,
  resolveMediaList,
  storeMediaPreferR2,
  mimeFromDataUrl,
};
