# halflife docs

The halflife user guide, built with [Starlight](https://starlight.astro.build) (Astro, MIT licensed).

```bash
npm install
npm run dev        # http://localhost:4321/
npm run build      # static site in dist/
```

Pages live in `src/content/docs/`, screenshots in `src/assets/screens/`. The site deploys on Vercel as its own project (`halflife-docs`, root directory `docs`), next to the app's project (`halflife`, root directory `web`). Pushes that don't touch `docs/` skip the docs build. The two sites link to each other through environment variables: `APP_URL` on the docs project, `NEXT_PUBLIC_DOCS_URL` on the app project.

Screenshots marked "SAMPLE DATA" were rendered with simulated lifecycles run through the real models; all other screenshots show real data.
