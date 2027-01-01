import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';

const webRoot = fileURLToPath(new URL('../..', import.meta.url));
const fixtureDir = join(webRoot, 'src', 'zzHouseLintFixture');

const lint = (jsx: string) => {
  mkdirSync(fixtureDir, { recursive: true });
  const file = join(fixtureDir, 'X.tsx');
  writeFileSync(
    file,
    `export const X = ({ size, look }: { size: string; look: string }) => ${jsx};\n`,
  );
  return spawnSync(
    join(webRoot, 'node_modules', '.bin', 'oxlint'),
    ['-c', join(webRoot, '.oxlintrc.json'), file],
    { encoding: 'utf8', cwd: webRoot },
  ).stdout;
};

afterAll(() => rmSync(fixtureDir, { recursive: true, force: true }));

const className = (before: string, after: string, value = 'size') =>
  `<p className={\`${before}\${${value}}${after}\`} />`;

describe('no-class-name-interpolation', () => {
  const rule = 'house(no-class-name-interpolation)';

  it.each([
    className('p-', ''),
    className('p-[', 'px]'),
    className('', '-4 flex'),
  ])('fails on %s', (jsx) => {
    expect(lint(jsx)).toContain(rule);
  });

  it.each([
    className('flex ', ' p-4'),
    className('', ' flex'),
    className('flex ', '', "size ? 'p-4' : 'p-2'"),
  ])('accepts %s', (jsx) => {
    expect(lint(jsx)).not.toContain(rule);
  });
});

describe('no-literal-text', () => {
  const rule = 'house(no-literal-text)';

  it.each([
    '<p>Search</p>',
    '<input placeholder="Search" />',
    '<nav aria-label="Primary" />',
    "<img src={size} alt={'Avatar'} />",
  ])('fails on %s', (jsx) => {
    expect(lint(jsx)).toContain(rule);
  });

  it.each([
    '<img src={size} alt="" />',
    '<nav aria-label={look} className="flex" id="main" />',
  ])('accepts %s', (jsx) => {
    expect(lint(jsx)).not.toContain(rule);
  });
});

describe('no-error-message', () => {
  const rule = 'house(no-error-message)';

  it.each([
    '<p>{error.message}</p>',
    '<p>{loginError?.message}</p>',
    '<p>{like.error.message}</p>',
    "<p>{error.message === 'x' ? size : look}</p>",
    '{ const { message } = error; return <p>{message}</p>; }',
    '{ try { return size; } catch (err) { return err.message; } }',
    '{ try { return size; } catch (err) { const { message } = err; return message; } }',
    '{ try { return size; } catch (e) { return (e as Error).message; } }',
    '{ try { return size; } catch ({ message }) { return message; } }',
  ])('fails on %s', (jsx) => {
    expect(lint(jsx)).toContain(rule);
  });

  it.each([
    '<p>{toast.message}</p>',
    '<p>{error.status}</p>',
    '{ try { return size; } catch (err) { return toast.message; } }',
    '{ try { return size; } catch (err) { log(err); } return err.message; }',
  ])('accepts %s', (jsx) => {
    expect(lint(jsx)).not.toContain(rule);
  });
});

describe('no-late-navigate', () => {
  const rule = 'house(no-late-navigate)';
  const component = (body: string) =>
    `{ const navigate = useNavigate(); ${body} }`;

  it.each([
    'return <button onClick={async () => { await save(); void navigate(size); }} />;',
    'useMutation({ onSuccess: () => void navigate(size) }); return null;',
    'useMutation({ onSuccess: async () => { await save(); void navigate(size); } }); return null;',
    'return <button onClick={() => void save().then(() => navigate(size))} />;',
    'return <button onClick={() => setTimeout(() => void navigate(size), 1)} />;',
    'return <button onClick={() => setInterval(() => void navigate(size), 1)} />;',
    'return <button onClick={async () => { await save(); if (look) { void navigate(size); } }} />;',
  ])('fails on %s', (body) => {
    expect(lint(component(body))).toContain(rule);
  });

  it.each([
    "return <button onClick={() => void navigate('/signup')} />;",
    'return <button onClick={async () => { await navigate(size); }} />;',
    'return <button onClick={async () => { void navigate(size); await save(); }} />;',
    'return <button onClick={() => mutate(size, { onSuccess: () => void navigate(look) })} />;',
    'return <button onClick={async () => { await save(); post.mutate(size, { onSuccess: () => void navigate(look) }); }} />;',
  ])('accepts %s', (body) => {
    const output = lint(component(body));
    expect(output).toContain('X.tsx');
    expect(output).not.toContain(rule);
  });
});
