# Athene Noctua Digital

A bilingual Astro website for English and Greek content.

## 🚀 About this project

- Built with Astro `^7.3.5`
- Uses Astro's built-in i18n support
- Default locale is `en` with locale-prefixed routing (`/en/*` and `/el/*`)
- Root `/` redirects to `/en/`

## 📁 Project structure

```text
/
├── public/              Static assets
├── src/
│   ├── components/      Reusable UI components
│   │   └── Header.astro
│   ├── layouts/         Shared page layout
│   │   └── Layout.astro
│   ├── content/         Localized markdown content
│   │   ├── en/
│   │   └── el/
│   └── pages/           Localized pages
│       ├── en/
│       └── el/
└── package.json
```

## 🌐 Localization

- English pages live under `src/pages/en/`
- Greek pages live under `src/pages/el/`
- The header uses `getRelativeLocaleUrl` from `astro:i18n` to generate locale-aware links
- Each page passes `locale` into `Layout.astro` so the site can render the correct language and navigation state

## 🚧 Scripts

Run these commands from the project root:

```sh
npm install
npm run dev
npm run build
npm run preview
```

- `npm install` installs dependencies
- `npm run dev` starts the Astro development server
- `npm run build` runs `astro check` and builds the production site
- `npm run preview` previews the built site locally

## Cloudflare deployment

The site can be deployed as static assets on Cloudflare Workers; it does not need
an Astro adapter. Connect the GitHub repository through Workers & Pages using:

- Worker name: `athene-noctua-digital`
- Root directory: repository root
- Build command: `npm run build`
- Deploy command: `npx wrangler deploy`
- Non-production branch deploy command: `npx wrangler preview`
- Production branch: the branch you use for production releases

The Wrangler configuration includes an empty `previews` block, required by
`wrangler preview`. Static assets and compatibility settings stay at the top
level and apply to previews too. Use `wrangler deploy`, not `wrangler preview`,
for the production deploy command.

Workers Builds uses the Node version in `.node-version`. The Wrangler
configuration deploys `dist/`, and `public/_redirects` supplies the HTTP
redirect from `/` to `/en/`. Test the `workers.dev` deployment before moving
the production domain.

The home hero uses a full-width dark atmospheric stage, with a centered
1600px content area on desktop and stacked copy/artwork at widths up to 960px.
Its copy is localized in `src/i18n/ui.ts`, and its Figma assets are stored in
`public/assets/home-hero/`. Shared icons live in `src/assets/icons/`; they use
`currentColor`, are imported as Astro SVG components, and are sized and colored
by CSS. The hero CTAs link to the locale's `/about` and
`/explore` routes; the explore page is not yet implemented.

## 🔧 Notes

- `astro.config.mjs` configures `i18n` with `defaultLocale: "en"` and `locales: ["en", "el"]`
- Static assets should go in `public/`
- Add new localized pages by creating matching files in both `src/pages/en/` and `src/pages/el/`

## 📚 Learn more

- Astro docs: <https://docs.astro.build>
- Astro i18n docs: <https://docs.astro.build/en/guides/internationalization/>
