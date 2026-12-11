/** Public address of the site, used for share cards and the sitemap. */
export const SITE_URL = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : "https://omni-desk-ten.vercel.app";
