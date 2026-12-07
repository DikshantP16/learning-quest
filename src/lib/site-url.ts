function parseSiteUrl(value: string, requireHttps: boolean) {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("The configured site URL must be a valid absolute URL.");
  }

  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash ||
    (requireHttps && url.protocol !== "https:")
  ) {
    throw new Error("The configured site URL must be an HTTPS origin without a path or credentials.");
  }

  return url.origin;
}

function vercelOrigin(hostname: string | undefined) {
  if (!hostname) return undefined;
  return parseSiteUrl(`https://${hostname}`, true);
}

export function getSiteUrl() {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const vercelEnvironment = process.env.VERCEL_ENV;

  if (vercelEnvironment === "preview") {
    const previewUrl = vercelOrigin(process.env.VERCEL_URL);
    if (!previewUrl) throw new Error("VERCEL_URL is required for preview deployments.");
    return previewUrl;
  }

  if (vercelEnvironment === "production") {
    if (siteUrl) return parseSiteUrl(siteUrl, true);
    const productionUrl = vercelOrigin(process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL);
    if (!productionUrl) throw new Error("Configure NEXT_PUBLIC_SITE_URL or VERCEL_PROJECT_PRODUCTION_URL for production.");
    return productionUrl;
  }

  if (process.env.NODE_ENV === "production") {
    if (!siteUrl) throw new Error("Configure NEXT_PUBLIC_SITE_URL for production.");
    return parseSiteUrl(siteUrl, true);
  }

  return siteUrl ? parseSiteUrl(siteUrl, false) : "http://localhost:3000";
}
