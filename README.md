# FLARE Tutor

Turn a structured math explanation into an offline, scroll-driven lesson. Each sentence advances a diagram and a formula. Use your own AI client or edit JSON by hand. No model key, network access, telemetry or voice playback is required by the runtime.

用你自己的模型编写分镜，或直接编辑 JSON。比例条带适合解释数量关系，二维作图支持点、线、圆、移动和绕点旋转半圈。公式、图形和逐句讲解打进一个静音网页，向回滚可以重看。

## Try it

Node.js 22.12+ · ESM · macOS / Linux. After installation, run the following commands from a writable project directory. No global install is needed.

```sh
npm install https://github.com/Dante-Vonarmia/flare-tutor/releases/download/1.0.1-alpha.3/dva89-flare-tutor-1.0.1-alpha.3.tgz
npx flare-tutor example cards > cards.json
npx flare-tutor check cards.json
npx flare-tutor render cards.json cards.html
```

Open `cards.html` in a browser. Use `triangle` for the other example. The CLI refuses to overwrite the HTML output. If writing a file via PowerShell, use UTF-8 encoding.

Once published on npm, install this version with `npm install --save-exact @dva89/flare-tutor@1.0.1-alpha.3` or select the latest alpha with `npm install @dva89/flare-tutor@alpha`.

## Use your own AI

Use `npx flare-tutor prompt` to export the full instructions for a chat model, or `npx flare-tutor spec auto` for machine-readable instructions. Send the original problem separately. The author can choose a method and a supported layout, or request review for missing information.

```js
import {draftLesson, renderLesson} from '@dva89/flare-tutor'

export async function explain(problem, callYourModel) {
  const result = await draftLesson(problem, callYourModel, {maxRepairs: 1})
  return result.ok ? renderLesson(result.lesson) : result
}
```

The host supplies a callback accepting one object with `system`, `schema` and `problem`. It returns the JSON story or its text. On a repair attempt the request also contains `previous` and `issue`. Keep data separate from instructions. Drivers without JSON Schema support may include the serialized schema in the prompt. No model vendor, API key or network connection is built into the SDK. By default one correction is allowed, configurable from 0 to 2. Review requests stop immediately. Host errors propagate. Unverified HTML is marked for review.

For a single fixed layout, use the original schemas.

```sh
npx flare-tutor spec bars > bars.json
npx flare-tutor spec draw > draw.json
```

1. Pick one spec. Provide its `system` as instructions, its `schema` as the desired JSON format and the original problem as separate data. This release targets Chinese explanations.
2. The model returns a story object. Combine it with the original text as `{ "problem": "...", "story": { ... } }`. See the two editable examples.
3. Check it. On a repair response, use `issue.path`, `issue.step` and `issue.hint` to correct that part and run the checks again.
4. Review the actual reasoning, answer and animation before use with learners. Supply only data you are authorized to share with your AI provider.

示例指令可以写成「依据原题逐句说明这一步为什么成立。第一步从学生最容易想到的做法开始。讲解只写数学关系，动画调度放进 visual。最后独立验算。按给定 schema 只输出 story。」

## JavaScript

```js
import {writeFile} from 'node:fs/promises'
import {teachingSpec, checkLesson, renderLesson} from '@dva89/flare-tutor'
import input from '@dva89/flare-tutor/examples/triangle.json' with {type:'json'}

const spec = teachingSpec('draw')
console.log(spec.version, checkLesson(input))
const result = renderLesson(input)
if (result.ok) {
  await writeFile('triangle.html', result.html, {flag:'wx'})
} else {
  console.error(result.issue)
}
```

`teachingSpec('bars' | 'draw')` returns a fresh copy of the system prompt and JSON Schema. `checkLesson(input)` and `renderLesson(input)` are synchronous. Both return either a candidate report with sampled geometry counts and an arithmetic check count or a repair report. Only a successful render returns `html`. The JS API never writes lesson files.

## Local MCP

Install the package first. Use an absolute path to its CLI. This avoids fetching another version when your client starts.

```json
{
  "mcpServers": {
    "flare-tutor": {
      "command": "node",
      "args": ["/absolute/path/to/project/node_modules/@dva89/flare-tutor/cli.mjs", "mcp"]
    }
  }
}
```

- `get_teaching_spec` accepts `layout` set to `auto` (default), `bars` or `draw`.
- `compile_storyboard` accepts `problem`, `story` and optional `mode`. The default `check` does not write anything. A successful `render` returns a new local HTML path. The client and server must share a filesystem. Outputs go to a temporary directory unless the host sets `FLARE_TUTOR_OUTPUT_DIR`.

The server speaks JSON-RPC over stdio. Keep it local. MCP tools cannot supply output paths, shell commands, model keys or scripts. Temporary lesson files remain on the host until removed.

## What the checks cover

The `tutor/1` schema supports 4–64 steps. It checks step order, literal quotes from the problem, sentence structure, sampled motion, and certain geometry constraints. Arithmetic equality checks cover numeric equations in `bars`. A successful check returns `candidate`. For recognised Chinese two-person sum/difference questions and single-item discount questions, `answerCheck: "verified"` means the two named quantities and units satisfy the original constraints. Give both names and quantities (e.g. 小林有 22 张，小悦有 14 张。) or both monetary amounts (e.g. 实付 78 元，优惠 42 元。). Inconsistent or incomplete answers in those patterns return a repair at `answer`. All other patterns report `answerCheck: "unverified"`. The checker cannot certify arbitrary solutions or prove that a text matches a diagram. Arbitrary 3D construction, automatic problem solving and a hosted API are outside this package.

MIT. Retain the notices in distributed code and HTML. The viewer uses Rodrigo Pombo’s Wave and BarScroller, React, Theme UI and KaTeX. See `THIRD_PARTY.txt` for the bundled licenses.

## Build from source

```sh
npm ci --ignore-scripts
npm run check
```

This builds the viewer, runs tests and installs the actual tarball offline in an empty directory. Artifacts are in `artifacts/`. Source CI only verifies builds.
