# Python modules 0-4. This repository holds module 0 and builds the hub site
# for all five (the other modules are checked out next to it, or in
# $MODULES_DIR).

test: ## module 0's recorded cases (Python 3.10, needs tqdm)
	python tests/golden_run.py

lint: ## flake8
	flake8 .

hub: ## collect the five modules into the runner and docs pages
	node hub/collect.mjs

web: hub ## the runner (web/dist)
	cd web && npm ci && npm run build

docs: web ## docs site in site/ (runner at /demo/)
	cd website && npm ci && npm run build
	rm -rf site && cp -r website/out site

docs-serve: web ## live-reload docs at http://localhost:3000
	cd website && npm ci && npm run dev

e2e: docs ## Playwright on the built site (SITE_URL=... for the live one)
	cd web && npx playwright test

clean: ## remove build outputs (site, runner, generated pages)
	rm -rf site .serve web/dist website/out website/.next web/src/data.gen.json docs/module-*.mdx docs/assets/figures

help: ## list targets
	@grep -E '^[a-z0-9_-]+:.*##' Makefile | sed 's/:.*##/\t/' | expand -t 12

.PHONY: test lint hub web docs docs-serve e2e clean help
