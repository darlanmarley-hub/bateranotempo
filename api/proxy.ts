import type { IncomingMessage, ServerResponse } from 'http';

export default async function handler(req: IncomingMessage & { query?: Record<string, string> }, res: ServerResponse) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', '*');
    res.statusCode = 200;
    res.end();
    return;
  }

  try {
    const requestUrl = new URL(req.url || '', 'http://localhost');
    const rawUrl = requestUrl.searchParams.get('url');

    if (!rawUrl) {
      res.statusCode = 400;
      res.end('Missing url parameter');
      return;
    }

    const targetUrl = rawUrl.includes('www.dropbox.com')
      ? rawUrl.replace('www.dropbox.com', 'dl.dropboxusercontent.com')
      : rawUrl;

    const response = await fetch(targetUrl);

    if (!response.ok) {
      res.statusCode = response.status;
      res.end(`Failed to fetch media: ${response.statusText}`);
      return;
    }

    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', '*');

    const contentType = response.headers.get('content-type') || 'application/octet-stream';
    const contentLength = response.headers.get('content-length');

    res.setHeader('Content-Type', contentType);
    if (contentLength) {
      res.setHeader('Content-Length', contentLength);
    }

    const arrayBuffer = await response.arrayBuffer();
    res.end(Buffer.from(arrayBuffer));
  } catch (error: any) {
    console.error('Proxy error:', error);
    res.statusCode = 500;
    res.end(error.message || 'Internal server error');
  }
}
