<p align="center">
  <img src="docs/images/banner.svg" alt="Turtle Trail — A little code. A lot of possibility." width="100%" />
</p>

<p align="center">
  A welcoming little playground for learning <strong>Logo</strong> through turtle graphics.<br />
  Give your turtle a few instructions. See where your imagination takes you.
</p>

<p align="center">
  <a href="https://www.turtle-trail.tech/"><strong>Open the playground →</strong></a>
  &nbsp;·&nbsp;
  <a href="#your-first-little-masterpiece">Try an example</a>
  &nbsp;·&nbsp;
  <a href="#run-locally">Run locally</a>
</p>

<p align="center">
  <a href="https://github.com/le0nidas/turtle-trail/actions/workflows/deploy-pages.yml"><img src="https://github.com/le0nidas/turtle-trail/actions/workflows/deploy-pages.yml/badge.svg" alt="GitHub Pages deployment status" /></a>
  <img src="https://img.shields.io/badge/English_%2B_Ελληνικά-28644f?style=flat" alt="Available in English and Greek" />
  <img src="https://img.shields.io/badge/No_accounts-No_ads-f0e9dc?labelColor=28644f" alt="No accounts. No ads." />
</p>

![Turtle Trail playground showing the Logo editor, a flower drawn on the canvas, and the searchable command guide.](docs/images/playground.png)

## Small steps. Wonderful things.

Turtle Trail turns simple instructions into something you can see. Move forward, make a turn, repeat a pattern—and discover a little programming, geometry, and creative confidence along the way.

No installation is needed to [play online](https://www.turtle-trail.tech/).

- **Write, run, explore.** A CodeMirror editor with syntax highlighting, autocomplete, undo, and friendly error messages.
- **Watch your ideas take shape.** An animated canvas with adjustable drawing speed, a grid, turtle coordinates, and an expanded view. Enable the eye-shaped preview toggle to see a semi-transparent drawing of your code after each inserted newline, without moving the turtle. Previews start from home, include attached libraries, and stay out of saved pictures. Whenever the grid is enabled, point to a dot to see its straight-line distance from the turtle in Logo steps, rounded to the nearest step; these guides stay out of saved pictures.
- **Find your next turtle word.** Search 32 documented commands across movement, drawing, loops, numbers, and variables, including `pos`, `xcor`, and `ycor` for the turtle’s current position, `for` for counting loops, and `sin` and `cos` for angles in degrees. Insert examples straight into your code.
- **Borrow a little inspiration.** Six starter projects: a square, triangle, star, spiral, flower, and a reusable shape recipe.
- **Keep what you create.** Your current project saves in this browser. Download and reopen `.logo` files, or save your drawing as a PNG with a light-grey “Created with ♥ using turtle-trail.tech” credit at the bottom.
- **Make yourself at home.** English and Greek interfaces, with a responsive layout for smaller screens. Logo command names stay in English.
- **Stay in control.** Programs run in a Web Worker with execution limits and a Stop button.

## Your first little masterpiece

Open the playground, paste this into the editor, and press **Run code** or **⌘/Ctrl + Enter**:

```logo
; One square becomes a flower.
setpencolor "palevioletred
setpensize 2

repeat 12 [
  repeat 4 [
    forward 100
    right 90
  ]
  right 30
]
```

Try changing `12` to `6` and the final `30` to `60`. Or choose a new pen color. There is no right answer—just your next idea.

> **A little Logo tip:** `forward` moves the turtle, `right` turns it in degrees, and `repeat` runs the instructions inside square brackets. Start comments with `;` and color names with `"`.

To grow a pattern with a named counter, try `for [size 10 100 10] [forward :size right 90]`. This counts from 10 through 100 in steps of 10. Leave out the step to count up or down by 1, for example `for [size 5 1] [print :size]`.

To read the turtle’s current position, use `pos` for the list `[x y]`, or `xcor` and `ycor` for the individual coordinates. For example, `setxy 80 60 print pos` prints `80 60`. Save coordinates with `make "saved_x xcor` and `make "saved_y ycor`, then return with `setxy :saved_x :saved_y`. These queries do not move the turtle.

## Reuse functions from another file
Click the filename above the editor to rename your program; the `.logo` extension stays fixed. The icon beside it shows browser-save status. **Save code** is beside the cursor position, and **New** and **Open** are below the editor. Replacing an existing program asks for confirmation without downloading it automatically.

Choose **Idea book** beside **New** and **Open** below the playground editor to browse starter projects.

Choose **Libraries** at the right of the playground's **Import library** panel to browse ready-to-use libraries and import them with one click. Start with **Shapes** (`shapes.logo`), which provides `rectangle`, `square`, `equilateral_triangle`, `isosceles_triangle`, `isosceles_trapezoid`, and `circle`. The dialog shows example calls; importing does not replace or run your code.

You can also choose **Import library** to attach your own `.logo` files without replacing your current code. Libraries must contain only `to … end` function definitions and comments—not commands that run outside a function. Nothing runs on import; press **Run code** to call the imported functions from your editor.

Imported functions appear in autocomplete, with a comment beside the definition’s name used as its description. Libraries load in the order shown: later libraries override earlier names, and definitions in your main program can override library functions. Built-in commands cannot be replaced.

Use the remove button beside a library to detach it, or import the same filename again to replace it. Libraries are saved with your workspace in this browser. **Save code** includes their definitions in the downloaded `.logo` file so it works on its own. Opening another project or creating a new one clears the attached libraries; resetting the canvas does not. Code and libraries share the 40,000-character limit.

## Your ideas stay on your device

The app has no accounts or ads. It uses GoatCounter, a third-party, cookie-free analytics service, to measure site visits and selected feature interactions. Your programs execute in your browser; opening or saving a program does not upload it.

Analytics records language-specific virtual page views: `/en/playground`, `/el/playground`, `/en/exercises`, and `/el/exercises`. Events use the same language prefix, for example `en/playground-new` or `el/exercise-create`. Switching language records a new view of the current section. These labels do not change the actual site URL.

Tracked Playground controls include New/Open, completed file imports, renaming, saving code, Run/Stop/Reset, library browsing/import/removal/replacement, the idea book and example selection, replacement decisions, editor expansion and Undo/Redo buttons, preview/grid/canvas controls, drawing speed, saving pictures, mobile panels, and command guide expansion/insertion/search/filter controls. Shared site controls include language selection, home, help, privacy, and dialog dismissal. Command search records usage on blur, never query text or individual keystrokes.

Exercise events cover creating, editing, continuing, saving, testing, solving, importing, exporting, deleting, running, resetting, and exporting solutions. Clicking **Create exercise** records the click even if draft replacement is subsequently cancelled. No code, exercise titles, instructions, board data, filenames, or search text are included in these events. Consecutive views of the same section and language are ignored; repeated action clicks are counted individually. Localhost traffic is excluded by GoatCounter's default filtering.

The current code, attached libraries, project name, and language preference are stored in your browser on this device. They are **not synced or backed up**: anyone using the same browser profile can see them, and clearing browser data can remove them. Use **Save code** to keep a `.logo` backup or move your work to another computer.

The online playground is hosted on GitHub Pages, so loading the site still makes normal requests to GitHub's hosting infrastructure.

## Run locally

Use **Node.js 24 LTS** and npm, matching the deployment workflow.

```sh
git clone https://github.com/le0nidas/turtle-trail.git
cd turtle-trail
npm ci
npm run dev
```

Open the local URL printed by Vite, normally `http://127.0.0.1:5173`.

On macOS or Linux, you can also run `./start.sh` after cloning. It checks dependencies, installs them when needed, and opens the development app in your browser.

### Development commands

```sh
npm run check       # Typecheck, lint, unit tests, and production build
npm run test:watch  # Unit tests in watch mode
npm run build      # Production output in dist/
npm run preview    # Serve the production build locally
```

For browser tests, install Playwright's browsers once:

```sh
npx playwright install
npm run test:e2e
```

The browser suite covers Chromium, Firefox, and WebKit and starts its own development server. On Linux, use `npx playwright install --with-deps` if system dependencies are also needed.

### Built with

**React · TypeScript · Vite · CodeMirror · Canvas · Web Workers**

Unit tests use **Vitest**; browser tests use **Playwright**, with accessibility checks powered by **axe-core**.

- `src/components/` — editor, canvas, command guide, and shared UI.
- `src/logo/` — command catalog, starter projects, runtime, worker, and rendering.
- `src/translations.ts` — Greek translations.
- `src/storage.ts` — local workspace persistence.
- `tests/` — browser and accessibility tests.

## Publishing

Pushes to `main` run the [GitHub Pages workflow](.github/workflows/deploy-pages.yml): install dependencies, typecheck, lint, run unit tests, build, and deploy `dist/`. Browser tests are a separate local command.

The live playground is at **[www.turtle-trail.tech](https://www.turtle-trail.tech/)**.

## A little credit

Logo execution builds on [Joshua Bell's jslogo](https://github.com/inexorabletash/jslogo), licensed under [Apache 2.0](src/vendor/jslogo/LICENSE.md). The vendored version and local adaptations are recorded in [its provenance file](src/vendor/jslogo/provenance.json).

The editor uses [CodeMirror](https://codemirror.net/), licensed under MIT. Interface icons come from [Lucide](https://lucide.dev/), licensed under ISC.

---

<p align="center">
  <img src="public/favicon.svg" width="32" height="32" alt="" /><br />
  <em>Made for curious minds. Every great idea starts with <code>forward</code>.</em>
</p>
