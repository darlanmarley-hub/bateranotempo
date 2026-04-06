export async function downloadMedia(url: string): Promise<void> {
  const cache = await caches.open('app-media-cache-v1');
  
  // We use no-cors because Dropbox URLs might not have CORS headers for direct fetch
  // This will store an opaque response in the cache, which the Service Worker can serve
  // to <audio> and <video> tags.
  const request = new Request(url, { mode: 'no-cors' });
  const response = await fetch(request);
  
  await cache.put(request, response);
}

export async function isMediaDownloaded(url: string): Promise<boolean> {
  const cache = await caches.open('app-media-cache-v1');
  const response = await cache.match(url);
  return !!response;
}

export async function removeMedia(url: string): Promise<void> {
  const cache = await caches.open('app-media-cache-v1');
  await cache.delete(url);
}
