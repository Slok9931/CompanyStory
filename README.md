# Company Story

**Live page:** https://slok9931.github.io/CompanyStory/

A company's official filings, told as a story you can read in a minute. See [PLAN.md](PLAN.md) for the plan.

The cleaning rules and the generated sentences are in `src/lib/filings`. The page is in `src/components`. Example files for the empty, broken, messy and very long cases are in `public/samples`.

Built with React, TypeScript, Vite, Tailwind CSS, shadcn/ui, Lucide icons and Apache ECharts.

```sh
npm install
npm run dev      # start locally
npm run build    # type-check and build to dist/
npm run lint
npm test         # data-cleaning tests (needs Node 24 or newer)
```

Every push to `main` runs the lint and tests, then deploys to GitHub Pages.
