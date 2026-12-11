// @ts-check
// `@type` JSDoc annotations allow editor autocompletion and type checking
// (when paired with `@ts-check`).
// There are various equivalent ways to declare your Docusaurus config.
// See: https://docusaurus.io/docs/api/docusaurus-config

import { themes as prismThemes } from 'prism-react-renderer';
import fauxRemarkEmbedder from '@remark-embedder/core';
import { readFileSync } from 'fs';
import oembedTransformer from './src/transformers/oembed.js';
import jupyterTransformer from './src/transformers/jupyter.js';
import { ROOT_REDIRECT } from './docs.config.js';

// Inline plugin: redirect the earlier URLs of the home page ('/v2',
// '/v2/overview') to the Overview doc at the site root. See docs.config.js
// ROOT_REDIRECT.
function rootRedirectPlugin({ siteConfig }) {
  return {
    name: 'root-redirect',
    async contentLoaded({ actions }) {
      const baseUrl = siteConfig.baseUrl.replace(/\/$/, '');
      actions.setGlobalData({ to: `${baseUrl}${ROOT_REDIRECT.to}` });
      for (const from of ROOT_REDIRECT.from) {
        actions.addRoute({
          path: `${baseUrl}${from}`,
          component: '@site/src/components/RootRedirect.js',
          exact: true,
        });
      }
    },
  };
}

// Preserve published URLs when v2 pages are removed or renamed.
function v2DocRedirectsPlugin({ siteConfig }) {
  return {
    name: 'v2-doc-redirects',
    async contentLoaded({ actions }) {
      const docsBase = siteConfig.baseUrl.replace(/\/$/, '');
      const tradeOffs = 'understand-dial/architecture/trade-offs-and-limitations';
      const redirects = {
        'home/architect-overview': 'understand-dial/architecture/architecture-highlights',
        'understand-dial/architecture/unified-api-overview': 'understand-dial/architecture/ai-api-overview',
        'understand-dial/positioning/comparisons': tradeOffs,
        'understand-dial/positioning/comparisons/dial-vs-ai-gateways': tradeOffs,
        'understand-dial/positioning/comparisons/dial-vs-app-builders': tradeOffs,
        'understand-dial/positioning/comparisons/dial-vs-frameworks': tradeOffs,
        'understand-dial/positioning/comparisons/dial-vs-ai-studios': tradeOffs,
      };
      for (const [from, to] of Object.entries(redirects)) {
        const redirect = await actions.createData(
          `${from.replace(/\//g, '-')}-redirect.json`,
          JSON.stringify({ to: `${docsBase}/${to}` }),
        );
        actions.addRoute({
          path: `${docsBase}/${from}`,
          component: '@site/src/components/DocRedirect.js',
          modules: { redirect },
          exact: true,
        });
      }
    },
  };
}

// remark plugins for the docs
const docsRemarkPlugins = [
  [fauxRemarkEmbedder, { transformers: [oembedTransformer, jupyterTransformer] }],
];

const footerLink = (href, path) => {
  return `<a class="footer__link-item" target="_blank" rel="noopener noreferrer" href="${href}">${readFileSync(
    path,
    {
      encoding: 'utf-8',
    },
  )}</a>`;
};

/** @type {import('@docusaurus/types').Config} */
const config = {
  title: 'DIALX Knowledge Base',
  favicon: 'img/favicon.svg',

  // Set the production url of your site here
  url: 'https://docs.dialx.ai',
  // Set the /<baseUrl>/ pathname under which your site is served
  // For GitHub pages deployment, it is often '/<projectName>/'
  baseUrl: process.env.BASE_URL ? process.env.BASE_URL : '/',
  trailingSlash: false,

  // GitHub pages deployment config.
  // If you aren't using GitHub pages, you don't need these.
  organizationName: 'epam', // Usually your GitHub org/user name.
  projectName: 'ai-dial', // Usually your repo name.
  deploymentBranch: 'gh-pages',
  onBrokenLinks: 'throw', //'throw', for exceptions
  onBrokenAnchors: 'throw',
  markdown: {
    mermaid: true,
    hooks: {
      onBrokenMarkdownLinks: 'throw',
      onBrokenMarkdownImages: 'throw',
    },
  },
  themes: ['@docusaurus/theme-mermaid'],
  onDuplicateRoutes: 'throw',
  // Even if you don't use internationalization, you can use this field to set
  // useful metadata like html lang. For example, if your site is Chinese, you
  // may want to replace "en" with "zh-Hans".
  i18n: {
    defaultLocale: 'en',
    locales: ['en'],
  },
  plugins: [
    'docusaurus-plugin-image-zoom', // can also just be 'image-zoom'
    rootRedirectPlugin,
    v2DocRedirectsPlugin,
    // The docs (docs_v2/), served at the site root. The `v2` id and folder name
    // are historical.
    [
      '@docusaurus/plugin-content-docs',
      /** @type {import('@docusaurus/plugin-content-docs').Options} */
      ({
        id: 'v2',
        path: 'docs_v2',
        routeBasePath: '/',
        sidebarPath: './sidebars-v2.js',
        remarkPlugins: docsRemarkPlugins,
      }),
    ],
  ],
  presets: [
    [
      'classic',
      /** @type {import('@docusaurus/preset-classic').Options} */
      ({
        // The docs come from the `v2` docs plugin above; the preset's own docs
        // instance is off.
        docs: false,
        blog: false,
        theme: {
          customCss: './src/css/custom.css',
        },
        sitemap: {
          changefreq: 'weekly',
          priority: 0.5,
        },
        gtag: {
          trackingID: 'GTM-NQKQWGFJ',
        },
      }),
    ],
  ],

  // scripts:
  //   process.env.NODE_ENV === 'development'
  //     ? []
  //     : [
  //         {
  //           src: 'https://cookie-cdn.cookiepro.com/consent/3a34bbfa-93e4-4ba6-9383-7da88d67ed18/OtAutoBlock.js',
  //           type: 'text/javascript',
  //         },
  //         {
  //           src: 'https://cookie-cdn.cookiepro.com/scripttemplates/otSDKStub.js',
  //           type: 'text/javascript',
  //           charset: 'UTF-8',
  //           'data-domain-script': '3a34bbfa-93e4-4ba6-9383-7da88d67ed18',
  //         },
  //         {
  //           src: 'src/scripts/optanonWrapper.js',
  //           type: 'text/javascript',
  //         },
  //       ],

  scripts: [
    {
      src: 'https://app.termly.io/resource-blocker/ee6eaad1-eb8b-4d84-9528-1c504269dd62?autoBlock=on',
      type: 'text/javascript',
    },
  ],

  themeConfig:
    /** @type {import('@docusaurus/preset-classic').ThemeConfig} */
    ({
      navbar: {
        title: '', // 'DIALX',
        logo: {
          alt: 'DIALX',
          src: 'img/logo-lt.svg',
          srcDark: 'img/logo-dk.svg',
        },
        items: [
          // The DIAL Configuration Wizard (src/pages/configuration-wizard.js), as a wand icon next
          // to the theme toggle and search. The label is read by screen readers and shown in the
          // menu drawer on narrow screens. Styled in src/css/custom.css.
          {
            to: '/configuration-wizard',
            html:
              '<svg class="navbar-wizard-icon" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
              '<path d="M6 21 21 6l-3-3L3 18z"/><path d="m15 6 3 3"/><path d="M8 3v4M6 5h4"/><path d="M19 13v4M17 15h4"/>' +
              '</svg><span class="navbar-wizard-label">Configuration Wizard</span>',
            title: 'Configuration Wizard',
            position: 'right',
            className: 'navbar-wizard-link',
          },
        ],
      },
      footer: {
        links: [
          {
            items: [
              {
                label: 'Privacy policy',
                to: 'https://www.epam.com/privacy-policy',
              },
              {
                label: 'Cookie policy',
                to: 'https://www.epam.com/cookie-policy',
              },
            ],
          },
          {
            items: [
              {
                html: `© ${new Date().getFullYear()} All Rights Reserved`,
              },
            ],
          },
          {
            items: [
              {
                html: footerLink(
                  'https://discord.gg/ukzj9U9tEe',
                  './static/discord.svg',
                ),
              },
              {
                html: footerLink(
                  'https://www.youtube.com/@TeamDIALX',
                  './static/youtube.svg',
                ),
              },
              {
                html: footerLink(
                  'https://github.com/search?q=org%3Aepam++DIAL&type=repositories',
                  './static/github.svg',
                ),
              },
            ],
          },
        ],
      },
      prism: {
        theme: prismThemes.github,
        darkTheme: prismThemes.dracula,
      },
      colorMode: {
        defaultMode: 'light',
      },
      tableOfContents: {
        minHeadingLevel: 2,
        maxHeadingLevel: 4,
      },
      zoom: {
        selector: '.markdown img:not(.no-zoom)',
        background: {
          light: 'rgb(255, 255, 255)',
          dark: 'rgb(50, 50, 50)',
        },
        config: {
          scrollOffset: 1100,
          margin: 10,
        },
      },
      algolia: {
        appId: 'J29WSHFXXA',
        apiKey: '7301647acc03a2265992a18254db34c6',
        indexName: 'docs_dialx_ai_j29wshfxxa_pages',
        contextualSearch: true,
        algoliaOptions: {
          // facets: [ "language" ]
        },
      },
      metadata: [
        { name: 'description', content: 'AI DIAL knowledge base portal.' },
        {
          name: 'keywords',
          content: 'AI DIAL, DIALX, RAG, GenAI, AI platform',
        },
        {
          name: 'summary',
          content:
            'AI DIAL is a secure, enterprise-grade and open-source platform. It has an API-first, cloud and model-agnostic design that makes it suitable for a wide variety of use cases. ',
        },
      ],
    }),
};

export default config;
