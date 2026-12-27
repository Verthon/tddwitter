const AC_LINE = /^- (AC-[A-Z0-9]+-\d+)\b/gm;
const TEST_TITLE = /^[ \t]*(?:it|test)(?:\.\w+)*\(\s*(["'`])(.*?)\1/gm;

export const ACCEPTANCE_FILE = /\.acceptance\.(?:[^/]+\.)?spec\.(?:ts|tsx|js|mjs)$/;

export const AC_PREFIX = /^(AC-[A-Z0-9]+-\d+):/;

export const specAcIds = (text) => [...text.matchAll(AC_LINE)].map(([, id]) => id);

export const testTitles = (text) =>
  [...text.matchAll(TEST_TITLE)].map((match) => ({
    title: match[2],
    line: text.slice(0, match.index).split("\n").length,
  }));

export const testIds = (text) => testTitles(text).flatMap(({ title }) => title.match(AC_PREFIX)?.[1] ?? []);
