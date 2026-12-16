# FLARE Tutor

FLARE Tutor renders a JSON math storyboard as a single offline HTML file. Diagrams and formulas update as students scroll through each step.

[npm](https://www.npmjs.com/package/@dva89/flare-tutor) · [TypeScript API](./index.d.ts) · [Examples](./examples) · [Changelog](./CHANGELOG.md)

## Quick start

Node.js 22.12+ · macOS or Linux · No API key required

```sh
npm install @dva89/flare-tutor
npx flare-tutor example cards > cards.json
npx flare-tutor render cards.json cards.html
```

Open `cards.html` in a browser. The [Chinese lesson](./examples/cards.json) uses bars to show how two students can share 36 cards when one has 8 more than the other.

Edit `cards.json` and run `npx flare-tutor check cards.json` to validate your changes. Render to a new filename each time.

## Node.js API

Save as `lesson.mjs` and run `node lesson.mjs` to render the geometry example.

```js
import { writeFile } from 'node:fs/promises'
import { renderLesson } from '@dva89/flare-tutor'
import lesson from '@dva89/flare-tutor/examples/triangle.json' with { type: 'json' }

const result = renderLesson(lesson)
if (!result.ok) throw new Error(result.issue.hint)

await writeFile('triangle.html', result.html, { flag: 'wx' })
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

Run `npm ci --ignore-scripts` and `npm run check` to build, test and verify an offline install.

## License

[MIT](./LICENSE). Retain the third-party notices in the package and generated HTML.
