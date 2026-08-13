import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system';
import { fetchWithRetry } from './fetchWithRetry';

const LOG_PREFIX = '[UpdateManager]';

export class UpdateError extends Error {
  constructor(message, cause) {
    super(message);
    this.name = 'UpdateError';
    this.cause = cause;
  }
}

export async function downloadUpdate({
  updateUrl,
  destFileName = 'update.bundle',
  retries = 3,
  baseDelayMs = 800,
}) {
  try {
    if (!updateUrl || typeof updateUrl !== 'string') {
      throw new UpdateError('Invalid update URL');
    }

    const cacheDir = FileSystem.cacheDirectory || FileSystem.documentDirectory;
    if (!cacheDir) throw new UpdateError('No writable cache/document directory');

    const destPath = `${cacheDir}${destFileName}`;
    console.log(LOG_PREFIX, 'Starting download', { updateUrl, destPath });

    // HEAD or simple GET to confirm reachability
    const probe = await fetchWithRetry(updateUrl, { method: 'GET' }, { retries: 1 });
    if (!probe || !probe.ok) {
      const status = probe ? probe.status : 'no-response';
      throw new UpdateError(`Update URL not reachable: ${status}`);
    }

    // Stream to file via FileSystem.createDownloadResumable
    const downloadResumable = FileSystem.createDownloadResumable(
      updateUrl,
      destPath,
      {},
      (progress) => {
        try {
          const pct = progress.totalBytesExpectedToWrite
            ? (progress.totalBytesWritten / progress.totalBytesExpectedToWrite) * 100
            : undefined;
          if (pct != null) console.log(LOG_PREFIX, `Progress: ${pct.toFixed(0)}%`);
        } catch {}
      }
    );

    let attempt = 0;
    while (true) {
      try {
        const result = await downloadResumable.downloadAsync();
        if (!result || !result.uri) throw new UpdateError('Download returned empty result');
        console.log(LOG_PREFIX, 'Downloaded to', result.uri);
        return { path: result.uri };
      } catch (e) {
        attempt += 1;
        const isLast = attempt > retries;
        console.log(LOG_PREFIX, 'Download error', { attempt, message: e?.message });
        if (isLast) throw new UpdateError('Download failed after retries', e);
        const delay = Math.min(baseDelayMs * Math.pow(2, attempt - 1), 5000);
        await new Promise(r => setTimeout(r, delay));
        try { await downloadResumable.pauseAsync(); } catch {}
        try { await downloadResumable.resumeAsync(); } catch {}
      }
    }
  } catch (e) {
    console.log(LOG_PREFIX, 'Fatal error', e?.message);
    throw e instanceof UpdateError ? e : new UpdateError('Uncaught error during update download', e);
  }
}

export async function applyUpdateIfNeeded({ updateUrl, onSuccess, onFailure }) {
  try {
    const { path } = await downloadUpdate({ updateUrl });
    // In a real app, verify signature/hash and then apply. Here we just log.
    console.log(LOG_PREFIX, 'Update downloaded at', path);
    onSuccess?.(path);
  } catch (e) {
    console.log(LOG_PREFIX, 'Update failed', e?.message, e?.cause?.message);
    onFailure?.(e);
  }
}


