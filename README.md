<h1 align="center">FLARE Tutor</h1>

<p align="center">
  <a href="https://www.npmjs.com/package/@dva89/flare-tutor"><img src="https://img.shields.io/npm/v/@dva89/flare-tutor?color=cb3837" alt="npm version"></a>
  <a href="https://github.com/Dante-Vonarmia/flare-tutor/actions/workflows/verify.yml"><img src="https://img.shields.io/github/actions/workflow/status/Dante-Vonarmia/flare-tutor/verify.yml?branch=main&amp;label=CI" alt="CI status"></a>
  <a href="./package.json"><img src="https://img.shields.io/node/v/@dva89/flare-tutor?color=43853d" alt="Node.js requirement"></a>
  <a href="./LICENSE"><img src="https://img.shields.io/github/license/Dante-Vonarmia/flare-tutor?color=4078c0" alt="MIT license"></a>
</p>

<p align="center">Turn a JSON storyboard into a math lesson you can scroll through offline.</p>

[![An 8 × 6 rectangle splits along its diagonal. One triangle rotates onto the other, showing why each covers 24 cm².](./docs/triangle.gif)](https://dante-vonarmia.github.io/flare-tutor/triangle.html#q1-s1)

<p align="center">
  <a href="https://dante-vonarmia.github.io/flare-tutor/"><strong>Live examples</strong></a> ·
  <a href="https://dante-vonarmia.github.io/flare-tutor/#create">Try the local generator</a> ·
  <a href="./examples/triangle.json">Triangle storyboard</a> ·
  <a href="./examples/cards.json">Bar model</a> ·
  <a href="./index.d.ts">TypeScript API</a> ·
  <a href="./CHANGELOG.md">Changelog</a>
</p>

## Try it in the browser

[Generate a lesson](https://dante-vonarmia.github.io/flare-tutor/#create) from a supported sum-and-difference or discount question, or open the triangle example. Try the same cards on [paper](https://dante-vonarmia.github.io/flare-tutor/cards.html#q1-s1) and [slate](https://dante-vonarmia.github.io/flare-tutor/cards-lines.html#q1-s1).

The demo simulates generation with local templates. It makes no model requests. To try a different problem, copy the prompt into your own AI and paste its JSON back into the editor. Review the reasoning and visuals before sharing. Save the standalone HTML lesson, its JSON storyboard, or the complete offline editor. To build the static site from source, run `npm ci` and `npm run pages` and serve `artifacts/pages/`.

## Run the example

```sh
npm install @dva89/flare-tutor
npx flare-tutor example triangle > triangle.json
npx flare-tutor render triangle.json triangle.html
```

Open `triangle.html` and scroll to replay the proof above. The file includes the diagrams, formulas and Chinese explanation. No server or API key required.

After editing the storyboard, run `npx flare-tutor check triangle.json`. Render to a new filename to keep the original.

## Lesson styles

Reuse a single storyboard across presentations. In a local build, run the following commands from the SDK directory.

```sh
node cli.mjs styles
node cli.mjs render examples/cards.json paper.html --style paper
node cli.mjs render examples/cards.json slate.html --style slate
```

The `style` option sets the palette and preferred motion. The `animation` option selects a motion independently. For example, render `--style slate --animation units` to move individual pieces on a dark board, or use `--style paper --animation continuous` for proportional bars on paper.

For eligible sum-and-difference stories, paper defaults to `units`. Each piece keeps its identity through splitting, setting aside, returning and checking. Translucent trial pieces are excluded from the real inventory. This requires a verified count problem, at most 52 items in the larger group, and recognized quantities in every frame. With automatic selection, other lessons keep their own diagram for the entire sequence. Explicit `units` requests on unsupported lessons return an `animation` issue without generating a file.

Use `listStyles()` to discover presets. Pass `{style: 'paper', animation: 'units'}` as the second argument to `renderLesson` or as top-level options to the MCP tool `compile_storyboard`. Keep both choices outside the story JSON.

## Node.js API

Save as `lesson.mjs` and run `node lesson.mjs` to try the bar model.

```js
import { writeFile } from 'node:fs/promises'
import { renderLesson } from '@dva89/flare-tutor'
import lesson from '@dva89/flare-tutor/examples/cards.json' with { type: 'json' }

const result = renderLesson(lesson)
if (!result.ok) throw new Error(result.issue.hint)

await writeFile('cards.html', result.html, { flag: 'wx' })
```

`checkLesson({ problem, story })` validates a storyboard without rendering it. Both functions report errors through `issue.path`, `issue.step` and `issue.hint`.

**Review the reasoning before teaching.** The SDK verifies answers only for certain Chinese sum-and-difference and discount problems.

## Integrations

<details>
<summary>Draft lessons with your own model</summary>

`draftLesson(problem, provider)` calls your provider with `system`, `schema` and `problem`. Return a story object or its JSON text. By default, the SDK allows one correction and sends `previous` and `issue` with the retry.

Use `npx flare-tutor prompt` for chat instructions or `npx flare-tutor spec auto` for instructions and a JSON schema. Replace `auto` with `bars` for proportional bars or `draw` for plane geometry.

</details>

<details>
<summary>Configure a local MCP server</summary>

Replace the path with the absolute path to the installed CLI.

```json
{
  "mcpServers": {
    "flare-tutor": {
      "command": "node",
      "args": ["/path/to/project/node_modules/@dva89/flare-tutor/cli.mjs", "mcp"]
    }
  }
}
```

`get_teaching_spec` returns authoring instructions. `compile_storyboard` validates by default. Set `mode` to `render` to write HTML to `FLARE_TUTOR_OUTPUT_DIR` or a temporary directory.

</details>

## Development

On macOS or Linux, run `npm ci --ignore-scripts` and `npm run check` to build, test and verify an offline install.

After a build, `npm run previews` regenerates the cards cover and the comparison sheet from the same example and drawing components. Presets live in `src/src/lesson-styles.mjs`.

## Credits

The scrolling lessons draw inspiration from [Code Hike](https://codehike.org/) and [Build your own React](https://pomb.us/build-your-own-react/) by [Rodrigo Pombo](https://github.com/pomber).

We adapted the layout and theme from [Pombo’s site](https://github.com/pomber/site/tree/7b9e039663d908b348d5898d1ccf828d6eca5dbb). The [React](https://react.dev/) viewer uses `Wave` and `BarScroller` from [gatsby-theme-waves](https://github.com/pomber/gatsby-waves), [use-spring](https://github.com/pomber/use-spring) for transitions and [KaTeX](https://katex.org/) for formulas.

## License

[MIT](./LICENSE). Retain the third-party notices in the package and generated HTML.
