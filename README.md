# Astro Starter Kit: Basics

## LLM content index

`src/pages/llms.txt.ts` generates `/llms.txt` during the Astro build. It uses the
configured `site` and `base` for URLs and the `blog` content collection for article
titles, descriptions, and slugs. Adding, updating, or removing a published article
updates the index on the next build; drafts outside that collection are excluded.
Dealership details and curated page descriptions are maintained in the endpoint.
`astro-llms-md` generates clean Markdown copies of public page content at build time.
The index links to these copies; live inventory and interactive forms remain on the
website. The plugin reads the layouts' `<main>` elements and strips forms and
navigation. Dashboard, vehicle shell, redirect, and duplicate financing pages are
excluded through `src/data/llms.ts`. The shared page head advertises the index and
each available Markdown copy. The plugin's own index and full-site dump are disabled
to keep one curated index and avoid duplicating content.

```sh
npm create astro@latest -- --template basics
```

[![Open in StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/withastro/astro/tree/latest/examples/basics)
[![Open with CodeSandbox](https://assets.codesandbox.io/github/button-edit-lime.svg)](https://codesandbox.io/p/sandbox/github/withastro/astro/tree/latest/examples/basics)
[![Open in GitHub Codespaces](https://github.com/codespaces/badge.svg)](https://codespaces.new/withastro/astro?devcontainer_path=.devcontainer/basics/devcontainer.json)

> 🧑‍🚀 **Seasoned astronaut?** Delete this file. Have fun!

![just-the-basics](https://github.com/withastro/astro/assets/2244813/a0a5533c-a856-4198-8470-2d67b1d7c554)

## 🚀 Project Structure

Inside of your Astro project, you'll see the following folders and files:

```text
/
├── public/
│   └── favicon.svg
├── src/
│   ├── components/
│   │   └── Card.astro
│   ├── layouts/
│   │   └── Layout.astro
│   └── pages/
│       └── index.astro
└── package.json
```

Astro looks for `.astro` or `.md` files in the `src/pages/` directory. Each page is exposed as a route based on its file name.

There's nothing special about `src/components/`, but that's where we like to put any Astro/React/Vue/Svelte/Preact components.

Any static assets, like images, can be placed in the `public/` directory.

## 🧞 Commands

All commands are run from the root of the project, from a terminal:

| Command                   | Action                                           |
| :------------------------ | :----------------------------------------------- |
| `pnpm install`           | Installs dependencies (Node 24)                  |
| `pnpm dev`               | Starts local dev server at `localhost:4321`      |
| `pnpm build`             | Checks and builds the site to `./dist/`          |
| `pnpm preview`           | Previews the local build                        |
| `pnpm astro ...`         | Runs Astro CLI commands                         |

Keep source photos for optimized layouts and file-based blog covers in `src/assets/`.
Reference a cover from its post's front matter; Astro builds the responsive and sharing
images. Files linked directly by existing articles stay in `public/`.

## 👀 Want to learn more?

Feel free to check [our documentation](https://docs.astro.build) or jump into our [Discord server](https://astro.build/chat).
