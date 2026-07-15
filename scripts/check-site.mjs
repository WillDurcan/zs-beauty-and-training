import { createHash } from "node:crypto";
import { access, readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = new URL("../", import.meta.url);
const siteDir = new URL("../site/", import.meta.url);
const sitePath = fileURLToPath(siteDir);
const templateIdentity = {
  packageName: "mixtus-website-template",
  siteName: "Mixtus Website Template",
  siteUrl: "https://template.spartan-home-ops.uk",
  previewMarker: "Mixtus Website Template placeholder - replace for customer sites",
};
const requiredFiles = [
  "index.html",
  "404.html",
  "robots.txt",
  "sitemap.xml",
  "site.webmanifest",
  "nginx.conf",
  "assets/images/social-preview.png",
  "assets/icons/favicon.ico",
  "assets/icons/favicon-16x16.png",
  "assets/icons/favicon-32x32.png",
  "assets/icons/apple-touch-icon.png",
  "assets/icons/android-chrome-192x192.png",
  "assets/icons/android-chrome-512x512.png",
];
const failures = [];

function expect(condition, message) {
  if (!condition) failures.push(message);
}

async function exists(target) {
  try {
    await access(target);
    return true;
  } catch {
    return false;
  }
}

async function readJson(target, label) {
  try {
    return JSON.parse(await readFile(target, "utf8"));
  } catch (error) {
    failures.push(`${label} must exist and contain valid JSON: ${error.message}`);
    return {};
  }
}

async function readSiteFile(relativePath, encoding = "utf8") {
  try {
    return await readFile(path.join(sitePath, relativePath), encoding);
  } catch {
    return encoding ? "" : Buffer.alloc(0);
  }
}

async function listHtmlFiles(directory = sitePath) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const absolutePath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...await listHtmlFiles(absolutePath));
    } else if (entry.isFile() && entry.name.endsWith(".html")) {
      files.push(path.relative(sitePath, absolutePath).split(path.sep).join("/"));
    }
  }
  return files.sort();
}

function pngSize(buffer) {
  const pngSignature = "89504e470d0a1a0a";
  if (buffer.length < 24 || buffer.subarray(0, 8).toString("hex") !== pngSignature) return null;
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
  };
}

function sha256(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

function tagAttributes(tag) {
  const attributes = {};
  for (const match of tag.matchAll(/([:\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
    attributes[match[1].toLowerCase()] = decodeHtmlEntities(match[2] ?? match[3] ?? "");
  }
  return attributes;
}

function decodeHtmlEntities(value) {
  const namedEntities = {
    amp: "&",
    apos: "'",
    gt: ">",
    lt: "<",
    quot: '"',
  };
  return value.replace(/&(#(?:x[0-9a-f]+|\d+)|[a-z]+);/gi, (entity, code) => {
    const normalizedCode = code.toLowerCase();
    const codePoint = normalizedCode.startsWith("#x")
      ? Number.parseInt(normalizedCode.slice(2), 16)
      : normalizedCode.startsWith("#")
        ? Number.parseInt(normalizedCode.slice(1), 10)
        : null;
    if (codePoint !== null) {
      return Number.isInteger(codePoint) && codePoint <= 0x10ffff ? String.fromCodePoint(codePoint) : entity;
    }
    return namedEntities[normalizedCode] ?? entity;
  });
}

function metaContent(html, attribute, value) {
  for (const match of html.matchAll(/<meta\b[^>]*>/gi)) {
    const attributes = tagAttributes(match[0]);
    if (attributes[attribute]?.toLowerCase() === value.toLowerCase()) {
      return attributes.content;
    }
  }
  return undefined;
}

function titleContent(html) {
  const title = html.match(/<title>([\s\S]*?)<\/title>/i)?.[1].trim();
  return title ? decodeHtmlEntities(title) : title;
}

function hasLink(html, expectedAttributes) {
  for (const match of html.matchAll(/<link\b[^>]*>/gi)) {
    const attributes = tagAttributes(match[0]);
    if (Object.entries(expectedAttributes).every(([name, value]) => attributes[name] === value)) {
      return true;
    }
  }
  return false;
}

function expectedSocialImageUrl(siteUrl, socialImagePath) {
  try {
    return new URL(socialImagePath, `${siteUrl}/`).href;
  } catch {
    return "";
  }
}

const config = await readJson(new URL("site.config.json", rootDir), "site.config.json");
const packageData = await readJson(new URL("package.json", rootDir), "package.json");
const manifestData = await readJson(new URL("site/site.webmanifest", rootDir), "site/site.webmanifest");
const mode = config.mode;
const siteName = config.siteName?.trim() ?? "";
const siteUrl = config.siteUrl?.replace(/\/+$/, "") ?? "";
const homeTitle = config.homeTitle?.trim() ?? "";
const stylesheetHref = config.stylesheetHref?.trim() ?? "";
const socialPreview = config.socialPreview ?? {};
const socialImagePath = socialPreview.path?.trim() ?? "";
const socialImageAlt = socialPreview.alt?.trim() ?? "";
const socialImageUrl = expectedSocialImageUrl(siteUrl, socialImagePath);

expect(["template", "customer"].includes(mode), 'site.config.json mode must be "template" or "customer".');
expect(Boolean(siteName), "site.config.json must define siteName.");
expect(Boolean(homeTitle), "site.config.json must define homeTitle.");
expect(Boolean(stylesheetHref), "site.config.json must define stylesheetHref.");
expect(/^https:\/\//.test(siteUrl), "site.config.json siteUrl must be an absolute HTTPS URL.");
expect(socialImagePath.startsWith("/"), "site.config.json socialPreview.path must be root-relative.");
expect(!socialImagePath.includes(".."), "site.config.json socialPreview.path must stay inside site/.");
expect(Boolean(socialImageAlt), "site.config.json socialPreview.alt must describe the customer preview image.");
expect(socialPreview.type === "image/png", "The social preview must declare image/png.");
expect(socialPreview.width === 1200 && socialPreview.height === 630, "The social preview config must declare 1200x630 dimensions.");
expect(/^[a-f0-9]{64}$/.test(socialPreview.reviewedSha256 ?? ""), "Visually review the social preview, then record its SHA-256 in site.config.json socialPreview.reviewedSha256.");

if (mode === "template") {
  expect(packageData.name === templateIdentity.packageName, "Template mode is only valid for the template package.");
  expect(siteName === templateIdentity.siteName, "Template mode must retain the template siteName.");
  expect(siteUrl === templateIdentity.siteUrl, "Template mode must retain the template siteUrl.");
  if (process.env.GITHUB_REPOSITORY) {
    expect(process.env.GITHUB_REPOSITORY.endsWith(`/${templateIdentity.packageName}`), "A customer repository must change site.config.json mode to customer.");
  }
} else if (mode === "customer") {
  expect(packageData.name !== templateIdentity.packageName, "Customer mode must replace the template package name.");
  expect(siteName !== templateIdentity.siteName, "Customer mode must replace the template site name.");
  expect(siteUrl !== templateIdentity.siteUrl, "Customer mode must replace the template site URL.");
  expect(homeTitle.startsWith(siteName), "Customer homeTitle must start with the exact customer siteName.");
  expect(socialImageAlt.includes(siteName), "Customer socialPreview.alt must include the exact customer siteName.");
}

for (const file of requiredFiles) {
  expect(await exists(path.join(sitePath, file)), `Missing required site file: ${file}`);
}

const htmlFiles = await listHtmlFiles();
expect(htmlFiles.includes("index.html"), "The site must contain index.html.");

const index = await readSiteFile("index.html");
const nginx = await readSiteFile("nginx.conf");
const css = await readSiteFile("assets/css/styles.css");

expect(index.includes("<main"), "Homepage should include a main landmark.");
expect(nginx.includes("location = /healthz"), "Nginx config must expose /healthz.");
expect(nginx.includes("listen 8080"), "Nginx config must listen on port 8080.");
expect(css.includes("overflow-x: clip") && css.includes("100svh") && css.includes("text-size-adjust: 100%"), "Template CSS should include the iOS visual viewport overflow guard.");
expect(css.includes("env(safe-area-inset-left)") && css.includes("env(safe-area-inset-right)"), "Template CSS should keep page gutters clear of iOS safe areas.");
expect(css.includes("button,") && css.includes("input,") && css.includes("max-width: 100%;") && css.includes("max-inline-size: 100%;"), "Template CSS should constrain interactive controls to the mobile viewport.");
expect(manifestData.name === siteName, "site.webmanifest name must exactly match site.config.json siteName.");
expect(Boolean(manifestData.short_name?.trim()), "Manifest should include a non-empty short_name.");
expect(Array.isArray(manifestData.icons), "Manifest should include installable icons.");
expect(manifestData.icons?.some((icon) => icon.src === "/assets/icons/android-chrome-192x192.png" && icon.sizes === "192x192"), "Manifest is missing the 192x192 icon.");
expect(manifestData.icons?.some((icon) => icon.src === "/assets/icons/android-chrome-512x512.png" && icon.sizes === "512x512"), "Manifest is missing the 512x512 icon.");

if (mode === "template") {
  expect(index.includes("route-strip"), "Template homepage should include a pre-footer route section before the footer.");
  expect(index.includes("Pick your route:"), "Template homepage route prompt should be visible before the footer.");
}

const seenSocialUrls = new Map();
let shareablePageCount = 0;

for (const file of htmlFiles) {
  const html = await readSiteFile(file);
  const title = titleContent(html);
  const robots = metaContent(html, "name", "robots") ?? "";
  const isShareable = !/\bnoindex\b/i.test(robots);

  expect(!/lh3\.googleusercontent|aida-public|images\.unsplash|placehold\.co|placekitten|loremflickr/i.test(html), `${file} references generated, stock, or placeholder imagery.`);
  expect(html.includes('<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">'), `${file} should use the iOS-safe viewport-fit configuration.`);
  expect(html.includes(`href="${stylesheetHref}"`), `${file} should link the cache-busted stylesheet configured in site.config.json.`);
  expect(Boolean(title), `${file} must include a non-empty title.`);
  expect(hasLink(html, { rel: "icon", href: "/assets/icons/favicon.ico", sizes: "any" }), `${file} is missing the ICO favicon link.`);
  expect(hasLink(html, { rel: "icon", type: "image/png", sizes: "32x32", href: "/assets/icons/favicon-32x32.png" }), `${file} is missing the 32x32 favicon link.`);
  expect(hasLink(html, { rel: "icon", type: "image/png", sizes: "16x16", href: "/assets/icons/favicon-16x16.png" }), `${file} is missing the 16x16 favicon link.`);
  expect(hasLink(html, { rel: "apple-touch-icon", href: "/assets/icons/apple-touch-icon.png" }), `${file} is missing the Apple touch icon link.`);
  expect(hasLink(html, { rel: "manifest", href: "/site.webmanifest" }), `${file} is missing the web manifest link.`);

  for (const match of html.matchAll(/<img\b[^>]*>/gi)) {
    const attributes = tagAttributes(match[0]);
    const src = attributes.src ?? "<unknown>";
    expect(Object.hasOwn(attributes, "alt") && Boolean(attributes.alt.trim()), `Image ${src} in ${file} is missing alt text.`);
    if (!/^https?:/.test(src) && !src.startsWith("data:")) {
      const normalizedSrc = src.startsWith("/") ? src.slice(1) : path.posix.join(path.posix.dirname(file), src);
      expect(await exists(path.join(sitePath, normalizedSrc)), `Image path in ${file} does not exist: ${src}`);
    }
  }

  if (!isShareable) continue;
  shareablePageCount += 1;

  const description = metaContent(html, "name", "description");
  const ogTitle = metaContent(html, "property", "og:title");
  const ogUrl = metaContent(html, "property", "og:url");
  const ogImage = metaContent(html, "property", "og:image");
  const ogImageAlt = metaContent(html, "property", "og:image:alt");
  const twitterTitle = metaContent(html, "name", "twitter:title");

  expect(title.startsWith(siteName), `${file} title must start with the exact siteName: ${siteName}`);
  expect(file !== "index.html" || title === homeTitle, "Homepage title must exactly match site.config.json homeTitle.");
  expect(metaContent(html, "property", "og:site_name") === siteName, `${file} og:site_name must exactly match site.config.json siteName.`);
  expect(ogTitle === title, `${file} og:title must exactly match its title.`);
  expect(twitterTitle === title, `${file} twitter:title must exactly match its title.`);
  expect(Boolean(description), `${file} must include a meta description.`);
  expect(metaContent(html, "property", "og:description") === description, `${file} og:description must match its meta description.`);
  expect(metaContent(html, "name", "twitter:description") === description, `${file} twitter:description must match its meta description.`);
  expect(metaContent(html, "property", "og:type") === "website", `${file} must declare og:type as website.`);
  expect(/^https:\/\//.test(ogUrl ?? "") && ogUrl.startsWith(`${siteUrl}/`), `${file} og:url must use the configured production siteUrl.`);
  expect(ogImage === socialImageUrl, `${file} og:image must use the configured social preview URL.`);
  expect(metaContent(html, "property", "og:image:secure_url") === socialImageUrl, `${file} og:image:secure_url must match og:image.`);
  expect(metaContent(html, "property", "og:image:type") === socialPreview.type, `${file} og:image:type must match site.config.json.`);
  expect(metaContent(html, "property", "og:image:width") === String(socialPreview.width), `${file} og:image:width must match site.config.json.`);
  expect(metaContent(html, "property", "og:image:height") === String(socialPreview.height), `${file} og:image:height must match site.config.json.`);
  expect(ogImageAlt === socialImageAlt, `${file} og:image:alt must match site.config.json.`);
  expect(metaContent(html, "name", "twitter:card") === "summary_large_image", `${file} must use a summary_large_image Twitter card.`);
  expect(metaContent(html, "name", "twitter:image") === socialImageUrl, `${file} twitter:image must match og:image.`);
  expect(metaContent(html, "name", "twitter:image:alt") === socialImageAlt, `${file} twitter:image:alt must match site.config.json.`);

  if (ogUrl) {
    expect(!seenSocialUrls.has(ogUrl), `${file} reuses the og:url already used by ${seenSocialUrls.get(ogUrl)}.`);
    seenSocialUrls.set(ogUrl, file);
  }
}

expect(shareablePageCount > 0, "The site must have at least one shareable page with complete link-preview metadata.");

const socialPreviewRelativePath = socialImagePath.replace(/^\//, "");
const socialPreviewBuffer = await readSiteFile(socialPreviewRelativePath, null);
const socialPreviewSize = pngSize(socialPreviewBuffer);
const socialPreviewSha256 = sha256(socialPreviewBuffer);
expect(socialPreviewSize?.width === 1200 && socialPreviewSize?.height === 630, "Social preview image must be a real 1200x630 PNG.");
expect(socialPreviewSha256 === socialPreview.reviewedSha256, `Social preview changed after visual review. Inspect it at full and thumbnail size, then set reviewedSha256 to ${socialPreviewSha256}.`);

if (mode === "customer") {
  expect(!socialPreviewBuffer.includes(Buffer.from(templateIdentity.previewMarker)), "Customer mode cannot ship the generated template social preview. Replace it with customer-specific artwork.");
  const publicSiteText = await Promise.all(htmlFiles.map((file) => readSiteFile(file)));
  expect(!publicSiteText.some((html) => html.includes(templateIdentity.siteName) || html.includes(templateIdentity.siteUrl)), "Customer pages still contain the template site name or URL.");
}

const requiredPngSizes = {
  "assets/icons/favicon-16x16.png": [16, 16],
  "assets/icons/favicon-32x32.png": [32, 32],
  "assets/icons/apple-touch-icon.png": [180, 180],
  "assets/icons/android-chrome-192x192.png": [192, 192],
  "assets/icons/android-chrome-512x512.png": [512, 512],
};

for (const [file, [width, height]] of Object.entries(requiredPngSizes)) {
  const size = pngSize(await readSiteFile(file, null));
  expect(size?.width === width && size?.height === height, `${file} should be a ${width}x${height} PNG.`);
}

if (failures.length > 0) {
  console.error("Mixtus website checks failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log(`Mixtus website checks passed for ${siteName} (${shareablePageCount} shareable page${shareablePageCount === 1 ? "" : "s"}).`);
