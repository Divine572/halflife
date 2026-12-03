// @ts-check
import { defineConfig } from "astro/config";
import starlight from "@astrojs/starlight";

// The app this guide documents. CI sets APP_URL from the repo variable of the same name.
const APP_URL = process.env.APP_URL || "http://localhost:3000";

export default defineConfig({
  site: "https://divine572.github.io",
  base: "/halflife",
  integrations: [
    starlight({
      title: "halflife docs",
      description: "User guide for halflife: survival analysis for new Solana tokens.",
      logo: { src: "./src/assets/logo.svg", alt: "halflife" },
      favicon: "/favicon.svg",
      customCss: ["./src/styles/theme.css"],
      social: [{ icon: "github", label: "GitHub", href: "https://github.com/Divine572/halflife" }],
      editLink: { baseUrl: "https://github.com/Divine572/halflife/edit/main/docs/" },
      lastUpdated: true,
      sidebar: [
        {
          label: "Start here",
          items: [
            { label: "Welcome", slug: "index" },
            { label: "Quick tour", slug: "start/quick-tour" },
            { label: "Key concepts", slug: "start/concepts" },
            { label: "Data freshness and coverage", slug: "start/freshness" },
          ],
        },
        {
          label: "Using halflife",
          items: [
            { label: "Dashboard", slug: "guide/dashboard" },
            { label: "Launchpads", slug: "guide/launchpads" },
            { label: "Token lookup", slug: "guide/lookup" },
            { label: "Weekly reports", slug: "guide/reports" },
            { label: "Embedding charts", slug: "guide/embeds" },
            { label: "Methodology page", slug: "guide/methodology" },
          ],
        },
        {
          label: "Reference",
          items: [
            { label: "Data points", slug: "reference/data-points" },
            { label: "Empty, locked and loading states", slug: "reference/states" },
            { label: "Error messages", slug: "reference/errors" },
            { label: "Launchpads covered", slug: "reference/launchpads" },
            { label: "Lookup API", slug: "reference/lookup-api" },
            { label: "Report files", slug: "reference/report-files" },
          ],
        },
        {
          label: "Help",
          items: [
            { label: "FAQ", slug: "help/faq" },
            { label: "Troubleshooting", slug: "help/troubleshooting" },
            { label: "Open halflife ↗", link: APP_URL, attrs: { target: "_blank", rel: "noopener" } },
          ],
        },
      ],
    }),
  ],
});
