import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

/**
 * Privacy guard: @open-pii-scrubber/core must never be able to reach the network. This walks the
 * TypeScript AST of every source file (so comments and strings can't cause false alarms) and
 * fails on network-capable imports or globals. It also keeps core runnable in a browser worker:
 * no Node built-ins at all.
 */
const SRC = fileURLToPath(new URL('../src', import.meta.url));

const BANNED_MODULES = new Set([
  'http',
  'https',
  'http2',
  'net',
  'tls',
  'dgram',
  'dns',
  'child_process',
  'cluster',
  'worker_threads',
  'undici',
  'node-fetch',
  'cross-fetch',
  'axios',
  'got',
  'ky',
  'superagent',
  'ws',
  'socket.io-client',
]);
const BANNED_GLOBALS = new Set([
  'fetch',
  'XMLHttpRequest',
  'WebSocket',
  'EventSource',
  'WebTransport',
  'RTCPeerConnection',
  'navigator', // navigator.sendBeacon
  'Request',
  'Response',
]);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return sourceFiles(p);
    return p.endsWith('.ts') ? [p] : [];
  });
}

function violations(file: string, code: string): string[] {
  const sf = ts.createSourceFile(file, code, ts.ScriptTarget.ES2022, true);
  const found: string[] = [];

  const checkSpecifier = (spec: string, node: ts.Node) => {
    const bare = spec.replace(/^node:/, '').split('/')[0] ?? spec;
    const line = sf.getLineAndCharacterOfPosition(node.getStart()).line + 1;
    if (spec.startsWith('node:') || BANNED_MODULES.has(bare)) {
      found.push(`${file}:${line} imports "${spec}"`);
    }
  };

  const visit = (node: ts.Node) => {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      checkSpecifier(node.moduleSpecifier.text, node);
    }
    if (ts.isCallExpression(node)) {
      const isRequire = ts.isIdentifier(node.expression) && node.expression.text === 'require';
      const isDynamicImport = node.expression.kind === ts.SyntaxKind.ImportKeyword;
      const arg = node.arguments[0];
      if ((isRequire || isDynamicImport) && arg) {
        if (ts.isStringLiteralLike(arg)) checkSpecifier(arg.text, node);
        else found.push(`${file}: non-literal ${isRequire ? 'require' : 'import()'}`);
      }
    }
    if (ts.isIdentifier(node) && BANNED_GLOBALS.has(node.text)) {
      const parent = node.parent;
      // Ignore property names (`x.fetch`) and declarations of unrelated local symbols.
      const isMemberName = ts.isPropertyAccessExpression(parent) && parent.name === node;
      const isDeclName = ts.isPropertyAssignment(parent) && parent.name === node;
      if (!isMemberName && !isDeclName) {
        const line = sf.getLineAndCharacterOfPosition(node.getStart()).line + 1;
        found.push(`${file}:${line} references global "${node.text}"`);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return found;
}

describe('core has no network or Node-runtime access', () => {
  const files = sourceFiles(SRC);

  it('scans a non-trivial number of source files', () => {
    expect(files.length).toBeGreaterThan(5);
  });

  it('imports no network modules or Node built-ins and uses no network globals', () => {
    const all = files.flatMap((f) => violations(f, readFileSync(f, 'utf8')));
    expect(all).toEqual([]);
  });

  describe('the detector itself catches violations', () => {
    const check = (code: string) => violations('x.ts', code);
    it.each([
      ["import http from 'node:http';", 1],
      ["import { get } from 'https';", 1],
      ["export * from 'undici';", 1],
      ["const m = await import('node-fetch');", 1],
      ["const h = require('net');", 1],
      ["await fetch('https://x');", 1],
      ['new XMLHttpRequest();', 1],
      ['navigator.sendBeacon("x");', 1],
    ])('flags %j', (code, count) => {
      expect(check(code)).toHaveLength(count);
    });

    it('ignores comments, strings and member names', () => {
      expect(check("// fetch('x') and import http from 'http'\nconst s = 'fetch';")).toEqual([]);
      expect(check('const a = { fetch: 1 }; a.fetch;')).toEqual([]);
    });
  });
});
