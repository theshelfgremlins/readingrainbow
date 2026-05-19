// Edge Function — streams Dropbox file with correct Content-Disposition header
// Runs at the CDN edge, true streaming, no memory limits

export default async (request) => {
  const url = new URL(request.url);
  const fileUrl = url.searchParams.get('url');
  const filename = url.searchParams.get('filename');

  if (!fileUrl || !filename) {
    return new Response('Missing url or filename', { status: 400 });
  }

  // Only allow Dropbox CDN URLs
  if (!fileUrl.includes('dropboxusercontent.com') && !fileUrl.includes('dropbox.com')) {
    return new Response('Only Dropbox URLs allowed', { status: 403 });
  }

  // Strip any .mp4 Dropbox appends to .m4b files
  const cleanName = filename.replace(/\.m4b\.mp4$/i, '.m4b').replace(/\.mp3\.mp4$/i, '.mp3');
  const contentType = cleanName.endsWith('.m4b') ? 'audio/x-m4b'
                    : cleanName.endsWith('.mp3') ? 'audio/mpeg'
                    : 'application/octet-stream';

  try {
    // Fetch from Dropbox — response.body is a ReadableStream, passed straight through
    const upstream = await fetch(fileUrl);
    if (!upstream.ok) {
      return new Response('Upstream error: ' + upstream.status, { status: upstream.status });
    }

    return new Response(upstream.body, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `attachment; filename="${cleanName}"`,
        // Prevent ALL caching at every level
        'Cache-Control': 'no-store, no-cache, must-revalidate, private',
        'Pragma': 'no-cache',
        'Surrogate-Control': 'no-store',
        'CDN-Cache-Control': 'no-store',
        'Netlify-CDN-Cache-Control': 'no-store',
        'Vary': '*',
        'Access-Control-Allow-Origin': '*',
        ...(upstream.headers.get('content-length') && {
          'Content-Length': upstream.headers.get('content-length')
        }),
      },
    });
  } catch (e) {
    return new Response('Proxy error: ' + e.message, { status: 500 });
  }
};

export const config = { path: '/proxy' };
