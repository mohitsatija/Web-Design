const http = require('http');
const { app, init } = require('../../server');

let serverPromise = null;

function ensureLocalBridge() {
  if (!serverPromise) {
    serverPromise = (async () => {
      await init();
      const server = http.createServer(app);
      await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
      return server.address().port;
    })();
  }
  return serverPromise;
}

exports.handler = async (event) => {
  const port = await ensureLocalBridge();
  const strippedPath = event.path.replace(/^\/\.netlify\/functions\/api/, '') || '/';
  const qs = event.rawQuery ? `?${event.rawQuery}` : '';
  const url = `http://127.0.0.1:${port}${strippedPath}${qs}`;

  const headers = { ...(event.headers || {}) };
  delete headers.host;
  delete headers['content-length'];

  const body =
    event.body && !['GET', 'HEAD'].includes(event.httpMethod)
      ? event.isBase64Encoded
        ? Buffer.from(event.body, 'base64')
        : event.body
      : undefined;

  const resp = await fetch(url, {
    method: event.httpMethod,
    headers,
    body,
  });

  const respBuf = Buffer.from(await resp.arrayBuffer());
  const outHeaders = {};
  resp.headers.forEach((v, k) => {
    if (k.toLowerCase() !== 'content-encoding' && k.toLowerCase() !== 'transfer-encoding') {
      outHeaders[k] = v;
    }
  });

  const contentType = resp.headers.get('content-type') || '';
  const isText = /text|json|javascript|xml|yaml|svg/.test(contentType);

  return {
    statusCode: resp.status,
    headers: outHeaders,
    body: isText ? respBuf.toString('utf8') : respBuf.toString('base64'),
    isBase64Encoded: !isText,
  };
};
