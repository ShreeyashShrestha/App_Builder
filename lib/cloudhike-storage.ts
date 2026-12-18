import "server-only";

import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

function storageConfig() {
  const { S3_ENDPOINT, S3_REGION, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY } = process.env;
  if (!S3_ENDPOINT || !S3_REGION || !S3_BUCKET || !S3_ACCESS_KEY_ID || !S3_SECRET_ACCESS_KEY) {
    throw new Error("CloudHike Storage is not configured");
  }
  return { endpoint: S3_ENDPOINT, region: S3_REGION, bucket: S3_BUCKET, accessKeyId: S3_ACCESS_KEY_ID, secretAccessKey: S3_SECRET_ACCESS_KEY };
}

let client: S3Client | undefined;
function getClient() {
  if (!client) {
    const config = storageConfig();
    client = new S3Client({
      endpoint: config.endpoint,
      region: config.region,
      forcePathStyle: true,
      requestChecksumCalculation: "WHEN_REQUIRED",
      credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
    });
  }
  return client;
}

export async function createUploadUrl(key: string, contentType: string) {
  const { bucket } = storageConfig();
  return getSignedUrl(getClient(), new PutObjectCommand({ Bucket: bucket, Key: key, ContentType: contentType }), { expiresIn: 60 });
}

export async function uploadAsset(key: string, contentType: string, body: Uint8Array) {
  const { bucket } = storageConfig();
  await getClient().send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: contentType }));
}

export async function inspectUploadedAsset(key: string) {
  const { bucket } = storageConfig();
  return getClient().send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
}

export async function deleteUploadedAssets(keys: string[]) {
  const { bucket } = storageConfig();
  await Promise.all(keys.map((key) => getClient().send(new DeleteObjectCommand({ Bucket: bucket, Key: key }))));
}

export async function createDownloadUrl(key: string, fileName: string) {
  const { bucket } = storageConfig();
  const safeName = fileName.replace(/[\r\n"\\]/g, "_");
  return getSignedUrl(getClient(), new GetObjectCommand({
    Bucket: bucket,
    Key: key,
    ResponseContentDisposition: `attachment; filename="${safeName}"`,
  }), { expiresIn: 300 });
}
