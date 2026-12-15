import type { Metadata } from 'next';
import VirtualTourClient from './VirtualTourClient';
import {
  BASE_URL,
  getBreadcrumbSchema,
  getLocalBusinessSchema,
  getWebPageSchema,
} from '@/lib/seo';

export const metadata: Metadata = {
  title: {
    absolute: 'Interactive 3D Virtual Salon Tour | Shree Beauty Studio, Katargam Surat',
  },
  description:
    'Take a real-time 60 FPS interactive 3D walkthrough of Shree Beauty Studio in Katargam, Surat. Explore our reception, arched LED styling stations, backwash hair spa, L’Oréal dispensary, and private bridal suite with live service pricing.',
  keywords: [
    'Shree Beauty Studio 3D virtual tour',
    'virtual salon walkthrough Surat',
    'beauty parlour interior Katargam Surat',
    'ladies beauty salon virtual tour',
    'bridal makeup studio Katargam interior',
    'Shree Beauty Studio Katargam photos',
  ],
  alternates: {
    canonical: '/virtual-tour',
  },
  openGraph: {
    title: 'Interactive 3D Virtual Salon Tour | Shree Beauty Studio, Surat',
    description:
      'Walk inside our Katargam beauty sanctuary in real-time 3D WebGL. Inspect styling stations, bridal suite, backwash loungers, and live service prices.',
    url: `${BASE_URL}/virtual-tour`,
    type: 'website',
    images: [
      {
        url: '/studio-photos/0U3A2557.webp',
        width: 1200,
        height: 800,
        alt: 'Shree Beauty Studio Reception & Interior — 3D Virtual Tour',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Interactive 3D Virtual Salon Tour | Shree Beauty Studio, Surat',
    description:
      'Explore all 6 studio zones of Shree Beauty Studio in Katargam, Surat in 60 FPS interactive 3D.',
    images: ['/studio-photos/0U3A2557.webp'],
  },
};

export default function VirtualTourPage() {
  const localBusinessJsonLd = getLocalBusinessSchema();
  const breadcrumbJsonLd = getBreadcrumbSchema([
    { name: 'Home', url: '/' },
    { name: '3D Virtual Tour', url: '/virtual-tour' },
  ]);
  const webPageJsonLd = getWebPageSchema({
    title: 'Interactive 3D Virtual Salon Tour | Shree Beauty Studio, Katargam Surat',
    description:
      'Real-time 60 FPS 3D WebGL walkthrough of Shree Beauty Studio in Katargam, Surat with interactive station service inspection and online booking.',
    url: '/virtual-tour',
    breadcrumb: [
      { name: 'Home', url: '/' },
      { name: '3D Virtual Tour', url: '/virtual-tour' },
    ],
  });

  const tourGalleryJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ImageGallery',
    '@id': `${BASE_URL}/virtual-tour#gallery`,
    name: 'Shree Beauty Studio 3D Virtual Tour & Interior Zones',
    url: `${BASE_URL}/virtual-tour`,
    about: { '@id': `${BASE_URL}/#business` },
    associatedMedia: [
      {
        '@type': 'ImageObject',
        name: 'Fluted Teal Reception & Illuminated Shree Emblem',
        contentUrl: `${BASE_URL}/studio-photos/0U3A2557.webp`,
      },
      {
        '@type': 'ImageObject',
        name: 'Arched Backlit LED Hair & Styling Floor',
        contentUrl: `${BASE_URL}/studio-photos/0U3A2567.webp`,
      },
      {
        '@type': 'ImageObject',
        name: 'Quilted Backwash Loungers & Hair Spa',
        contentUrl: `${BASE_URL}/studio-photos/0U3A2558.webp`,
      },
      {
        '@type': 'ImageObject',
        name: 'L’Oréal Professionnel & Selective Formulation Wall',
        contentUrl: `${BASE_URL}/studio-photos/0U3A2574.webp`,
      },
      {
        '@type': 'ImageObject',
        name: 'Private Couture Bridal & Skin Suite',
        contentUrl: `${BASE_URL}/studio-photos/0U3A2566.webp`,
      },
      {
        '@type': 'ImageObject',
        name: 'Client Consultation Lounge & Jeannot Tower',
        contentUrl: `${BASE_URL}/studio-photos/0U3A2553.webp`,
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(localBusinessJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(webPageJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(tourGalleryJsonLd) }}
      />
      <VirtualTourClient />
    </>
  );
}
