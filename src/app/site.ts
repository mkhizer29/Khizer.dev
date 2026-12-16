/**
 * The site's public address, for share previews, robots.txt and the sitemap.
 *
 * Vercel sets VERCEL_PROJECT_PRODUCTION_URL at build time to the project's
 * production domain (a custom domain if one is attached), so this follows
 * the live site without hardcoding it. Locally it's the dev server.
 */
export const SITE_URL = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : "http://localhost:3000";
