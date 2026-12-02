/**
 * Format Dropbox URLs into direct inline streaming URLs compatible with mobile iOS/Android browsers.
 */
export function getDropboxDirectStreamUrl(url: string | undefined | null): string {
  if (!url || typeof url !== 'string') return '';
  let processed = url.trim();

  if (processed.includes('dropbox.com') || processed.includes('dropboxusercontent.com')) {
    processed = processed.replace('www.dropbox.com', 'dl.dropboxusercontent.com');
    if (processed.includes('dl=0')) {
      processed = processed.replace('dl=0', 'raw=1');
    }
    if (processed.includes('dl=1')) {
      processed = processed.replace('dl=1', 'raw=1');
    }
    if (!processed.includes('raw=1')) {
      const sep = processed.includes('?') ? '&' : '?';
      processed = `${processed}${sep}raw=1`;
    }
  }

  return processed;
}
