// Direct local NestJS API (the production reverse proxy strips /api).
export const storefrontConfig = {
  catalogOnly: false,
  apiBase: 'http://localhost:3000',
  checkoutTestSiteKey: '1x00000000000000000000AA' as string | null,
};
