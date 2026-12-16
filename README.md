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
  <a href="./examples/triangle.json">Triangle storyboard</a> ·
  <a href="./examples/cards.json">Bar model</a> ·
  <a href="./index.d.ts">TypeScript API</a> ·
  <a href="./CHANGELOG.md">Changelog</a>
</p>

## Run the example

```sh
npm install @dva89/flare-tutor
npx flare-tutor example triangle > triangle.json
npx flare-tutor render triangle.json triangle.html
```

Open `triangle.html` and scroll to replay the proof above. The file includes the diagrams, formulas and Chinese explanation. No server or API key required.

After editing the storyboard, run `npx flare-tutor check triangle.json`. Render to a new filename to keep the original.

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

## Credits

The scrolling lessons draw inspiration from [Code Hike](https://codehike.org/) and [Build your own React](https://pomb.us/build-your-own-react/) by [Rodrigo Pombo](https://github.com/pomber).

We adapted the layout and theme from [Pombo’s site](https://github.com/pomber/site/tree/7b9e039663d908b348d5898d1ccf828d6eca5dbb). The [React](https://react.dev/) viewer uses `Wave` and `BarScroller` from [gatsby-theme-waves](https://github.com/pomber/gatsby-waves), [use-spring](https://github.com/pomber/use-spring) for transitions and [KaTeX](https://katex.org/) for formulas.

## License

[MIT](./LICENSE). Retain the third-party notices in the package and generated HTML.
