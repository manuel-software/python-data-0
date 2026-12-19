// Per-repo settings. Everything else in website/ is the shared docs template
// (templates/docs-fumadocs in the pipeline repo); keep repo-specific values here.
export const site = {
  name: "python modules",
  repo: "mlrcbsousa/python-0-starting",
  branch: "main",
  // label shown as ~/<path> in the header, lowercase like the design system
  path: "python-modules",
  description: "Twenty-nine Python exercises in five modules, from types and packaging to NumPy images, pandas plots, classes and functional tools, each tested against recorded runs, with a browser runner that executes the real code in Pyodide.",
  // GitHub Pages project path; overridden by DOCS_BASE_PATH (empty for a custom domain)
  basePath: process.env.DOCS_BASE_PATH ?? "/python-0-starting",
  // the browser demo lives at <basePath>/demo/ (web/dist copied in by scripts/sync.mjs)
  demo: true,
  portfolio: "https://manuel.software/projects/python-modules",
  // public URL of the site (for absolute link-preview URLs); no trailing slash
  url: process.env.SITE_URL ?? "https://mlrcbsousa.github.io/python-0-starting",
  // 1200×630 link-preview card, rendered by web/scripts/og.mjs into docs/assets/
  ogImage: "assets/og.jpg",
  ogAlt: "Python exercise runner: source code next to output produced by Pyodide in the browser",
};
