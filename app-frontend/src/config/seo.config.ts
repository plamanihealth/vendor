import type { Metadata } from 'next';
import { buildCanonicalUrl, ROUTES } from './routes';
import { siteConfig } from './site.config';

interface PageMetadataOptions {
  title: string;
  description: string;
  path: string;
  noIndex?: boolean;
  absoluteTitle?: boolean;
}

/**
 * Builds consistent Next.js Metadata for public and private routes.
 * Ensures canonical, Open Graph, and Twitter tags match `trailingSlash: true`.
 */
export function buildPageMetadata({
  title,
  description,
  path,
  noIndex = false,
  absoluteTitle = false,
}: PageMetadataOptions): Metadata {
  const canonical = buildCanonicalUrl(path);
  const fullTitle = absoluteTitle ? title : `${title} — ${siteConfig.productName}`;

  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: noIndex ? undefined : { canonical },
    robots: noIndex
      ? {
          index: false,
          follow: false,
          nocache: true,
          googleBot: {
            index: false,
            follow: false,
          },
        }
      : {
          index: true,
          follow: true,
        },
    openGraph: {
      type: 'website',
      locale: siteConfig.locale,
      url: canonical,
      siteName: siteConfig.productName,
      title: fullTitle,
      description,
      images: [
        {
          url: siteConfig.ogImagePath,
          width: siteConfig.ogImageWidth,
          height: siteConfig.ogImageHeight,
          alt: siteConfig.ogImageAlt,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description,
      images: [siteConfig.ogImagePath],
    },
  };
}

export function buildHomeJsonLd(): Record<string, unknown> {
  const homeUrl = buildCanonicalUrl(ROUTES.home);
  const orgId = `${homeUrl}#organization`;
  const websiteId = `${homeUrl}#website`;

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': orgId,
        name: siteConfig.developerName,
        url: homeUrl,
        email: siteConfig.supportEmail,
        logo: `${siteConfig.url}/icon-512.png`,
      },
      {
        '@type': 'WebSite',
        '@id': websiteId,
        name: siteConfig.productName,
        url: homeUrl,
        publisher: {
          '@id': orgId,
        },
      },
      {
        '@type': 'SoftwareApplication',
        name: siteConfig.productName,
        operatingSystem: 'Android',
        applicationCategory: 'BusinessApplication',
        description: siteConfig.description,
        url: homeUrl,
        ...(siteConfig.downloadMode === 'play_store'
          ? { downloadUrl: siteConfig.playStoreUrl }
          : siteConfig.downloadMode === 'apk' && siteConfig.apkUrl
            ? { downloadUrl: siteConfig.apkUrl }
            : {}),
        identifier: siteConfig.packageId,
        publisher: {
          '@id': orgId,
        },
      },
    ],
  };
}

export function buildLegalPageJsonLd(page: {
  name: string;
  description: string;
  path: string;
}): Record<string, unknown> {
  const homeUrl = buildCanonicalUrl(ROUTES.home);
  const pageUrl = buildCanonicalUrl(page.path);

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        name: page.name,
        description: page.description,
        url: pageUrl,
        inLanguage: 'en',
        isPartOf: {
          '@id': `${homeUrl}#website`,
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: siteConfig.brandName,
            item: homeUrl,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: page.name,
            item: pageUrl,
          },
        ],
      },
    ],
  };
}
