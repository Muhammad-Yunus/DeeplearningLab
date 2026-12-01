import 'dotenv/config';
import {
  S3Client,
  HeadBucketCommand,
  CreateBucketCommand,
  PutObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  DeleteObjectCommand,
  DeleteObjectsCommand,
} from '@aws-sdk/client-s3';
import { Readable } from 'node:stream';

const RUSTFS_BUCKET = process.env.RUSTFS_BUCKET || 'deeplearninglab';
const RUSTFS_REGION = process.env.RUSTFS_REGION || 'us-east-1';
const RUSTFS_ENDPOINT = process.env.RUSTFS_ENDPOINT || '';
const RUSTFS_ACCESS_KEY = process.env.RUSTFS_ACCESS_KEY || '';
const RUSTFS_SECRET_KEY = process.env.RUSTFS_SECRET_KEY || '';

export function isRustFsConfigured(): boolean {
  return Boolean(RUSTFS_ENDPOINT && RUSTFS_ACCESS_KEY && RUSTFS_SECRET_KEY && RUSTFS_BUCKET);
}

let s3Client: S3Client | null = null;
let bucketEnsured = false;

export function getRustFsClient(): S3Client {
  if (!isRustFsConfigured()) {
    throw new Error('RustFS environment variables (RUSTFS_ENDPOINT, RUSTFS_ACCESS_KEY, RUSTFS_SECRET_KEY, RUSTFS_BUCKET) are required.');
  }
  if (!s3Client) {
    s3Client = new S3Client({
      region: RUSTFS_REGION,
      endpoint: RUSTFS_ENDPOINT,
      forcePathStyle: true,
      credentials: {
        accessKeyId: RUSTFS_ACCESS_KEY,
        secretAccessKey: RUSTFS_SECRET_KEY,
      },
    });
  }
  return s3Client;
}

export function getRustFsConfigSummary() {
  return {
    configured: isRustFsConfigured(),
    bucket: RUSTFS_BUCKET,
    region: RUSTFS_REGION,
    endpoint: RUSTFS_ENDPOINT,
  };
}

export async function ensureRustFsBucket(): Promise<void> {
  if (!isRustFsConfigured() || bucketEnsured) return;
  const client = getRustFsClient();
  try {
    await client.send(new HeadBucketCommand({ Bucket: RUSTFS_BUCKET }));
    bucketEnsured = true;
  } catch (err: any) {
    const code = err?.$metadata?.httpStatusCode;
    if (code === 404 || err?.name === 'NotFound' || err?.Code === 'NoSuchBucket') {
      await client.send(new CreateBucketCommand({ Bucket: RUSTFS_BUCKET }));
      bucketEnsured = true;
    } else {
      throw err;
    }
  }
}

export async function uploadToRustFs(
  key: string,
  body: Buffer | Uint8Array | string,
  contentType = 'application/octet-stream'
): Promise<{ bucket: string; key: string; etag?: string; size: number }> {
  await ensureRustFsBucket();
  const client = getRustFsClient();
  const buf = typeof body === 'string' ? Buffer.from(body, 'utf8') : Buffer.from(body);
  const res = await client.send(
    new PutObjectCommand({
      Bucket: RUSTFS_BUCKET,
      Key: key,
      Body: buf,
      ContentType: contentType,
    })
  );
  return {
    bucket: RUSTFS_BUCKET,
    key,
    etag: res.ETag?.replace(/"/g, ''),
    size: buf.length,
  };
}

export async function downloadFromRustFs(key: string): Promise<{ buffer: Buffer; contentType: string }> {
  const client = getRustFsClient();
  const res = await client.send(
    new GetObjectCommand({
      Bucket: RUSTFS_BUCKET,
      Key: key,
    })
  );
  const body = res.Body;
  if (!body) {
    throw new Error(`Empty RustFS object body for key: ${key}`);
  }
  const chunks: Buffer[] = [];
  if (body instanceof Readable) {
    for await (const chunk of body) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
  } else if (typeof (body as any).transformToByteArray === 'function') {
    const bytes = await (body as any).transformToByteArray();
    chunks.push(Buffer.from(bytes));
  }
  return {
    buffer: Buffer.concat(chunks),
    contentType: res.ContentType || 'application/octet-stream',
  };
}

export async function listRustFsObjects(prefix = ''): Promise<
  Array<{
    key: string;
    size: number;
    lastModified: string | null;
    etag: string | null;
  }>
> {
  await ensureRustFsBucket();
  const client = getRustFsClient();
  const res = await client.send(
    new ListObjectsV2Command({
      Bucket: RUSTFS_BUCKET,
      Prefix: prefix,
      MaxKeys: 500,
    })
  );
  return (res.Contents || []).map((obj) => ({
    key: obj.Key || '',
    size: obj.Size || 0,
    lastModified: obj.LastModified ? obj.LastModified.toISOString() : null,
    etag: obj.ETag ? obj.ETag.replace(/"/g, '') : null,
  }));
}

export async function deleteFromRustFs(key: string): Promise<void> {
  const client = getRustFsClient();
  await client.send(
    new DeleteObjectCommand({
      Bucket: RUSTFS_BUCKET,
      Key: key,
    })
  );
}

export async function deletePrefixFromRustFs(prefix: string): Promise<number> {
  if (!isRustFsConfigured() || !prefix) return 0;
  await ensureRustFsBucket();
  const client = getRustFsClient();
  let continuationToken: string | undefined;
  let deleted = 0;

  do {
    const listRes = await client.send(
      new ListObjectsV2Command({
        Bucket: RUSTFS_BUCKET,
        Prefix: prefix,
        MaxKeys: 1000,
        ContinuationToken: continuationToken,
      })
    );
    const keys = (listRes.Contents || [])
      .map((obj) => obj.Key)
      .filter((k): k is string => Boolean(k));

    if (keys.length > 0) {
      await client.send(
        new DeleteObjectsCommand({
          Bucket: RUSTFS_BUCKET,
          Delete: {
            Objects: keys.map((Key) => ({ Key })),
            Quiet: true,
          },
        })
      );
      deleted += keys.length;
    }

    continuationToken = listRes.IsTruncated ? listRes.NextContinuationToken : undefined;
  } while (continuationToken);

  return deleted;
}

export async function checkRustFsHealth(): Promise<{ connected: boolean; bucket: string; endpoint: string; error?: string }> {
  if (!isRustFsConfigured()) {
    return { connected: false, bucket: RUSTFS_BUCKET, endpoint: RUSTFS_ENDPOINT, error: 'Not configured' };
  }
  try {
    await ensureRustFsBucket();
    return { connected: true, bucket: RUSTFS_BUCKET, endpoint: RUSTFS_ENDPOINT };
  } catch (err: any) {
    return {
      connected: false,
      bucket: RUSTFS_BUCKET,
      endpoint: RUSTFS_ENDPOINT,
      error: err?.message || 'Connection failed',
    };
  }
}
