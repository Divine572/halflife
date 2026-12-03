# halflife docs

The halflife user guide, built with [Starlight](https://starlight.astro.build) (Astro, MIT licensed).

```bash
npm install
npm run dev        # http://localhost:4321/halflife/
npm run build      # static site in dist/
```

Pages live in `src/content/docs/`, screenshots in `src/assets/screens/`. The site deploys to GitHub Pages from `.github/workflows/docs.yml` on every push that touches `docs/`. Set the repository variable `APP_URL` to the app's address so the "Open halflife" link points at it.

Screenshots marked "SAMPLE DATA" were rendered with simulated lifecycles run through the real models; all other screenshots show real data.
