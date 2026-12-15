import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { submissionProblems } from './build-submission.ts';

function artifact(js: string, html = '<script type="module" src="./assets/a.js"></script>'): string {
  const dir = mkdtempSync(join(tmpdir(), 'submission-'));
  mkdirSync(join(dir, 'assets'));
  writeFileSync(join(dir, 'index.html'), html);
  writeFileSync(join(dir, 'assets', 'a.js'), js);
  return dir;
}

describe('submissionProblems', () => {
  it('accepts a relative, English, offline build with inert library URLs', () => {
    expect(submissionProblems(artifact('const ns = "http://www.w3.org/2000/svg";'))).toEqual([]);
  });
  it.each([
    ['const a = "https://sdk.crazygames.com/x.js";', /crazygames/],
    ['const a = "https://www.googletagmanager.com/gtag/js";', /googletagmanager/],
    ['const a = "返回大廳";', /Chinese/],
    ['const a = "kyoangel";', /identity/],
    ['window.kymiTrack?.(1);', /tracking/],
  ])('rejects %s', (js, reason) => {
    expect(submissionProblems(artifact(js)).join('\n')).toMatch(reason);
  });
  it('rejects root-absolute paths', () => {
    expect(submissionProblems(artifact('', '<script src="/assets/a.js"></script>')).join()).toMatch(/relative/);
  });
});
