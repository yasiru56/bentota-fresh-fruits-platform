/**
 * Settings from environment variables, read on the server at run time, so the
 * same build (and Docker image) works on a laptop, on AWS and in Kubernetes.
 * Nothing here is sent to the browser.
 */
export const env = {
  /** Public address of the shop: links, sitemap and social previews. */
  siteUrl: process.env.SITE_URL ?? "http://localhost:3000",
  /** Internal address of the API. Only the web server talks to it. */
  apiUrl: (process.env.API_URL ?? "http://localhost:4000").replace(/\/$/, ""),
};
