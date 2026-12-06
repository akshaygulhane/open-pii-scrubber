# Open PII Scrubber

Fully local, deterministic PII detection and redaction for Canadian documents. No AI, no LLMs, no outbound network calls. MIT licensed.

The differentiator is Canadian identifiers (SIN, postal codes, and more) with auditable rule-based detection. Prefer a validated, high-confidence finding over a noisy one.

> **Status:** Milestone 1 is implemented — the detection engine (`@open-pii-scrubber/core`) with SIN, postal code, email, and phone recognizers. CLI, redaction modes, PDF/DOCX, OCR, and the web UI are on the roadmap below.

## Requirements

- Node.js 20+
- [pnpm](https://pnpm.io/) 9 (pinned via `packageManager` — use Corepack)

```bash
corepack enable
```

## Setup

```bash
git clone https://github.com/<you>/open-pii-scrubber.git
cd open-pii-scrubber
pnpm install
pnpm build
pnpm test
```

Useful scripts from the repo root:

| Script            | What it does                          |
| ----------------- | ------------------------------------- |
| `pnpm build`      | Compile all packages                  |
| `pnpm test`       | Run Vitest                            |
| `pnpm typecheck`  | Strict TypeScript check               |
| `pnpm lint`       | ESLint                                |
| `pnpm format`     | Prettier write                        |

## Use the core library

`@open-pii-scrubber/core` is a pure TypeScript package: no Node built-ins, no network. It can run in Node today and is intended for the browser / Web Worker later.

In this monorepo (after `pnpm build`):

```ts
import { detect } from '@open-pii-scrubber/core';

const text = `
  Applicant: Test Person
  SIN: 046-454-286
  Phone: (416) 555-0199
  Email: test.person@example.com
  Address: 100 Example St, Toronto ON M5V 2T6
`;

const findings = detect(text);

for (const f of findings) {
  console.log(`${f.type}  conf=${f.confidence}  "${f.text}"  [${f.start},${f.end}]`);
}
// SIN          … "046-454-286"
// PHONE        … "(416) 555-0199"
// EMAIL        … "test.person@example.com"
// POSTAL_CODE  … "M5V 2T6"
```

All examples use **synthetic** data only. Never paste real PII into tests, issues, or docs.

### Filter by type or confidence

```ts
import { detect } from '@open-pii-scrubber/core';

const findings = detect(text, {
  types: ['SIN', 'EMAIL'],
  minConfidence: 0.7, // default is 0.5
  page: 1, // stamped onto each finding (useful for PDFs later)
});
```

### Inspect a single finding

```ts
import type { Finding } from '@open-pii-scrubber/core';

function describe(f: Finding): string {
  return [
    `type=${f.type}`,
    `recognizer=${f.recognizerId}`,
    `confidence=${f.confidence}`,
    `page=${f.page}`,
    `span=[${f.start},${f.end}]`,
  ].join(' ');
}
```

`Finding.text` is raw PII. Do not write it to logs or audit trails.

### Built-in recognizers (today)

| ID               | Type          | Notes                                                                 |
| ---------------- | ------------- | --------------------------------------------------------------------- |
| `ca-sin`         | `SIN`         | 9 digits, Luhn check. Separated form is strong; bare digits need context words (`SIN`, `NAS`, …). |
| `ca-postal-code` | `POSTAL_CODE` | Canada Post letter rules. Spaced `A1A 1A1` preferred; unspaced needs context. |
| `email`          | `EMAIL`       | Pragmatic ASCII matcher (not full RFC 5322).                          |
| `nanp-phone`     | `PHONE`       | NANP, rejects N11 service codes. Bare 10-digit runs need context.     |

Import individuals if you want a subset:

```ts
import { detect, sinRecognizer, emailRecognizer } from '@open-pii-scrubber/core';

const findings = detect(text, {
  recognizers: [sinRecognizer, emailRecognizer],
});
```

### Custom recognizers

```ts
import { detect, type Recognizer } from '@open-pii-scrubber/core';

const employeeId: Recognizer = {
  id: 'custom-emp',
  type: 'EMPLOYEE_ID',
  label: 'Employee ID',
  patterns: [/EMP-\d{5}/],
  confidence: 0.8,
  contextWords: ['employee', 'staff'],
  suppressWords: ['invoice', 'tracking'],
  validate: ({ text }) => !text.endsWith('00000'),
};

const findings = detect('Employee EMP-12345', {
  recognizers: [employeeId],
});
```

`validate` may return `boolean` or `{ valid, confidence? }` so you can tier scores by evidence strength. Context words within ±40 characters boost confidence by 0.3; suppress words subtract 0.25 unless a boost word is also present. Overlapping matches resolve by highest confidence, then longest span.

### Quick Node one-liner (after build)

```bash
node --input-type=module -e "
  import { detect } from './packages/core/dist/index.js';
  console.log(detect('SIN: 046-454-286  email test@example.com'));
"
```

## Privacy guarantees

- Detection is deterministic and offline.
- `@open-pii-scrubber/core` must not import HTTP/network modules or use `fetch` / similar globals. A Vitest suite (`packages/core/test/no-network.test.ts`) fails the build if that changes.
- The package build uses `types: []` so accidental Node/DOM API usage is a compile error.

## Limitations (read before relying on this)

- Rule-based detection **will miss** some PII (especially names and free-form addresses) and can still produce false positives.
- Always review findings before treating a document as scrubbed.
- Names/addresses and additional Canadian IDs (OHIP, driver’s licence, passport, …) are planned; they are not in the engine yet.
- Redaction of PDF/DOCX (true content removal, not black boxes over text) is not implemented yet.

## Roadmap

1. ~~Monorepo + recognizer interface + SIN / postal / email / phone~~
2. Plain-text redaction (`redact` / `mask` / `token`) + `open-pii-scrubber` CLI for `.txt`
3. PDF text-layer redaction with mupdf.js + post-redaction extraction check
4. DOCX support
5. OCR for scanned PDFs/images (tesseract.js, offline)
6. Remaining Canadian recognizers, config file, custom rules, audit log
7. Full docs (threat model), CONTRIBUTING, sample docs, CI, npm publish
8. Local-only Next.js UI (Web Worker)

## License

[MIT](./LICENSE)
