// Local dev only. No staff, checkout, auth, or other ERP endpoints are proxied.
const catalogPath =
  /^\/api\/storefront\/v1\/products(?:\/[a-z0-9]+(?:-[a-z0-9]+)*(?:\/media\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})?)?$/i;

module.exports = {
  '^/api/storefront/v1/products(?:/|\\?|$)': {
    target: 'https://world.korafc.com',
    secure: true,
    changeOrigin: true,
    bypass(req) {
      // Only public catalog GET/HEAD, with the exact catalog/detail/media paths.
      if (!['GET', 'HEAD'].includes(req.method) || !catalogPath.test(req.url.split('?')[0])) {
        return false;
      }
    },
    configure(proxy) {
      proxy.on('proxyReq', (outgoing) => {
        for (const header of [
          'authorization',
          'cookie',
          'origin',
          'referer',
          'proxy-authorization',
        ]) {
          outgoing.removeHeader(header);
        }
      });
      proxy.on('proxyRes', (response) => {
        delete response.headers['set-cookie'];
      });
    },
  },
};
