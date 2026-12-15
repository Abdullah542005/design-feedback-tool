import crypto from 'crypto';
import path from 'path';
import { BlobServiceClient } from '@azure/storage-blob';

let containerClient = null;

function getContainerClient() {
  if (!containerClient) {
    const connStr = process.env.AZURE_STORAGE_CONNECTION_STRING;
    const containerName = process.env.AZURE_STORAGE_CONTAINER || 'designs';
    if (!connStr) {
      throw new Error('AZURE_STORAGE_CONNECTION_STRING is missing');
    }
    const blobService = BlobServiceClient.fromConnectionString(connStr);
    containerClient = blobService.getContainerClient(containerName);
  }
  return containerClient;
}

export async function uploadDesignBlob(buffer, originalName, mimeType) {
  const client = getContainerClient();
  await client.createIfNotExists({ access: 'blob' });

  const ext = path.extname(originalName || '').toLowerCase() || '.png';
  const blobName = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
  const blockBlobClient = client.getBlockBlobClient(blobName);

  await blockBlobClient.uploadData(buffer, {
    blobHTTPHeaders: {
      blobContentType: mimeType || 'image/png',
      blobCacheControl: 'public, max-age=31536000',
    },
  });

  return {
    imageUrl: blockBlobClient.url,
    blobName,
  };
}